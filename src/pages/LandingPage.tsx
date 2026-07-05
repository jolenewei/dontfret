import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export function LandingPage() {
  const { user, loading, signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/home" replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    const result = mode === 'signin' ? await signIn(email, password) : await signUp(email, password);

    if (result.error) {
      setError(friendlyError(result.error));
    } else if (mode === 'signup') {
      setInfo('check your email to confirm your account, then sign in.');
    }
    setSubmitting(false);
  }

  function friendlyError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('invalid login')) return "that email or password doesn't look right.";
    if (lower.includes('already registered')) return 'that email already has an account — try signing in instead.';
    if (lower.includes('password')) return lower;
    return "couldn't do that — " + lower;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center">
      <div className="mb-1 text-xl font-bold tracking-wide text-ink">
        <span className="text-accent">▚</span> don't fret
      </div>
      <p className="mb-10 text-base italic text-accent">forgot how it goes? don't fret!</p>

      <form onSubmit={handleSubmit} className="w-full max-w-xs">
        <div className="mb-4 flex justify-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`rounded-full px-3 py-1 ${mode === 'signin' ? 'bg-accent text-white' : 'text-ink-soft'}`}
          >
            sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`rounded-full px-3 py-1 ${mode === 'signup' ? 'bg-accent text-white' : 'text-ink-soft'}`}
          >
            sign up
          </button>
        </div>

        <input
          type="email"
          required
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-3 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink placeholder-ink-faint outline-none focus:border-accent-dim"
        />
        <input
          type="password"
          required
          minLength={6}
          placeholder="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-4 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink placeholder-ink-faint outline-none focus:border-accent-dim"
        />

        {error && <p className="mb-3 text-xs text-warn">{error}</p>}
        {info && <p className="mb-3 text-xs text-good">{info}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-accent py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {submitting ? 'one sec…' : mode === 'signin' ? 'sign in' : 'create account'}
        </button>
      </form>
    </div>
  );
}
