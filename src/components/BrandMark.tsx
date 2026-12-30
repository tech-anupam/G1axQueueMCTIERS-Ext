'use client';

export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <g stroke="#4E46DC" strokeWidth="2.35" strokeLinecap="round">
        <line x1="14" y1="2.4" x2="14" y2="8.1" />
        <line x1="14" y1="19.9" x2="14" y2="25.6" />
        <line x1="2.4" y1="14" x2="8.1" y2="14" />
        <line x1="19.9" y1="14" x2="25.6" y2="14" />
        <line x1="5.8" y1="5.8" x2="9.8" y2="9.8" />
        <line x1="18.2" y1="18.2" x2="22.2" y2="22.2" />
        <line x1="22.2" y1="5.8" x2="18.2" y2="9.8" />
        <line x1="9.8" y1="18.2" x2="5.8" y2="22.2" />
      </g>
      <circle cx="14" cy="14" r="2.7" fill="#C84B2F" />
    </svg>
  );
}
