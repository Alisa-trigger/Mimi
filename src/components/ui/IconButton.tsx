import type { ButtonHTMLAttributes } from "react";

/** Round 48px+ tap target. `label` is required for screen readers. */
export function IconButton({
  label,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      {...props}
      aria-label={label}
      className={`inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary transition-opacity hover:opacity-80 disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}
