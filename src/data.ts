/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ICD10, ICD9CM, Dokter, Poli, Bangsal, Ruangan, Tarif, RegistrasiPasien, RekamMedis, VerifikasiInternal, PendingKlaim, DisputeKlaim, GrouperResult, User, AuditLog } from './types';

// Users list (required for authentication)
export const INITIAL_USERS: User[] = [
  {
    id: 'usr-1',
    username: 'admin',
    email: 'admin@sebeningkasih.com',
    role: 'Super Admin',
    fullName: 'Pratama Adi, S.Kom',
    twoFactorEnabled: true,
    twoFactorSecret: 'MOCKSECRET2FA12345',
    createdAt: '2025-01-10T08:00:00Z',
    isDeleted: false
  },
  {
    id: 'usr-2',
    username: 'dir',
    email: 'direktur@sebeningkasih.com',
    role: 'Direktur',
    fullName: 'dr. H. Rahmat Basuki, M.Kes',
    twoFactorEnabled: true,
    twoFactorSecret: 'DIREKTUR2FASECRET999',
    createdAt: '2025-01-12T09:00:00Z',
    isDeleted: false
  },
  {
    id: 'usr-3',
    username: 'coder1',
    email: 'coder1@sebeningkasih.com',
    role: 'Coder',
    fullName: 'Siti Aminah, A.Md.PK',
    twoFactorEnabled: false,
    createdAt: '2025-02-01T10:00:00Z',
    isDeleted: false
  },
  {
    id: 'usr-4',
    username: 'verif1',
    email: 'verif1@sebeningkasih.com',
    role: 'Verifikator Internal',
    fullName: 'dr. Hendra Wijaya',
    twoFactorEnabled: true,
    twoFactorSecret: 'VERIF2FASECRET444',
    createdAt: '2025-02-05T08:30:00Z',
    isDeleted: false
  },
  {
    id: 'usr-5',
    username: 'dpjp1',
    email: 'dpjp.budi@sebeningkasih.com',
    role: 'Dokter DPJP',
    fullName: 'dr. Budi Santoso, Sp.PD',
    twoFactorEnabled: false,
    createdAt: '2025-02-10T11:00:00Z',
    isDeleted: false
  }
];

// Doctors (Master Data) - Empty initially, filled via Live sync / SQL import
export const MOCK_DOKTER: Dokter[] = [];

// Polyclinics (Master Data) - Empty initially, filled via Live sync / SQL import
export const MOCK_POLI: Poli[] = [];

// Wards (Master Data) - Empty initially, filled via Live sync / SQL import
export const MOCK_BANGSAL: Bangsal[] = [];

// Rooms (Master Data) - Empty initially, filled via Live sync / SQL import
export const MOCK_RUANGAN: Ruangan[] = [];

// ICD-10 Diagnoses Catalog - Empty initially, filled via Live sync / SQL import
export const MOCK_ICD10: ICD10[] = [];

// ICD-9CM Procedures Catalog - Empty initially, filled via Live sync / SQL import
export const MOCK_ICD9CM: ICD9CM[] = [];

// Tarif RS Catalog - Empty initially, filled via Live sync / SQL import
export const MOCK_TARIF: Tarif[] = [];

// Initial Registrations (Pasien) - Empty initially, filled via Live sync / SQL import
export const INITIAL_REGISTRASI: RegistrasiPasien[] = [];

// Initial EMR Records - Empty initially, filled via Live sync / SQL import
export const INITIAL_REKAM_MEDIS: RekamMedis[] = [];

// Initial Grouper Results - Empty initially
export const INITIAL_GROUPER_RESULTS: GrouperResult[] = [];

// Initial Verifikasi Internal - Empty initially
export const INITIAL_VERIFIKASI: VerifikasiInternal[] = [];

// Initial Pending Klaim - Empty initially
export const INITIAL_PENDING: PendingKlaim[] = [];

// Initial Dispute Klaim - Empty initially
export const INITIAL_DISPUTE: DisputeKlaim[] = [];

// Initial Audit Trail Logs - Empty initially
export const INITIAL_AUDIT_LOGS: AuditLog[] = [];
