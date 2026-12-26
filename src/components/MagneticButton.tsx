import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'gold' | 'emerald' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  magnetic?: boolean;
  children: React.ReactNode;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  variant = 'gold',
  size = 'md',
  magnetic = true,
  className = '',
  children,
  onClick,
  type = 'button',
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!magnetic || !ref.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = ref.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setOffset({
      x: (e.clientX - cx) * 0.16,
      y: (e.clientY - cy) * 0.2,
    });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const variantClasses =
    variant === 'gold'
      ? 'bg-gradient-to-r from-[#E5C66A] via-[#F5D98C] to-[#D4AF4F] text-[#011F12] font-semibold shadow-[0_12px_32px_-8px_rgba(229,198,106,0.48)] hover:shadow-[0_16px_38px_-6px_rgba(245,217,140,0.62)] border border-[#FFF1C7]/50'
      : variant === 'emerald'
      ? 'bg-[#02422A]/80 text-[#FFF1C7] border border-[#E5C66A]/45 hover:bg-[#246232]/85 hover:border-[#F5D98C]/75 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.75)]'
      : 'bg-transparent text-[#FFF1C7]/90 border border-[#FFF1C7]/20 hover:border-[#E5C66A]/55 hover:text-[#F5D98C]';

  const sizeClasses =
    size === 'sm'
      ? 'px-4 py-2 text-xs tracking-[0.08em]'
      : size === 'lg'
      ? 'px-8 py-4 text-sm tracking-[0.08em]'
      : 'px-6 py-3 text-xs sm:text-sm tracking-[0.06em]';

  return (
    <motion.button
      ref={ref}
      type={type}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: offset.x, y: offset.y }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20, mass: 0.5 }}
      className={`group relative inline-flex items-center justify-center gap-2.5 overflow-hidden rounded-full uppercase transition-colors duration-300 ${variantClasses} ${sizeClasses} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </motion.button>
  );
};
