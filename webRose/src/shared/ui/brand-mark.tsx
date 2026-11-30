type BrandMarkProps = {
  className?: string;
  size?: number;
};

export function BrandMark({ className, size = 28 }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 14.2 16 4.5l11 9.7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M8.8 13.4v13.1h14.4V13.4" stroke="currentColor" strokeWidth="2.4" />
      <path d="M12.6 22.3h6.8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
