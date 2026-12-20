import type { ChordVoicing } from '../../types';

interface Props {
  voicing: ChordVoicing;
  size?: number;
}

const STRINGS = 6;
const FRETS = 4;

export function ChordDiagram({ voicing, size = 120 }: Props) {
  const width = size;
  const height = size * 1.15;
  const padTop = height * 0.18;
  const padSide = width * (voicing.baseFret > 1 ? 0.15 : 0.08);
  const gridW = width - padSide * 2;
  const gridH = height - padTop - height * 0.06;
  const colStep = gridW / (STRINGS - 1);
  const rowStep = gridH / FRETS;

  const rows = voicing.frets.map((fret) => {
    if (fret < 0) return null;
    if (fret === 0) return 0;
    return voicing.baseFret > 1 ? fret - voicing.baseFret + 1 : fret;
  });

  const row1Strings = rows.reduce<number[]>((acc, row, i) => (row === 1 ? [...acc, i] : acc), []);
  const showBarre = voicing.baseFret > 1 && row1Strings.length >= 2;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`${voicing.name} chord diagram`}>
      {voicing.baseFret > 1 && (
        <text x={padSide - 2} y={padTop + rowStep * 0.7} fontSize={width * 0.09} fill="var(--color-ink-faint, #6f6f76)" textAnchor="end">
          {voicing.baseFret}
        </text>
      )}

      {/* open / muted markers */}
      {voicing.frets.map((fret, i) => {
        const x = padSide + i * colStep;
        if (fret === -1) {
          return (
            <text key={i} x={x} y={padTop - 6} fontSize={width * 0.09} fill="#a8a8ad" textAnchor="middle">
              ×
            </text>
          );
        }
        if (fret === 0) {
          return (
            <circle key={i} cx={x} cy={padTop - 10} r={width * 0.035} fill="none" stroke="#a8a8ad" strokeWidth={1.5} />
          );
        }
        return null;
      })}

      {/* nut (thick line) only when the window starts at fret 1 */}
      <rect x={padSide} y={padTop} width={gridW} height={voicing.baseFret === 1 ? 3 : 1} fill={voicing.baseFret === 1 ? '#232322' : '#2a2a2e'} />

      {/* fret lines */}
      {Array.from({ length: FRETS }).map((_, i) => (
        <line
          key={i}
          x1={padSide}
          y1={padTop + (i + 1) * rowStep}
          x2={padSide + gridW}
          y2={padTop + (i + 1) * rowStep}
          stroke="#2a2a2e"
          strokeWidth={1}
        />
      ))}

      {/* string lines */}
      {Array.from({ length: STRINGS }).map((_, i) => (
        <line key={i} x1={padSide + i * colStep} y1={padTop} x2={padSide + i * colStep} y2={padTop + gridH} stroke="#2a2a2e" strokeWidth={1} />
      ))}

      {/* barre */}
      {showBarre && (
        <rect
          x={padSide + Math.min(...row1Strings) * colStep - width * 0.035}
          y={padTop + rowStep * 0.5 - width * 0.035}
          width={(Math.max(...row1Strings) - Math.min(...row1Strings)) * colStep + width * 0.07}
          height={width * 0.07}
          rx={width * 0.035}
          fill="var(--color-accent)"
        />
      )}

      {/* dots */}
      {rows.map((row, i) => {
        if (row === null || row === 0) return null;
        if (showBarre && row === 1) return null;
        const x = padSide + i * colStep;
        const y = padTop + (row - 0.5) * rowStep;
        return <circle key={i} cx={x} cy={y} r={width * 0.055} fill="var(--color-accent)" />;
      })}
    </svg>
  );
}
