import type { HTMLAttributes } from "react";

export function Card({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className={`rounded-(--radius-card) border border-border bg-surface p-5 shadow-sm ${className}`}
    />
  );
}
