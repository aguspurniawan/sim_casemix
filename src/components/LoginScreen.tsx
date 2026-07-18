/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldCheck, LogIn, Key, Loader2, AlertCircle } from 'lucide-react';
import { User } from '../types';

interface LoginScreenProps {
  onLoginSuccess: (user: User) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  
  // 2FA variables
  const [require2FA, setRequire2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [tempUsername, setTempUsername] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Terjadi kesalahan login.');
      }

      if (data.require2FA) {
        setRequire2FA(true);
        setTempUsername(data.username);
        setLoading(false);
      } else {
        onLoginSuccess(data.user);
      }
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: tempUsername, code: twoFactorCode })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Kode 2FA salah.');
      }

      onLoginSuccess(data.user);
    } catch (err: any) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div id="login_screen" className="min-h-screen flex items-center justify-center bg-slate-900 text-white relative overflow-hidden px-4">
      {/* Background gradients */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl translate-x-1/2 translate-y-1/2"></div>

      <div className="w-full max-w-md bg-slate-800/80 backdrop-blur-md p-8 rounded-2xl border border-slate-700/60 shadow-2xl relative z-10">
        <div className="text-center mb-8">
          <div className="inline-flex p-3 bg-blue-500/10 text-blue-400 rounded-2xl mb-4 border border-blue-500/20">
            <ShieldCheck className="w-10 h-10" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">SIM CASEMIX INTERNAL</h1>
          <p className="text-slate-400 text-xs mt-1">RUMAH SAKIT SEBENING KASIH</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 text-rose-300 rounded-xl text-xs flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {!require2FA ? (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Masukkan username"
                className="w-full bg-slate-950/60 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-white placeholder-slate-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950/60 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-blue-500 text-white placeholder-slate-500 transition-colors"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-500 hover:to-teal-400 text-white py-3 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-500/20 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Masuk ke Portal
                  </>
                )}
              </button>
            </div>

            <div className="text-center text-xs text-slate-500 mt-6 pt-4 border-t border-slate-700/40">
              Uji Coba Cepat: Gunakan username <span className="text-blue-400 font-mono font-bold">admin</span> / password <span className="text-blue-400 font-mono font-bold">admin123</span>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerify2FA} className="space-y-6">
            <div className="text-center p-4 bg-slate-900/60 rounded-xl border border-slate-700 mb-2">
              <Key className="w-8 h-8 mx-auto text-teal-400 mb-2" />
              <p className="text-xs text-slate-300">Autentikasi Dua Faktor Aktif</p>
              <p className="text-[10px] text-slate-500 mt-1">Masukkan kode 6 digit dari aplikasi authenticator Anda (Google Authenticator / MS Authenticator).</p>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2 text-center">Kode Verifikasi 2FA</label>
              <input
                type="text"
                maxLength={6}
                required
                autoFocus
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Contoh: 123456"
                className="w-full text-center tracking-[0.5em] font-mono font-bold bg-slate-950/60 border border-slate-700 rounded-xl px-4 py-3 text-xl focus:outline-none focus:border-teal-500 text-teal-300 placeholder-slate-600 transition-colors"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setRequire2FA(false)}
                className="w-1/2 border border-slate-700 text-slate-300 hover:bg-slate-700/40 py-3 rounded-xl text-xs font-semibold transition-all"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading || twoFactorCode.length !== 6}
                className="w-1/2 bg-teal-600 hover:bg-teal-500 text-white py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Verifikasi'}
              </button>
            </div>

            <p className="text-center text-[10px] text-slate-500">
              Demo: Masukkan kode angka 6 digit bebas apa saja (contoh: <span className="font-mono text-teal-400 font-bold">123456</span>)
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
