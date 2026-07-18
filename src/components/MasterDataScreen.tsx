/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Search, Star, Shield, Stethoscope, Bed, DollarSign, Plus, CheckCircle, 
  Trash2, Award, UserCheck, CheckSquare, XSquare, Settings 
} from 'lucide-react';
import { ICD10, ICD9CM, Dokter, Poli, Ruangan, Tarif } from '../types';

export default function MasterDataScreen() {
  const [activeSubTab, setActiveSubTab] = useState<'icd10' | 'icd9' | 'tarif' | 'dokter' | 'roles'>('icd10');
  const [data, setData] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Toggle favorite functions
  const handleToggleFavoriteICD10 = async (code: string) => {
    try {
      const res = await fetch('/api/master-data/icd10/toggle-favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const resData = await res.json();
      if (resData.success) {
        // Local update
        const updated = { ...data };
        const found = updated.icd10.find((c: any) => c.code === code);
        if (found) found.isFavorite = resData.isFavorite;
        setData(updated);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleFavoriteICD9 = async (code: string) => {
    try {
      const res = await fetch('/api/master-data/icd9/toggle-favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const resData = await res.json();
      if (resData.success) {
        const updated = { ...data };
        const found = updated.icd9.find((c: any) => c.code === code);
        if (found) found.isFavorite = resData.isFavorite;
        setData(updated);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/master-data');
      const resData = await res.json();
      setData(resData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading || !data) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat Master Data Catalog...</p>
      </div>
    );
  }

  // Filter ICD-10
  const filteredICD10 = data.icd10.filter((item: ICD10) => {
    const query = searchQuery.toLowerCase();
    return item.code.toLowerCase().includes(query) || item.description.toLowerCase().includes(query);
  });

  // Filter ICD-9
  const filteredICD9 = data.icd9.filter((item: ICD9CM) => {
    const query = searchQuery.toLowerCase();
    return item.code.toLowerCase().includes(query) || item.description.toLowerCase().includes(query);
  });

  // Filter Tarif
  const filteredTarif = data.tarif.filter((item: Tarif) => {
    const query = searchQuery.toLowerCase();
    return item.namaTindakan.toLowerCase().includes(query) || item.kelas.toLowerCase().includes(query);
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Katalog Master Data</h2>
        <p className="text-xs text-slate-500">Katalog standar diagnostik, tarif, dokter DPJP, dan otorisasi akses</p>
      </div>

      {/* Sub tabs header */}
      <div className="border-b border-slate-200 flex gap-2">
        <button 
          onClick={() => { setActiveSubTab('icd10'); setSearchQuery(''); }}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'icd10' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          ICD-10 Diagnosa
        </button>
        <button 
          onClick={() => { setActiveSubTab('icd9'); setSearchQuery(''); }}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'icd9' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          ICD-9CM Prosedur
        </button>
        <button 
          onClick={() => { setActiveSubTab('tarif'); setSearchQuery(''); }}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'tarif' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Tarif Tindakan RS
        </button>
        <button 
          onClick={() => { setActiveSubTab('dokter'); setSearchQuery(''); }}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'dokter' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Dokter DPJP & Unit
        </button>
        <button 
          onClick={() => { setActiveSubTab('roles'); setSearchQuery(''); }}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer border-b-2 transition-colors ${activeSubTab === 'roles' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Hak Akses (Role RBAC)
        </button>
      </div>

      {/* Search Bar (except roles tab) */}
      {activeSubTab !== 'roles' && (
        <div className="relative max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Cari kode, deskripsi, atau nama di katalog...`}
            className="w-full bg-white border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs text-slate-800 focus:outline-none focus:border-blue-500"
          />
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
        </div>
      )}

      {/* Active Tab Contents */}
      {activeSubTab === 'icd10' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 text-xs font-bold">
                <th className="p-4">Kode ICD-10</th>
                <th className="p-4">Deskripsi Klinis (Kemenkes)</th>
                <th className="p-4">Kategori Klasifikasi</th>
                <th className="p-4 text-center">Favorit Coder</th>
              </tr>
            </thead>
            <tbody>
              {filteredICD10.map((item: ICD10, idx: number) => (
                <tr key={idx} className="border-b border-slate-50 text-xs hover:bg-slate-50/50">
                  <td className="p-4 font-mono font-bold text-blue-600">{item.code}</td>
                  <td className="p-4 font-semibold text-slate-700">{item.description}</td>
                  <td className="p-4 text-slate-500">{item.category || 'N/A'}</td>
                  <td className="p-4 text-center">
                    <button 
                      onClick={() => handleToggleFavoriteICD10(item.code)}
                      className="p-1.5 hover:bg-amber-50 rounded-lg text-amber-500 cursor-pointer"
                    >
                      <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeSubTab === 'icd9' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 text-xs font-bold">
                <th className="p-4">Kode ICD-9CM</th>
                <th className="p-4">Prosedur / Tindakan Medis</th>
                <th className="p-4 text-center">Favorit Coder</th>
              </tr>
            </thead>
            <tbody>
              {filteredICD9.map((item: ICD9CM, idx: number) => (
                <tr key={idx} className="border-b border-slate-50 text-xs hover:bg-slate-50/50">
                  <td className="p-4 font-mono font-bold text-teal-600">{item.code}</td>
                  <td className="p-4 font-semibold text-slate-700">{item.description}</td>
                  <td className="p-4 text-center">
                    <button 
                      onClick={() => handleToggleFavoriteICD9(item.code)}
                      className="p-1.5 hover:bg-amber-50 rounded-lg text-amber-500 cursor-pointer"
                    >
                      <Star className={`w-4 h-4 ${item.isFavorite ? 'fill-amber-500 text-amber-500' : 'text-slate-300'}`} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeSubTab === 'tarif' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 text-xs font-bold">
                <th className="p-4">Nama Layanan / Tindakan</th>
                <th className="p-4">Kelas Kamar</th>
                <th className="p-4">Tarif Rumah Sakit</th>
              </tr>
            </thead>
            <tbody>
              {filteredTarif.map((item: Tarif, idx: number) => (
                <tr key={idx} className="border-b border-slate-50 text-xs hover:bg-slate-50/50">
                  <td className="p-4 font-semibold text-slate-700">{item.namaTindakan}</td>
                  <td className="p-4"><span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-md font-bold text-[10px]">{item.kelas}</span></td>
                  <td className="p-4 font-mono font-bold text-slate-700">Rp {item.tarifRS.toLocaleString('id-ID')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeSubTab === 'dokter' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.dokter.map((d: Dokter, idx: number) => (
            <div key={idx} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm flex items-start gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-500 rounded-lg shrink-0">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-xs text-slate-800">{d.nama}</h4>
                <p className="text-[10px] text-blue-500 font-medium mt-0.5">{d.spesialisasi}</p>
                <p className="text-[10px] text-slate-400 font-mono mt-1">SIP: {d.sip}</p>
                <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-50">
                  <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                    <CheckCircle className="w-3 h-3" /> SIP Terverifikasi
                  </span>
                  <span className="text-[10px] text-slate-500">Klinik: Penyakit Dalam</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSubTab === 'roles' && (
        <div className="bg-white rounded-xl border border-slate-100 p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Manajemen Hak Akses & Matriks Otorisasi</h3>
            <p className="text-[10px] text-slate-500">Konfigurasi Role-Based Access Control (RBAC) pada menu SIM Casemix Internal</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
              <span className="text-xs font-bold text-slate-800 block">Super Admin</span>
              <span className="text-[10px] text-slate-400 block mt-1">Akses penuh ke seluruh sistem, master, audit logs, dan verifikasi.</span>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
              <span className="text-xs font-bold text-slate-800 block">Coder</span>
              <span className="text-[10px] text-slate-400 block mt-1">Menginput kode diagnosa (ICD-10/9), melakukan grouping INA-CBG.</span>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
              <span className="text-xs font-bold text-slate-800 block">Verifikator</span>
              <span className="text-[10px] text-slate-400 block mt-1">Melakukan checklist audit internal klaim, tanda tangan, approve resubmit.</span>
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
              <span className="text-xs font-bold text-slate-800 block">Dokter DPJP</span>
              <span className="text-[10px] text-slate-400 block mt-1">Melakukan penulisan SOAP, resume klinis, tanda tangan elektronik medis.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
