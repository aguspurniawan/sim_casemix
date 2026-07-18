/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Bell, ShieldAlert, ShieldCheck, LogOut, Clock, User, CheckCircle2, AlertTriangle } from 'lucide-react';
import { User as UserType } from '../types';

interface HeaderProps {
  user: UserType;
  onLogout: () => void;
  darkMode: boolean;
  setDarkMode: (val: boolean) => void;
}

export default function Header({ user, onLogout, darkMode, setDarkMode }: HeaderProps) {
  const [time, setTime] = useState(new Date());
  const [showNotifications, setShowNotifications] = useState(false);
  const [mfaSetupLoading, setMfaSetupLoading] = useState(false);
  const [mfaData, setMfaData] = useState<{ secret: string; qrUrl: string } | null>(null);

  // Notifications state
  const [notifications, setNotifications] = useState([
    { id: 1, text: 'Dispute BPJS Baru terdeteksi pada klaim Budi Santoso', type: 'warning', time: '10 menit yang lalu', read: false },
    { id: 2, text: 'Verifikasi klaim Rina Herawati berhasil disetujui oleh dr. Hendra', type: 'success', time: '1 jam yang lalu', read: false },
    { id: 3, text: 'Pending dibuat oleh Coder untuk pasien Haji Supardi (Laporan HD kurang)', type: 'info', time: '3 jam yang lalu', read: true }
  ]);

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, read: true })));
  };

  const handleMfaSetup = async () => {
    setMfaSetupLoading(true);
    try {
      const res = await fetch('/api/auth/2fa/setup', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setMfaData(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMfaSetupLoading(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900 border-b border-slate-800 text-white flex items-center justify-between px-6 py-4 shadow-md">
      {/* Brand title */}
      <div className="flex items-center gap-3">
        <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
        <div>
          <h1 className="text-sm font-bold tracking-tight uppercase">SIM Casemix RS Sebening Kasih</h1>
          <p className="text-[10px] text-slate-400">Pusat Integrasi Casemix, INA-CBG, & Bridging BPJS</p>
        </div>
      </div>

      {/* Clock and Interactive Stats */}
      <div className="hidden lg:flex items-center gap-6 text-xs text-slate-300">
        <div className="flex items-center gap-2 bg-slate-950/60 px-3 py-1.5 rounded-lg border border-slate-800">
          <Clock className="w-3.5 h-3.5 text-blue-400" />
          <span className="font-mono">{time.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} - {time.toLocaleTimeString('id-ID')}</span>
        </div>
      </div>

      {/* Settings, notifications, and profile action */}
      <div className="flex items-center gap-4">
        {/* Theme control indicator */}
        <button 
          onClick={() => setDarkMode(!darkMode)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          title="Toggle Visual Mode"
        >
          {darkMode ? '🌙 Dark' : '☀️ Light'}
        </button>

        {/* 2FA enrollment status */}
        <div className="hidden sm:flex items-center">
          {user.twoFactorEnabled || mfaData ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <ShieldCheck className="w-3 h-3" />
              2FA Aktif
            </span>
          ) : (
            <button
              onClick={handleMfaSetup}
              disabled={mfaSetupLoading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-medium bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 cursor-pointer transition-colors"
            >
              <ShieldAlert className="w-3 h-3 text-amber-500" />
              Aktifkan 2FA
            </button>
          )}
        </div>

        {/* Notifications Icon with dropdown */}
        <div className="relative">
          <button 
            onClick={() => {
              setShowNotifications(!showNotifications);
              if (!showNotifications) markAllAsRead();
            }}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 relative cursor-pointer"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-slate-900"></span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-slate-800 border border-slate-700 rounded-xl shadow-xl py-2 z-50 text-xs">
              <div className="px-4 py-2 border-b border-slate-700 font-semibold flex justify-between items-center text-slate-200">
                <span>Notifikasi</span>
                <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded-full">{unreadCount} baru</span>
              </div>
              <div className="max-h-60 overflow-y-auto">
                {notifications.map(n => (
                  <div key={n.id} className={`px-4 py-3 border-b border-slate-700/60 hover:bg-slate-700/40 transition-colors ${!n.read ? 'bg-slate-750' : ''}`}>
                    <div className="flex gap-2.5">
                      {n.type === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-slate-200 leading-normal">{n.text}</p>
                        <span className="text-[9px] text-slate-400 mt-1 block">{n.time}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User profile details & Logout */}
        <div className="flex items-center gap-3 border-l border-slate-800 pl-4">
          <div className="hidden md:block text-right">
            <p className="text-xs font-bold text-slate-200 leading-tight">{user.fullName}</p>
            <p className="text-[10px] text-blue-400 font-medium">{user.role}</p>
          </div>
          <div className="h-8 w-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <User className="w-4 h-4" />
          </div>
          <button 
            onClick={onLogout}
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg cursor-pointer transition-colors"
            title="Keluar dari SIM"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2FA Setup Dialog Modal */}
      {mfaData && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl w-full max-w-sm text-center shadow-2xl animate-in fade-in zoom-in-95">
            <ShieldCheck className="w-12 h-12 mx-auto text-emerald-400 mb-4" />
            <h3 className="text-lg font-bold text-white">Setup 2FA Sukses</h3>
            <p className="text-xs text-slate-300 mt-2 mb-4">Pindai QR Code di bawah menggunakan aplikasi Authenticator Anda (Google Authenticator) untuk merekam token.</p>
            
            <div className="bg-white p-3 rounded-xl inline-block mb-4">
              <img src={mfaData.qrUrl} alt="2FA QR Code" className="w-40 h-40" />
            </div>

            <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-700 text-xs text-slate-400 font-mono mb-6 flex justify-between items-center">
              <span>Secret:</span>
              <span className="text-teal-400 font-bold">{mfaData.secret}</span>
            </div>

            <button
              onClick={() => setMfaData(null)}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2 px-4 rounded-xl text-xs transition-all cursor-pointer"
            >
              Selesai & Aktifkan
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
