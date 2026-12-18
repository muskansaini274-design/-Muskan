import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { SeoHead } from '../components/SeoHead';

export function LoginPage() {
  const { navigate, loginWithGoogle, loginWithEmail, showToast } = useStore();
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const user = await loginWithEmail(email, password);
      showToast(`Welcome back, ${user.name}.`);
      navigate(user.role === 'admin' ? '/admin' : '/account');
    } catch (err: any) {
      showToast(err.message || 'Sign in failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      const user = await loginWithGoogle();
      showToast(`Signed in as ${user.name}.`);
      navigate(user.role === 'admin' ? '/admin' : '/account');
    } catch (err: any) {
      showToast(err.message || 'Google sign-in cancelled or failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      showToast(res.message);
      setMode('reset');
    } catch (err: any) {
      showToast(err.message || 'Unable to process request.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, newPassword }),
      });
      showToast(res.message);
      setMode('login');
    } catch (err: any) {
      showToast(err.message || 'Unable to reset password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
      <SeoHead
        title="Sign In | Vibe & Fit by Smridhi Fashions"
        description="Sign in to view your orders, saved addresses, and denim wishlist."
      />

      <div className="p-8 border border-neutral-200 rounded-xl bg-white shadow-sm">
        <h1 className="font-display text-2xl font-bold text-[#171717]">
          {mode === 'login'
            ? 'Sign In'
            : mode === 'forgot'
              ? 'Forgot Password'
              : 'Reset Password'}
        </h1>
        <p className="text-sm text-neutral-600 mt-1">
          Access your Vibe &amp; Fit orders, saved addresses, and wishlist.
        </p>

        {mode === 'login' && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="mt-6 w-full py-2.5 px-4 border border-neutral-300 rounded-md text-sm font-medium text-[#171717] hover:bg-[#F4F4F4] transition-colors flex items-center justify-center gap-2"
            >
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-neutral-400">
              <div className="flex-1 h-px bg-neutral-200" />
              <span>or use email</span>
              <div className="flex-1 h-px bg-neutral-200" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-neutral-700">Password</label>
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="text-xs text-[#243B5A] hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors"
              >
                {busy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <p className="mt-6 text-xs text-center text-neutral-600">
              New to Smridhi Fashions?{' '}
              <button
                type="button"
                onClick={() => navigate('/register')}
                className="font-semibold text-[#171717] underline"
              >
                Create an account
              </button>
            </p>
          </>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Account Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-md"
            >
              Send Reset Instructions
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-xs text-neutral-600 underline"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Reset Token</label>
              <input
                type="text"
                required
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                New Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-md"
            >
              Update Password
            </button>
            <button
              type="button"
              onClick={() => setMode('login')}
              className="w-full text-xs text-neutral-600 underline"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { navigate, registerWithEmail, loginWithGoogle, showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await registerWithEmail({ name, email, password, phone });
      showToast('Account created. Welcome to Vibe & Fit!');
      navigate('/account');
    } catch (err: any) {
      showToast(err.message || 'Unable to register.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await loginWithGoogle();
      navigate('/account');
    } catch (err: any) {
      showToast(err.message || 'Google sign-in failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
      <SeoHead
        title="Create Account | Vibe & Fit by Smridhi Fashions"
        description="Register for faster checkout, saved Indian addresses, and order tracking."
      />

      <div className="p-8 border border-neutral-200 rounded-xl bg-white shadow-sm">
        <h1 className="font-display text-2xl font-bold text-[#171717]">Create Account</h1>
        <p className="text-sm text-neutral-600 mt-1">
          Save your measurements, addresses, and track your denim orders.
        </p>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogle}
          className="mt-6 w-full py-2.5 px-4 border border-neutral-300 rounded-md text-sm font-medium text-[#171717] hover:bg-[#F4F4F4] transition-colors"
        >
          Sign up with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-neutral-400">
          <div className="flex-1 h-px bg-neutral-200" />
          <span>or register with email</span>
          <div className="flex-1 h-px bg-neutral-200" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Mobile Number (Optional)
            </label>
            <input
              type="tel"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
              className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A]"
          >
            {busy ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-xs text-center text-neutral-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-semibold text-[#171717] underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
