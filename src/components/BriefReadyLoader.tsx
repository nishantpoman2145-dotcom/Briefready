import { useEffect, useState } from 'react';

interface BriefReadyLoaderProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<BriefReadyLoaderProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-12 h-12',
  lg: 'w-24 h-24',
};

export function BriefReadyLoader({ size = 'sm', className = '' }: BriefReadyLoaderProps) {
  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${SIZE_MAP[size]} ${className}`}
      aria-hidden="true"
    >
      <img
        src="/assets/loader-circle.png"
        alt=""
        draggable={false}
        className="absolute inset-0 w-full h-full object-contain animate-spin [animation-duration:1.35s]"
      />
      <img
        src="/assets/loader-b-icon.png"
        alt=""
        draggable={false}
        className="relative w-full h-full object-contain"
      />
    </span>
  );
}

export function BriefReadyLoadingOverlay() {
  const [stage, setStage] = useState<'analysing' | 'almost-done'>('analysing');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStage('almost-done');
    }, 2000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#070B14]/75 backdrop-blur-sm"
    >
      <BriefReadyLoader size="lg" />
      <p className="text-sm font-semibold tracking-tight text-white transition-opacity duration-300">
        {stage === 'analysing' ? 'Analysing...' : 'Almost done...'}
      </p>
    </div>
  );
}
