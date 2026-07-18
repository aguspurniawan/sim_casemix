/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  History, DollarSign, Download, BarChart2, Sparkles, TrendingUp, 
  Settings, Loader2, FileSpreadsheet, ShieldAlert, CheckCircle, Database 
} from 'lucide-react';

interface AnalyticsScreenProps {
  subFilter: string; // "Pendapatan" | "Laporan" | "Analitik" | "Audit"
}

export default function AnalyticsScreen({ subFilter }: AnalyticsScreenProps) {
  const [activeSubTab, setActiveSubTab] = useState<'pendapatan' | 'laporan' | 'analitik' | 'audit'>('pendapatan');
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // AI Forecast state
  const [forecasting, setForecasting] = useState(false);
  const [forecastResult, setForecastResult] = useState<any>(null);

  const fetchDataAndLogs = async () => {
    setLoading(true);
    try {
      const logsRes = await fetch('/api/audit-logs');
      const logsData = await logsRes.json();
      setAuditLogs(logsData);

      const patRes = await fetch('/api/patients');
      const patData = await patRes.json();
      setPatients(patData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDataAndLogs();
  }, []);

  // Sync sub-tabs from sidebar click events
  useEffect(() => {
    if (subFilter === 'Pendapatan') setActiveSubTab('pendapatan');
    else if (subFilter === 'Laporan') setActiveSubTab('laporan');
    else if (subFilter === 'Analitik') setActiveSubTab('analitik');
    else if (subFilter === 'Audit') setActiveSubTab('audit');
  }, [subFilter]);

  // Export report simulated trigger
  const handleExportCSV = (reportType: string) => {
    alert(`Sukses mengekstrak laporan "${reportType}" dalam format CSV / Microsoft Excel.`);
  };

  // Run AI trend forecast
  const handleRunAiForecast = async () => {
    setForecasting(true);
    setForecastResult(null);
    try {
      const res = await fetch('/api/ai/forecast-claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ historicalVolume: patients.length })
      });
      const data = await res.json();
      setForecastResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setForecasting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat database analitik dan log audit...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div>
        <h2 className="text-xl font-bold text-slate-800 font-sans">Analitik, Laporan, & Audit Trail</h2>
        <p className="text-xs text-slate-500">Pusat pelaporan kinerja casemix, prediksi pendapatan, dan rekam audit sistem</p>
      </div>

      {/* Sub tabs header */}
      <div className="border-b border-slate-200 flex gap-2">
        <button 
          onClick={() => setActiveSubTab('pendapatan')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'pendapatan' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Monitoring Pendapatan & Cost
        </button>
        <button 
          onClick={() => setActiveSubTab('laporan')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'laporan' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Ekstraksi Laporan (CSV/Excel)
        </button>
        <button 
          onClick={() => setActiveSubTab('analitik')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'analitik' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Forecast & Tren AI
        </button>
        <button 
          onClick={() => setActiveSubTab('audit')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'audit' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Audit Trail Keamanan
        </button>
      </div>

      {/* Active Tab Contents */}
      {activeSubTab === 'pendapatan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-xs text-slate-800">Evaluasi Margin Klaim Per Dokter</h3>
              <div className="space-y-3 pt-2 text-xs">
                {patients.slice(0, 4).map((p, idx) => {
                  const margin = p.totalTarifINA - p.totalTarifRS;
                  return (
                    <div key={idx} className="flex items-center justify-between border-b border-slate-50 pb-2">
                      <div>
                        <span className="font-bold text-slate-800 block">{p.nama}</span>
                        <span className="text-[10px] text-slate-400">DPJP: {p.dokterName}</span>
                      </div>
                      <span className={`font-mono font-bold ${margin >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {margin >= 0 ? '+' : ''} Rp {margin.toLocaleString('id-ID')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
              <h3 className="font-bold text-xs text-slate-800">Evaluasi Utilisasi Bed & Los (Rawat Inap)</h3>
              <div className="space-y-3 pt-2 text-xs">
                {patients.filter(p => p.ruanganId).slice(0, 4).map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between border-b border-slate-50 pb-2">
                    <div>
                      <span className="font-bold text-slate-800 block">Kamar: {p.ruanganId}</span>
                      <span className="text-[10px] text-slate-400">Pasien: {p.nama}</span>
                    </div>
                    <span className="font-mono text-slate-600 font-bold">{p.los} Hari Rawat</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'laporan' && (
        <div className="bg-white p-6 rounded-xl border border-slate-100 shadow-sm space-y-5">
          <div>
            <h3 className="font-bold text-xs text-slate-800">Download Laporan Akreditasi & Kemenkes</h3>
            <p className="text-[10px] text-slate-500 mt-1">Ekspor instan seluruh metadata register pasien, tagihan, dan rekam audit</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center space-y-3">
              <FileSpreadsheet className="w-8 h-8 text-emerald-600 mx-auto" />
              <span className="text-xs font-bold text-slate-800 block">Laporan Kunjungan & LOS</span>
              <p className="text-[10px] text-slate-400">Laporan BOR, TOI, BTO, dan kunjungan rawat inap/jalan Kemenkes.</p>
              <button onClick={() => handleExportCSV('Laporan Kunjungan & LOS')} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-1.5 rounded-lg text-xs cursor-pointer">
                Download CSV
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center space-y-3">
              <FileSpreadsheet className="w-8 h-8 text-blue-600 mx-auto" />
              <span className="text-xs font-bold text-slate-800 block">Laporan Realisasi Klaim BPJS</span>
              <p className="text-[10px] text-slate-400">Ekstraksi berkas klaim terkirim, pending, dispute, dan paid revenue.</p>
              <button onClick={() => handleExportCSV('Laporan Realisasi Klaim BPJS')} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-1.5 rounded-lg text-xs cursor-pointer">
                Download CSV
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center space-y-3">
              <FileSpreadsheet className="w-8 h-8 text-slate-600 mx-auto" />
              <span className="text-xs font-bold text-slate-800 block">Laporan Produktivitas Coder</span>
              <p className="text-[10px] text-slate-400">Log kecepatan coding, akurasi kode ICD-10/9 per Coder SIM Casemix.</p>
              <button onClick={() => handleExportCSV('Laporan Produktivitas Coder')} className="w-full bg-slate-800 hover:bg-slate-700 text-white font-semibold py-1.5 rounded-lg text-xs cursor-pointer">
                Download CSV
              </button>
            </div>
          </div>
        </div>
      )}

      {activeSubTab === 'analitik' && (
        <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-lg border border-slate-800 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="font-bold text-sm">AI Casemix Revenue Forecaster</h3>
              <p className="text-[10px] text-slate-400">Didukung oleh Gemini 3.5 Flash</p>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            Aktifkan model prediktif kecerdasan buatan untuk meramalkan tren volume pendaftaran pasien, mendeteksi potensi sengketa (dispute) klaim musiman, dan menghitung estimasi pendapatan (revenue) rumah sakit bulan depan.
          </p>

          <button 
            onClick={handleRunAiForecast}
            disabled={forecasting}
            className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-4 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-500/15"
          >
            {forecasting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Mengolah Sinyal Historis...
              </>
            ) : (
              <>
                <TrendingUp className="w-4 h-4 text-amber-300" />
                Mulai Ramalan AI
              </>
            )}
          </button>

          {forecastResult && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-800 text-xs text-slate-300 animate-in fade-in duration-300">
              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl">
                <span className="text-[9px] font-bold text-blue-400 uppercase tracking-wider block">Prediksi Volume Pasien</span>
                <span className="text-xl font-bold text-white block mt-1">{forecastResult.volumeProjections}</span>
                <p className="text-[10px] text-slate-400 mt-0.5">Meningkat 8.2% akibat polusi musiman.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl">
                <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-wider block">Estimasi Tarif BPJS</span>
                <span className="text-xl font-bold text-emerald-400 block mt-1">Rp {forecastResult.tariffProjections.toLocaleString('id-ID')}</span>
                <p className="text-[10px] text-slate-400 mt-0.5">Plafon estimasi klaim disetujui.</p>
              </div>

              <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl">
                <span className="text-[9px] font-bold text-amber-400 uppercase tracking-wider block">Top Diagnosa Diprediksi</span>
                <span className="text-xl font-mono text-white font-bold block mt-1">{forecastResult.topForecastedDiagnosis}</span>
                <p className="text-[10px] text-slate-400 mt-0.5">J45.9 Pneumonitis & Asma Akut.</p>
              </div>
            </div>
          )}
        </div>
      )}

      {activeSubTab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-50 flex items-center gap-2 bg-slate-50/40 text-slate-800">
            <Database className="w-4 h-4 text-blue-500" />
            <h3 className="font-bold text-xs">Security & Activity Log SIM Casemix (Kepatuhan Akreditasi KARS)</h3>
          </div>
          <table className="w-full text-left border-collapse text-[11px] font-mono">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-500 font-bold uppercase tracking-wider text-[9px]">
                <th className="p-3">Waktu Log</th>
                <th className="p-3">Petugas (User)</th>
                <th className="p-3">Modul / Aksi Audit</th>
                <th className="p-3">Alamat IP</th>
                <th className="p-3 text-right">Otorisasi</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id} className="border-b border-slate-50 text-slate-600 hover:bg-slate-50/50">
                  <td className="p-3">{new Date(log.timestamp).toLocaleString('id-ID')}</td>
                  <td className="p-3 font-semibold text-slate-800">{log.username} ({log.role})</td>
                  <td className="p-3 font-bold text-blue-600">{log.action}</td>
                  <td className="p-3 text-slate-500">{log.ipAddress}</td>
                  <td className="p-3 text-right">
                    <span className="inline-flex items-center gap-0.5 bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-bold text-[9px]">
                      <CheckCircle className="w-3 h-3 text-emerald-500" /> SUCCESS
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
