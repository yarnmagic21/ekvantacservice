import { useEffect, useState } from 'react';
import { BUSINESS_INFO } from '../lib/constants';

interface BrandSplashProps {
  onComplete?: () => void;
  durationMs?: number;
}

export function BrandSplash({ onComplete, durationMs = 1500 }: BrandSplashProps) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [durationMs, onComplete]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center ekvant-gradient px-6 text-white">
      <div className="animate-logoReveal flex flex-col items-center">
        <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-2xl ring-4 ring-ekvant-cyan/40">
          <img
            src={BUSINESS_INFO.logoPath}
            alt={BUSINESS_INFO.name}
            className="h-20 w-auto object-contain sm:h-24"
          />
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-ekvant-cyan/25 to-transparent animate-cyanSweep" />
        </div>
        <h1 className="mt-6 text-xl font-bold tracking-wider text-white sm:text-2xl">
          {BUSINESS_INFO.name}
        </h1>
        <p className="mt-1 text-xs font-medium uppercase tracking-[0.25em] text-ekvant-cyan">
          {BUSINESS_INFO.footerBranding}
        </p>
        <div className="mt-6 h-1 w-40 overflow-hidden rounded-full bg-white/20">
          <div className="h-full w-1/2 rounded-full bg-ekvant-cyan animate-cyanSweep" />
        </div>
      </div>
    </div>
  );
}
