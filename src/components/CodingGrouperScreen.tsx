/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Binary, Search, Star, Dna, Settings, CheckCircle2, AlertTriangle, 
  Sparkles, DollarSign, ArrowRight, Loader2, Award, Zap 
} from 'lucide-react';
import { ICD10, ICD9CM } from '../types';

interface CodingGrouperScreenProps {
  initialPatientId?: string;
}

export default function CodingGrouperScreen({ initialPatientId }: CodingGrouperScreenProps) {
  const [patients, setPatients] = useState<any[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  
  const [icd10List, setIcd10List] = useState<ICD10[]>([]);
  const [icd9List, setIcd9List] = useState<ICD9CM[]>([]);
  
  // Search inputs
  const [searchICD10, setSearchICD10] = useState('');
  const [searchICD9, setSearchICD9] = useState('');
  
  // Active draf codes
  const [diagnosaUtama, setDiagnosaUtama] = useState<ICD10 | null>(null);
  const [diagnosaSekunder, setDiagnosaSekunder] = useState<ICD10[]>([]);
  const [prosedur, setProsedur] = useState<ICD9CM[]>([]);

  // Special Procedures Toggles for Grouper
  const [specialProcedures, setSpecialProcedures] = useState({
    nicu: false,
    ventilator: false,
    dialisis: false,
    kemoterapi: false,
    radioterapi: false,
    covid: false,
    trauma: false,
    neonatal: false,
    obstetri: false
  });

  // Grouper Results
  const [grouperResult, setGrouperResult] = useState<any>(null);
  const [groupingLoading, setGroupingLoading] = useState(false);

  // Validations
  const [ruleErrors, setRuleErrors] = useState<string[]>([]);
  const [accuracyScore, setAccuracyScore] = useState(100);

  const fetchInitialData = async () => {
    try {
      const patRes = await fetch('/api/patients');
      const patData = await patRes.json();
      setPatients(patData);

      const masRes = await fetch('/api/master-data');
      const masData = await masRes.json();
      setIcd10List(masData.icd10);
      setIcd9List(masData.icd9);

      if (initialPatientId) {
        setSelectedPatientId(initialPatientId);
      } else if (patData.length > 0) {
        setSelectedPatientId(patData[0].id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchInitialData();
  }, [initialPatientId]);

  // Load Patient EMR and Grouping info when selectedPatientId changes
  useEffect(() => {
    if (!selectedPatientId) return;
    const found = patients.find(p => p.id === selectedPatientId);
    setSelectedPatient(found || null);

    // Fetch EMR to load existing draft codes
    const loadEmr = async () => {
      try {
        const res = await fetch(`/api/medical-records/${selectedPatientId}`);
        const emr = await res.json();
        
        // Match ICD10 primary code object
        const mainObj = icd10List.find(c => c.code === emr.diagnosaUtamaId);
        setDiagnosaUtama(mainObj || null);

        // Match secondary codes
        const secObjs = (emr.diagnosaSekunderIds || []).map((code: string) => icd10List.find(c => c.code === code)).filter(Boolean) as ICD10[];
        setDiagnosaSekunder(secObjs);

        // Match procedures
        const procObjs = (emr.operasiIds || []).map((code: string) => icd9List.find(c => c.code === code)).filter(Boolean) as ICD9CM[];
        setProsedur(procObjs);

        // Also fetch existing Grouper Result
        const gRes = await fetch(`/api/grouper/${selectedPatientId}`);
        const gData = await gRes.json();
        if (gData) {
          setGrouperResult(gData);
          setSpecialProcedures(gData.specialProcedures);
        } else {
          setGrouperResult(null);
          // Default toggles based on patient age/sex or codes
          setSpecialProcedures({
            nicu: false,
            ventilator: procObjs.some(p => p.code === '93.90'),
            dialisis: procObjs.some(p => p.code === '39.95'),
            kemoterapi: procObjs.some(p => p.code === '99.25'),
            radioterapi: false,
            covid: mainObj?.code === 'U07.1',
            trauma: false,
            neonatal: false,
            obstetri: procObjs.some(p => p.code === '74.1')
          });
        }
      } catch (err) {
        console.error(err);
      }
    };

    if (icd10List.length > 0) {
      loadEmr();
    }
  }, [selectedPatientId, patients, icd10List]);

  // Run Rule Validations and accuracy scoring dynamically
  useEffect(() => {
    const errors: string[] = [];
    let score = 100;

    if (!diagnosaUtama) {
      errors.push('Diagnosa Utama (Primary ICD-10) wajib diisi untuk grouping.');
      score -= 30;
    }

    // Sex constraint check
    if (selectedPatient && selectedPatient.jenisKelamin === 'Laki-laki') {
      const obgynCode = (diagnosaUtama?.code || '').startsWith('O');
      const obgynSec = diagnosaSekunder.some(c => c.code.startsWith('O'));
      const obgynProc = prosedur.some(p => p.code === '74.1');
      if (obgynCode || obgynSec || obgynProc) {
        errors.push('Peringatan: Diagnosa atau tindakan Obstetri (SC) terdeteksi pada pasien laki-laki!');
        score -= 40;
      }
    }

    // Duplicate detection check
    const codesList = [diagnosaUtama?.code, ...diagnosaSekunder.map(s => s.code)].filter(Boolean);
    const hasDuplicates = new Set(codesList).size !== codesList.length;
    if (hasDuplicates) {
      errors.push('Dua atau lebih kode ICD-10 yang sama terdeteksi (Duplikasi).');
      score -= 20;
    }

    // Missing procedure correlation check
    if (prosedur.some(p => p.code === '39.95') && !diagnosaSekunder.some(s => s.code === 'N18.5')) {
      errors.push('Saran: Prosedur Hemodialisis diinput namun komorbid CKD stadium 5 (N18.5) belum diinput.');
      score -= 10;
    }

    setRuleErrors(errors);
    setAccuracyScore(Math.max(0, score));
  }, [diagnosaUtama, diagnosaSekunder, prosedur, selectedPatient]);

  // Actions
  const handleAddDiagnosaUtama = (code: ICD10) => {
    setDiagnosaUtama(code);
    setSearchICD10('');
  };

  const handleAddDiagnosaSekunder = (code: ICD10) => {
    if (!diagnosaSekunder.some(s => s.code === code.code)) {
      setDiagnosaSekunder([...diagnosaSekunder, code]);
    }
    setSearchICD10('');
  };

  const handleAddProsedur = (code: ICD9CM) => {
    if (!prosedur.some(p => p.code === code.code)) {
      setProsedur([...prosedur, code]);
    }
    setSearchICD9('');
  };

  const handleRunGrouper = async () => {
    if (!diagnosaUtama) {
      alert('Tolong lengkapi Diagnosa Utama terlebih dahulu.');
      return;
    }
    setGroupingLoading(true);

    try {
      // First, save the updated EMR coding changes to backend
      const emrPayload = {
        registrasiId: selectedPatientId,
        diagnosaUtamaId: diagnosaUtama.code,
        diagnosaSekunderIds: diagnosaSekunder.map(s => s.code),
        operasiIds: prosedur.map(p => p.code),
        komorbid: diagnosaSekunder.map(s => s.description),
        updatedAt: new Date().toISOString()
      };

      await fetch('/api/medical-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emrPayload)
      });

      // Then trigger Grouping
      const groupRes = await fetch('/api/grouper/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrasiId: selectedPatientId })
      });

      const groupData = await groupRes.json();
      setGrouperResult(groupData);
      alert('Grouping Sukses! Tarif klaim INA-CBG berhasil di-generate.');
    } catch (err) {
      console.error(err);
    } finally {
      setGroupingLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Casemix Coder & Grouper INA-CBG</h2>
          <p className="text-xs text-slate-500">Mengkoding diagnosa ICD-10, tindakan ICD-9CM, dan menghitung estimasi tarif klaim</p>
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
        {/* Left Side: Coder Panel */}
        <div className="lg:col-span-2 space-y-6">
          {/* Diagnostic Coding input */}
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-50">
              <div className="flex items-center gap-2 text-slate-800">
                <Binary className="w-5 h-5 text-blue-500" />
                <h3 className="font-bold text-sm">Diagnosis & Procedures Coder</h3>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <Award className={`w-4 h-4 ${accuracyScore > 80 ? 'text-emerald-500' : 'text-amber-500'}`} />
                <span className="font-bold text-slate-700">Accuracy: {accuracyScore}%</span>
              </div>
            </div>

            {/* ICD-10 Auto suggestion search */}
            <div className="space-y-3 text-xs">
              <div className="relative">
                <label className="block text-slate-500 mb-1.5 font-bold">Pencarian Cepat ICD-10 (Diagnosa)</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={searchICD10}
                    onChange={(e) => setSearchICD10(e.target.value)}
                    placeholder="Ketik kode atau deskripsi diagnosa (contoh: COVID, diabetes, J45)..." 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs" 
                  />
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                </div>

                {/* Autocomplete list box */}
                {searchICD10.length > 1 && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto py-1">
                    {icd10List
                      .filter(c => c.code.toLowerCase().includes(searchICD10.toLowerCase()) || c.description.toLowerCase().includes(searchICD10.toLowerCase()))
                      .map((c, iIdx) => (
                        <div key={iIdx} className="px-4 py-2.5 hover:bg-slate-50 cursor-pointer flex justify-between items-center text-xs border-b border-slate-50">
                          <div>
                            <span className="font-mono font-bold text-blue-600 mr-2">{c.code}</span>
                            <span className="text-slate-700 font-semibold">{c.description}</span>
                          </div>
                          <div className="flex gap-1.5">
                            <button onClick={() => handleAddDiagnosaUtama(c)} className="bg-blue-600 text-white px-2 py-0.5 rounded text-[10px] font-bold">Utama</button>
                            <button onClick={() => handleAddDiagnosaSekunder(c)} className="bg-slate-100 text-slate-600 px-2 py-0.5 rounded text-[10px] font-bold">Sekunder</button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* ICD-9CM Auto suggestion search */}
              <div className="relative">
                <label className="block text-slate-500 mb-1.5 font-bold">Pencarian Cepat ICD-9CM (Prosedur / Operasi)</label>
                <div className="relative">
                  <input 
                    type="text" 
                    value={searchICD9}
                    onChange={(e) => setSearchICD9(e.target.value)}
                    placeholder="Ketik tindakan medis (contoh: HD, SC, appendectomy, 39.95)..." 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs" 
                  />
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                </div>

                {/* Autocomplete list box */}
                {searchICD9.length > 1 && (
                  <div className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg max-h-48 overflow-y-auto py-1">
                    {icd9List
                      .filter(c => c.code.toLowerCase().includes(searchICD9.toLowerCase()) || c.description.toLowerCase().includes(searchICD9.toLowerCase()))
                      .map((c, iIdx) => (
                        <div 
                          key={iIdx} 
                          onClick={() => handleAddProsedur(c)}
                          className="px-4 py-2.5 hover:bg-slate-50 cursor-pointer flex gap-3 text-xs border-b border-slate-50"
                        >
                          <span className="font-mono font-bold text-teal-600">{c.code}</span>
                          <span className="text-slate-700 font-semibold">{c.description}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>

            {/* Draf coding listings */}
            <div className="space-y-4 pt-3 border-t border-slate-50 text-xs">
              {/* Primary diagnosis */}
              <div>
                <span className="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mb-2">Diagnosa Utama (Primer)</span>
                {diagnosaUtama ? (
                  <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-xl flex justify-between items-center">
                    <div>
                      <span className="font-mono font-bold text-blue-600 text-sm">{diagnosaUtama.code}</span>
                      <p className="font-semibold text-slate-700 mt-0.5">{diagnosaUtama.description}</p>
                    </div>
                    <button onClick={() => setDiagnosaUtama(null)} className="text-xs text-rose-500 underline cursor-pointer">Hapus</button>
                  </div>
                ) : (
                  <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center text-slate-400">
                    Belum ada diagnosa utama diinput. Cari kode di atas.
                  </div>
                )}
              </div>

              {/* Secondary diagnosis list */}
              <div>
                <span className="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mb-2">Diagnosa Sekunder (Komorbid / Komplikasi)</span>
                {diagnosaSekunder.length > 0 ? (
                  <div className="space-y-1.5">
                    {diagnosaSekunder.map((sec, idx) => (
                      <div key={idx} className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg flex justify-between items-center">
                        <div>
                          <span className="font-mono font-bold text-slate-700">{sec.code}</span>
                          <span className="text-slate-600 font-semibold ml-2">{sec.description}</span>
                        </div>
                        <button 
                          onClick={() => setDiagnosaSekunder(diagnosaSekunder.filter(s => s.code !== sec.code))} 
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 border border-dashed border-slate-200 rounded-xl text-center text-slate-400">
                    Tidak ada diagnosa sekunder.
                  </div>
                )}
              </div>

              {/* Procedures list */}
              <div>
                <span className="block text-slate-400 font-bold uppercase tracking-wider text-[9px] mb-2">Prosedur / Operasi Medis (ICD-9CM)</span>
                {prosedur.length > 0 ? (
                  <div className="space-y-1.5">
                    {prosedur.map((proc, idx) => (
                      <div key={idx} className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg flex justify-between items-center">
                        <div>
                          <span className="font-mono font-bold text-teal-600">{proc.code}</span>
                          <span className="text-slate-600 font-semibold ml-2">{proc.description}</span>
                        </div>
                        <button 
                          onClick={() => setProsedur(prosedur.filter(p => p.code !== proc.code))} 
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 border border-dashed border-slate-200 rounded-xl text-center text-slate-400">
                    Tidak ada tindakan medis diinput.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Validations warnings list */}
          {ruleErrors.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/20 text-amber-800 p-4 rounded-xl text-xs space-y-2">
              <span className="font-bold flex items-center gap-1.5 text-amber-600">
                <AlertTriangle className="w-4 h-4 shrink-0" /> Rule Validation Checks ({ruleErrors.length})
              </span>
              <ul className="list-disc pl-5 space-y-1 text-slate-700 font-semibold">
                {ruleErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right Side: INA-CBG Grouper Calculations */}
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-50 text-slate-800">
              <Dna className="w-5 h-5 text-emerald-500" />
              <h3 className="font-bold text-sm">INA-CBG Grouper Engine</h3>
            </div>

            {/* Special procedure toggles */}
            <div className="space-y-3.5 text-xs">
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">Special Procedure Top-up</span>
              
              <div className="grid grid-cols-2 gap-2.5">
                {Object.keys(specialProcedures).map((procKey) => {
                  const val = (specialProcedures as any)[procKey];
                  return (
                    <label key={procKey} className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-100 rounded-lg cursor-pointer hover:bg-slate-100/50">
                      <input 
                        type="checkbox" 
                        checked={val} 
                        onChange={() => setSpecialProcedures({
                          ...specialProcedures,
                          [procKey]: !val
                        })} 
                        className="rounded border-slate-300 text-blue-600" 
                      />
                      <span className="capitalize font-medium text-slate-700 text-[10px]">{procKey}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Run Grouper Button */}
            <button 
              onClick={handleRunGrouper}
              disabled={groupingLoading || !diagnosaUtama}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/15 disabled:opacity-50 transition-all active:scale-95"
            >
              {groupingLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Grouping Otomatis...
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 text-amber-300" />
                  Generate INA-CBG Code
                </>
              )}
            </button>

            {/* Grouper Output results */}
            {grouperResult && (
              <div className="pt-4 border-t border-slate-50 space-y-4 text-xs">
                <div className="p-3 bg-slate-900 text-white rounded-xl">
                  <span className="text-[8px] text-blue-400 font-bold block uppercase tracking-wider">Hasil INA-CBG</span>
                  <span className="text-lg font-black font-mono block text-emerald-400 mt-1">{grouperResult.code}</span>
                  <p className="text-[10px] text-slate-300 leading-normal mt-1">{grouperResult.description}</p>
                </div>

                <div className="space-y-2 font-mono text-[10px] text-slate-600">
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span>Severity Level:</span>
                    <span className="font-bold text-slate-800">Level {grouperResult.severity}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span>Case-Mix Group (CMG):</span>
                    <span className="font-bold text-slate-800 text-right truncate max-w-[150px]">{grouperResult.cmg}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span>Tarif RS (Rill):</span>
                    <span className="font-bold text-slate-800">Rp {grouperResult.tarifRS.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-50">
                    <span>Reimbursment INA-CBG:</span>
                    <span className="font-bold text-blue-600">Rp {grouperResult.tarifINACBG.toLocaleString('id-ID')}</span>
                  </div>
                  {grouperResult.topUp > 0 && (
                    <div className="flex justify-between py-1 border-b border-slate-50">
                      <span>Prosedur Topup:</span>
                      <span className="font-bold text-emerald-600">+ Rp {grouperResult.topUp.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>

                {/* Profit/loss indicator */}
                {grouperResult.tarifINACBG - grouperResult.tarifRS >= 0 ? (
                  <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-800 flex justify-between items-center text-[11px] font-bold">
                    <span>Margin Efisiensi Biaya:</span>
                    <span className="font-mono text-emerald-600">+ Rp {(grouperResult.tarifINACBG - grouperResult.tarifRS).toLocaleString('id-ID')}</span>
                  </div>
                ) : (
                  <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 flex justify-between items-center text-[11px] font-bold">
                    <span>Defisit Pembiayaan (Loss):</span>
                    <span className="font-mono text-rose-600">Rp {(grouperResult.tarifINACBG - grouperResult.tarifRS).toLocaleString('id-ID')}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
