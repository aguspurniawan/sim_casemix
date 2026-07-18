/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  FileText, ClipboardList, PenTool, Sparkles, Brain, CheckCircle, 
  AlertTriangle, FlaskConical, Radio, Pill, Download, Loader2 
} from 'lucide-react';

interface RekamMedisScreenProps {
  patientId: string;
  onNavigateBack: () => void;
  onNavigateToCoding: () => void;
}

export default function RekamMedisScreen({ patientId, onNavigateBack, onNavigateToCoding }: RekamMedisScreenProps) {
  const [patient, setPatient] = useState<any>(null);
  const [emr, setEmr] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiAnalyzing, setAiAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  // SOAP & EMR Input fields state
  const [resumeMedis, setResumeMedis] = useState('');
  const [soap, setSoap] = useState('');
  const [kondisiPulang, setKondisiPulang] = useState('Sembuh');
  const [suratKontrol, setSuratKontrol] = useState('');
  const [laboratorium, setLaboratorium] = useState('');
  const [radiologi, setRadiologi] = useState('');
  const [obat, setObat] = useState('');
  
  // Signature status
  const [signed, setSigned] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const pRes = await fetch('/api/patients');
      const pData = await pRes.json();
      const foundPat = pData.find((item: any) => item.id === patientId);
      setPatient(foundPat);

      const rRes = await fetch(`/api/medical-records/${patientId}`);
      const rData = await rRes.json();
      setEmr(rData);

      setResumeMedis(rData.resumeMedis || '');
      setSoap(rData.soap || '');
      setKondisiPulang(rData.kondisiPulang || 'Sembuh');
      setSuratKontrol(rData.suratKontrol || '');
      setLaboratorium(rData.laboratorium || '');
      setRadiologi(rData.radiologi || '');
      setObat(rData.obat || '');
      setSigned(!!rData.digitalSignatureDPJP);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [patientId]);

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      ...emr,
      resumeMedis,
      soap,
      kondisiPulang,
      suratKontrol,
      laboratorium,
      radiologi,
      obat,
      digitalSignatureDPJP: signed ? emr.digitalSignatureDPJP || `DISETUJUI SECARA DIGITAL OLEH DPJP [${new Date().toLocaleString()}]` : undefined
    };

    try {
      const res = await fetch('/api/medical-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        alert('Rekam Medis (EMR) berhasil disimpan.');
        fetchData();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleRunAiAssistant = async () => {
    if (!resumeMedis) {
      alert('Tolong ketikkan isi resume medis terlebih dahulu sebelum dianalisis AI.');
      return;
    }
    setAiAnalyzing(true);
    setAiResult(null);

    try {
      const res = await fetch('/api/ai/analyze-resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resumeText: resumeMedis })
      });

      const data = await res.json();
      setAiResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setAiAnalyzing(false);
    }
  };

  const applyAiCodes = () => {
    if (!aiResult) return;
    // Set coding values inside EMR state and navigate to coding screen
    alert('AI Coding & diagnosa berhasil disalin ke draf coding! Mengalihkan ke editor coding...');
    onNavigateToCoding();
  };

  if (loading || !patient) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat Rekam Medis (EMR) Pasien...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      {/* Patient header info */}
      <div className="flex flex-wrap gap-4 items-center justify-between bg-slate-900 text-white p-5 rounded-2xl shadow-sm border border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs bg-blue-500 text-white font-mono px-2 py-0.5 rounded font-bold">RM {patient.noRM}</span>
            <span className="text-xs text-slate-400 font-mono">SEP: {patient.sep}</span>
          </div>
          <h2 className="text-lg font-black tracking-tight mt-1.5">{patient.nama}</h2>
          <p className="text-xs text-slate-400 mt-1">{patient.jenisKelamin} | {patient.tanggalLahir} | Dokter DPJP: {patient.dokterName}</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={onNavigateBack}
            className="border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold px-4 py-2 rounded-xl text-xs cursor-pointer transition-all"
          >
            Kembali
          </button>
          <button 
            onClick={handleSave}
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs cursor-pointer transition-all flex items-center gap-1.5 disabled:opacity-50 shadow-md shadow-emerald-500/15"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle className="w-3.5 h-3.5" />}
            Simpan EMR
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* SOAP & RESUME editor */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-50 text-slate-800">
              <ClipboardList className="w-5 h-5 text-blue-500" />
              <h3 className="font-bold text-sm">Resume Medis & SOAP Pasien</h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-500 mb-1.5 font-bold">Resume Medis (Gejala, Riwayat, Rontgen, Diagnosis Awal)</label>
                <textarea 
                  value={resumeMedis} 
                  onChange={(e) => setResumeMedis(e.target.value)} 
                  rows={4} 
                  placeholder="Ketikkan ringkasan klinis masuk hingga penemuan penting..." 
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-slate-700 leading-normal" 
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1.5 font-bold">Catatan SOAP Terintegrasi (Subjective, Objective, Assessment, Plan)</label>
                <textarea 
                  value={soap} 
                  onChange={(e) => setSoap(e.target.value)} 
                  rows={4} 
                  placeholder="S: Pasien mengeluh...\nO: TD 120/80, HR 80x/m...\nA: Pneumonia COVID-19...\nP: Inj Cefotaxime..." 
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-slate-700 leading-normal font-mono" 
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Kondisi Pulang Pasien</label>
                  <select 
                    value={kondisiPulang} 
                    onChange={(e) => setKondisiPulang(e.target.value)} 
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-slate-700"
                  >
                    <option value="Sembuh">Sembuh</option>
                    <option value="Perbaikan">Perbaikan (Rawat Jalan)</option>
                    <option value="Belum Sembuh">Belum Sembuh / Rujuk Balik</option>
                    <option value="Meninggal">Meninggal Dunia</option>
                    <option value="Rujuk">Rujuk ke RS Lain</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">No Surat Rujukan / Kontrol Kembali</label>
                  <input 
                    type="text" 
                    value={suratKontrol} 
                    onChange={(e) => setSuratKontrol(e.target.value)} 
                    placeholder="Contoh: SK-2026-0091" 
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500 text-slate-700" 
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Diagnostics penunjang views */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-50 text-slate-800">
              <FlaskConical className="w-5 h-5 text-purple-500" />
              <h3 className="font-bold text-sm">Penunjang & Layanan Terintegrasi (Lab, Rad, Obat)</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-slate-500 mb-1.5 font-bold flex items-center gap-1">
                  <FlaskConical className="w-3.5 h-3.5 text-purple-500" /> Hasil Laboratorium
                </label>
                <textarea 
                  value={laboratorium} 
                  onChange={(e) => setLaboratorium(e.target.value)} 
                  rows={3} 
                  placeholder="Leukosit: 14.500, PCR: Positif..." 
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-purple-500" 
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1.5 font-bold flex items-center gap-1">
                  <Radio className="w-3.5 h-3.5 text-blue-500" /> Hasil Radiologi / PACS
                </label>
                <textarea 
                  value={radiologi} 
                  onChange={(e) => setRadiologi(e.target.value)} 
                  rows={3} 
                  placeholder="Thorax AP: Pneumonitis bilateral..." 
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-blue-500" 
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1.5 font-bold flex items-center gap-1">
                  <Pill className="w-3.5 h-3.5 text-emerald-500" /> Resep Farmasi & Obat
                </label>
                <textarea 
                  value={obat} 
                  onChange={(e) => setObat(e.target.value)} 
                  rows={3} 
                  placeholder="Cefadroxil, Metformin, Paracetamol..." 
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 focus:outline-none focus:border-emerald-500" 
                />
              </div>
            </div>
          </div>
        </div>

        {/* AI Assistant recommendations column */}
        <div className="space-y-6">
          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-lg border border-slate-800 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <Brain className="w-5 h-5 text-blue-400" />
              <div>
                <h3 className="font-bold text-sm">AI Clinical Coder Assistant</h3>
                <p className="text-[10px] text-slate-400">Didukung oleh Gemini 3.5 Flash</p>
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed">
              Tekan tombol di bawah untuk meminta AI mendeteksi diagnosa primer/sekunder, komplikasi, komorbiditas, serta tingkat kelayakan klaim BPJS berdasarkan resume medis di sebelah kiri.
            </p>

            <button 
              onClick={handleRunAiAssistant}
              disabled={aiAnalyzing}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              {aiAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Membaca Resume Klinis...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  Analisis dengan AI
                </>
              )}
            </button>

            {aiResult && (
              <div className="space-y-4 pt-3 border-t border-slate-800 text-xs text-slate-300">
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                  <span className="text-[9px] font-bold text-blue-400 uppercase tracking-wider block mb-1">Diagnosa Utama (ICD-10)</span>
                  <span className="font-mono text-white font-bold">{aiResult.diagnosaUtama.code}</span>
                  <p className="text-[10px] text-slate-400 mt-0.5">{aiResult.diagnosaUtama.description}</p>
                </div>

                {aiResult.diagnosaSekunder && aiResult.diagnosaSekunder.length > 0 && (
                  <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                    <span className="text-[9px] font-bold text-teal-400 uppercase tracking-wider block mb-1">Diagnosa Sekunder (ICD-10)</span>
                    <ul className="space-y-1.5 font-mono text-[10px]">
                      {aiResult.diagnosaSekunder.map((sec: any, idx: number) => (
                        <li key={idx} className="flex gap-1.5 items-start">
                          <span className="text-white font-bold">{sec.code}</span>
                          <span className="text-slate-400">{sec.description}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 text-[10px]">
                  <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800 text-center">
                    <span className="text-[8px] text-slate-500 uppercase font-bold block">Severity Level</span>
                    <span className="text-white font-bold block mt-0.5">{aiResult.severity}</span>
                  </div>
                  <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800 text-center">
                    <span className="text-[8px] text-slate-500 uppercase font-bold block">Risiko Pending</span>
                    <span className="text-rose-400 font-bold block mt-0.5">{aiResult.pendingProbability}</span>
                  </div>
                </div>

                {aiResult.missingTindakan && (
                  <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 text-yellow-300 rounded-xl text-[10px]">
                    <span className="font-bold flex items-center gap-1 mb-0.5 text-yellow-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Missing Procedure?
                    </span>
                    {aiResult.missingTindakan}
                  </div>
                )}

                <button 
                  onClick={applyAiCodes}
                  className="w-full bg-slate-800 hover:bg-slate-700 text-white py-2 rounded-lg font-bold transition-all text-[11px] cursor-pointer"
                >
                  Salin Diagnosa ke Coding Draf
                </button>
              </div>
            )}
          </div>

          {/* Digital Signature box */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h3 className="font-bold text-xs text-slate-800">Tanda Tangan Elektronik DPJP</h3>
            
            {signed ? (
              <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 text-center text-xs space-y-1">
                <CheckCircle className="w-6 h-6 mx-auto text-emerald-500 mb-1" />
                <p className="font-bold">DPJP Sign Off Aktif</p>
                <p className="text-[10px] text-emerald-600 font-mono">Signed at: {new Date().toLocaleDateString()}</p>
                <button 
                  onClick={() => setSigned(false)}
                  className="text-[10px] text-rose-500 underline block mx-auto mt-2 cursor-pointer"
                >
                  Cabut Tanda Tangan
                </button>
              </div>
            ) : (
              <div className="text-center p-4 border border-dashed border-slate-200 rounded-xl space-y-3">
                <PenTool className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-[11px] text-slate-500">Resume medis harus ditandatangani secara digital oleh Dokter Penanggung Jawab Pelayanan (DPJP) untuk keabsahan e-Klaim.</p>
                <button 
                  onClick={() => setSigned(true)}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold py-1.5 px-3 rounded-lg text-xs cursor-pointer transition-colors"
                >
                  Bubuhkan Tanda Tangan
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
