/** Stacked slabs of the Duspine section mark. */
export function BrandMark({ className, size = 30 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className={className}
      fill="currentColor"
    >
      <path d="M2 7 15 1l15 7-13 6-7-3 12-4-7-2-9 4Z" />
      <path d="M2 11 16 17v6L2 17zm0 9 14 6 14-7v5l-14 7-14-6z" />
      <path d="m19 16 11-5v5l-11 5z" opacity=".72" />
    </svg>
  );
}
