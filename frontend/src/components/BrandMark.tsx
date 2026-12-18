export function BrandMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-foreground" />
      <rect
        x="6.5"
        y="7.5"
        width="19"
        height="17"
        rx="3.5"
        className="stroke-background"
        strokeWidth="2"
      />
      <path
        d="M11.25 16h4.5M13.5 13.75v4.5"
        className="stroke-background"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="20.75" cy="14.5" r="1.65" className="fill-primary" />
      <circle cx="18.75" cy="17.9" r="1.35" className="fill-background" />
    </svg>
  );
}
