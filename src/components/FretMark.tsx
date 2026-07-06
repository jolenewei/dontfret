interface Props {
  size?: number;
  className?: string;
}

// A tiny chord-diagram mark — three strings, two frets, one fretted
// note — reads as unmistakably "guitar" rather than a generic "#".
export function FretMark({ size = 40, className }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className}>
      <g stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
        <line x1="10" y1="7" x2="10" y2="34" />
        <line x1="20" y1="7" x2="20" y2="34" />
        <line x1="30" y1="7" x2="30" y2="34" />
      </g>
      <g stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" opacity="0.55">
        <line x1="8" y1="15" x2="32" y2="15" />
        <line x1="8" y1="24" x2="32" y2="24" />
      </g>
      <circle cx="20" cy="19.5" r="4" fill="currentColor" />
    </svg>
  );
}
