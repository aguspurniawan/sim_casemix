/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, CheckSquare, Square, FileText, AlertTriangle, 
  UserCheck, ClipboardCheck, Loader2, CheckCircle2, ChevronRight 
} from 'lucide-react';

export default function VerifikasiScreen() {
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  
  // Checklist State variables
  const [checklist, setChecklist] = useState({
    checklistResume: true,
    checklistSEP: true,
    checklistCoding: true,
    checklistLOS: true,
    checklistObat: true,
    checklistOperasi: true,
    checklistLab: true,
    checklistRadiologi: true
  });

  const [status, setStatus] = useState<'Approved' | 'Rejected' | 'Pending'>('Approved');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [vrfResult, setVrfResult] = useState<any>(null);

  const fetchPatients = async () => {
    try {
      const res = await fetch('/api/patients');
      const data = await res.json();
      setPatients(data);
      if (data.length > 0) {
        setSelectedPatientId(data[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  // Fetch EMR and Existing Verification details for selected patient
  useEffect(() => {
    if (!selectedPatientId) return;
    const found = patients.find(p => p.id === selectedPatientId);
    setSelectedPatient(found || null);

    const loadVerification = async () => {
      try {
        const res = await fetch(`/api/verification/${selectedPatientId}`);
        const data = await res.json();
        if (data) {
          setVrfResult(data);
          setChecklist({
            checklistResume: data.checklistResume,
            checklistSEP: data.checklistSEP,
            checklistCoding: data.checklistCoding,
            checklistLOS: data.checklistLOS,
            checklistObat: data.checklistObat,
            checklistOperasi: data.checklistOperasi,
            checklistLab: data.checklistLab,
            checklistRadiologi: data.checklistRadiologi
          });
          setStatus(data.status);
          setCatatan(data.catatan || '');
        } else {
          setVrfResult(null);
          setChecklist({
            checklistResume: true,
            checklistSEP: true,
            checklistCoding: true,
            checklistLOS: true,
            checklistObat: true,
            checklistOperasi: true,
            checklistLab: true,
            checklistRadiologi: true
          });
          setStatus('Approved');
          setCatatan('');
        }
      } catch (err) {
        console.error(err);
      }
    };

    loadVerification();
  }, [selectedPatientId, patients]);

  const toggleCheck = (key: string) => {
    setChecklist({
      ...checklist,
      [key]: !(checklist as any)[key]
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      registrasiId: selectedPatientId,
      ...checklist,
      status,
      catatan
    };

    try {
      const res = await fetch('/api/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setVrfResult(data);
      alert('Hasil verifikasi internal berhasil disimpan!');
      fetchPatients();
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (!selectedPatient) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat draf verifikasi berkas...</p>
      </div>
    );
  }

  const checklistItems = [
    { key: 'checklistResume', label: 'Resume Medis Lengkap (Terisi SOAP, Diagnosa Utama & Kondisi Pulang)' },
    { key: 'checklistSEP', label: 'Nomor Surat Eligibilitas Peserta (SEP) Valid & Sesuai Kartu BPJS' },
    { key: 'checklistCoding', label: 'Koding ICD-10 & ICD-9CM Tepat Sesuai Hasil Penemuan Medis' },
    { key: 'checklistLOS', label: 'Length of Stay (LOS) Sesuai Dengan Hari Rawat Rill di Kamar' },
    { key: 'checklistObat', label: 'Obat-obatan Farmasi Sesuai Indikasi & Plafon Fornas BPJS' },
    { key: 'checklistOperasi', label: 'Laporan Operasi & Tindakan Sesuai Bukti Rekaman ICD-9' },
    { key: 'checklistLab', label: 'Hasil Laboratorium Asli Terlampir & Ber-barcode Autentik' },
    { key: 'checklistRadiologi', label: 'Eksisi & Hasil Pembacaan Radiologi / Rontgen Sesuai SOAP' }
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Verifikasi Klaim Internal (Audit)</h2>
          <p className="text-xs text-slate-500">Memeriksa kelengkapan berkas pendukung klaim e-Klaim sebelum di-bridging ke BPJS VClaim</p>
        </div>

        {/* Patient Selection Dropdown */}
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
          <label className="text-[10px] uppercase font-bold text-slate-400">Pilih Pasien:</label>
          <select 
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            className="text-xs font-bold text-slate-700 bg-transparent focus:outline-none cursor-pointer"
          >
            {patients.map(p => (
              <option key={p.id} value={p.id}>{p.nama} ({p.noRM})</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: Audit Checklists */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-50 text-slate-800">
              <ClipboardCheck className="w-5 h-5 text-blue-500" />
              <h3 className="font-bold text-sm">Form Checklist Kelayakan Klaim</h3>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div className="space-y-2.5">
                {checklistItems.map((item) => {
                  const val = (checklist as any)[item.key];
                  return (
                    <div 
                      key={item.key}
                      onClick={() => toggleCheck(item.key)}
                      className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100/50 rounded-xl border border-slate-100 cursor-pointer select-none transition-colors"
                    >
                      <span className="font-semibold text-slate-700">{item.label}</span>
                      {val ? (
                        <CheckSquare className="w-5 h-5 text-emerald-500 shrink-0" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-300 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-50">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Rekomendasi / Status Verifikator</label>
                  <select 
                    value={status} 
                    onChange={(e: any) => setStatus(e.target.value)} 
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 font-bold"
                  >
                    <option value="Approved">Approved (Siap Kirim Klaim)</option>
                    <option value="Pending">Pending (Minta Perbaikan Berkas)</option>
                    <option value="Rejected">Rejected (Tidak Layak Klaim)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Catatan Verifikasi / Audit Internal</label>
                  <input 
                    type="text" 
                    value={catatan} 
                    onChange={(e) => setCatatan(e.target.value)} 
                    placeholder="Contoh: Berkas lengkap dan sesuai rujukan faskes primer." 
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-slate-700" 
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button 
                  type="submit" 
                  disabled={submitting}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2.5 px-6 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-500/15 transition-all"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  Simpan Checklist & Sign-Off
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Side: Audit Signature output */}
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-bold text-xs text-slate-800">Laporan Hasil Audit Internal</h3>
            
            {vrfResult ? (
              <div className="space-y-4">
                <div className={`p-4 rounded-xl text-center space-y-1 ${vrfResult.status === 'Approved' ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' : vrfResult.status === 'Rejected' ? 'bg-rose-50 text-rose-800 border border-rose-100' : 'bg-amber-50 text-amber-800 border border-amber-100'}`}>
                  <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-500 mb-1" />
                  <p className="font-bold text-sm">Status: {vrfResult.status}</p>
                  <p className="text-[10px] italic mt-1 font-semibold">"{vrfResult.catatan || 'Tidak ada catatan'}"</p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-[10px] space-y-1 text-slate-600 font-mono">
                  <p className="font-bold text-slate-700">TANDA TANGAN DIGITAL VERIFIKATOR:</p>
                  <p className="break-all text-blue-600 leading-normal">{vrfResult.digitalSignatureVerifikator}</p>
                  <p className="text-slate-400 mt-2">Verified At: {new Date(vrfResult.verifiedAt).toLocaleString()}</p>
                </div>
              </div>
            ) : (
              <div className="text-center p-6 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs">
                Pasien belum diverifikasi oleh tim verifikator internal casemix. Selesaikan checklist di sebelah kiri.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
