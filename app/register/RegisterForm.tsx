'use client';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../lib/auth-context';

const fields = [
  { key: 'name',    label: 'Full Name',       type: 'text',     placeholder: 'Shaheer Khalid',  autoComplete: 'name' },
  { key: 'email',   label: 'Email',           type: 'email',    placeholder: 'you@example.com', autoComplete: 'email' },
  { key: 'password',label: 'Password',        type: 'password', placeholder: '8+ characters',   autoComplete: 'new-password' },
  { key: 'confirm', label: 'Confirm Password',type: 'password', placeholder: 'Same as above',   autoComplete: 'new-password' },
] as const;

export default function RegisterForm() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const { register, isAuthenticated, loading } = useAuth();

  const [form, setForm]           = useState({ name:'', email:'', password:'', confirm:'' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]         = useState('');

  const returnTo = searchParams.get('returnTo') || '/';

  useEffect(() => {
    if (!loading && isAuthenticated) router.replace(decodeURIComponent(returnTo));
  }, [loading, isAuthenticated, returnTo, router]);

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.email.trim() || !form.password) return setError('Saare fields fill karen');
    if (form.password.length < 8) return setError('Password 8+ characters ka hona chahiye');
    if (form.password !== form.confirm) return setError('Passwords match nahi ho rahe');
    setSubmitting(true); setError('');
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      router.replace(decodeURIComponent(returnTo));
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;

  return (
    <div className="min-h-screen flex items-center justify-center p-5 bg-[#0A0E1A] relative">
      <div className="fixed inset-0 pointer-events-none" style={{
        backgroundImage:'linear-gradient(rgba(0,212,170,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,212,170,0.04) 1px,transparent 1px)',
        backgroundSize:'48px 48px'
      }}/>

      <div className="relative z-10 w-full max-w-sm rounded-2xl p-9 flex flex-col gap-4"
        style={{ background:'#141928', border:'1px solid rgba(255,255,255,0.08)' }}>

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
          <h1 className="text-2xl font-bold tracking-tight">Create account</h1>
          <p className="text-sm text-[#6B7591] mt-1">Start collaborating for free</p>
        </div>

        {error && (
          <div className="px-3.5 py-2.5 rounded-lg text-sm text-[#FF4757]"
            style={{ background:'rgba(255,71,87,0.1)', border:'1px solid rgba(255,71,87,0.3)' }}>
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3">
          {fields.map(({ key, label, type, placeholder, autoComplete }) => (
            <div key={key} className="flex flex-col gap-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-[#6B7591]">{label}</label>
              <input
                className="input-field"
                type={type}
                placeholder={placeholder}
                value={form[key]}
                autoComplete={autoComplete}
                onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                disabled={submitting}
              />
            </div>
          ))}
        </div>

        <button className="btn-primary w-full justify-center py-3 mt-1" onClick={handleSubmit} disabled={submitting}>
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="w-3.5 h-3.5 border-2 border-black/20 border-t-black/60 rounded-full animate-spin"/>
              Creating account...
            </span>
          ) : 'Create Account'}
        </button>

        <p className="text-center text-sm text-[#3D4460]">
          Pehle se account hai?{' '}
          <a href={`/login${searchParams.get('returnTo') ? `?returnTo=${searchParams.get('returnTo')}` : ''}`}
            className="text-[#00D4AA] hover:underline">Sign in</a>
        </p>
      </div>
    </div>
  );
}