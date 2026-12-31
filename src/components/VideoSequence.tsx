import React, { useEffect, useRef, useState } from 'react';

interface VideoSequenceProps {
  /** Normalized scroll progress (0..1) driven by GSAP ScrollTrigger */
  progressRef: React.MutableRefObject<number>;
  src?: string;
  poster?: string;
}

/**
 * Hardware-accelerated scroll-driven MP4 video stage with smooth lerped seeking
 * and subtle GPU-only 3D perspective depth.
 */
export const VideoSequence: React.FC<VideoSequenceProps> = ({
  progressRef,
  src = '/videos/hero-truck.mp4',
  poster = '/frames-hero/001.webp',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame) return;

    const prime = () => {
      if (video.duration && Number.isFinite(video.duration)) {
        try {
          video.currentTime = Math.max(0, Math.min(video.duration - 0.05, progressRef.current * video.duration));
        } catch {
          // Safe guard
        }
      }
      setReady(true);
    };

    const onCanPlay = () => setReady(true);
    if (video.readyState >= 1) prime();
    video.addEventListener('loadedmetadata', prime);
    video.addEventListener('canplay', onCanPlay);
    video.pause();

    let rafId = 0;
    let smoothed = Math.max(0, Math.min(1, progressRef.current));
    let lastTime = -1;

    const loop = () => {
      rafId = window.requestAnimationFrame(loop);

      const target = Math.max(0, Math.min(1, progressRef.current));
      const diff = target - smoothed;
      smoothed = Math.abs(diff) > 0.0004 ? smoothed + diff * 0.2 : target;

      // Subtle GPU-composited micro zoom only (matches original calm feel)
      const scale = 1.02 + Math.sin(smoothed * Math.PI) * 0.05;
      frame.style.transform = `scale(${scale.toFixed(4)})`;

      const duration = video.duration;
      if (!duration || !Number.isFinite(duration) || video.readyState < 1) return;

      const targetTime = Math.max(0, Math.min(duration - 0.04, smoothed * duration));
      if (!video.seeking && Math.abs(targetTime - lastTime) > 0.02) {
        try {
          video.currentTime = targetTime;
          lastTime = targetTime;
        } catch {
          // Safe guard
        }
      }
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      video.removeEventListener('loadedmetadata', prime);
      video.removeEventListener('canplay', onCanPlay);
    };
  }, [progressRef]);

  return (
    <div aria-hidden="true" className="relative h-full w-full overflow-hidden bg-[#011F12]">
      <div
        ref={frameRef}
        className="h-full w-full will-change-transform"
        style={{ transform: 'scale(1.02)' }}
      >
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          className={`h-full w-full object-cover transition-opacity duration-500 ${
            ready ? 'opacity-100' : 'opacity-95'
          }`}
        />
      </div>
    </div>
  );
};
