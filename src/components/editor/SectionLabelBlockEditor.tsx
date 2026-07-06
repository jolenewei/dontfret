import type { SectionLabelBlock } from '../../types';

interface Props {
  block: SectionLabelBlock;
  onChange: (block: SectionLabelBlock) => void;
  onDelete: () => void;
}

export function SectionLabelBlockEditor({ block, onChange, onDelete }: Props) {
  return (
    <div className="group relative mb-4 mt-2">
      <input
        value={block.label}
        onChange={(e) => onChange({ ...block, label: e.target.value })}
        placeholder="section name (e.g. verse 1)"
        className="w-full rounded-lg border-none bg-transparent text-sm font-bold uppercase tracking-wide text-ink-soft outline-none placeholder-ink-faint"
      />
      <button
        onClick={onDelete}
        className="absolute right-0 top-0 hidden text-xs text-ink-faint hover:text-danger group-hover:block"
      >
        remove
      </button>
    </div>
  );
}
