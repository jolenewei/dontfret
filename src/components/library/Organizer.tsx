import { useRef, useState } from 'react';
import type { Collection } from '../../types';
import { RecordFolder } from './RecordFolder';

interface Props {
  folders: Collection[];
  counts: Map<string, number>;
  selected: number;
  dragging: boolean;
  busy: boolean;
  onAdd: (folder: Collection, dropped: boolean) => void;
  onCreate: () => void;
  onClear: () => void;
}

export function Organizer({ folders, counts, selected, dragging, busy, onAdd, onCreate, onClear }: Props) {
  const [over, setOver] = useState('');
  const sheet = useRef<HTMLDialogElement>(null);
  const options = (
    <>
      <h2 className="mb-2 font-display text-2xl">collections</h2>
      <div className="max-h-[50dvh] space-y-1 overflow-y-auto">
        {folders.map((folder, index) => (
          <button key={folder.id} disabled={busy} aria-label={`add to ${folder.name}`}
            onClick={() => { sheet.current?.close(); onAdd(folder, false); }}
            onDragOver={e => {
              if (!dragging) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              setOver(folder.id);
            }}
            onDragLeave={() => setOver('')}
            onDrop={e => {
              e.preventDefault();
              setOver('');
              if (dragging) onAdd(folder, true);
            }}
            className={`folder-mini flex w-full items-center gap-2 rounded-xl p-2 text-left text-sm hover:bg-accent-soft [&>*]:pointer-events-none ${dragging && over === folder.id ? 'bg-accent-soft ring-1 ring-inset ring-accent' : ''}`}>
            <RecordFolder favorite={index === 0} />
            <span className="flex-1 truncate">{folder.name}</span>
            <span className="text-xs text-ink-faint">{counts.get(folder.id) ?? 0}</span>
          </button>
        ))}
      </div>
      <button className="mt-3 py-2 text-sm text-accent" disabled={busy} onClick={() => { sheet.current?.close(); onCreate(); }}>+ new collection</button>
    </>
  );
  return (
    <>
      <aside className="sticky top-24 hidden w-56 shrink-0 self-start rounded-2xl bg-panel-2 p-4 md:block">
        {options}
        <p className="mt-3 text-xs leading-5 text-ink-soft">
          {selected ? `${selected} selected · choose a folder` : 'drag records here or select songs and click a folder.'}
        </p>
        {selected > 0 && <button onClick={onClear} className="mt-2 text-xs text-accent">clear selection</button>}
      </aside>
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm shadow-[0_-3px_20px_#0001] md:hidden">
        <button onClick={onClear} disabled={!selected}>{selected ? `${selected} selected · clear` : 'select songs'}</button>
        <button className="pen-action px-3 py-2" disabled={busy} onClick={() => selected ? sheet.current?.showModal() : onCreate()}>
          {selected ? 'add to collection' : '+ new collection'}
        </button>
      </div>
      <dialog ref={sheet} aria-label="choose collection" className="fixed inset-auto bottom-0 m-0 w-full max-w-none rounded-t-3xl bg-white p-6 text-ink backdrop:bg-black/20">
        {options}
        <button className="float-right mt-3 py-2 text-sm" onClick={() => sheet.current?.close()}>cancel</button>
      </dialog>
    </>
  );
}
