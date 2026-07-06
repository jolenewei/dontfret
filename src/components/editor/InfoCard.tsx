import type { ReactNode } from 'react';

interface Props {
  label: string;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}

export function InfoCard({ label, onClick, children, className }: Props) {
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl border border-line bg-panel p-4 ${onClick ? 'cursor-pointer hover:border-accent-dim' : ''} ${className ?? ''}`}
    >
      <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-faint">{label}</div>
      {children}
    </div>
  );
}
