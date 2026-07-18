/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  UserPlus, Calendar, Eye, Trash2, Edit2, ChevronRight, X, User, 
  MapPin, Clipboard, CheckCircle, Clock, AlertCircle, FileSpreadsheet, Search 
} from 'lucide-react';
import { RegistrasiPasien, Dokter, Poli, Ruangan } from '../types';

interface RegistrasiScreenProps {
  subFilter: string; // "All" | "Rawat Jalan" | "Rawat Inap" | "IGD" | "ICU" | "Operasi"
  onNavigateToCoding: (patientId: string) => void;
  onNavigateToEMR: (patientId: string) => void;
}

export default function RegistrasiScreen({ subFilter, onNavigateToCoding, onNavigateToEMR }: RegistrasiScreenProps) {
  const [patients, setPatients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [master, setMaster] = useState<any>(null);
  
  // Modal controllers
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingPatient, setEditingPatient] = useState<any | null>(null);

  // Form states
  const [nama, setNama] = useState('');
  const [noRM, setNoRM] = useState('');
  const [nik, setNik] = useState('');
  const [noBPJS, setNoBPJS] = useState('');
  const [sep, setSep] = useState('');
  const [rujukan, setRujukan] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan'>('Laki-laki');
  const [alamat, setAlamat] = useState('');
  const [penjamin, setPenjamin] = useState<'BPJS Kesehatan' | 'Umum' | 'Asuransi Swasta'>('BPJS Kesehatan');
  const [dokterId, setDokterId] = useState('');
  const [poliId, setPoliId] = useState('');
  const [ruanganId, setRuanganId] = useState('');
  const [tanggalMasuk, setTanggalMasuk] = useState('');
  const [tanggalPulang, setTanggalPulang] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchPatientsAndMaster = async () => {
    setLoading(true);
    try {
      const patRes = await fetch('/api/patients');
      const patData = await patRes.json();
      setPatients(patData);

      const masRes = await fetch('/api/master-data');
      const masData = await masRes.json();
      setMaster(masData);

      if (masData.dokter.length > 0) setDokterId(masData.dokter[0].id);
      if (masData.poli.length > 0) setPoliId(masData.poli[0].id);
      if (masData.ruangan.length > 0) setRuanganId(masData.ruangan[0].id);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientsAndMaster();
  }, []);

  const resetForm = () => {
    setNama('');
    setNoRM('');
    setNik('');
    setNoBPJS('');
    setSep('');
    setRujukan('');
    setTanggalLahir('');
    setJenisKelamin('Laki-laki');
    setAlamat('');
    setPenjamin('BPJS Kesehatan');
    setTanggalMasuk(new Date().toISOString().substring(0, 16));
    setTanggalPulang('');
    setEditingPatient(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setShowAddModal(true);
  };

  const handleOpenEdit = (patient: any) => {
    setEditingPatient(patient);
    setNama(patient.nama);
    setNoRM(patient.noRM);
    setNik(patient.nik);
    setNoBPJS(patient.noBPJS);
    setSep(patient.sep);
    setRujukan(patient.rujukan);
    setTanggalLahir(patient.tanggalLahir);
    setJenisKelamin(patient.jenisKelamin);
    setAlamat(patient.alamat);
    setPenjamin(patient.penjamin);
    setDokterId(patient.dokterId);
    setPoliId(patient.poliId || '');
    setRuanganId(patient.ruanganId || '');
    setTanggalMasuk(patient.tanggalMasuk ? new Date(patient.tanggalMasuk).toISOString().substring(0, 16) : '');
    setTanggalPulang(patient.tanggalPulang ? new Date(patient.tanggalPulang).toISOString().substring(0, 16) : '');
    setShowAddModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      nama, noRM, nik, noBPJS, sep, rujukan, tanggalLahir, jenisKelamin, alamat, penjamin,
      dokterId, 
      poliId: penjamin === 'BPJS Kesehatan' && !ruanganId ? poliId : undefined,
      ruanganId: ruanganId || undefined,
      tanggalMasuk: new Date(tanggalMasuk).toISOString(),
      tanggalPulang: tanggalPulang ? new Date(tanggalPulang).toISOString() : undefined
    };

    try {
      const url = editingPatient ? `/api/patients/${editingPatient.id}` : '/api/patients';
      const method = editingPatient ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        setShowAddModal(false);
        resetForm();
        fetchPatientsAndMaster();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus registrasi pasien ini?')) return;
    try {
      const res = await fetch(`/api/patients/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchPatientsAndMaster();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading || !master) {
    return (
      <div className="p-8 text-center text-slate-400">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
        <p>Memuat daftar registrasi pasien...</p>
      </div>
    );
  }

  // Filtering based on active subFilter (e.g. Rawat Jalan, Inap, etc.)
  const filteredPatients = patients.filter(p => {
    // Text search query
    const q = searchQuery.toLowerCase();
    const matchesSearch = p.nama.toLowerCase().includes(q) || p.noRM.includes(q) || p.noBPJS.includes(q);

    if (!matchesSearch) return false;

    if (subFilter === 'All') return true;
    if (subFilter === 'Rawat Jalan') return !!p.poliId;
    if (subFilter === 'Rawat Inap') return !!p.ruanganId && !p.ruanganId.includes('icu');
    if (subFilter === 'IGD') return p.rujukan === 'IGD' || p.rujukan.toLowerCase().includes('igd');
    if (subFilter === 'ICU') return p.ruanganId === 'rm-icu1';
    if (subFilter === 'Operasi') return p.hasCoding && p.totalTarifINA > 8000000; // Surgery cases logic simulation

    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-350">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Registrasi Pasien ({subFilter})</h2>
          <p className="text-xs text-slate-500">Manajemen berkas identitas, No BPJS, Nomor SEP, dan status admisi</p>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold px-4 py-2 rounded-xl text-xs cursor-pointer shadow-lg shadow-blue-500/15 transition-all active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          Pasien Baru
        </button>
      </div>

      {/* Filter and Search Panel */}
      <div className="flex flex-wrap gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
        <div className="relative w-full max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari berdasarkan Nama Pasien, No RM, atau No BPJS..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2 text-xs focus:outline-none focus:border-blue-500 text-slate-700 placeholder-slate-400"
          />
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Menampilkan <strong className="text-blue-600">{filteredPatients.length}</strong> Pasien
        </div>
      </div>

      {/* Patients Data Grid */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-slate-600 text-xs font-bold">
                <th className="p-4">Identitas Pasien</th>
                <th className="p-4">Admisi / Penjamin</th>
                <th className="p-4">DPJP & Unit</th>
                <th className="p-4">Status Klaim</th>
                <th className="p-4">Tindakan Admisi</th>
              </tr>
            </thead>
            <tbody>
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                    Tidak ada pasien yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((p) => (
                  <tr key={p.id} className="border-b border-slate-50 text-xs hover:bg-slate-50/40">
                    <td className="p-4">
                      <div>
                        <span className="font-bold text-slate-800 text-sm block">{p.nama}</span>
                        <div className="flex gap-2 items-center text-[11px] text-slate-500 mt-1">
                          <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700 font-bold">RM {p.noRM}</span>
                          <span>|</span>
                          <span>{p.jenisKelamin}</span>
                          <span>|</span>
                          <span>{p.tanggalLahir}</span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono truncate max-w-xs">{p.alamat}</p>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="space-y-1">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${p.penjamin === 'BPJS Kesehatan' ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-600'}`}>
                          {p.penjamin}
                        </span>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          SEP: {p.sep}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono flex items-center gap-1.5 mt-0.5">
                          <Calendar className="w-3.5 h-3.5" /> 
                          {new Date(p.tanggalMasuk).toLocaleDateString('id-ID')}
                          {p.tanggalPulang ? ` - ${new Date(p.tanggalPulang).toLocaleDateString('id-ID')} (${p.los} Hari)` : ' (Rawat)'}
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <div>
                        <span className="font-semibold text-slate-700">{p.dokterName}</span>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {p.ruanganId ? `Ruang: Kamar ${p.ruanganId}` : 'Rawat Jalan'}
                        </p>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${p.hasEMR ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                          <span className="text-[10px] text-slate-500 font-medium">EMR: {p.hasEMR ? 'Lengkap' : 'Belum'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${p.hasCoding ? 'bg-emerald-500' : 'bg-slate-300'}`}></span>
                          <span className="text-[10px] text-slate-500 font-medium">Coding: {p.hasCoding ? 'Sudah' : 'Belum'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`h-2 w-2 rounded-full ${p.verifikasiStatus === 'Approved' ? 'bg-emerald-500' : p.verifikasiStatus === 'Rejected' ? 'bg-rose-500' : 'bg-amber-500'}`}></span>
                          <span className="text-[10px] text-slate-500 font-medium">Verif: {p.verifikasiStatus}</span>
                        </div>
                      </div>
                    </td>

                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => onNavigateToEMR(p.id)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer"
                          title="Isi SOAP / Rekam Medis"
                        >
                          <Clipboard className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => onNavigateToCoding(p.id)}
                          className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg cursor-pointer"
                          title="Melakukan Coding & INA-CBG Grouping"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg cursor-pointer"
                          title="Ubah Identitas"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => handleDelete(p.id)}
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg cursor-pointer"
                          title="Hapus Admisi"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Patient Admisi Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-end">
          <div className="bg-white h-full w-full max-w-lg shadow-2xl p-6 flex flex-col overflow-y-auto animate-in slide-in-from-right duration-300">
            <div className="flex justify-between items-center pb-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800">{editingPatient ? 'Ubah Registrasi Pasien' : 'Registrasi Pasien Admisi Baru'}</h3>
              <button onClick={() => setShowAddModal(false)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 space-y-4 py-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Nama Lengkap Pasien</label>
                  <input type="text" required value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Contoh: Budi Santoso" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Nomor Rekam Medis (No RM)</label>
                  <input type="text" required value={noRM} onChange={(e) => setNoRM(e.target.value)} placeholder="Contoh: 00-34-56" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">NIK Pasien</label>
                  <input type="text" required maxLength={16} value={nik} onChange={(e) => setNik(e.target.value)} placeholder="Masukkan NIK 16 digit" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">No Kartu BPJS</label>
                  <input type="text" value={noBPJS} onChange={(e) => setNoBPJS(e.target.value)} placeholder="Wajib jika penjamin BPJS" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Tanggal Lahir</label>
                  <input type="date" required value={tanggalLahir} onChange={(e) => setTanggalLahir(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Jenis Kelamin</label>
                  <select value={jenisKelamin} onChange={(e: any) => setJenisKelamin(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500">
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-500 mb-1.5 font-bold">Alamat Lengkap (KTP)</label>
                <textarea value={alamat} onChange={(e) => setAlamat(e.target.value)} rows={2} placeholder="Masukkan alamat lengkap RT/RW" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Penjamin / Asuransi</label>
                  <select value={penjamin} onChange={(e: any) => setPenjamin(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500">
                    <option value="BPJS Kesehatan">BPJS Kesehatan</option>
                    <option value="Umum">Umum (Mandiri)</option>
                    <option value="Asuransi Swasta">Asuransi Swasta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Faskes Rujukan Asal</label>
                  <input type="text" value={rujukan} onChange={(e) => setRujukan(e.target.value)} placeholder="Contoh: Puskesmas Gembong" className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Dokter DPJP Pelayanan</label>
                  <select value={dokterId} onChange={(e) => setDokterId(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500">
                    {master.dokter.map((d: Dokter) => (
                      <option key={d.id} value={d.id}>{d.nama}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Kamar / Poliklinik Unit</label>
                  <select value={ruanganId} onChange={(e) => setRuanganId(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500">
                    <option value="">Rawat Jalan / Poliklinik</option>
                    {master.ruangan.map((r: Ruangan) => (
                      <option key={r.id} value={r.id}>Kamar {r.nomor} ({r.kelas})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Tanggal Masuk (Admisi)</label>
                  <input type="datetime-local" required value={tanggalMasuk} onChange={(e) => setTanggalMasuk(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1.5 font-bold">Tanggal Pulang (Discharge)</label>
                  <input type="datetime-local" value={tanggalPulang} onChange={(e) => setTanggalPulang(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 focus:outline-none focus:border-blue-500" />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex gap-3">
                <button type="button" onClick={() => setShowAddModal(false)} className="w-1/2 border border-slate-200 hover:bg-slate-50 py-3 rounded-xl font-semibold transition-all text-slate-600">
                  Batal
                </button>
                <button type="submit" className="w-1/2 bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-xl font-semibold transition-all shadow-lg shadow-blue-500/15">
                  Simpan Registrasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
