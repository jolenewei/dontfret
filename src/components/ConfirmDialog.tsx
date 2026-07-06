interface Props {
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

// A styled stand-in for window.confirm() — native confirm dialogs can't
// be restyled or kept lowercase, which breaks the app's tone everywhere
// else (spec §3).
export function ConfirmDialog({ message, confirmLabel = 'delete', onConfirm, onCancel }: Props) {
  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/60" onClick={onCancel} />
      <div className="fixed left-1/2 top-1/2 z-50 w-[min(90vw,360px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-panel p-5">
        <p className="mb-4 text-sm text-ink">{message}</p>
        <div className="flex justify-end gap-2 text-xs">
          <button onClick={onCancel} className="rounded-full border border-line px-3 py-1.5 text-ink-soft hover:text-ink">
            cancel
          </button>
          <button onClick={onConfirm} className="rounded-full bg-danger px-3 py-1.5 font-medium text-white">
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );
}
