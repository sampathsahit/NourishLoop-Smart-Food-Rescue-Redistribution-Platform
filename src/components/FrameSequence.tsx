import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FRAME_HEIGHT, FRAME_WIDTH, TOTAL_FRAMES, getFrameUrl } from '../data/nourishData';

export interface FrameLoadState {
  loaded: number;
  total: number;
  keyframesReady: boolean;
  progress: number;
}

interface FrameSequenceProps {
  /** Mutable ref holding current normalized scroll progress (0..1). Driven directly by GSAP ScrollTrigger. */
  progressRef: React.MutableRefObject<number>;
  /** Optional ambient backdrop canvas to mirror the current frame heavily blurred behind the hero. */
  ambientCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  /** Callback invoked when frame loading progresses. */
  onLoadStateChange?: (state: FrameLoadState) => void;
  /** Callback invoked whenever the displayed integer frame changes (1..72). */
  onFrameChange?: (frameNumber: number) => void;
  /** Additional class names for the canvas wrapper. */
  className?: string;
}

const KEYFRAME_STEP = 6;
const CONCURRENCY = 6;

function buildPriorityOrder(total: number): { keyframes: number[]; rest: number[] } {
  const seen = new Set<number>();
  const keyframes: number[] = [];

  // Always load frame 1 and final frame first
  [1, total].forEach((n) => {
    if (!seen.has(n)) {
      seen.add(n);
      keyframes.push(n);
    }
  });

  for (let i = 1; i <= total; i += KEYFRAME_STEP) {
    if (!seen.has(i)) {
      seen.add(i);
      keyframes.push(i);
    }
  }

  const rest: number[] = [];
  for (let i = 1; i <= total; i++) {
    if (!seen.has(i)) rest.push(i);
  }
  return { keyframes, rest };
}

