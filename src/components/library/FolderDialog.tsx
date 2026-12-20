import { useLayoutEffect, useRef, useState } from 'react';
import type { Collection } from '../../types';
import { RecordFolder } from './RecordFolder';

interface Props {
  folders: Collection[];
  editing?: Collection;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}

export function FolderDialog({ folders, editing, onSave, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(editing?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const duplicate = folders.some(f => f.id !== editing?.id && f.name.trim().toLowerCase() === name.trim().toLowerCase());

  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    el.querySelector('input')?.select();
    return () => el.close();
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving || duplicate || !name.trim()) return;
    setSaving(true);
    try {
      await onSave(name.trim());
      onClose();
    } catch {
      setError('couldn’t save this collection. try again.');
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} onCancel={e => { e.preventDefault(); if (!saving) onClose(); }}
      aria-label="collection name" className="m-auto w-80 max-w-[92vw] rounded-2xl bg-white p-6 text-ink shadow-xl backdrop:bg-black/15">
      <form onSubmit={submit}>
        <div className="folder-mini mb-4 flex items-center gap-3">
          <RecordFolder />
          <h2 className="font-display text-2xl">{editing ? 'rename collection' : 'new collection'}</h2>
        </div>
        <input aria-label="collection name" placeholder="collection name" value={name} maxLength={80}
          onChange={e => setName(e.target.value)} className="w-full rounded-xl bg-panel-2 px-3 py-2" />
        {(duplicate || error) && <p role="alert" className="mt-2 text-xs text-danger">{duplicate ? 'that collection already exists.' : error}</p>}
        <div className="mt-5 flex justify-end gap-5 text-sm">
          <button type="button" onClick={onClose} disabled={saving}>cancel</button>
          <button className="pen-action px-4 py-2 disabled:opacity-40" disabled={saving || !name.trim() || duplicate}>{editing ? 'save' : 'create'}</button>
        </div>
      </form>
    </dialog>
  );
}
