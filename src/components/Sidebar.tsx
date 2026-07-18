/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { 
  LayoutDashboard, Database, UserPlus, Stethoscope, Bed, Activity, Scissors, 
  Dna, FlaskConical, Radio, Pill, FileText, Binary, GitCommit, ShieldCheck, 
  HelpCircle, RefreshCw, Send, AlertOctagon, TrendingUp, DollarSign, Download, 
  BarChart3, History, Settings, Users, Server
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  subFilter: string;
  setSubFilter: (filter: string) => void;
}

export default function Sidebar({ activeTab, setActiveTab, subFilter, setSubFilter }: SidebarProps) {
  // Navigation mapping to 8 structural tabs and their sub-filters
  const categories = [
    {
      title: 'Dashboard & Master',
      items: [
        { id: 'dashboard', label: 'Dashboard Casemix', icon: LayoutDashboard },
        { id: 'master', label: 'Master Data', icon: Database },
      ]
    },
    {
      title: 'Pelayanan Pasien',
      items: [
        { id: 'registrasi', sub: 'All', label: 'Registrasi Pasien', icon: UserPlus },
        { id: 'registrasi', sub: 'Rawat Jalan', label: 'Rawat Jalan', icon: Stethoscope },
        { id: 'registrasi', sub: 'Rawat Inap', label: 'Rawat Inap', icon: Bed },
        { id: 'registrasi', sub: 'IGD', label: 'Gawat Darurat (IGD)', icon: Activity },
        { id: 'registrasi', sub: 'ICU', label: 'Ruang ICU', icon: GitCommit },
        { id: 'registrasi', sub: 'Operasi', label: 'Kamar Operasi', icon: Scissors },
      ]
    },
    {
      title: 'Rekam Medis & Penunjang',
      items: [
        { id: 'rekammedis', sub: 'EMR', label: 'Rekam Medis (EMR)', icon: FileText },
        { id: 'rekammedis', sub: 'Laboratorium', label: 'Laboratorium', icon: FlaskConical },
        { id: 'rekammedis', sub: 'Radiologi', label: 'Radiologi', icon: Radio },
        { id: 'rekammedis', sub: 'Farmasi', label: 'Farmasi & Obat', icon: Pill },
      ]
    },
    {
      title: 'Casemix & Coding',
      items: [
        { id: 'coding', label: 'Coding ICD-10 & 9', icon: Binary },
        { id: 'coding', sub: 'Grouper', label: 'Grouper INA-CBG', icon: Dna },
        { id: 'verifikasi', label: 'Verifikasi Internal', icon: ShieldCheck },
      ]
    },
    {
      title: 'Manajemen Klaim BPJS',
      items: [
        { id: 'klaim', sub: 'Pending', label: 'Pending Klaim', icon: HelpCircle },
        { id: 'klaim', sub: 'Dispute', label: 'Dispute Klaim', icon: AlertOctagon },
        { id: 'klaim', sub: 'EKlaim', label: 'Pengiriman e-Klaim', icon: Send },
        { id: 'klaim', sub: 'Monitoring', label: 'Monitoring Klaim', icon: RefreshCw },
      ]
    },
    {
      title: 'Analitik & Laporan',
      items: [
        { id: 'analytics', sub: 'Pendapatan', label: 'Monitoring Pendapatan', icon: DollarSign },
        { id: 'analytics', sub: 'Laporan', label: 'Laporan', icon: Download },
        { id: 'analytics', sub: 'Analitik', label: 'Analitik & Forecast AI', icon: TrendingUp },
        { id: 'analytics', sub: 'Audit', label: 'Audit Trail', icon: History },
      ]
    },
    {
      title: 'Pengaturan Sistem',
      items: [
        { id: 'users', label: 'Kelola Akun', icon: Users },
        { id: 'database-config', label: 'Kelola Database / SIMRS', icon: Server },
      ]
    }
  ];

  const handleNavClick = (tabId: string, subValue?: string) => {
    setActiveTab(tabId);
    if (subValue) {
      setSubFilter(subValue);
    } else {
      setSubFilter('All');
    }
  };

  return (
    <aside className="w-64 bg-slate-950 text-slate-300 flex flex-col shrink-0 border-r border-slate-900 overflow-y-auto">
      {/* Sidebar header / Hospital Brand logo */}
      <div className="p-6 border-b border-slate-900 flex items-center gap-3 bg-slate-900/40">
        <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center text-white font-black text-sm tracking-widest shadow-lg shadow-blue-500/20">
          SK
        </div>
        <div>
          <h2 className="text-sm font-bold text-white leading-none">SEBENING KASIH</h2>
          <span className="text-[10px] text-blue-400 font-bold mt-1 block">SIM CASEMIX v1.2</span>
        </div>
      </div>

      {/* Navigation menu list */}
      <div className="flex-1 py-4 px-3 space-y-6">
        {categories.map((group, gIdx) => (
          <div key={gIdx} className="space-y-1.5">
            <span className="px-3 text-[10px] font-bold text-slate-500 tracking-wider uppercase">
              {group.title}
            </span>
            <ul className="space-y-0.5">
              {group.items.map((item, iIdx) => {
                const isSelectedTab = activeTab === item.id;
                const isSelectedSub = item.sub ? subFilter === item.sub : true;
                const isActive = isSelectedTab && isSelectedSub;

                return (
                  <li key={iIdx}>
                    <button
                      onClick={() => handleNavClick(item.id, item.sub)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all text-left cursor-pointer ${
                        isActive 
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10' 
                          : 'hover:bg-slate-900 hover:text-slate-100'
                      }`}
                    >
                      <item.icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      {/* User Session Footer Info */}
      <div className="p-4 border-t border-slate-900 bg-slate-950 flex items-center gap-2">
        <div className="h-2 w-2 rounded-full bg-emerald-500"></div>
        <p className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">
          BPJS Bridging Online
        </p>
      </div>
    </aside>
  );
}