export const FrameSequence: React.FC<FrameSequenceProps> = ({
  progressRef,
  ambientCanvasRef,
  onLoadStateChange,
  onFrameChange,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<Array<HTMLImageElement | null>>(new Array(TOTAL_FRAMES).fill(null));
  const lastDrawnFrameRef = useRef<number>(-1);
  const lastReportedFrameRef = useRef<number>(-1);
  const lastDrawnSrcIndexRef = useRef<number>(-1);
  const rafRef = useRef<number | null>(null);
  const hasFirstFrameRef = useRef<boolean>(false);
  const [hasFirstFrame, setHasFirstFrame] = useState(false);

  const findNearestLoaded = useCallback((targetIdx: number): { img: HTMLImageElement; index: number } | null => {
    const cache = framesRef.current;
    if (cache[targetIdx]) {
      return { img: cache[targetIdx]!, index: targetIdx };
    }
    for (let offset = 1; offset < TOTAL_FRAMES; offset++) {
      const prev = targetIdx - offset;
      const next = targetIdx + offset;
      if (prev >= 0 && cache[prev]) return { img: cache[prev]!, index: prev };
      if (next < TOTAL_FRAMES && cache[next]) return { img: cache[next]!, index: next };
    }
    return null;
  }, []);

  const drawFrame = useCallback(
    (targetIdx: number, force = false) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const nearest = findNearestLoaded(targetIdx);
      if (!nearest) return;

      if (!force && nearest.index === lastDrawnSrcIndexRef.current && targetIdx === lastDrawnFrameRef.current) {
        return;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const cw = canvas.width;
      const ch = canvas.height;
      const img = nearest.img;
      const imgRatio = (img.naturalWidth || FRAME_WIDTH) / (img.naturalHeight || FRAME_HEIGHT);
      const canvasRatio = cw / ch;

      let dw = cw;
      let dh = ch;
      let dx = 0;
      let dy = 0;

      // Preserve exact 16:9 framing cleanly using cover inside our 16:9 stage
      if (imgRatio > canvasRatio) {
        dh = ch;
        dw = ch * imgRatio;
        // keep the globe in view when portrait screens crop the sides
        dx = Math.min(0, Math.max(cw - dw, cw * 0.5 - dw * 0.62));
      } else {
        dw = cw;
        dh = cw / imgRatio;
        dy = (ch - dh) * 0.5;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#011F12';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, dx, dy, dw, dh);

      // Mirror to ambient blurred viewport backdrop canvas if provided
      const amb = ambientCanvasRef?.current;
      if (amb) {
        const actx = amb.getContext('2d', { alpha: false });
        if (actx) {
          actx.imageSmoothingEnabled = true;
          actx.drawImage(img, 0, 0, amb.width, amb.height);
        }
      }

      lastDrawnFrameRef.current = targetIdx;
      lastDrawnSrcIndexRef.current = nearest.index;

      const humanFrame = targetIdx + 1;
      if (humanFrame !== lastReportedFrameRef.current) {
        lastReportedFrameRef.current = humanFrame;
        onFrameChange?.(humanFrame);
      }
    },
    [ambientCanvasRef, findNearestLoaded, onFrameChange]
  );

  // Size canvas cleanly respecting device pixel ratio limits
  useEffect(() => {
    const resize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const isMobile = window.innerWidth < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
      const nextW = Math.round(rect.width * dpr);
      const nextH = Math.round(rect.height * dpr);

      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
        const target = Math.round(Math.max(0, Math.min(1, progressRef.current)) * (TOTAL_FRAMES - 1));
        drawFrame(target, true);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvasRef.current) ro.observe(canvasRef.current);
    window.addEventListener('resize', resize, { passive: true });
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [drawFrame, progressRef]);

  // Progressive batched frame preloading with Image.decode()
  useEffect(() => {
    let cancelled = false;
    let loadedCount = 0;
    let keyframesLoaded = 0;
    const { keyframes, rest } = buildPriorityOrder(TOTAL_FRAMES);

    const loadOne = (frameNumber: number): Promise<void> =>
      new Promise((resolve) => {
        if (cancelled) return resolve();
        const img = new Image();
        img.decoding = 'async';
        img.src = getFrameUrl(frameNumber);

        const finalize = async () => {
          if (cancelled) return resolve();
          try {
            if (typeof img.decode === 'function') {
              await img.decode();
            }
          } catch {
            // Decode can reject on aborted or already-decoded images; safe to draw if complete
          }
          if (cancelled) return resolve();

          framesRef.current[frameNumber - 1] = img;
          loadedCount += 1;
          if (frameNumber === 1) {
            hasFirstFrameRef.current = true;
            setHasFirstFrame(true);
            drawFrame(0, true);
          } else {
            const currentTarget = Math.round(
              Math.max(0, Math.min(1, progressRef.current)) * (TOTAL_FRAMES - 1)
            );
            if (Math.abs(frameNumber - 1 - currentTarget) <= 3 || !hasFirstFrameRef.current) {
              drawFrame(currentTarget, true);
            }
          }
          resolve();
        };

        img.onload = () => {
          void finalize();
        };
        img.onerror = () => {
          loadedCount += 1;
          resolve();
        };
      });

    const emit = (keyframesReady: boolean) => {
      if (cancelled) return;
      onLoadStateChange?.({
        loaded: loadedCount,
        total: TOTAL_FRAMES,
        keyframesReady,
        progress: Math.min(1, loadedCount / TOTAL_FRAMES),
      });
    };

    const runQueue = async (numbers: number[], isKeyframePass: boolean) => {
      let cursor = 0;
      const worker = async () => {
        while (!cancelled && cursor < numbers.length) {
          const idx = cursor++;
          const frameNumber = numbers[idx];
          await loadOne(frameNumber);
          if (isKeyframePass) keyframesLoaded += 1;
          emit(keyframesLoaded >= keyframes.length);
        }
      };
      const workers = Array.from({ length: Math.min(CONCURRENCY, numbers.length) }, () => worker());
      await Promise.all(workers);
    };

    (async () => {
      await runQueue(keyframes, true);
      if (cancelled) return;
      emit(true);
      await runQueue(rest, false);
      if (cancelled) return;
      emit(true);
      const currentTarget = Math.round(
        Math.max(0, Math.min(1, progressRef.current)) * (TOTAL_FRAMES - 1)
      );
      drawFrame(currentTarget, true);
    })();

    return () => {
      cancelled = true;
    };
  }, [drawFrame, onLoadStateChange, progressRef]);

  // Smooth rAF loop that only redraws when scroll progress shifts to another frame
  useEffect(() => {
    const tick = () => {
      const clamped = Math.max(0, Math.min(1, progressRef.current));
      const targetIdx = Math.round(clamped * (TOTAL_FRAMES - 1));
      if (targetIdx !== lastDrawnFrameRef.current) {
        drawFrame(targetIdx, false);
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawFrame, progressRef]);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#011F12] ${className}`}>
      <canvas
        ref={canvasRef}
        className={`h-full w-full block transition-opacity duration-700 ${
          hasFirstFrame ? 'opacity-100' : 'opacity-0'
        }`}
        aria-label="NourishLoop 3D rotating globe and food rescue island animation sequence"
        role="img"
      />
    </div>
  );
};
