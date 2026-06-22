'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../lib/auth-context';

export default function LoginForm() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, loading } = useAuth();

  const [form, setForm]           = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');
  const [showPass, setShowPass]   = useState(false);

  const returnTo = searchParams.get('returnTo') || '/';

  useEffect(() => {
    if (!loading && isAuthenticated) router.replace(decodeURIComponent(returnTo));
  }, [loading, isAuthenticated, returnTo, router]);

  const handleSubmit = async () => {
    if (!form.email.trim() || !form.password) return setError('Email aur password required hain');
    setSubmitting(true); setError('');
    try {
      await login(form.email.trim(), form.password);
      router.replace(decodeURIComponent(returnTo));
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[#0A0E1A] relative">
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage: 'linear-gradient(rgba(0,212,170,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,170,0.04) 1px,transparent 1px)',
        backgroundSize: '48px 48px'
      }} />

      <div className="relative z-10 w-full max-w-sm rounded-2xl p-9 flex flex-col gap-4"
        style={{ background: '#141928', border: '1px solid rgba(255,255,255,0.08)' }}>

        <a href="/" className="flex items-center gap-1.5 text-xs text-[#3D4460] hover:text-[#6B7591] transition-colors w-fit">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M9 2L4 7l5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          Back
        </a>

        <div className="flex items-center gap-2.5 mt-1">
          <svg width="32" height="32" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="8" fill="rgba(0,212,170,0.15)" stroke="rgba(0,212,170,0.4)" strokeWidth="1"/>
            <path d="M7 10h8M7 14h6M7 18h4" stroke="#00D4AA" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="20" cy="10" r="3" fill="#00D4AA"/>
          </svg>
          <span className="font-bold text-base">NexMeet</span>
        </div>

        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome back</h1>
          <p className="text-sm text-[#6B7591] mt-1">Sign in to continue</p>
        </div>

        {searchParams.get('returnTo') && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm text-[#00D4AA]"
            style={{ background: 'rgba(0,212,170,0.1)', border: '1px solid rgba(0,212,170,0.2)' }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.2"/>
              <path d="M7 5v3M7 9.5v.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
            </svg>
            Room join karne ke liye sign in karna hoga
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm text-[#FF4757]"
            style={{ background: 'rgba(255,71,87,0.1)', border: '1px solid rgba(255,71,87,0.3)' }}>
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-[#6B7591]">Email</label>
            <input className="input-field" type="email" placeholder="you@example.com"
              value={form.email} autoComplete="email"
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()} disabled={submitting} />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium uppercase tracking-wider text-[#6B7591]">Password</label>
            <div className="relative">
              <input className="input-field pr-10" type={showPass ? 'text' : 'password'} placeholder="••••••••"
                value={form.password} autoComplete="current-password"
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()} disabled={submitting} />
              <button type="button" onClick={() => setShowPass(p => !p)} tabIndex={-1}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#3D4460] hover:text-[#6B7591] transition-colors">
                {showPass
                  ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 2l12 12M6.5 6.5A2 2 0 0 0 9.5 9.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/><path d="M4 4.5C2.8 5.5 2 7 2 7s2.4 5 6 5c1 0 2-.3 2.8-.8M12 11.5C13.2 10.5 14 9 14 9S11.6 4 8 4c-.7 0-1.4.1-2 .4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>
                  : <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M2 8S4.4 3 8 3s6 5 6 5-2.4 5-6 5-6-5-6-5Z" stroke="currentColor" strokeWidth="1.3"/><circle cx="8" cy="8" r="2" stroke="currentColor" strokeWidth="1.3"/></svg>
                }
              </button>
            </div>
          </div>
        </div>

        <button className="btn-primary w-full justify-center py-3 mt-1" onClick={handleSubmit} disabled={submitting}>
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 border-2 border-black/20 border-t-black/60 rounded-full animate-spin" />
              Signing in...
            </span>
          ) : 'Sign In'}
        </button>

        <p className="text-center text-sm text-[#3D4460]">
          Account nahi hai?{' '}
          <a href={`/register${searchParams.get('returnTo') ? `?returnTo=${searchParams.get('returnTo')}` : ''}`}
            className="text-[#00D4AA] hover:underline">Sign up</a>
        </p>
      </div>
    </div>
  );
}