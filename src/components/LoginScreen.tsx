import { useState } from 'react';
import { CLINIC_INFO } from '../data/clinicData';
import { ClinicImage } from './ClinicImage';
import { isNativePlatform } from '../utils/notifications';

interface LoginScreenProps {
  onLogin: (username: string) => void;
  onContinueAsGuest: () => void;
}

export function LoginScreen({ onLogin, onContinueAsGuest }: LoginScreenProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const u = username.trim();
    const p = password.trim();

    if (!u || !p) {
      setError('Please enter both username and password.');
      return;
    }

    if (isSignUp) {
      if (!confirmPassword) {
        setError('Please confirm your password.');
        return;
      }
      if (p.length < 6) {
        setError('Password must be at least 6 characters long.');
        return;
      }
      if (p !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      // Try server API first
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
      try {
        const res = await fetch(`${apiBase}/api/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.success) {
            setSuccess('Account created successfully! Logging you in...');
            window.setTimeout(() => onLogin(u), 1000);
            return;
          }
          if (res.status === 409) {
            setError(data.error || 'Username already exists. Please login.');
            return;
          }
        }
      } catch {}

      // Fallback to local storage registration
      try {
        const existing = window.localStorage.getItem(`ss_pwd_${u}`);
        if (existing) {
          setError('Username already exists. Please login.');
          return;
        }
        window.localStorage.setItem(`ss_pwd_${u}`, p);
        setSuccess('Account created successfully! Logging you in...');
        window.setTimeout(() => onLogin(u), 1000);
      } catch {
        setError('Signup failed. Please try again.');
      }
    } else {
      // Try server API first
      const apiBase = (import.meta.env.VITE_API_BASE_URL as string) || (isNativePlatform() ? 'https://ss-clinic-care.onrender.com' : '');
      try {
        const res = await fetch(`${apiBase}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: u, password: p }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = await res.json();
          if (res.ok && data.success) {
            onLogin(u);
            return;
          }
          if (res.status === 401) {
            setError(data.error || 'Account not found or incorrect password. Please sign up first.');
            return;
          }
        }
      } catch {}

      // Fallback to local storage authentication
      try {
        const savedPwd = window.localStorage.getItem(`ss_pwd_${u}`);
        if (!savedPwd) {
          setError('Account not found. Please sign up first.');
          return;
        }
        if (savedPwd !== p) {
          setError('Incorrect password. Please try again.');
          return;
        }
        onLogin(u);
      } catch {
        setError('Login failed. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-surface-container-low flex items-center justify-center p-page-margin">
      <div className="w-full max-w-[440px] bg-surface-container-lowest rounded-2xl shadow-lg border border-outline-variant/40 p-8 flex flex-col gap-6">
        <header className="flex flex-col items-center text-center gap-3">
          <ClinicImage
            src={CLINIC_INFO.logoUrl}
            alt="SS Clinic Logo"
            fallbackIcon="local_hospital"
            className="w-16 h-16 rounded-full object-cover border-2 border-primary/30 shadow-sm"
          />
          <div>
            <h1 className="font-headline text-headline-md text-primary">{CLINIC_INFO.appName}</h1>
            <p className="font-body text-body-md text-on-surface-variant mt-0.5">{CLINIC_INFO.tagline}</p>
          </div>
        </header>

        {/* Tab Switcher: Login vs Sign Up */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(false);
              setError('');
              setSuccess('');
            }}
            className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center transition-colors ${
              !isSignUp ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(true);
              setError('');
              setSuccess('');
            }}
            className={`min-h-[44px] rounded-lg font-label text-label-md inline-flex items-center justify-center transition-colors ${
              isSignUp ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g. ramesh_verma"
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-4 py-2 font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="••••••••"
              className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-4 py-2 font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
            />
          </label>

          {isSignUp && (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Confirm Password</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="••••••••"
                className="min-h-[48px] w-full rounded-md bg-surface-container-lowest border border-outline-variant px-4 py-2 font-body text-body-lg text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none"
              />
            </label>
          )}

          {error && (
            <p role="alert" className="font-body text-body-md text-error">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="font-label text-label-md text-secondary">
              {success}
            </p>
          )}

          <button
            type="submit"
            className="min-h-[52px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors shadow-sm"
          >
            {isSignUp ? 'Create Account & Login' : 'Login to Account'}
          </button>
        </form>

        <div className="pt-2 border-t border-outline-variant/40 flex flex-col gap-3">
          <button
            type="button"
            onClick={onContinueAsGuest}
            className="w-full min-h-[46px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
          >
            Continue without Login (Guest Mode)
          </button>
        </div>
      </div>
    </div>
  );
}
