import { Lock, Store } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';

const inputCls =
  'w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-800 placeholder-stone-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition';

export default function AuthScreen({
  onSignedIn,
}: {
  onSignedIn: () => void;
}) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function switchMode(next: 'signin' | 'signup') {
    setMode(next);
    setError('');
    setNotice('');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');

    if (mode === 'signin') {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) {
        setError(err.message);
        setBusy(false);
        return;
      }
      onSignedIn();
      return;
    }

    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { business_name: businessName.trim() },
      },
    });
    if (err) {
      setError(err.message);
      setBusy(false);
      return;
    }
    if (data.session && data.user) {
      // Persist in case the project ignores signup metadata payloads.
      await supabase.auth.updateUser({
        data: { business_name: businessName.trim() },
      });
      onSignedIn();
      return;
    }
    setNotice('Account created. You can sign in now.');
    setMode('signin');
    setBusy(false);
  }

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-6">
          <span className="inline-flex w-14 h-14 rounded-2xl bg-emerald-600 text-white items-center justify-center shadow-lg shadow-emerald-600/25">
            <Store className="w-7 h-7" />
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-stone-900">My Store POS</h1>
          <p className="mt-1 text-sm text-stone-500">
            {mode === 'signin' ? 'Sign in to manage your inventory and sales' : 'Create your account to get started'}
          </p>
        </div>

        <form
          onSubmit={submit}
          className="bg-white rounded-2xl shadow-xl shadow-stone-900/5 border border-stone-200 p-6 space-y-4"
        >
          {mode === 'signup' && (
            <label className="block">
              <span className="block text-xs font-medium text-stone-600 mb-1.5">Business Name</span>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Sharma General Store"
                className={inputCls}
              />
            </label>
          )}
          <label className="block">
            <span className="block text-xs font-medium text-stone-600 mb-1.5">Email</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="block text-xs font-medium text-stone-600 mb-1.5">Password</span>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className={inputCls}
            />
          </label>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-100 px-3 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2.5 text-xs text-emerald-700">
              {notice}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Sign Up'}
          </button>

          <p className="text-center text-xs text-stone-500">
            {mode === 'signin' ? (
              <>
                New here?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-emerald-700 hover:text-emerald-600"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-semibold text-emerald-700 hover:text-emerald-600"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}
