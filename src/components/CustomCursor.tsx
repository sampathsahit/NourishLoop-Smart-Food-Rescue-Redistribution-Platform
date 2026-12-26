import React, { useEffect, useRef, useState } from 'react';
import { motion, useSpring } from 'motion/react';

export const CustomCursor: React.FC = () => {
  const [enabled, setEnabled] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  const rawX = useRef(-100);
  const rawY = useRef(-100);

  const dotX = useSpring(-100, { stiffness: 750, damping: 42, mass: 0.2 });
  const dotY = useSpring(-100, { stiffness: 750, damping: 42, mass: 0.2 });
  const ringX = useSpring(-100, { stiffness: 210, damping: 24, mass: 0.45 });
  const ringY = useSpring(-100, { stiffness: 210, damping: 24, mass: 0.45 });

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    setEnabled(true);
    document.body.classList.add('has-custom-cursor');

    const handleMove = (e: MouseEvent) => {
      rawX.current = e.clientX;
      rawY.current = e.clientY;
      dotX.set(e.clientX);
      dotY.set(e.clientY);
      ringX.set(e.clientX);
      ringY.set(e.clientY);
      if (!visible) setVisible(true);

      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('a, button, [role="button"], input, textarea, select, [data-cursor="hover"]')
      );
      setHovering(isInteractive);
    };

    const handleDown = () => setPressed(true);
    const handleUp = () => setPressed(false);
    const handleLeave = () => setVisible(false);
    const handleEnter = () => setVisible(true);

    window.addEventListener('mousemove', handleMove, { passive: true });
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('mouseup', handleUp);
    document.addEventListener('mouseleave', handleLeave);
    document.addEventListener('mouseenter', handleEnter);

    return () => {
      document.body.classList.remove('has-custom-cursor');
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('mouseup', handleUp);
      document.removeEventListener('mouseleave', handleLeave);
      document.removeEventListener('mouseenter', handleEnter);
    };
  }, [dotX, dotY, ringX, ringY, visible]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100]">
      <motion.div
        style={{ x: ringX, y: ringY }}
        animate={{
          scale: pressed ? 0.8 : hovering ? 1.55 : 1,
          opacity: visible ? (hovering ? 0.9 : 0.48) : 0,
        }}
        transition={{ duration: 0.18 }}
        className="fixed left-0 top-0 -ml-5 -mt-5 h-10 w-10 rounded-full border border-[#E5C66A]/70 bg-[#E5C66A]/[0.04]"
      />
      <motion.div
        style={{ x: dotX, y: dotY }}
        animate={{
          scale: pressed ? 0.65 : hovering ? 0.6 : 1,
          opacity: visible ? 1 : 0,
        }}
        transition={{ duration: 0.12 }}
        className="fixed left-0 top-0 -ml-1 -mt-1 h-2 w-2 rounded-full bg-[#F5D98C] shadow-[0_0_12px_rgba(245,217,140,0.9)]"
      />
    </div>
  );
};
