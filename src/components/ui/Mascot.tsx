/** Placeholder mascot: a sleepy little cloud-bird. Final art arrives in Phase 8. */
export function Mascot({ size = 96, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="Mimi, a sleepy little cloud-bird"
      width={size}
      height={size}
      viewBox="0 0 96 96"
      className={className}
    >
      <ellipse cx="48" cy="56" rx="34" ry="28" fill="var(--primary-soft)" />
      <circle cx="30" cy="48" r="16" fill="var(--primary-soft)" />
      <circle cx="66" cy="46" r="18" fill="var(--primary-soft)" />
      <path d="M36 52q4 4 8 0M54 52q4 4 8 0" stroke="var(--text)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M46 60l4 3 4-3z" fill="var(--accent)" />
      <ellipse cx="34" cy="60" rx="4" ry="2.5" fill="var(--accent-soft)" />
      <ellipse cx="66" cy="60" rx="4" ry="2.5" fill="var(--accent-soft)" />
    </svg>
  );
}
