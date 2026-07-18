/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// User and Session Roles
export type UserRole =
  | 'Super Admin'
  | 'Direktur'
  | 'Manajer Casemix'
  | 'Kepala Rekam Medis'
  | 'Coder'
  | 'Verifikator Internal'
  | 'Dokter DPJP'
  | 'Perawat'
  | 'Unit Penunjang'
  | 'Kasir'
  | 'Keuangan'
  | 'Admin BPJS'
  | 'Auditor'
  | 'Viewer';

export interface User {
  id: string; // UUID
  username: string;
  email: string;
  role: UserRole;
  fullName: string;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string; // QR Base32 secret mock
  createdAt: string;
  isDeleted: boolean;
}

// Master Data Types
export interface Dokter {
  id: string;
  nama: string;
  spesialisasi: string;
  sip: string;
  status: 'Aktif' | 'Nonaktif';
}

export interface Poli {
  id: string;
  nama: string;
  kodeBPJS: string;
}

export interface Bangsal {
  id: string;
  nama: string;
  kapasitas: number;
}

export interface Ruangan {
  id: string;
  bangsalId: string;
  nomor: string;
  kelas: 'Kelas 1' | 'Kelas 2' | 'Kelas 3' | 'VIP' | 'VVIP';
  status: 'Tersedia' | 'Penuh';
}

export interface ICD10 {
  code: string;
  description: string;
  category?: string;
  isFavorite?: boolean;
}

export interface ICD9CM {
  code: string;
  description: string;
  isFavorite?: boolean;
}

export interface Tarif {
  id: string;
  namaTindakan: string;
  kelas: 'Kelas 1' | 'Kelas 2' | 'Kelas 3' | 'VIP' | 'VVIP';
  tarifRS: number;
}

// Patient Registration
export interface RegistrasiPasien {
  id: string; // UUID
  noRM: string;
  nik: string;
  noBPJS: string;
  sep: string;
  rujukan: string;
  nama: string;
  tanggalLahir: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  alamat: string;
  penjamin: 'BPJS Kesehatan' | 'Umum' | 'Asuransi Swasta';
  dokterId: string;
  poliId?: string; // Rawat Jalan
  ruanganId?: string; // Rawat Inap/ICU
  tanggalMasuk: string;
  tanggalPulang?: string;
  los?: number; // Length of Stay (auto-calculated)
  status: 'Terdaftar' | 'Rawat' | 'Pulang' | 'Batal';
  isDeleted: boolean;
  createdAt: string;
}

// Medical Record / EMR Resume
export interface RekamMedis {
  id: string; // UUID
  registrasiId: string;
  resumeMedis: string;
  soap: string;
  diagnosaUtamaId?: string; // ICD10 code
  diagnosaSekunderIds: string[]; // ICD10 codes
  komplikasi: string[];
  komorbid: string[];
  operasiIds: string[]; // ICD9CM codes
  tindakanLain: string;
  laboratorium: string; // PDF / Text results
  radiologi: string; // Text results
  obat: string;
  kondisiPulang: 'Sembuh' | 'Perbaikan' | 'Belum Sembuh' | 'Meninggal' | 'Rujuk';
  suratKontrol?: string;
  digitalSignatureDPJP?: string;
  updatedAt: string;
}

// Coding Log
export interface CodingLog {
  id: string;
  registrasiId: string;
  coderId: string;
  diagnosaUtamaCode: string;
  diagnosaSekunderCodes: string[];
  prosedurCodes: string[]; // ICD9
  accuracyScore: number; // 0-100
  aiSeverity: 'Mild' | 'Moderate' | 'Severe';
  aiDrgPrediction: string;
  createdAt: string;
}

// INA-CBG Grouper Result
export interface GrouperResult {
  id: string;
  registrasiId: string;
  code: string; // e-Klaim Code e.g., "K-4-10-III"
  description: string;
  severity: 1 | 2 | 3;
  cmg: string; // Case-Mix Main Group
  specialCMG?: string; // Special Procedure Top-up
  tarifINACBG: number;
  tarifRS: number;
  topUp: number;
  specialProcedures: {
    nicu: boolean;
    ventilator: boolean;
    dialisis: boolean;
    kemoterapi: boolean;
    radioterapi: boolean;
    covid: boolean;
    trauma: boolean;
    neonatal: boolean;
    obstetri: boolean;
  };
  groupedAt: string;
}

// Internal Verification
export interface VerifikasiInternal {
  id: string;
  registrasiId: string;
  verifikatorId: string;
  checklistResume: boolean;
  checklistSEP: boolean;
  checklistCoding: boolean;
  checklistLOS: boolean;
  checklistObat: boolean;
  checklistOperasi: boolean;
  checklistLab: boolean;
  checklistRadiologi: boolean;
  status: 'Approved' | 'Rejected' | 'Pending';
  catatan: string;
  digitalSignatureVerifikator?: string;
  verifiedAt?: string;
}

// Claims Management (Pending & Dispute)
export interface PendingKlaim {
  id: string;
  registrasiId: string;
  alasanPending: string;
  tanggal: string;
  petugasId: string;
  status: 'Draft' | 'Resolved' | 'Unresolved';
  perbaikanNote?: string;
  uploadedRevisionUrl?: string;
  resubmittedAt?: string;
  riwayat: string[]; // History logs
}

export interface DisputeKlaim {
  id: string;
  registrasiId: string;
  alasan: string;
  perbaikan: string;
  timeline: { title: string; date: string; description: string }[];
  lampiran: { name: string; url: string }[];
  status: 'Open' | 'In Progress' | 'Resolved';
}

// e-Klaim Submissions
export interface EKlaimSubmission {
  id: string;
  registrasiId: string;
  xmlPayload: string;
  pdfUrl?: string;
  status: 'Success' | 'Failed' | 'Pending';
  submittedAt: string;
  history: string[];
  errorLog?: string;
}

// Audit Trail Log
export interface AuditLog {
  id: string;
  userId: string;
  username: string;
  role: string;
  action: string;
  module: string;
  ip: string;
  timestamp: string;
  details?: string;
}

// WhatsApp/Telegram notification
export interface Notification {
  id: string;
  type: 'WhatsApp' | 'Telegram' | 'Email';
  recipient: string;
  message: string;
  status: 'Sent' | 'Failed' | 'Pending';
  createdAt: string;
}
