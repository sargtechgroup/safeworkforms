import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { ShieldAlert, Lock, Mail, ArrowRight, ShieldCheck, CheckCircle2, UserPlus, ArrowLeft } from 'lucide-react';

export default function Login() {
  const { login, registerProfile } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [error, setError] = useState('');
  const [noProfilePrompt, setNoProfilePrompt] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [regForm, setRegForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    jobTitle: '',
    emergencyContactName: '',
    emergencyContactPhone: ''
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNoProfilePrompt(false);
    setSubmitting(true);
    try {
      await login(email, password, mfaCode);
    } catch (err) {
      setError(err.message);
      if (err.mfaRequired) {
        setMfaRequired(true);
      }
      if (err.code === 'NO_PROFILE') {
        setNoProfilePrompt(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerProfile({
        ...regForm,
        email,
        password
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (userEmail, userPass) => {
    setEmail(userEmail);
    setPassword(userPass);
    setError('');
    setNoProfilePrompt(false);
    setSubmitting(true);
    try {
      await login(userEmail, userPass);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-10 sm:px-6 lg:px-8 bg-slate-50">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center px-4">
        <div className="inline-flex p-2.5 bg-amber-500 rounded-xl text-slate-950 shadow-sm mb-3">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Safety<span className="text-amber-600">Docs</span> Portal
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Field Safety Compliance, Division Scoping &amp; Digital Signatures
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white border border-slate-200 py-7 px-6 sm:px-8 shadow-sm rounded-xl space-y-5">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs space-y-2">
              <div className="flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span className="font-semibold">{error}</span>
              </div>
              {noProfilePrompt && mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setNoProfilePrompt(false);
                  }}
                  className="w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-md text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Worker Profile for {email}</span>
                </button>
              )}
            </div>
          )}

          {mode === 'login' ? (
            <>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com"
                      required
                      className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400 pointer-events-none" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 text-sm"
                    />
                  </div>
                </div>

                {mfaRequired && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5">
                    <label className="block text-xs font-bold text-amber-900 uppercase tracking-wider">
                      Authenticator 6-Digit MFA Code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      autoFocus
                      required
                      className="w-full px-3.5 py-2 bg-white border border-amber-300 rounded-lg text-slate-900 font-mono text-center text-base tracking-widest focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg shadow-xs transition active:scale-[0.99] disabled:opacity-50 text-sm cursor-pointer"
                >
                  <span>{submitting ? 'Authenticating...' : 'Sign In'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setNoProfilePrompt(false);
                  }}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  Don&apos;t have a profile yet? Create Worker Profile
                </button>
              </div>

              {/* Quick Demo Logins */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs text-slate-500 text-center font-medium">Quick 1-Click Sign-In</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('admin@safetydocs.com', 'admin123')}
                    className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-amber-800 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                    <span>Admin Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickLogin('tech@safetydocs.com', 'tech123')}
                    className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-emerald-800 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Tech Login</span>
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  <span>Create Worker Profile</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={regForm.firstName}
                    onChange={(e) => setRegForm({ ...regForm, firstName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={regForm.lastName}
                    onChange={(e) => setRegForm({ ...regForm, lastName: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Job Title / Trade</label>
                  <input
                    type="text"
                    value={regForm.jobTitle}
                    onChange={(e) => setRegForm({ ...regForm, jobTitle: e.target.value })}
                    placeholder="e.g. Operator, Welder"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={regForm.phone}
                    onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                    placeholder="(555) 123-4567"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Emergency Contact</label>
                  <input
                    type="text"
                    value={regForm.emergencyContactName}
                    onChange={(e) => setRegForm({ ...regForm, emergencyContactName: e.target.value })}
                    placeholder="Contact name"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">Emergency Phone</label>
                  <input
                    type="tel"
                    value={regForm.emergencyContactPhone}
                    onChange={(e) => setRegForm({ ...regForm, emergencyContactPhone: e.target.value })}
                    placeholder="Phone #"
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer pt-1">
                <input type="checkbox" required className="mt-0.5 rounded border-slate-300 text-amber-600" />
                <span>
                  I acknowledge and agree to the{' '}
                  <Link to="/privacy" className="text-blue-600 hover:underline font-semibold">
                    Privacy Policy
                  </Link>
                  ,{' '}
                  <Link to="/terms" className="text-blue-600 hover:underline font-semibold">
                    Terms &amp; Electronic Signature Disclosure
                  </Link>
                  , and{' '}
                  <Link to="/legal#acceptable-use" className="text-blue-600 hover:underline font-semibold">
                    Acceptable Use Policy
                  </Link>
                  .
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer shadow-xs disabled:opacity-50"
              >
                {submitting ? 'Creating Profile...' : 'Create Profile & Sign In'}
              </button>
            </form>
          )}
        </div>

        {/* Enterprise Legal & Privacy Footer */}
        <div className="mt-5 text-center text-[11px] text-slate-500 space-y-1">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <Link to="/privacy" className="hover:text-slate-800 hover:underline font-medium">
              Privacy Policy
            </Link>
            <span>&bull;</span>
            <Link to="/security-policy" className="hover:text-slate-800 hover:underline font-medium">
              Information Security Policy
            </Link>
            <span>&bull;</span>
            <Link to="/terms" className="hover:text-slate-800 hover:underline font-medium">
              Terms &amp; E-Signature
            </Link>
            <span>&bull;</span>
            <Link to="/legal" className="hover:text-slate-800 hover:underline font-medium">
              All Policies &amp; DPA
            </Link>
          </div>
          <p className="text-[10px] text-slate-400">
            PIPEDA / Alberta &amp; BC PIPA Aligned &bull; SOC 2 Security Controls
          </p>
          <p className="text-[10px] text-slate-400">
            &copy; {new Date().getFullYear()} Sarg Tech Group &mdash; SafetyDocs Enterprise. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
