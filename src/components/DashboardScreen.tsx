/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Users, Layers, AlertCircle, CheckCircle, Ban, Code, ShieldCheck, 
  Percent, TrendingUp, TrendingDown, RefreshCw, BarChart2, DollarSign 
} from 'lucide-react';

export default function DashboardScreen() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/analytics');
      const data = await res.json();
      setStats(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading || !stats) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat statistik Casemix Realtime...</p>
      </div>
    );
  }

  const { realtime } = stats;

  // Mock graphs data for monthly comparison (Tarif RS vs INA-CBG)
  const monthlyData = [
    { month: 'Jan', rs: 120, ina: 140 },
    { month: 'Feb', rs: 150, ina: 180 },
    { month: 'Mar', rs: 180, ina: 195 },
    { month: 'Apr', rs: 160, ina: 175 },
    { month: 'Mei', rs: 210, ina: 240 },
    { month: 'Jun', rs: 190, ina: 220 },
    { month: 'Jul', rs: 240, ina: 280 },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      {/* Header section with fast reload */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Casemix Command Center</h2>
          <p className="text-xs text-slate-500">Statistik dan analisis audit klaim BPJS secara realtime</p>
        </div>
        <button 
          onClick={fetchStats}
          className="flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold px-3 py-1.5 rounded-lg text-xs cursor-pointer transition-all shadow-sm active:scale-95"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Realtime
        </button>
      </div>

      {/* Realtime Stats Bento Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Pasien */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Pasien Terdaftar</span>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 block">{realtime.pasienHariIni}</span>
            <span className="text-[9px] text-emerald-500 flex items-center gap-1 mt-1 font-semibold">
              <TrendingUp className="w-3 h-3" /> +12% dibanding kemarin
            </span>
          </div>
          <div className="p-2.5 bg-blue-50 text-blue-500 rounded-lg">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* CMI (Case Mix Index) */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Case Mix Index</span>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 block">{realtime.cmi}</span>
            <span className="text-[9px] text-emerald-500 flex items-center gap-1 mt-1 font-semibold">
              <TrendingUp className="w-3 h-3" /> +0.04 poin (Optimal)
            </span>
          </div>
          <div className="p-2.5 bg-emerald-50 text-emerald-500 rounded-lg">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        {/* Avg LOS */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average LOS</span>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 block">{realtime.avgLos} Hari</span>
            <span className="text-[9px] text-rose-500 flex items-center gap-1 mt-1 font-semibold">
              <TrendingDown className="w-3 h-3" /> Efisiensi Bed Meningkat
            </span>
          </div>
          <div className="p-2.5 bg-purple-50 text-purple-500 rounded-lg">
            <BarChart2 className="w-5 h-5" />
          </div>
        </div>

        {/* BOR */}
        <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Bed Occupancy (BOR)</span>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 block">{realtime.bor}%</span>
            <span className="text-[9px] text-slate-400 block mt-1">Ideal Kemenkes: 60-85%</span>
          </div>
          <div className="p-2.5 bg-teal-50 text-teal-500 rounded-lg">
            <Percent className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Claims Stat Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        {/* Belum Coding */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/60 text-center">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Belum Coding</span>
          <span className="text-xl font-bold text-amber-600 mt-1 block">{realtime.belumCoding}</span>
        </div>

        {/* Belum Verifikasi */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/60 text-center">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Belum Verifikasi</span>
          <span className="text-xl font-bold text-purple-600 mt-1 block">{realtime.belumVerifikasi}</span>
        </div>

        {/* Pending */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/60 text-center">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Pending</span>
          <span className="text-xl font-bold text-rose-600 mt-1 block">{realtime.pending}</span>
        </div>

        {/* Dispute */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/60 text-center">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Dispute BPJS</span>
          <span className="text-xl font-bold text-rose-700 mt-1 block">{realtime.dispute}</span>
        </div>

        {/* Verified */}
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100/60 text-center">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block">Verified Klaim</span>
          <span className="text-xl font-bold text-emerald-600 mt-1 block">{realtime.verified}</span>
        </div>

        {/* Approved/Paid Revenue */}
        <div className="bg-emerald-500 text-white p-3.5 rounded-xl shadow-sm text-center">
          <span className="text-[9px] font-bold text-emerald-100 uppercase tracking-wider block">Estimasi Pendapatan</span>
          <span className="text-sm font-bold mt-1 block">Rp {realtime.revenue.toLocaleString('id-ID')}</span>
        </div>
      </div>

      {/* Bed Turn Over & TOI Details */}
      <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100/60 flex flex-wrap gap-6 items-center justify-between text-xs text-blue-900">
        <div className="flex gap-2 items-center">
          <AlertCircle className="w-4 h-4 text-blue-500 shrink-0" />
          <span>Indikator Grafik Barber Johnson RS Sebening Kasih saat ini menunjukkan tingkat utilitas optimal.</span>
        </div>
        <div className="flex gap-4 font-mono">
          <span><strong>TOI (Turn Over Interval):</strong> {realtime.toi} hari</span>
          <span><strong>BTO (Bed Turn Over):</strong> {realtime.bto} kali/bed</span>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Perbandingan Tarif RS vs INA-CBG */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm lg:col-span-2">
          <div className="flex justify-between items-start mb-6">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Perbandingan Tarif RS vs INA-CBG (Juta Rupiah)</h3>
              <p className="text-[10px] text-slate-500">Memantau margin efisiensi biaya rumah sakit vs plafon reimbursment</p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-semibold">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-400"></span> Tarif RS</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500"></span> INA-CBG</span>
            </div>
          </div>

          {/* Pure SVG Line/Bar Chart */}
          <div className="relative h-64 w-full">
            <svg viewBox="0 0 500 200" className="w-full h-full">
              {/* Grid Lines */}
              <line x1="40" y1="20" x2="480" y2="20" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="40" y1="60" x2="480" y2="60" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="40" y1="100" x2="480" y2="100" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="40" y1="140" x2="480" y2="140" stroke="#f1f5f9" strokeWidth="1" />
              <line x1="40" y1="170" x2="480" y2="170" stroke="#cbd5e1" strokeWidth="1.5" />

              {/* Bars rendering */}
              {monthlyData.map((d, idx) => {
                const x = 55 + idx * 60;
                // Scale factor: max is 300, y is 170
                const rsHeight = (d.rs / 300) * 140;
                const inaHeight = (d.ina / 300) * 140;
                
                return (
                  <g key={idx}>
                    {/* RS Bar */}
                    <rect 
                      x={x} 
                      y={170 - rsHeight} 
                      width="14" 
                      height={rsHeight} 
                      fill="#94a3b8" 
                      rx="3" 
                      className="transition-all hover:opacity-80"
                    />
                    {/* INA Bar */}
                    <rect 
                      x={x + 18} 
                      y={170 - inaHeight} 
                      width="14" 
                      height={inaHeight} 
                      fill="#3b82f6" 
                      rx="3" 
                      className="transition-all hover:opacity-80"
                    />
                    {/* Month text label */}
                    <text x={x + 12} y="188" fontSize="9" fill="#64748b" textAnchor="middle" fontWeight="bold">
                      {d.month}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Breakdown Share Card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Distribusi Pasien per Poliklinik</h3>
            <p className="text-[10px] text-slate-500">Utilisasi layanan poliklinik rawat jalan</p>
          </div>

          <div className="space-y-4 pt-2">
            {stats.byPoli.map((p: any, idx: number) => {
              const maxVal = Math.max(...stats.byPoli.map((item: any) => item.value)) || 1;
              const pct = (p.value / maxVal) * 100;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-700">{p.name}</span>
                    <span className="font-mono text-slate-500">{p.value} Pasien</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-600 rounded-full transition-all duration-500" 
                      style={{ width: `${pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Coder Throughput & Productivity Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Doctors caseload */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">Kasus Aktif per Dokter DPJP</h3>
          <div className="space-y-3">
            {stats.byDoctor.map((doc: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-50/60">
                <span className="text-slate-700 font-medium">{doc.name}</span>
                <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full font-bold font-mono text-[10px]">
                  {doc.value} Kasus
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Room Bed Occupancy details */}
        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 mb-4">Okupansi Kamar & Ruang</h3>
          <div className="space-y-3">
            {stats.byRuang.slice(0, 4).map((r: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-slate-50/60">
                <span className="text-slate-700 font-medium">{r.name}</span>
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-600 rounded-full font-bold font-mono text-[10px]">
                  {r.value} Pasien Rawat
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
