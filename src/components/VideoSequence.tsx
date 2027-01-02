import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface VideoSequenceProps {
  /** Normalized, already-smoothed GSAP timeline progress (0..1). */
  progressRef: React.MutableRefObject<number>;
  active?: boolean;
}

const COLS = 4;
const PER_SHEET = 16;
const SHEETS = 6;
const FRAMES = SHEETS * PER_SHEET;
const BASE = `${import.meta.env.BASE_URL}hero-scroll/`;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/**
 * Draw the original movie's 96 frames directly from responsive WebP sheets.
 * Unlike HTMLVideoElement.currentTime, this is deterministic in both directions
 * and does not wait for a codec seek. GSAP is the only temporal smoothing layer.
 */
export const VideoSequence: React.FC<VideoSequenceProps> = ({ progressRef, active = true }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLVideoElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    const fallback = fallbackRef.current;
    if (!canvas || !stage || !fallback) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx || reduced) {
      canvas.style.opacity = '0';
      return;
    }

    const mobile = window.matchMedia('(max-width: 767px), (pointer: coarse) and (max-width: 1023px)').matches;
    const variant = mobile ? 'mobile' : 'desktop';
    const cellW = mobile ? 640 : 960;
    const cellH = mobile ? 360 : 540;
    const images: Array<HTMLImageElement | undefined> = Array(SHEETS);
    const pending = new Set<number>();
    const failed = new Set<number>();
    let disposed = false;
    let raf = 0;
    let lastFrame = -1;
    let dirty = true;
    let fallbackEnabled = false;
    let lastScale = '';

    // The poster is visible before the first sheet arrives; never show a blank frame.
    canvas.style.opacity = '0';
    fallback.style.opacity = '0';

    const targetFrame = () => Math.round(clamp(progressRef.current) * (FRAMES - 1));

    const draw = () => {
      if (disposed || !canvas.width || !canvas.height) return;
      const index = targetFrame();
      const sheetIndex = Math.floor(index / PER_SHEET);
      const p = clamp(progressRef.current);
      const scale = (1.02 + Math.sin(p * Math.PI) * 0.05).toFixed(4);
      if (scale !== lastScale) {
        stage.style.transform = `scale(${scale})`;
        lastScale = scale;
      }

      const sheet = images[sheetIndex];
      if (!sheet) {
        // Keep the last decoded image while an in-flight request finishes.
        // Only use the original MP4 as an emergency fallback if a sheet failed.
        if (failed.has(sheetIndex)) {
          if (!fallbackEnabled) {
            fallbackEnabled = true;
            fallback.src = `${import.meta.env.BASE_URL}videos/hero-truck.mp4`;
            fallback.load();
          }
          if (fallback.readyState >= 2 && Number.isFinite(fallback.duration)) {
            if (!fallback.seeking) {
              const time = Math.min(fallback.duration - 1 / 24, p * fallback.duration);
              if (Math.abs(fallback.currentTime - time) >= 1 / 48) fallback.currentTime = Math.max(0, time);
            }
            fallback.style.opacity = '1';
            canvas.style.opacity = '0';
          }
        }
        return;
      }
      if (!dirty && index === lastFrame) return;

      const offset = index % PER_SHEET;
      const sx = (offset % COLS) * cellW;
      const sy = Math.floor(offset / COLS) * cellH;
      const ratio = Math.max(canvas.width / cellW, canvas.height / cellH);
      const dw = cellW * ratio;
      const dh = cellH * ratio;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sheet, sx, sy, cellW, cellH, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      lastFrame = index;
      dirty = false;
      canvas.style.opacity = '1';
      fallback.style.opacity = '0';
      if (fallbackEnabled) {
        fallbackEnabled = false;
        fallback.removeAttribute('src');
        fallback.load();
      }
    };

    const schedule = () => {
      // Prioritize the current scroll location and neighbors; at most two
      // full sheets decode concurrently. This also handles deep-linked reloads.
      if (disposed || !activeRef.current || pending.size >= 2 || images.filter(Boolean).length + failed.size === SHEETS) return;
      const target = Math.floor(targetFrame() / PER_SHEET);
      const order = Array.from({ length: SHEETS }, (_, i) => i).sort(
        (a, b) => Math.abs(a - target) - Math.abs(b - target)
      );
      for (const index of order) {
        if (pending.size >= 2) break;
        if (images[index] || pending.has(index) || failed.has(index)) continue;
        const image = new Image();
        image.decoding = 'async';
        pending.add(index);
        image.onload = async () => {
          try { await image.decode(); } catch { /* loaded image can still be drawn */ }
          if (disposed) return;
          pending.delete(index);
          if (image.naturalWidth !== COLS * cellW || image.naturalHeight !== COLS * cellH) {
            failed.add(index);
          } else {
            images[index] = image;
          }
          dirty = true;
          draw();
          schedule();
        };
        image.onerror = () => {
          if (disposed) return;
          pending.delete(index);
          failed.add(index);
          schedule();
        };
        image.src = `${BASE}${variant}/sheet-${String(index).padStart(2, '0')}.webp`;
      }
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      // Use untransformed layout dimensions to avoid resize feedback from zoom.
      const w = stage.clientWidth || rect.width;
      const h = stage.clientHeight || rect.height;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.5);
      const width = Math.round(w * dpr);
      const height = Math.round(h * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        canvas.style.opacity = '0';
        dirty = true;
        draw();
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();

    const tick = () => {
      raf = window.requestAnimationFrame(tick);
      if (!activeRef.current || document.hidden) return;
      schedule();
      draw();
    };
    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      fallback.removeAttribute('src');
      fallback.load();
      canvas.style.opacity = '0';
      fallback.style.opacity = '0';
      stage.style.transform = 'scale(1.02)';
    };
  }, [progressRef, reduced]);

  return (
    <div aria-hidden="true" className="relative h-full w-full overflow-hidden bg-[#011F12]">
      <div ref={stageRef} className="relative h-full w-full will-change-transform" style={{ transform: 'scale(1.02)' }}>
        <img src={`${BASE}poster.webp`} alt="" fetchPriority="high" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
        <video ref={fallbackRef} muted playsInline preload="none" disablePictureInPicture className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0" />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block h-full w-full opacity-0" />
      </div>
    </div>
  );
};
