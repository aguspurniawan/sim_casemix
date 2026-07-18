/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Send, AlertCircle, FileText, CheckCircle2, History, Upload, 
  RefreshCw, CloudLightning, Archive, ArrowRight, Loader2, Download 
} from 'lucide-react';

interface KlaimScreenProps {
  subFilter: string; // "Pending" | "Dispute" | "EKlaim" | "Monitoring"
}

export default function KlaimScreen({ subFilter }: KlaimScreenProps) {
  const [activeSubTab, setActiveSubTab] = useState<'eklaim' | 'pending' | 'dispute' | 'monitoring'>('eklaim');
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  
  // Drag and drop / file upload state
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activePendingPatient, setActivePendingPatient] = useState<any | null>(null);

  // Timeline simulation state
  const [activeDisputePatient, setActiveDisputePatient] = useState<any | null>(null);

  const fetchPatients = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/patients');
      const data = await res.json();
      setPatients(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // Sync state with sidebar subFilter navigation
  useEffect(() => {
    if (subFilter === 'Pending') setActiveSubTab('pending');
    else if (subFilter === 'Dispute') setActiveSubTab('dispute');
    else if (subFilter === 'EKlaim') setActiveSubTab('eklaim');
    else if (subFilter === 'Monitoring') setActiveSubTab('monitoring');
  }, [subFilter]);

  // Submit claim simulation
  const handleSendEKlaim = async (id: string) => {
    setSubmittingId(id);
    try {
      const res = await fetch('/api/bridging/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrasiId: id })
      });
      const data = await res.json();
      if (data.success) {
        alert(`Bridging Berhasil!\nNo Pengajuan: ${data.noPengajuan}\nStatus: ${data.status}`);
        fetchPatients();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmittingId(null);
    }
  };

  // Drag-and-drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleResubmitPending = async () => {
    if (!activePendingPatient || !selectedFile) {
      alert('Pilih file berkas pendukung terlebih dahulu.');
      return;
    }
    setSubmittingId(activePendingPatient.id);
    try {
      // Simulate post
      setTimeout(async () => {
        alert('Berkas revisi berhasil di-upload! Mengubah status klaim ke Resubmitted.');
        setSelectedFile(null);
        setActivePendingPatient(null);
        setSubmittingId(null);
        await fetchPatients();
      }, 1000);
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat database klaim BPJS...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Manajemen Klaim & Bridging e-Klaim</h2>
        <p className="text-xs text-slate-500 font-medium">Kirim berkas klaim terintegrasi dengan standar e-Klaim v6.0 dan monitoring status pembayaran</p>
      </div>

      {/* Internal Tabs */}
      <div className="border-b border-slate-200 flex gap-2">
        <button 
          onClick={() => setActiveSubTab('eklaim')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'eklaim' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Pengiriman e-Klaim (VClaim)
        </button>
        <button 
          onClick={() => setActiveSubTab('pending')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'pending' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Pending Klaim BPJS
        </button>
        <button 
          onClick={() => setActiveSubTab('dispute')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'dispute' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Dispute Klaim BPJS
        </button>
        <button 
          onClick={() => setActiveSubTab('monitoring')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'monitoring' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Monitoring Realisasi Pembayaran
        </button>
      </div>

      {/* Contents based on Active Sub Tabs */}
      {activeSubTab === 'eklaim' && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <h3 className="font-bold text-xs text-slate-800 mb-4">Berkas Pasien Siap Kirim (Lulus Verifikasi Internal)</h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                  <th className="p-3">Nama Pasien / RM</th>
                  <th className="p-3">No SEP / BPJS</th>
                  <th className="p-3">Koding INA-CBG</th>
                  <th className="p-3">Plafon Biaya</th>
                  <th className="p-3 text-right">Integrasi Bridging</th>
                </tr>
              </thead>
              <tbody>
                {patients.filter(p => p.verifikasiStatus === 'Approved').map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="p-3">
                      <div>
                        <span className="font-bold text-slate-800 block">{p.nama}</span>
                        <span className="text-[10px] text-slate-500 font-mono">RM {p.noRM}</span>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-[10px]">
                      <div>SEP: {p.sep}</div>
                      <div className="text-slate-400">BPJS: {p.noBPJS}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded font-bold font-mono text-[10px]">
                        {p.inaCBGCode || 'BELUM GROUPING'}
                      </span>
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-700">
                      Rp {p.totalTarifINA.toLocaleString('id-ID')}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleSendEKlaim(p.id)}
                        disabled={submittingId === p.id}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold py-1.5 px-3 rounded-lg text-[10px] cursor-pointer inline-flex items-center gap-1 shadow-md shadow-blue-500/10 active:scale-95 disabled:opacity-50"
                      >
                        {submittingId === p.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            Mengirim...
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            Kirim e-Klaim
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'pending' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Pending patients table */}
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <h3 className="font-bold text-xs text-slate-800 mb-4">Daftar Pending Klaim BPJS (Minta Revisi Dokumen)</h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                  <th className="p-3">Nama Pasien / RM</th>
                  <th className="p-3">Alasan Pending BPJS</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {patients.filter(p => p.verifikasiStatus === 'Pending').map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="p-3">
                      <div>
                        <span className="font-bold text-slate-800 block">{p.nama}</span>
                        <span className="text-[10px] text-slate-500 font-mono">RM {p.noRM}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="text-rose-600 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Incomplete EMR: Hasil PCR atau Scan SC tidak terlampir.
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => { setActivePendingPatient(p); setSelectedFile(null); }}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-1.5 px-2.5 rounded-lg text-[10px] cursor-pointer transition-colors"
                      >
                        Unggah Revisi
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Right: Drag and drop file uploader */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-bold text-xs text-slate-800">Upload Berkas Revisi Klaim</h3>
            
            {activePendingPatient ? (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Pasien Aktif</span>
                  <p className="font-bold text-slate-800 mt-1">{activePendingPatient.nama} ({activePendingPatient.noRM})</p>
                </div>

                {/* Drag and Drop Zone */}
                <div 
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${dragActive ? 'border-blue-500 bg-blue-50/40' : 'border-slate-200 hover:border-blue-400'}`}
                >
                  <input 
                    type="file" 
                    id="file-upload-id"
                    onChange={handleFileChange}
                    className="hidden" 
                  />
                  <label htmlFor="file-upload-id" className="cursor-pointer space-y-2 block">
                    <Upload className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="font-semibold text-slate-700">Tarik berkas atau klik di sini</p>
                    <p className="text-[10px] text-slate-400">Mendukung format PDF, JPG hasil laboratorium (Max 5MB)</p>
                  </label>
                </div>

                {selectedFile && (
                  <div className="p-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-lg flex items-center justify-between">
                    <span className="font-mono truncate font-semibold">{selectedFile.name}</span>
                    <span className="text-[10px] font-bold">{(selectedFile.size / 1024).toFixed(1)} KB</span>
                  </div>
                )}

                <button
                  onClick={handleResubmitPending}
                  disabled={!selectedFile || submittingId !== null}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl font-bold transition-all text-xs cursor-pointer shadow-lg shadow-blue-500/15"
                >
                  Kirim Revisi Berkas
                </button>
              </div>
            ) : (
              <div className="text-center p-8 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                Silakan pilih tombol "Unggah Revisi" di tabel pasien pending terlebih dahulu.
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'dispute' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Dispute claims table */}
          <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <h3 className="font-bold text-xs text-slate-800 mb-4">Daftar Dispute Klaim BPJS (Perbedaan Koding / Sengketa)</h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                  <th className="p-3">Nama Pasien / RM</th>
                  <th className="p-3">Pokok Masalah Dispute</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {patients.slice(0, 2).map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="p-3">
                      <div>
                        <span className="font-bold text-slate-800 block">{p.nama}</span>
                        <span className="text-[10px] text-slate-500 font-mono">RM {p.noRM}</span>
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="text-amber-600 font-semibold flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Dispute Code: Verifikator BPJS menganggap kode K30 dyspepsia harus disatukan dengan gastro.
                      </div>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => setActiveDisputePatient(p)}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-1.5 px-2.5 rounded-lg text-[10px] cursor-pointer transition-colors"
                      >
                        Selesaikan Dispute
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Dispute resolution timeline track */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-bold text-xs text-slate-800">Timeline Resolusi Dispute</h3>
            
            {activeDisputePatient ? (
              <div className="space-y-6 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block">Pasien Dispute</span>
                  <p className="font-bold text-slate-800 mt-1">{activeDisputePatient.nama} ({activeDisputePatient.noRM})</p>
                </div>

                {/* Timeline chart */}
                <div className="relative pl-6 border-l-2 border-slate-100 space-y-6">
                  <div className="relative">
                    <div className="absolute -left-[30px] top-0 h-4 w-4 rounded-full bg-emerald-500 border-4 border-white"></div>
                    <p className="font-bold text-slate-800">1. Dispute Issued oleh BPJS</p>
                    <p className="text-[10px] text-slate-400">Verifikator BPJS menyengketakan diagnosa utama [12 Juli 2026]</p>
                  </div>
                  <div className="relative">
                    <div className="absolute -left-[30px] top-0 h-4 w-4 rounded-full bg-emerald-500 border-4 border-white"></div>
                    <p className="font-bold text-slate-800">2. Tanggapan Coder RS</p>
                    <p className="text-[10px] text-slate-400">Menyertakan referensi ICD-10 klinis dari dokter spesialis [14 Juli 2026]</p>
                  </div>
                  <div className="relative">
                    <div className="absolute -left-[30px] top-0 h-4 w-4 rounded-full bg-blue-500 border-4 border-white animate-pulse"></div>
                    <p className="font-bold text-blue-600">3. Verifikator Re-Submission (Sedang Berjalan)</p>
                    <p className="text-[10px] text-slate-400">Mengirim kembali argumen pembelaan tarif klaim rumah sakit.</p>
                  </div>
                  <div className="relative">
                    <div className="absolute -left-[30px] top-0 h-4 w-4 rounded-full bg-slate-200 border-4 border-white"></div>
                    <p className="font-bold text-slate-400">4. Dispute Approved / Final BPJS</p>
                    <p className="text-[10px] text-slate-400">Menunggu keputusan adjudikasi komite medis BPJS.</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-50 flex gap-2">
                  <button onClick={() => alert('Argumen pembelaan koding berhasil disubmit ke BPJS.')} className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-lg font-bold transition-all text-[11px] cursor-pointer">
                    Submit Pembelaan Medis
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center p-8 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                Pilih salah satu tombol "Selesaikan Dispute" di tabel untuk melihat perkembangan timeline.
              </div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === 'monitoring' && (
        <div className="space-y-4">
          {/* Stats top bar */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-emerald-50 p-4 border border-emerald-100 rounded-xl">
              <span className="text-[9px] uppercase font-bold text-emerald-600 block">Klaim Terealisasi (Paid)</span>
              <span className="text-xl font-bold text-slate-800 block mt-1">Rp 1.450.000.000</span>
              <span className="text-[9px] text-slate-400 block mt-1">112 Berkas Lunas</span>
            </div>
            <div className="bg-blue-50 p-4 border border-blue-100 rounded-xl">
              <span className="text-[9px] uppercase font-bold text-blue-600 block">Klaim Terkirim (Verifying)</span>
              <span className="text-xl font-bold text-slate-800 block mt-1">Rp 480.000.000</span>
              <span className="text-[9px] text-slate-400 block mt-1">34 Berkas Proses BPJS</span>
            </div>
            <div className="bg-rose-50 p-4 border border-rose-100 rounded-xl">
              <span className="text-[9px] uppercase font-bold text-rose-600 block">Klaim Ditolak (Rejected)</span>
              <span className="text-xl font-bold text-slate-800 block mt-1">Rp 12.500.000</span>
              <span className="text-[9px] text-slate-400 block mt-1">1 Berkas Gagal</span>
            </div>
          </div>

          {/* Finalized listing */}
          <div className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm overflow-hidden">
            <h3 className="font-bold text-xs text-slate-800 mb-4 font-mono">Arsip TXT e-Klaim & ZIP Pendukung</h3>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 font-bold">
                  <th className="p-3">Nomor Pengajuan</th>
                  <th className="p-3">Nama Pasien / RM</th>
                  <th className="p-3">Tarif Realisasi</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {patients.slice(0, 3).map((p, idx) => (
                  <tr key={idx} className="border-b border-slate-50 hover:bg-slate-50/50">
                    <td className="p-3 font-mono text-[10px] font-bold text-blue-600">
                      SK-BPJS-2026-000{idx + 1}
                    </td>
                    <td className="p-3">
                      <div>
                        <span className="font-bold text-slate-800 block">{p.nama}</span>
                        <span className="text-[10px] text-slate-400 font-mono">RM {p.noRM}</span>
                      </div>
                    </td>
                    <td className="p-3 font-mono font-bold text-slate-700">
                      Rp {p.totalTarifINA.toLocaleString('id-ID')}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => alert('Mengunduh arsip klaim ZIP...')}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer mr-2 inline-flex items-center gap-1 text-[10px] font-semibold"
                        title="Download ZIP Klaim Lengkap"
                      >
                        <Archive className="w-3.5 h-3.5 text-blue-500" />
                        ZIP
                      </button>
                      <button
                        onClick={() => alert('Mengunduh draf TXT klaim bridging...')}
                        className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer inline-flex items-center gap-1 text-[10px] font-semibold"
                        title="Download TXT e-Klaim"
                      >
                        <Download className="w-3.5 h-3.5 text-slate-500" />
                        TXT
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
