import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { FretMark } from '../components/FretMark';

type ActiveForm = 'none' | 'signin' | 'signup';

export function LandingPage() {
  const { user, loading, signIn, signUp, signInWithGoogle } = useAuth();
  const [activeForm, setActiveForm] = useState<ActiveForm>('none');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/home" replace />;
  }

  function friendlyError(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('invalid login')) return "that email or password doesn't look right.";
    if (lower.includes('already registered')) return 'that email already has an account — try logging in instead.';
    if (lower.includes('password')) return lower;
    return "couldn't do that — " + lower;
  }

  function openForm(form: 'signin' | 'signup') {
    setError(null);
    setInfo(null);
    setEmail('');
    setPassword('');
    setActiveForm(form);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);

    const result = activeForm === 'signin' ? await signIn(email, password) : await signUp(email, password);

    if (result.error) {
      setError(friendlyError(result.error));
    } else if (activeForm === 'signup') {
      setInfo('check your email to confirm your account, then log in.');
    }
    setSubmitting(false);
  }

  async function handleGoogle() {
    setError(null);
    const result = await signInWithGoogle();
    if (result.error) setError(friendlyError(result.error));
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center">
      <div className="mb-3 text-accent">
        <FretMark size={76} />
      </div>
      <h1 className="font-display mb-2 text-6xl font-bold tracking-tight text-ink">don't fret</h1>
      <p className="mb-10 text-base italic text-accent">forgot how it goes? don't fret!</p>

      <div className="w-full max-w-xs">
        {activeForm === 'none' ? (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => openForm('signin')}
              className="w-full rounded-full bg-accent py-3 text-sm font-semibold text-white hover:opacity-90"
            >
              log in
            </button>
            <button
              onClick={() => openForm('signup')}
              className="w-full rounded-full border-2 border-white bg-black py-3 text-sm font-semibold text-white hover:bg-white/10"
            >
              sign up
            </button>

            <div className="my-1 flex items-center gap-3 text-xs text-ink-faint">
              <div className="h-px flex-1 bg-line" />
              or
              <div className="h-px flex-1 bg-line" />
            </div>

            <button
              onClick={handleGoogle}
              className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-white bg-black py-3 text-sm text-white hover:bg-white/10"
            >
              <GoogleIcon />
              continue with google
            </button>
            {error && <p className="text-xs text-info">{error}</p>}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="text-left">
            <button
              type="button"
              onClick={() => setActiveForm('none')}
              className="mb-4 text-xs text-ink-faint hover:text-ink"
            >
              ← back
            </button>

            <input
              type="email"
              required
              autoFocus
              placeholder="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mb-3 w-full rounded-full border-2 border-white bg-black px-4 py-3 text-sm text-white outline-none placeholder-white/40 focus:border-accent"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mb-4 w-full rounded-full border-2 border-white bg-black px-4 py-3 text-sm text-white outline-none placeholder-white/40 focus:border-accent"
            />

            {error && <p className="mb-3 text-xs text-info">{error}</p>}
            {info && <p className="mb-3 text-xs text-good">{info}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-accent py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'one sec…' : activeForm === 'signin' ? 'log in' : 'create account'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 8 3l6-6C34.6 5.1 29.6 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21 21-9.4 21-21c0-1.2-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 15.9 18.9 13 24 13c3.1 0 5.8 1.1 8 3l6-6C34.6 6.1 29.6 4 24 4c-7.6 0-14.2 4.3-17.7 10.7z" />
      <path fill="#4CAF50" d="M24 44c5.5 0 10.4-1.9 14.3-5.1l-6.6-5.4C29.6 35.4 26.9 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.6 5.1C9.7 39.6 16.3 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.6 5.4C41.4 36.2 44 30.6 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
  );
}
