import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { FretMark } from '../components/FretMark';

export function LandingPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to="/home" replace />;
  }

  async function handleGoogle() {
    setError(null);
    const result = await signInWithGoogle();
    if (result.error) setError("couldn't do that — " + result.error.toLowerCase());
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center">
      <div className="mb-3 text-accent">
        <FretMark size={76} />
      </div>
      <h1 className="font-display mb-2 text-6xl font-bold tracking-tight text-ink">don't fret</h1>
      <p className="mb-10 text-base italic text-accent">forgot how it goes? don't fret!</p>

      <div className="w-full max-w-xs">
        <button
          onClick={handleGoogle}
          className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-white bg-black py-3 text-sm text-white hover:bg-white/10"
        >
          <GoogleIcon />
          continue with google
        </button>
        {error && <p className="mt-3 text-xs text-info">{error}</p>}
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
