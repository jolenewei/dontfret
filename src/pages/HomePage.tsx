import { useAuth } from '../lib/auth';

export function HomePage() {
  const { user, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="flex items-center justify-between border-b border-line px-6 py-4">
        <div className="text-sm font-bold tracking-wide">
          <span className="text-accent">▚</span> don't fret
        </div>
        <div className="flex items-center gap-3 text-xs text-ink-faint">
          <span>{user?.email}</span>
          <button onClick={() => signOut()} className="rounded-full border border-line px-3 py-1 hover:text-ink">
            sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-16 text-center">
        <p className="mb-2 text-lg text-ink">no songs yet.</p>
        <p className="mb-6 text-sm text-ink-faint">add your first one and start building your repertoire.</p>
        <button className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">add song</button>
      </main>
    </div>
  );
}
