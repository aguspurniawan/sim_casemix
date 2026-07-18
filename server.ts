/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import mysql from 'mysql2/promise';

// Load env vars
dotenv.config();

// Import types and initial mock seeders
import { 
  INITIAL_USERS, 
  MOCK_DOKTER, 
  MOCK_POLI, 
  MOCK_BANGSAL, 
  MOCK_RUANGAN, 
  MOCK_ICD10, 
  MOCK_ICD9CM, 
  MOCK_TARIF, 
  INITIAL_REGISTRASI, 
  INITIAL_REKAM_MEDIS, 
  INITIAL_GROUPER_RESULTS, 
  INITIAL_VERIFIKASI, 
  INITIAL_PENDING, 
  INITIAL_DISPUTE, 
  INITIAL_AUDIT_LOGS 
} from './src/data';
import { 
  RegistrasiPasien, 
  RekamMedis, 
  VerifikasiInternal, 
  PendingKlaim, 
  DisputeKlaim, 
  GrouperResult, 
  AuditLog, 
  User, 
  UserRole 
} from './src/types';

const app = express();
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));

const PORT = 3000;

// Initialize Gemini SDK with telemetry header
const geminiApiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;

if (geminiApiKey) {
  ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Relational In-Memory Database (Seeded on start)
const db = {
  users: [...INITIAL_USERS] as User[],
  dokter: [...MOCK_DOKTER],
  poli: [...MOCK_POLI],
  bangsal: [...MOCK_BANGSAL],
  ruangan: [...MOCK_RUANGAN],
  icd10: [...MOCK_ICD10],
  icd9: [...MOCK_ICD9CM],
  tarif: [...MOCK_TARIF],
  registrasi: [...INITIAL_REGISTRASI] as RegistrasiPasien[],
  rekamMedis: [...INITIAL_REKAM_MEDIS] as RekamMedis[],
  grouper: [...INITIAL_GROUPER_RESULTS] as GrouperResult[],
  verifikasi: [...INITIAL_VERIFIKASI] as VerifikasiInternal[],
  pending: [...INITIAL_PENDING] as PendingKlaim[],
  dispute: [...INITIAL_DISPUTE] as DisputeKlaim[],
  audits: [...INITIAL_AUDIT_LOGS] as AuditLog[],
  integrationConfig: [{
    id: 'config-1',
    kodeRS: '3318111',
    encryptionKey: 'd8136a4cce3da4d85ca47c32f1f55fb524564e127eb42929fb86fa208d2d3d41',
    webServiceInacbgUrl: 'https://inacbg.kemkes.go.id/dc/ws.php',
    serverEklaimInacbgUrl: 'http://10.103.16.22/E-Klaim/',
    vclaimEnabled: true,
    vclaimHost: 'new-api.bpjs-kesehatan.go.id',
    vclaimPort: '8080',
    vclaimConsumerId: '29678',
    vclaimConsumerSecret: '7fSCB9BC1F',
    vclaimServiceName: 'new-vclaim-rest',
    vclaimKodeRS: '0158R011',
    covidUnggahUri: 'https://new-api.bpjs-kesehatan.go.id:8080/wsKLB/verifKLB/berkaskirim',
    covidHapusUri: 'https://new-api.bpjs-kesehatan.go.id:8080/wsKLB/verifKLB/hapus',
    covidKirimUri: 'https://inacbg.kemkes.go.id/dc/bpjs_rekap_covid19_dummy.php',
    covidStatusUri: 'https://new-api.bpjs-kesehatan.go.id:8080/wsKLB/verifKLB/pengajuan/klaim',
    updatedAt: new Date().toISOString()
  }] as any[]
};

// Current authenticated user (simulated session)
let currentUser: User | null = INITIAL_USERS[0]; // Defaults to Super Admin for easy development preview

import fs from 'fs';
import readline from 'readline';

interface ParsedSqlDb {
  tableNames: string[];
  schemaMap: Record<string, string[]>;
  data: Record<string, Record<string, string>[]>;
}

let parsedSqlDb: ParsedSqlDb | null = null;

// Helper to parse SQL Row Values safely (respects quotes, escapes and commas)
function parseSqlRowValues(str: string): string[] {
  const values: string[] = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';
  let escaped = false;
  
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (escaped) {
      current += char;
      escaped = false;
    } else if (char === '\\') {
      escaped = true;
    } else if ((char === "'" || char === '"') && !inQuote) {
      inQuote = true;
      quoteChar = char;
    } else if (char === quoteChar && inQuote) {
      inQuote = false;
      quoteChar = '';
    } else if (char === ',' && !inQuote) {
      values.push(current.trim().replace(/^'|'$/g, '').replace(/^"|"$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim().replace(/^'|'$/g, '').replace(/^"|"$/g, ''));
  return values;
}

async function parseSqlDumpFile(filePath: string): Promise<ParsedSqlDb> {
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  const schemaMap: Record<string, string[]> = {};
  const data: Record<string, Record<string, string>[]> = {};
  const tableNamesSet = new Set<string>();

  let currentTable: string | null = null;
  let inCreateTable = false;

  for await (const line of rl) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    // Detect CREATE TABLE
    const createTableMatch = trimmedLine.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_\-]+)`?/i);
    if (createTableMatch) {
      currentTable = createTableMatch[1];
      tableNamesSet.add(currentTable);
      schemaMap[currentTable] = [];
      data[currentTable] = [];
      inCreateTable = true;
      continue;
    }

    // Detect end of CREATE TABLE
    if (inCreateTable && trimmedLine.startsWith(')') && trimmedLine.includes(';')) {
      inCreateTable = false;
      currentTable = null;
      continue;
    }

    // Inside CREATE TABLE: Extract columns
    if (inCreateTable && currentTable) {
      const isConstraint = trimmedLine.match(/^(PRIMARY\s+KEY|KEY|INDEX|UNIQUE|CONSTRAINT|FOREIGN\s+KEY|FULLTEXT)/i);
      if (!isConstraint) {
        const colMatch = trimmedLine.match(/^`?([a-zA-Z0-9_\-]+)`?/);
        if (colMatch) {
          const columnName = colMatch[1];
          const lowerCol = columnName.toLowerCase();
          if (!['primary', 'key', 'index', 'unique', 'constraint', 'foreign'].includes(lowerCol)) {
            schemaMap[currentTable].push(columnName);
          }
        }
      }
      continue;
    }

    // Detect INSERT INTO statements
    const insertMatch = trimmedLine.match(/INSERT\s+INTO\s+`?([a-zA-Z0-9_\-]+)`?\s*(?:\(([^)]+)\))?\s*VALUES\s*(.+)/i);
    if (insertMatch) {
      const tableName = insertMatch[1];
      const colListStr = insertMatch[2];
      let valuesPart = insertMatch[3];

      if (!tableNamesSet.has(tableName)) {
        tableNamesSet.add(tableName);
        schemaMap[tableName] = [];
        data[tableName] = [];
      }

      let columns: string[] = schemaMap[tableName] || [];
      if (columns.length === 0 && colListStr) {
        columns = colListStr.split(',').map(c => c.trim().replace(/`/g, ''));
        schemaMap[tableName] = columns;
      }

      if (valuesPart.endsWith(';')) {
        valuesPart = valuesPart.slice(0, -1);
      }

      const tuples: string[] = [];
      let currentTuple = '';
      let depth = 0;
      let insideQuote = false;
      let quoteChar = '';
      let escaped = false;

      for (let i = 0; i < valuesPart.length; i++) {
        const char = valuesPart[i];
        if (escaped) {
          currentTuple += char;
          escaped = false;
        } else if (char === '\\') {
          currentTuple += char;
          escaped = true;
        } else if ((char === "'" || char === '"') && !insideQuote) {
          currentTuple += char;
          insideQuote = true;
          quoteChar = char;
        } else if (char === quoteChar && insideQuote) {
          currentTuple += char;
          insideQuote = false;
          quoteChar = '';
        } else if (char === '(' && !insideQuote) {
          depth++;
          if (depth === 1) {
            currentTuple = '';
          } else {
            currentTuple += char;
          }
        } else if (char === ')' && !insideQuote) {
          depth--;
          if (depth === 0) {
            tuples.push(currentTuple);
          } else {
            currentTuple += char;
          }
        } else {
          if (depth > 0) {
            currentTuple += char;
          }
        }
      }

      for (const t of tuples) {
        if (data[tableName].length >= 2000) break;
        const rowVals = parseSqlRowValues(t);
        const record: Record<string, string> = {};
        
        for (let idx = 0; idx < rowVals.length; idx++) {
          const colName = columns[idx] || `col_${idx + 1}`;
          record[colName] = rowVals[idx];
          
          if (!schemaMap[tableName].includes(colName)) {
            schemaMap[tableName].push(colName);
          }
        }
        data[tableName].push(record);
      }
    }
  }

  return {
    tableNames: Array.from(tableNamesSet),
    schemaMap,
    data
  };
}

function fetchEMRDetailsFromUploadedSql(noreg: string, schemaMap: Record<string, string[]>, customMapping?: any) {
  const findTable = (key: string, candidates: string[]) => {
    if (customMapping?.tables?.[key]) {
      return customMapping.tables[key];
    }
    const tableNames = Object.keys(schemaMap);
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return null;
  };

  const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
    const [tableKey, columnKey] = key.split('.');
    if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
      return customMapping.columns[tableKey][columnKey];
    }
    if (!tableName || !schemaMap[tableName]) return defaultCol;
    const columns = schemaMap[tableName];
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return columns[0] || defaultCol;
  };

  let resume: any = null;
  let labs: any[] = [];
  let rads: any[] = [];
  let obats: any[] = [];
  let codes10: any[] = [];
  let codes9: any[] = [];
  let tindakans: any[] = [];

  if (!parsedSqlDb) return { resume, labs, rads, obats, codes10, codes9, tindakans };

  // 1. Resume
  const resumeTbl = findTable('resume', ['ri_resume', 'resume_medis', 'resume', 'ri_resume_medis', 'resume_ranap', 'resume_ralan', 'emr_resume', 'ri_resume_pasien']);
  if (resumeTbl) {
    const resNoreg = findColumn(resumeTbl, 'resume.noreg', ['noreg', 'no_reg', 'no_registrasi', 'noregister'], 'noreg');
    const resKeluhan = findColumn(resumeTbl, 'resume.keluhanutama', ['keluhanutama', 'keluhan_utama', 'keluhan', 'anamnesa'], 'keluhanutama');
    const resRiwayat = findColumn(resumeTbl, 'resume.riwayatpenyakit', ['riwayatpenyakit', 'riwayat_penyakit', 'rpd'], 'riwayatpenyakit');
    const resDiagMasuk = findColumn(resumeTbl, 'resume.diagnosamasuk', ['diagnosamasuk', 'diagnosa_masuk'], 'diagnosamasuk');
    const resDiagUtama = findColumn(resumeTbl, 'resume.diagnosautama', ['diagnosautama', 'diagnosa_utama'], 'diagnosautama');
    const resTd = findColumn(resumeTbl, 'resume.tekanandarah', ['tekanandarah', 'tensi', 'td'], 'tekanandarah');
    const resSuhu = findColumn(resumeTbl, 'resume.suhu', ['suhu', 'temp'], 'suhu');
    const resHr = findColumn(resumeTbl, 'resume.hr', ['hr', 'nadi'], 'hr');
    const resRr = findColumn(resumeTbl, 'resume.rr', ['rr', 'nafas'], 'rr');
    const resKesadaran = findColumn(resumeTbl, 'resume.kesadaran', ['kesadaran', 'gcs'], 'kesadaran');
    const resLab = findColumn(resumeTbl, 'resume.laboratorium', ['laboratorium', 'lab'], 'laboratorium');
    const resRad = findColumn(resumeTbl, 'resume.radiologi', ['radiologi', 'rad'], 'radiologi');
    const resObat = findColumn(resumeTbl, 'resume.obatyangdiberikan', ['obatyangdiberikan', 'obat', 'resep'], 'obatyangdiberikan');
    const resSubjektif = findColumn(resumeTbl, 'resume.subjektif', ['subjektif', 'subjek', 'keluhan', 's_keluhan', 's'], 'keluhanutama');
    const resObjektif = findColumn(resumeTbl, 'resume.objektif', ['objektif', 'objek', 'pemeriksaan_fisik', 'o_pemeriksaan', 'o'], 'tekanandarah');
    const resAsesmen = findColumn(resumeTbl, 'resume.asesmen', ['asesmen', 'assessment', 'analisa', 'a_analisa', 'a'], 'diagnosautama');
    const resPlanning = findColumn(resumeTbl, 'resume.planning', ['planning', 'plan', 'penatalaksanaan', 'p_penatalaksanaan', 'p'], 'obatyangdiberikan');

    const tblData = parsedSqlDb.data[resumeTbl] || [];
    const matched = tblData.find(r => r[resNoreg] === noreg);
    if (matched) {
      resume = {
        keluhanutama: matched[resKeluhan] || '',
        riwayatpenyakit: matched[resRiwayat] || '',
        diagnosamasuk: matched[resDiagMasuk] || '',
        diagnosautama: matched[resDiagUtama] || '',
        tekanandarah: matched[resTd] || '',
        suhu: matched[resSuhu] || '',
        hr: matched[resHr] || '',
        rr: matched[resRr] || '',
        kesadaran: matched[resKesadaran] || '',
        laboratorium: matched[resLab] || '',
        radiologi: matched[resRad] || '',
        obatyangdiberikan: matched[resObat] || '',
        subjektif: matched[resSubjektif] || '',
        objektif: matched[resObjektif] || '',
        asesmen: matched[resAsesmen] || '',
        planning: matched[resPlanning] || ''
      };
    }
  }

  // 2. Lab
  const labTbl = findTable('lab', ['hasil_lab', 'lab_hasil', 'pemeriksaan_lab', 'detail_lab', 'hasil_laboratorium']);
  if (labTbl) {
    const labNoreg = findColumn(labTbl, 'lab.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const labNilai = findColumn(labTbl, 'lab.nilai', ['nilai', 'hasil_nilai', 'hasil'], 'nilai');
    const labRujukan = findColumn(labTbl, 'lab.nilai_rujukan', ['nilai_rujukan', 'rujukan', 'nilai_normal'], 'nilai_rujukan');
    const labSatuan = findColumn(labTbl, 'lab.satuan', ['satuan'], 'satuan');
    const labKet = findColumn(labTbl, 'lab.keterangan', ['keterangan', 'ket'], 'keterangan');
    const labTgl = findColumn(labTbl, 'lab.tglinput', ['tglinput', 'tgl_input', 'tgl_periksa'], 'tglinput');

    const tblData = parsedSqlDb.data[labTbl] || [];
    labs = tblData.filter(r => r[labNoreg] === noreg).map(r => ({
      nilai: r[labNilai] || '',
      nilai_rujukan: r[labRujukan] || '',
      satuan: r[labSatuan] || '',
      keterangan: r[labKet] || '',
      tglinput: r[labTgl] || ''
    }));
  }

  // 3. Radiology
  const radTbl = findTable('radiologi', ['hasil_radiologi', 'radiologi_hasil', 'pemeriksaan_radiologi', 'detail_radiologi', 'hasil_rad', 'hasil_rontgen']);
  if (radTbl) {
    const radNoreg = findColumn(radTbl, 'radiologi.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const radUraian = findColumn(radTbl, 'radiologi.uraian', ['uraian', 'hasil_radiologi', 'hasil', 'bacaan'], 'uraian');

    const tblData = parsedSqlDb.data[radTbl] || [];
    rads = tblData.filter(r => r[radNoreg] === noreg).map(r => ({
      uraian: r[radUraian] || ''
    }));
  }

  // 4. Obat
  const obatTbl = findTable('obat', ['obat', 'resep_obat', 'detail_obat', 'pemberian_obat', 'resep']);
  if (obatTbl) {
    const obatNoreg = findColumn(obatTbl, 'obat.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const obatNama = findColumn(obatTbl, 'obat.nama_obat', ['nama_obat', 'namaobat', 'obat_nama', 'nama'], 'nama_obat');
    const obatQty = findColumn(obatTbl, 'obat.qty', ['qty', 'jumlah', 'quantity'], 'qty');

    const tblData = parsedSqlDb.data[obatTbl] || [];
    obats = tblData.filter(r => r[obatNoreg] === noreg).map(r => ({
      nama_obat: r[obatNama] || '',
      qty: r[obatQty] || ''
    }));
  }

  // 5. ICD10
  const icd10Tbl = findTable('icd10', ['icd10', 'diagnosa_pasien', 'pasien_diagnosa', 'detail_icd10', 'diagnosa']);
  if (icd10Tbl) {
    const icd10Noreg = findColumn(icd10Tbl, 'icd10.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const icd10Kode = findColumn(icd10Tbl, 'icd10.kodeicd10', ['kodeicd10', 'kode_icd10', 'icd10', 'kode_diagnosa', 'diagnosa'], 'kodeicd10');
    const icd10Jenis = findColumn(icd10Tbl, 'icd10.jenisicd10', ['jenisicd10', 'jenis_icd10', 'jenis', 'status_diagnosa'], 'jenisicd10');

    const tblData = parsedSqlDb.data[icd10Tbl] || [];
    codes10 = tblData.filter(r => r[icd10Noreg] === noreg).map(r => ({
      kodeicd10: r[icd10Kode] || '',
      jenisicd10: r[icd10Jenis] || ''
    }));
  }

  // 6. ICD9
  const icd9Tbl = findTable('icd9', ['icd9', 'prosedur_pasien', 'pasien_prosedur', 'detail_icd9', 'prosedur']);
  if (icd9Tbl) {
    const icd9Noreg = findColumn(icd9Tbl, 'icd9.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const icd9Kode = findColumn(icd9Tbl, 'icd9.kodeicd9', ['kodeicd9', 'kode_icd9', 'icd9', 'kode_prosedur', 'prosedur'], 'kodeicd9');

    const tblData = parsedSqlDb.data[icd9Tbl] || [];
    codes9 = tblData.filter(r => r[icd9Noreg] === noreg).map(r => ({
      kodeicd9: r[icd9Kode] || ''
    }));
  }

  // 7. Tindakan
  const tindakanTbl = findTable('tindakan', ['tindakan', 'tindakan_pasien', 'billing_tindakan', 'detail_tindakan']);
  if (tindakanTbl) {
    const tindakanNoreg = findColumn(tindakanTbl, 'tindakan.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const tindakanBiaya = findColumn(tindakanTbl, 'tindakan.biaya', ['biaya', 'tarif', 'harga'], 'biaya');
    const tindakanId = findColumn(tindakanTbl, 'tindakan.idtindakan', ['idtindakan', 'id_tindakan', 'kd_tindakan'], 'idtindakan');

    const tblData = parsedSqlDb.data[tindakanTbl] || [];
    tindakans = tblData.filter(r => r[tindakanNoreg] === noreg).map(r => ({
      biaya: r[tindakanBiaya] || '',
      idtindakan: r[tindakanId] || ''
    }));
  }

  return { resume, labs, rads, obats, codes10, codes9, tindakans };
}

// --- MONGODB ATLAS INTEGRATION CONFIGURATION ---
import { MongoClient } from 'mongodb';

let mongoDb: any = null;
let mongoConnected = false;
let currentMongoUri = process.env.MONGODB_URI || '';

async function initMongoDB(uri: string) {
  if (!uri) return { success: false, message: 'URI Kosong' };
  try {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    const activeDb = client.db('sim_casemix');
    mongoDb = activeDb;
    mongoConnected = true;
    currentMongoUri = uri;
    console.log('Successfully connected to MongoDB Atlas!');
    
    // Seed and/or load data
    await syncWithMongoDB();
    return { success: true, message: 'Terhubung ke MongoDB Atlas.' };
  } catch (err: any) {
    console.error('MongoDB Atlas connection error:', err);
    mongoConnected = false;
    return { success: false, message: err.message || 'Gagal terhubung ke MongoDB' };
  }
}

async function syncWithMongoDB() {
  if (!mongoDb) return;
  const collections = Object.keys(db);
  for (const colName of collections) {
    const col = mongoDb.collection(colName);
    const count = await col.countDocuments();
    if (count === 0) {
      // Seed collection with local data
      const localData = (db as any)[colName];
      if (localData && localData.length > 0) {
        await col.insertMany(localData);
        console.log(`Seeded MongoDB collection "${colName}" with ${localData.length} records.`);
      }
    } else {
      // Load from MongoDB into local memory db
      const mongoDocs = await col.find({}).toArray();
      const cleanedDocs = mongoDocs.map((doc: any) => {
        const { _id, ...rest } = doc;
        return rest;
      });
      (db as any)[colName] = cleanedDocs;
      console.log(`Loaded ${cleanedDocs.length} records from MongoDB collection "${colName}".`);
    }
  }
}

async function saveToMongoCol(colName: string, doc: any) {
  if (!mongoDb) return;
  try {
    const col = mongoDb.collection(colName);
    const filter = (colName === 'icd10' || colName === 'icd9') ? { code: doc.code } : { id: doc.id };
    await col.updateOne(filter, { $set: doc }, { upsert: true });
  } catch (err) {
    console.error(`Gagal menyimpan ke MongoDB collection "${colName}":`, err);
  }
}

async function deleteFromMongoCol(colName: string, id: string) {
  if (!mongoDb) return;
  try {
    const col = mongoDb.collection(colName);
    await col.deleteOne({ id });
  } catch (err) {
    console.error(`Gagal menghapus dari MongoDB collection "${colName}":`, err);
  }
}

// Auto-connect at startup if environment variable is set
if (process.env.MONGODB_URI) {
  initMongoDB(process.env.MONGODB_URI).catch(err => {
    console.error('Initial MongoDB connection attempt failed:', err);
  });
}

// Helper: Add Audit Log
function addAuditLog(userId: string, username: string, role: string, action: string, module: string, details: string, ip: string = '127.0.0.1') {
  const log: AuditLog = {
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId,
    username,
    role,
    action,
    module,
    ip,
    timestamp: new Date().toISOString(),
    details
  };
  db.audits.unshift(log);
  saveToMongoCol('audits', log); // Real-time sync to MongoDB
  return log;
}

// --- API ROUTES ---

// AUTHENTICATION Endpoints with 2-Factor auth simulation
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.users.find(u => u.username === username && !u.isDeleted);
  
  if (!user) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  // If 2FA is enabled, prompt for code
  if (user.twoFactorEnabled) {
    addAuditLog(user.id, user.username, user.role, 'Inisiasi Login 2FA', 'Autentikasi', 'User menginisiasi login dengan 2FA aktif.');
    return res.json({ 
      require2FA: true, 
      username: user.username, 
      userId: user.id, 
      message: 'Autentikasi Dua Faktor (2FA) diperlukan.' 
    });
  }

  currentUser = user;
  addAuditLog(user.id, user.username, user.role, 'Login Sukses', 'Autentikasi', 'Berhasil masuk ke sistem tanpa 2FA.');
  res.json({ user });
});

app.post('/api/auth/verify-2fa', (req, res) => {
  const { username, code } = req.body;
  const user = db.users.find(u => u.username === username && !u.isDeleted);
  
  if (!user) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  // Real mock 2FA: Accept any 6 digit code
  if (!code || code.length !== 6) {
    return res.status(400).json({ error: 'Kode 2FA harus berupa 6 digit angka.' });
  }

  currentUser = user;
  addAuditLog(user.id, user.username, user.role, 'Verifikasi 2FA Berhasil', 'Autentikasi', `Berhasil verifikasi MFA dengan kode: ${code}`);
  res.json({ user });
});

app.post('/api/auth/logout', (req, res) => {
  if (currentUser) {
    addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Logout', 'Autentikasi', 'User melakukan logout.');
  }
  currentUser = null;
  res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: currentUser });
});

// Configure 2FA setup for user
app.post('/api/auth/2fa/setup', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  
  const secret = 'MOCK2FA' + Math.random().toString(36).substring(2, 10).toUpperCase();
  currentUser.twoFactorSecret = secret;
  currentUser.twoFactorEnabled = true;
  
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Setup 2FA', 'Autentikasi', 'User mengaktifkan Autentikasi Dua Faktor (2FA).');
  res.json({ success: true, secret, qrUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=otpauth://totp/RS_Sebening_Kasih:${currentUser.email}?secret=${secret}&issuer=SIM_Casemix_Internal` });
});

// --- USER MANAGEMENT (RBAC) ENDPOINTS ---
app.get('/api/users', (req, res) => {
  res.json(db.users.filter(u => !u.isDeleted));
});

app.post('/api/users', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { username, fullName, email, role, password, twoFactorEnabled } = req.body;

  if (db.users.some(u => u.username === username && !u.isDeleted)) {
    return res.status(400).json({ error: 'Username sudah terdaftar.' });
  }

  const newUser: User = {
    id: `usr-${Date.now()}`,
    username,
    fullName,
    email,
    role,
    twoFactorEnabled: !!twoFactorEnabled,
    createdAt: new Date().toISOString(),
    isDeleted: false
  };

  db.users.push(newUser);
  saveToMongoCol('users', newUser);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Tambah Pengguna', 'Pengaturan Sistem', `Membuat pengguna baru: ${fullName} (@${username}) dengan peran ${role}.`);
  res.json(newUser);
});

app.put('/api/users/:id', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { id } = req.params;
  const { fullName, email, role, twoFactorEnabled } = req.body;

  const userIndex = db.users.findIndex(u => u.id === id && !u.isDeleted);
  if (userIndex === -1) {
    return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  }

  const user = db.users[userIndex];
  user.fullName = fullName !== undefined ? fullName : user.fullName;
  user.email = email !== undefined ? email : user.email;
  user.role = role !== undefined ? role : user.role;
  user.twoFactorEnabled = twoFactorEnabled !== undefined ? twoFactorEnabled : user.twoFactorEnabled;

  saveToMongoCol('users', user);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Update Pengguna', 'Pengaturan Sistem', `Memperbarui data pengguna: ${user.fullName} (@${user.username}).`);
  res.json(user);
});

app.delete('/api/users/:id', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { id } = req.params;

  if (currentUser.id === id) {
    return res.status(400).json({ error: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang aktif.' });
  }

  const userIndex = db.users.findIndex(u => u.id === id && !u.isDeleted);
  if (userIndex === -1) {
    return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  }

  const user = db.users[userIndex];
  user.isDeleted = true;

  saveToMongoCol('users', user);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Hapus Pengguna', 'Pengaturan Sistem', `Menghapus pengguna: ${user.fullName} (@${user.username}).`);
  res.json({ success: true });
});

app.post('/api/database/upload-sql-chunk', async (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });

  const { chunk, chunkIndex, totalChunks, fileName } = req.body;

  if (chunkIndex === undefined || totalChunks === undefined || !chunk) {
    return res.status(400).json({ error: 'Data chunk tidak lengkap.' });
  }

  const safeFileName = 'temp_dump.sql';
  const tempPath = path.join(process.cwd(), safeFileName);

  try {
    // If it's the first chunk, delete any existing temporary file to avoid corruption
    if (chunkIndex === 0) {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
    }

    // Decode base64 chunk and write/append to temp file
    const buffer = Buffer.from(chunk, 'base64');
    fs.appendFileSync(tempPath, buffer);

    // If it's the last chunk, parse the completed file
    if (chunkIndex === totalChunks - 1) {
      console.log('Chunked upload complete. Starting parsing...');
      const result = await parseSqlDumpFile(tempPath);
      
      // Save globally
      parsedSqlDb = result;
      
      // Delete temporary file
      try {
        fs.unlinkSync(tempPath);
      } catch (e) {
        console.warn('Gagal menghapus file temp:', e);
      }

      console.log(`Parsed SQL Dump successfully. Found ${result.tableNames.length} tables.`);
      
      // Print counts
      const counts: Record<string, number> = {};
      result.tableNames.forEach(t => {
        counts[t] = result.data[t] ? result.data[t].length : 0;
      });

      return res.json({
        success: true,
        message: 'File dump SQL berhasil diunggah dan diuraikan!',
        tableNames: result.tableNames,
        schemaMap: result.schemaMap,
        counts
      });
    }

    return res.json({
      success: true,
      chunkReceived: chunkIndex
    });
  } catch (err: any) {
    console.error('Error handling chunk upload:', err);
    // Try to clean up
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch (e) {}
    return res.status(500).json({ error: `Gagal memproses chunk SQL: ${err.message}` });
  }
});

// --- DATABASE INTEGRATION & BRIDGING ENDPOINTS ---
app.post('/api/database/test-connection', async (req, res) => {
  const { host, port, database, username, password } = req.body;
  
  if (!host || !database || !username) {
    return res.status(400).json({ error: 'Kredensial database tidak lengkap. Harap isi Host, Database, dan Username.' });
  }

  // Handle password mask or placeholder
  const actualPassword = (password === '•••••••••••••' || !password) ? '' : password;

  try {
    const mysql = await import('mysql2/promise');
    const connection = await mysql.createConnection({
      host,
      port: parseInt(port || '3306', 10),
      database,
      user: username,
      password: actualPassword,
      connectTimeout: 4000
    });
    
    await connection.ping();

    // Query MySQL version
    const [versionRows]: any[] = await connection.execute('SELECT VERSION() AS version');
    const version = versionRows[0]?.version || 'Unknown';

    // Query count of tables
    const [tableCountRows]: any[] = await connection.execute(`
      SELECT COUNT(*) AS table_count 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ?
    `, [database]);
    const tableCount = tableCountRows[0]?.table_count || 0;

    await connection.end();
    
    res.json({ 
      success: true, 
      message: 'Koneksi ke MySQL SIMRS berhasil diuji!',
      version,
      tableCount
    });
  } catch (err: any) {
    console.error('MySQL connection test failed:', err);
    res.status(500).json({ 
      error: `Gagal terhubung ke MySQL: ${err.message || 'Koneksi ditolak atau timeout.'}. Jika menggunakan IP lokal seperti 192.168.*, pastikan port forwarding / VPN / tunnel aktif agar server cloud kami dapat menjangkau database intranet rumah sakit Anda.` 
    });
  }
});

// --- INTEGRATION CONFIG ENDPOINTS ---
app.get('/api/database/integration-config', (req, res) => {
  res.json(db.integrationConfig[0]);
});

app.post('/api/database/integration-config', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const config = db.integrationConfig[0];
  const updateData = req.body;
  
  Object.keys(updateData).forEach(key => {
    if (key !== 'id') {
      (config as any)[key] = updateData[key];
    }
  });
  
  config.updatedAt = new Date().toISOString();
  saveToMongoCol('integrationConfig', config);
  
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Update Integrasi', 'Pengaturan Sistem', 'Memperbarui konfigurasi integrasi SIMRS, BPJS VClaim, atau E-Klaim.');
  res.json({ success: true, config });
});

// --- MONGODB ATLAS ENDPOINTS ---
app.get('/api/database/mongodb/status', (req, res) => {
  res.json({
    connected: mongoConnected,
    uri: currentMongoUri ? currentMongoUri.replace(/:([^@]+)@/, ':••••••••@') : '', // Obfuscate password
    database: mongoDb ? mongoDb.databaseName : 'None',
    collections: mongoConnected ? Object.keys(db).map(colName => ({
      name: colName,
      count: db[colName as keyof typeof db] ? db[colName as keyof typeof db].length : 0
    })) : []
  });
});

app.post('/api/database/mongodb/test', async (req, res) => {
  const { uri } = req.body;
  if (!uri) return res.status(400).json({ error: 'URI MongoDB tidak boleh kosong.' });
  try {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    const tempDb = client.db('sim_casemix');
    await tempDb.command({ ping: 1 });
    await client.close();
    res.json({ success: true, message: 'Koneksi ke MongoDB Atlas berhasil diuji!' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Gagal menguji koneksi ke MongoDB.' });
  }
});

app.post('/api/database/mongodb/connect', async (req, res) => {
  const { uri } = req.body;
  if (!uri) return res.status(400).json({ error: 'URI MongoDB tidak boleh kosong.' });
  
  const result = await initMongoDB(uri);
  if (result.success) {
    if (currentUser) {
      addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Koneksi MongoDB Atlas', 'Pengaturan Sistem', 'Menghubungkan aplikasi ke database cloud MongoDB Atlas.');
    }
    res.json({ success: true, message: result.message });
  } else {
    res.status(500).json({ error: result.message });
  }
});

app.post('/api/database/mongodb/sync', async (req, res) => {
  if (!mongoDb) return res.status(400).json({ error: 'MongoDB Atlas belum terhubung.' });
  try {
    await syncWithMongoDB();
    if (currentUser) {
      addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Sinkronisasi MongoDB Atlas', 'Pengaturan Sistem', 'Sinkronisasi dua arah data lokal dengan MongoDB Atlas berhasil dilakukan.');
    }
    res.json({ success: true, message: 'Sinkronisasi dua arah dengan MongoDB Atlas berhasil!' });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Gagal melakukan sinkronisasi dengan MongoDB.' });
  }
});

// Helper function to dynamically discover and synchronize master catalogs (Doctors, Polyclinics, Wards, Rooms, ICD10, ICD9, and Tariffs) from live MySQL connection
async function syncMasterCatalogs(connection: any, schemaMap: Record<string, string[]>, customMapping?: any) {
  const findTable = (key: string, candidates: string[]) => {
    if (customMapping?.tables?.[key]) {
      return customMapping.tables[key];
    }
    const tableNames = Object.keys(schemaMap);
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return null;
  };

  const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
    const [tableKey, columnKey] = key.split('.');
    if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
      return customMapping.columns[tableKey][columnKey];
    }
    if (!tableName || !schemaMap[tableName]) return defaultCol;
    const columns = schemaMap[tableName];
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return columns[0] || defaultCol;
  };

  // 1. Doctors (Dokter)
  const dokterTbl = findTable('dokter', ['dokter', 'm_dokter', 'mst_dokter', 'dokter_mst', 'mst_tenaga_medis']);
  if (dokterTbl) {
    const docId = findColumn(dokterTbl, 'dokter.id', ['kd_dokter', 'id_dokter', 'id', 'kd_tenaga_medis', 'iddokter'], 'id');
    const docNama = findColumn(dokterTbl, 'dokter.nama', ['nm_dokter', 'nama_dokter', 'nama', 'fullName'], 'nama');
    const docSps = findColumn(dokterTbl, 'dokter.spesialis', ['spesialisasi', 'spesialis', 'kd_sps', 'sub_spesialis'], 'spesialis');
    const docSip = findColumn(dokterTbl, 'dokter.sip', ['no_ijin_praktek', 'sip', 'no_sip'], 'sip');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${docId} AS id, ${docNama} AS nama, ${docSps} AS spesialis, ${docSip} AS sip FROM ${dokterTbl}`);
      for (const r of rows) {
        if (!r.id) continue;
        const index = db.dokter.findIndex(d => d.id === String(r.id));
        const item = {
          id: String(r.id),
          nama: r.nama || 'Dokter Tanpa Nama',
          spesialisasi: r.spesialis || 'Dokter Umum',
          sip: r.sip || `SIP-${r.id}-2026`,
          status: 'Aktif' as const
        };
        if (index > -1) {
          db.dokter[index] = item;
        } else {
          db.dokter.push(item);
        }
        saveToMongoCol('dokter', item);
      }
    } catch (e) {
      console.warn('Gagal import master dokter:', e);
    }
  }

  // 2. Poli (Poliklinik)
  const poliTbl = findTable('poli', ['poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian', 'ref_bagian', '_ref_bagian']);
  if (poliTbl) {
    const poliIdCol = findColumn(poliTbl, 'poli.id', ['kd_poli', 'id_poli', 'idbagian', 'id_bagian', 'kd_bagian'], 'id');
    const poliNameCol = findColumn(poliTbl, 'poli.nama', ['nm_poli', 'nama_poli', 'namabagian', 'nama_bagian', 'nama'], 'nama');
    const poliBpjsCol = findColumn(poliTbl, 'poli.kode_bpjs', ['kd_poli_bpjs', 'kode_bpjs', 'bpjs_code'], 'kode_bpjs');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${poliIdCol} AS id, ${poliNameCol} AS nama, ${poliBpjsCol} AS kodeBPJS FROM ${poliTbl}`);
      for (const r of rows) {
        if (!r.id) continue;
        const index = db.poli.findIndex(p => p.id === String(r.id));
        const item = {
          id: String(r.id),
          nama: r.nama || 'Poli Tanpa Nama',
          kodeBPJS: r.kodeBPJS || `P${Math.floor(100 + Math.random() * 900)}`
        };
        if (index > -1) {
          db.poli[index] = item;
        } else {
          db.poli.push(item);
        }
        saveToMongoCol('poli', item);
      }
    } catch (e) {
      console.warn('Gagal import master poli:', e);
    }
  }

  // 3. Bangsal (Wards)
  const bangsalTbl = findTable('bangsal', ['bangsal', 'm_bangsal', 'ref_bangsal']);
  if (bangsalTbl) {
    const bId = findColumn(bangsalTbl, 'bangsal.id', ['kd_bangsal', 'id_bangsal', 'id'], 'id');
    const bName = findColumn(bangsalTbl, 'bangsal.nama', ['nm_bangsal', 'nama_bangsal', 'nama'], 'nama');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${bId} AS id, ${bName} AS nama FROM ${bangsalTbl}`);
      for (const r of rows) {
        if (!r.id) continue;
        const index = db.bangsal.findIndex(b => b.id === String(r.id));
        const item = {
          id: String(r.id),
          nama: r.nama || 'Bangsal Tanpa Nama',
          kapasitas: 12
        };
        if (index > -1) {
          db.bangsal[index] = item;
        } else {
          db.bangsal.push(item);
        }
        saveToMongoCol('bangsal', item);
      }
    } catch (e) {
      console.warn('Gagal import master bangsal:', e);
    }
  }

  // 4. Kamar (Rooms)
  const kamarTbl = findTable('kamar', ['kamar', 'm_kamar', 'ruangan', 'm_ruangan']);
  if (kamarTbl) {
    const kId = findColumn(kamarTbl, 'kamar.id', ['kd_kamar', 'id_kamar', 'kd_ruangan', 'id_ruangan'], 'id');
    const kBId = findColumn(kamarTbl, 'kamar.bangsalId', ['kd_bangsal', 'id_bangsal', 'bangsal_id'], 'bangsalId');
    const kNo = findColumn(kamarTbl, 'kamar.nomor', ['no_kamar', 'nomor', 'nama_kamar'], 'nomor');
    const kKelas = findColumn(kamarTbl, 'kamar.kelas', ['kelas', 'kd_kelas'], 'kelas');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${kId} AS id, ${kBId} AS bangsalId, ${kNo} AS nomor, ${kKelas} AS kelas FROM ${kamarTbl}`);
      for (const r of rows) {
        if (!r.id) continue;
        const index = db.ruangan.findIndex(ru => ru.id === String(r.id));
        const cleanKelas = String(r.kelas).toLowerCase().includes('vip') ? 'VIP' : String(r.kelas).toLowerCase().includes('2') ? 'Kelas 2' : String(r.kelas).toLowerCase().includes('3') ? 'Kelas 3' : 'Kelas 1';
        const item = {
          id: String(r.id),
          bangsalId: r.bangsalId ? String(r.bangsalId) : (db.bangsal[0]?.id || 'bang-default'),
          nomor: r.nomor || 'Kamar ' + r.id,
          kelas: cleanKelas as any,
          status: 'Tersedia' as const
        };
        if (index > -1) {
          db.ruangan[index] = item;
        } else {
          db.ruangan.push(item);
        }
        saveToMongoCol('ruangan', item);
      }
    } catch (e) {
      console.warn('Gagal import master ruangan:', e);
    }
  }

  // 5. ICD-10 Master Catalog
  const icd10CatTbl = findTable('icd10_catalog', ['penyakit', 'mst_icd10', 'ref_icd10', 'ref_icd10_bpjs', 'diagnosa_mst', 'diagnosa']);
  if (icd10CatTbl) {
    const catCode = findColumn(icd10CatTbl, 'icd10_catalog.code', ['kd_penyakit', 'code', 'kodeicd10', 'kode_icd10', 'kode'], 'code');
    const catName = findColumn(icd10CatTbl, 'icd10_catalog.name', ['nm_penyakit', 'nama', 'diagnosa', 'deskripsi', 'description'], 'name');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${catCode} AS code, ${catName} AS description FROM ${icd10CatTbl} LIMIT 500`);
      for (const r of rows) {
        if (!r.code) continue;
        const index = db.icd10.findIndex(c => c.code === String(r.code));
        const item = {
          code: String(r.code),
          description: r.description || 'Diagnosa Penyakit',
          category: 'ICD-10',
          isFavorite: false
        };
        if (index > -1) {
          db.icd10[index] = item;
        } else {
          db.icd10.push(item);
        }
        saveToMongoCol('icd10', item);
      }
    } catch (e) {
      console.warn('Gagal import master ICD10:', e);
    }
  }

  // 6. ICD-9 Master Catalog
  const icd9CatTbl = findTable('icd9_catalog', ['prosedur', 'mst_icd9', 'ref_icd9', 'ref_icd9_cm', 'prosedur_mst']);
  if (icd9CatTbl) {
    const catCode = findColumn(icd9CatTbl, 'icd9_catalog.code', ['kd_prosedur', 'code', 'kodeicd9', 'kode_icd9', 'kode'], 'code');
    const catName = findColumn(icd9CatTbl, 'icd9_catalog.name', ['nm_prosedur', 'nama', 'prosedur', 'deskripsi', 'description'], 'name');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${catCode} AS code, ${catName} AS description FROM ${icd9CatTbl} LIMIT 500`);
      for (const r of rows) {
        if (!r.code) continue;
        const index = db.icd9.findIndex(c => c.code === String(r.code));
        const item = {
          code: String(r.code),
          description: r.description || 'Prosedur Tindakan',
          isFavorite: false
        };
        if (index > -1) {
          db.icd9[index] = item;
        } else {
          db.icd9.push(item);
        }
        saveToMongoCol('icd9', item);
      }
    } catch (e) {
      console.warn('Gagal import master ICD9:', e);
    }
  }

  // 7. Tarif / Tindakan Catalog
  const tarifCatTbl = findTable('tarif_catalog', ['tarif', 'm_tarif', 'tarif_tindakan', 'tindakan_mst', 'ref_tarif']);
  if (tarifCatTbl) {
    const tId = findColumn(tarifCatTbl, 'tarif_catalog.id', ['id', 'idtindakan', 'kd_tindakan', 'id_tarif', 'kd_tarif'], 'id');
    const tName = findColumn(tarifCatTbl, 'tarif_catalog.name', ['nama_tindakan', 'nama', 'tindakan', 'nama_tarif'], 'name');
    const tKelas = findColumn(tarifCatTbl, 'tarif_catalog.kelas', ['kelas', 'kd_kelas', 'kategori'], 'kelas');
    const tAmount = findColumn(tarifCatTbl, 'tarif_catalog.amount', ['tarif', 'biaya', 'harga', 'tarif_tindakan'], 'amount');
    try {
      const [rows]: any[] = await connection.execute(`SELECT ${tId} AS id, ${tName} AS name, ${tKelas} AS kelas, ${tAmount} AS amount FROM ${tarifCatTbl} LIMIT 500`);
      for (const r of rows) {
        if (!r.id) continue;
        const index = db.tarif.findIndex(t => t.id === String(r.id));
        const cleanKelas = String(r.kelas).toLowerCase().includes('vip') ? 'VIP' : String(r.kelas).toLowerCase().includes('2') ? 'Kelas 2' : String(r.kelas).toLowerCase().includes('3') ? 'Kelas 3' : 'Kelas 1';
        const item = {
          id: String(r.id),
          namaTindakan: r.name || 'Tindakan Medis',
          kelas: cleanKelas as any,
          tarifRS: parseFloat(r.amount) || 0
        };
        if (index > -1) {
          db.tarif[index] = item;
        } else {
          db.tarif.push(item);
        }
        saveToMongoCol('tarif', item);
      }
    } catch (e) {
      console.warn('Gagal import master tarif:', e);
    }
  }
}

// Helper function to dynamically discover and synchronize master catalogs from uploaded SQL parsed database
function syncMasterCatalogsFromUploadedSql(schemaMap: Record<string, string[]>, customMapping?: any) {
  if (!parsedSqlDb) return;

  const findTable = (key: string, candidates: string[]) => {
    if (customMapping?.tables?.[key]) {
      return customMapping.tables[key];
    }
    const tableNames = Object.keys(schemaMap);
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return null;
  };

  const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
    const [tableKey, columnKey] = key.split('.');
    if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
      return customMapping.columns[tableKey][columnKey];
    }
    if (!tableName || !schemaMap[tableName]) return defaultCol;
    const columns = schemaMap[tableName];
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return columns[0] || defaultCol;
  };

  // 1. Doctors
  const dokterTbl = findTable('dokter', ['dokter', 'm_dokter', 'mst_dokter', 'dokter_mst', 'mst_tenaga_medis']);
  if (dokterTbl) {
    const docId = findColumn(dokterTbl, 'dokter.id', ['kd_dokter', 'id_dokter', 'id', 'kd_tenaga_medis', 'iddokter'], 'id');
    const docNama = findColumn(dokterTbl, 'dokter.nama', ['nm_dokter', 'nama_dokter', 'nama', 'fullName'], 'nama');
    const docSps = findColumn(dokterTbl, 'dokter.spesialis', ['spesialisasi', 'spesialis', 'kd_sps', 'sub_spesialis'], 'spesialis');
    const docSip = findColumn(dokterTbl, 'dokter.sip', ['no_ijin_praktek', 'sip', 'no_sip'], 'sip');
    
    const rows = parsedSqlDb.data[dokterTbl] || [];
    for (const r of rows) {
      if (!r[docId]) continue;
      const index = db.dokter.findIndex(d => d.id === String(r[docId]));
      const item = {
        id: String(r[docId]),
        nama: r[docNama] || 'Dokter Tanpa Nama',
        spesialisasi: r[docSps] || 'Dokter Umum',
        sip: r[docSip] || `SIP-${r[docId]}-2026`,
        status: 'Aktif' as const
      };
      if (index > -1) {
        db.dokter[index] = item;
      } else {
        db.dokter.push(item);
      }
      saveToMongoCol('dokter', item);
    }
  }

  // 2. Poli
  const poliTbl = findTable('poli', ['poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian', 'ref_bagian', '_ref_bagian']);
  if (poliTbl) {
    const poliIdCol = findColumn(poliTbl, 'poli.id', ['kd_poli', 'id_poli', 'idbagian', 'id_bagian', 'kd_bagian'], 'id');
    const poliNameCol = findColumn(poliTbl, 'poli.nama', ['nm_poli', 'nama_poli', 'namabagian', 'nama_bagian', 'nama'], 'nama');
    const poliBpjsCol = findColumn(poliTbl, 'poli.kode_bpjs', ['kd_poli_bpjs', 'kode_bpjs', 'bpjs_code'], 'kode_bpjs');
    
    const rows = parsedSqlDb.data[poliTbl] || [];
    for (const r of rows) {
      if (!r[poliIdCol]) continue;
      const index = db.poli.findIndex(p => p.id === String(r[poliIdCol]));
      const item = {
        id: String(r[poliIdCol]),
        nama: r[poliNameCol] || 'Poli Tanpa Nama',
        kodeBPJS: r[poliBpjsCol] || `P${Math.floor(100 + Math.random() * 900)}`
      };
      if (index > -1) {
        db.poli[index] = item;
      } else {
        db.poli.push(item);
      }
      saveToMongoCol('poli', item);
    }
  }

  // 3. Bangsal
  const bangsalTbl = findTable('bangsal', ['bangsal', 'm_bangsal', 'ref_bangsal']);
  if (bangsalTbl) {
    const bId = findColumn(bangsalTbl, 'bangsal.id', ['kd_bangsal', 'id_bangsal', 'id'], 'id');
    const bName = findColumn(bangsalTbl, 'bangsal.nama', ['nm_bangsal', 'nama_bangsal', 'nama'], 'nama');
    
    const rows = parsedSqlDb.data[bangsalTbl] || [];
    for (const r of rows) {
      if (!r[bId]) continue;
      const index = db.bangsal.findIndex(b => b.id === String(r[bId]));
      const item = {
        id: String(r[bId]),
        nama: r[bName] || 'Bangsal Tanpa Nama',
        kapasitas: 12
      };
      if (index > -1) {
        db.bangsal[index] = item;
      } else {
        db.bangsal.push(item);
      }
      saveToMongoCol('bangsal', item);
    }
  }

  // 4. Kamar
  const kamarTbl = findTable('kamar', ['kamar', 'm_kamar', 'ruangan', 'm_ruangan']);
  if (kamarTbl) {
    const kId = findColumn(kamarTbl, 'kamar.id', ['kd_kamar', 'id_kamar', 'kd_ruangan', 'id_ruangan'], 'id');
    const kBId = findColumn(kamarTbl, 'kamar.bangsalId', ['kd_bangsal', 'id_bangsal', 'bangsal_id'], 'bangsalId');
    const kNo = findColumn(kamarTbl, 'kamar.nomor', ['no_kamar', 'nomor', 'nama_kamar'], 'nomor');
    const kKelas = findColumn(kamarTbl, 'kamar.kelas', ['kelas', 'kd_kelas'], 'kelas');
    
    const rows = parsedSqlDb.data[kamarTbl] || [];
    for (const r of rows) {
      if (!r[kId]) continue;
      const index = db.ruangan.findIndex(ru => ru.id === String(r[kId]));
      const cleanKelas = String(r[kKelas]).toLowerCase().includes('vip') ? 'VIP' : String(r[kKelas]).toLowerCase().includes('2') ? 'Kelas 2' : String(r[kKelas]).toLowerCase().includes('3') ? 'Kelas 3' : 'Kelas 1';
      const item = {
        id: String(r[kId]),
        bangsalId: r[kBId] ? String(r[kBId]) : (db.bangsal[0]?.id || 'bang-default'),
        nomor: r[kNo] || 'Kamar ' + r[kId],
        kelas: cleanKelas as any,
        status: 'Tersedia' as const
      };
      if (index > -1) {
        db.ruangan[index] = item;
      } else {
        db.ruangan.push(item);
      }
      saveToMongoCol('ruangan', item);
    }
  }

  // 5. ICD10
  const icd10CatTbl = findTable('icd10_catalog', ['penyakit', 'mst_icd10', 'ref_icd10', 'ref_icd10_bpjs', 'diagnosa_mst', 'diagnosa']);
  if (icd10CatTbl) {
    const catCode = findColumn(icd10CatTbl, 'icd10_catalog.code', ['kd_penyakit', 'code', 'kodeicd10', 'kode_icd10', 'kode'], 'code');
    const catName = findColumn(icd10CatTbl, 'icd10_catalog.name', ['nm_penyakit', 'nama', 'diagnosa', 'deskripsi', 'description'], 'name');
    
    const rows = parsedSqlDb.data[icd10CatTbl] || [];
    const limitRows = rows.slice(0, 500);
    for (const r of limitRows) {
      if (!r[catCode]) continue;
      const index = db.icd10.findIndex(c => c.code === String(r[catCode]));
      const item = {
        code: String(r[catCode]),
        description: r[catName] || 'Diagnosa Penyakit',
        category: 'ICD-10',
        isFavorite: false
      };
      if (index > -1) {
        db.icd10[index] = item;
      } else {
        db.icd10.push(item);
      }
      saveToMongoCol('icd10', item);
    }
  }

  // 6. ICD9
  const icd9CatTbl = findTable('icd9_catalog', ['prosedur', 'mst_icd9', 'ref_icd9', 'ref_icd9_cm', 'prosedur_mst']);
  if (icd9CatTbl) {
    const catCode = findColumn(icd9CatTbl, 'icd9_catalog.code', ['kd_prosedur', 'code', 'kodeicd9', 'kode_icd9', 'kode'], 'code');
    const catName = findColumn(icd9CatTbl, 'icd9_catalog.name', ['nm_prosedur', 'nama', 'prosedur', 'deskripsi', 'description'], 'name');
    
    const rows = parsedSqlDb.data[icd9CatTbl] || [];
    const limitRows = rows.slice(0, 500);
    for (const r of limitRows) {
      if (!r[catCode]) continue;
      const index = db.icd9.findIndex(c => c.code === String(r[catCode]));
      const item = {
        code: String(r[catCode]),
        description: r[catName] || 'Prosedur Tindakan',
        isFavorite: false
      };
      if (index > -1) {
        db.icd9[index] = item;
      } else {
        db.icd9.push(item);
      }
      saveToMongoCol('icd9', item);
    }
  }

  // 7. Tarif
  const tarifCatTbl = findTable('tarif_catalog', ['tarif', 'm_tarif', 'tarif_tindakan', 'tindakan_mst', 'ref_tarif']);
  if (tarifCatTbl) {
    const tId = findColumn(tarifCatTbl, 'tarif_catalog.id', ['id', 'idtindakan', 'kd_tindakan', 'id_tarif', 'kd_tarif'], 'id');
    const tName = findColumn(tarifCatTbl, 'tarif_catalog.name', ['nama_tindakan', 'nama', 'tindakan', 'nama_tarif'], 'name');
    const tKelas = findColumn(tarifCatTbl, 'tarif_catalog.kelas', ['kelas', 'kd_kelas', 'kategori'], 'kelas');
    const tAmount = findColumn(tarifCatTbl, 'tarif_catalog.amount', ['tarif', 'biaya', 'harga', 'tarif_tindakan'], 'amount');
    
    const rows = parsedSqlDb.data[tarifCatTbl] || [];
    const limitRows = rows.slice(0, 500);
    for (const r of limitRows) {
      if (!r[tId]) continue;
      const index = db.tarif.findIndex(t => t.id === String(r[tId]));
      const cleanKelas = String(r[tKelas]).toLowerCase().includes('vip') ? 'VIP' : String(r[tKelas]).toLowerCase().includes('2') ? 'Kelas 2' : String(r[tKelas]).toLowerCase().includes('3') ? 'Kelas 3' : 'Kelas 1';
      const item = {
        id: String(r[tId]),
        namaTindakan: r[tName] || 'Tindakan Medis',
        kelas: cleanKelas as any,
        tarifRS: parseFloat(r[tAmount]) || 0
      };
      if (index > -1) {
        db.tarif[index] = item;
      } else {
        db.tarif.push(item);
      }
      saveToMongoCol('tarif', item);
    }
  }
}

// Helper function to fetch linked details for EMR from the user's specific SIMRS MySQL schema with an adaptive column-mapping algorithm
async function fetchEMRDetailsAdaptive(connection: any, noreg: string, schemaMap: Record<string, string[]>, customMapping?: any) {
  const findTable = (key: string, candidates: string[]) => {
    if (customMapping?.tables?.[key]) {
      return customMapping.tables[key];
    }
    const tableNames = Object.keys(schemaMap);
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return null;
  };

  const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
    const [tableKey, columnKey] = key.split('.');
    if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
      return customMapping.columns[tableKey][columnKey];
    }
    if (!tableName || !schemaMap[tableName]) return defaultCol;
    const columns = schemaMap[tableName];
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
      if (match) return match;
    }
    for (const cand of candidates) {
      const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
      if (match) return match;
    }
    return columns[0] || defaultCol;
  };

  let resume: any = null;
  let labs: any[] = [];
  let rads: any[] = [];
  let obats: any[] = [];
  let codes10: any[] = [];
  let codes9: any[] = [];
  let tindakans: any[] = [];

  // 1. Resume
  const resumeTbl = findTable('resume', ['ri_resume', 'resume_medis', 'resume', 'ri_resume_medis', 'resume_ranap', 'resume_ralan', 'emr_resume', 'ri_resume_pasien']);
  if (resumeTbl) {
    const resNoreg = findColumn(resumeTbl, 'resume.noreg', ['noreg', 'no_reg', 'no_registrasi', 'noregister'], 'noreg');
    const resKeluhan = findColumn(resumeTbl, 'resume.keluhanutama', ['keluhanutama', 'keluhan_utama', 'keluhan', 'anamnesa'], 'keluhanutama');
    const resRiwayat = findColumn(resumeTbl, 'resume.riwayatpenyakit', ['riwayatpenyakit', 'riwayat_penyakit', 'rpd'], 'riwayatpenyakit');
    const resDiagMasuk = findColumn(resumeTbl, 'resume.diagnosamasuk', ['diagnosamasuk', 'diagnosa_masuk'], 'diagnosamasuk');
    const resDiagUtama = findColumn(resumeTbl, 'resume.diagnosautama', ['diagnosautama', 'diagnosa_utama'], 'diagnosautama');
    const resTd = findColumn(resumeTbl, 'resume.tekanandarah', ['tekanandarah', 'tensi', 'td'], 'tekanandarah');
    const resSuhu = findColumn(resumeTbl, 'resume.suhu', ['suhu', 'temp'], 'suhu');
    const resHr = findColumn(resumeTbl, 'resume.hr', ['hr', 'nadi'], 'hr');
    const resRr = findColumn(resumeTbl, 'resume.rr', ['rr', 'nafas'], 'rr');
    const resKesadaran = findColumn(resumeTbl, 'resume.kesadaran', ['kesadaran', 'gcs'], 'kesadaran');
    const resLab = findColumn(resumeTbl, 'resume.laboratorium', ['laboratorium', 'lab'], 'laboratorium');
    const resRad = findColumn(resumeTbl, 'resume.radiologi', ['radiologi', 'rad'], 'radiologi');
    const resObat = findColumn(resumeTbl, 'resume.obatyangdiberikan', ['obatyangdiberikan', 'obat', 'resep'], 'obatyangdiberikan');
    const resSubjektif = findColumn(resumeTbl, 'resume.subjektif', ['subjektif', 'subjek', 'keluhan', 's_keluhan', 's'], 'keluhanutama');
    const resObjektif = findColumn(resumeTbl, 'resume.objektif', ['objektif', 'objek', 'pemeriksaan_fisik', 'o_pemeriksaan', 'o'], 'tekanandarah');
    const resAsesmen = findColumn(resumeTbl, 'resume.asesmen', ['asesmen', 'assessment', 'analisa', 'a_analisa', 'a'], 'diagnosautama');
    const resPlanning = findColumn(resumeTbl, 'resume.planning', ['planning', 'plan', 'penatalaksanaan', 'p_penatalaksanaan', 'p'], 'obatyangdiberikan');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT 
          ${resKeluhan} AS keluhanutama, 
          ${resRiwayat} AS riwayatpenyakit, 
          ${resDiagMasuk} AS diagnosamasuk, 
          ${resDiagUtama} AS diagnosautama,
          ${resTd} AS tekanandarah,
          ${resSuhu} AS suhu,
          ${resHr} AS hr,
          ${resRr} AS rr,
          ${resKesadaran} AS kesadaran,
          ${resLab} AS laboratorium,
          ${resRad} AS radiologi,
          ${resObat} AS obatyangdiberikan,
          ${resSubjektif} AS subjektif,
          ${resObjektif} AS objektif,
          ${resAsesmen} AS asesmen,
          ${resPlanning} AS planning
         FROM ${resumeTbl} WHERE ${resNoreg} = ?`, 
        [noreg]
      );
      if (rows && rows.length > 0) resume = rows[0];
    } catch (e) {
      console.warn('Gagal query resume_medis:', e);
    }
  }

  // 2. Lab
  const labTbl = findTable('lab', ['hasil_lab', 'lab_hasil', 'pemeriksaan_lab', 'detail_lab', 'hasil_laboratorium']);
  if (labTbl) {
    const labNoreg = findColumn(labTbl, 'lab.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const labNilai = findColumn(labTbl, 'lab.nilai', ['nilai', 'hasil_nilai', 'hasil'], 'nilai');
    const labRujukan = findColumn(labTbl, 'lab.nilai_rujukan', ['nilai_rujukan', 'rujukan', 'nilai_normal'], 'nilai_rujukan');
    const labSatuan = findColumn(labTbl, 'lab.satuan', ['satuan'], 'satuan');
    const labKet = findColumn(labTbl, 'lab.keterangan', ['keterangan', 'ket'], 'keterangan');
    const labTgl = findColumn(labTbl, 'lab.tglinput', ['tglinput', 'tgl_input', 'tgl_periksa'], 'tglinput');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT 
          ${labNilai} AS nilai,
          ${labRujukan} AS nilai_rujukan,
          ${labSatuan} AS satuan,
          ${labKet} AS keterangan,
          ${labTgl} AS tglinput
         FROM ${labTbl} WHERE ${labNoreg} = ?`,
        [noreg]
      );
      labs = rows || [];
    } catch (e) {
      console.warn('Gagal query lab:', e);
    }
  }

  // 3. Radiology
  const radTbl = findTable('radiologi', ['hasil_radiologi', 'radiologi_hasil', 'pemeriksaan_radiologi', 'detail_radiologi', 'hasil_rad', 'hasil_rontgen']);
  if (radTbl) {
    const radNoreg = findColumn(radTbl, 'radiologi.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const radUraian = findColumn(radTbl, 'radiologi.uraian', ['uraian', 'hasil_radiologi', 'hasil', 'bacaan'], 'uraian');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT ${radUraian} AS uraian FROM ${radTbl} WHERE ${radNoreg} = ?`,
        [noreg]
      );
      rads = rows || [];
    } catch (e) {
      console.warn('Gagal query radiologi:', e);
    }
  }

  // 4. Obat
  const obatTbl = findTable('obat', ['obat', 'resep_obat', 'detail_obat', 'pemberian_obat', 'resep']);
  if (obatTbl) {
    const obatNoreg = findColumn(obatTbl, 'obat.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const obatNama = findColumn(obatTbl, 'obat.nama_obat', ['nama_obat', 'namaobat', 'obat_nama', 'nama'], 'nama_obat');
    const obatQty = findColumn(obatTbl, 'obat.qty', ['qty', 'jumlah', 'quantity'], 'qty');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT ${obatNama} AS nama_obat, ${obatQty} AS qty FROM ${obatTbl} WHERE ${obatNoreg} = ?`,
        [noreg]
      );
      obats = rows || [];
    } catch (e) {
      console.warn('Gagal query obat:', e);
    }
  }

  // 5. ICD10
  const icd10Tbl = findTable('icd10', ['icd10', 'diagnosa_pasien', 'pasien_diagnosa', 'detail_icd10', 'diagnosa']);
  if (icd10Tbl) {
    const icd10Noreg = findColumn(icd10Tbl, 'icd10.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const icd10Kode = findColumn(icd10Tbl, 'icd10.kodeicd10', ['kodeicd10', 'kode_icd10', 'icd10', 'kode_diagnosa', 'diagnosa'], 'kodeicd10');
    const icd10Jenis = findColumn(icd10Tbl, 'icd10.jenisicd10', ['jenisicd10', 'jenis_icd10', 'jenis', 'status_diagnosa'], 'jenisicd10');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT ${icd10Kode} AS kodeicd10, ${icd10Jenis} AS jenisicd10 FROM ${icd10Tbl} WHERE ${icd10Noreg} = ?`,
        [noreg]
      );
      codes10 = rows || [];
    } catch (e) {
      console.warn('Gagal query icd10:', e);
    }
  }

  // 6. ICD9
  const icd9Tbl = findTable('icd9', ['icd9', 'prosedur_pasien', 'pasien_prosedur', 'detail_icd9', 'prosedur']);
  if (icd9Tbl) {
    const icd9Noreg = findColumn(icd9Tbl, 'icd9.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const icd9Kode = findColumn(icd9Tbl, 'icd9.kodeicd9', ['kodeicd9', 'kode_icd9', 'icd9', 'kode_prosedur', 'prosedur'], 'kodeicd9');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT ${icd9Kode} AS kodeicd9 FROM ${icd9Tbl} WHERE ${icd9Noreg} = ?`,
        [noreg]
      );
      codes9 = rows || [];
    } catch (e) {
      console.warn('Gagal query icd9:', e);
    }
  }

  // 7. Tindakan
  const tindakanTbl = findTable('tindakan', ['tindakan', 'tindakan_pasien', 'billing_tindakan', 'detail_tindakan']);
  if (tindakanTbl) {
    const tindakanNoreg = findColumn(tindakanTbl, 'tindakan.noreg', ['noreg', 'no_reg', 'no_registrasi'], 'noreg');
    const tindakanBiaya = findColumn(tindakanTbl, 'tindakan.biaya', ['biaya', 'tarif', 'harga'], 'biaya');
    const tindakanId = findColumn(tindakanTbl, 'tindakan.idtindakan', ['idtindakan', 'id_tindakan', 'kd_tindakan'], 'idtindakan');

    try {
      const [rows]: any[] = await connection.execute(
        `SELECT ${tindakanBiaya} AS biaya, ${tindakanId} AS idtindakan FROM ${tindakanTbl} WHERE ${tindakanNoreg} = ?`,
        [noreg]
      );
      tindakans = rows || [];
    } catch (e) {
      console.warn('Gagal query tindakan:', e);
    }
  }

  return { resume, labs, rads, obats, codes10, codes9, tindakans };
}

app.post('/api/database/sync', async (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });

  const { host, port, database, username, password, customMapping } = req.body;

  if (host === 'uploaded_sql') {
    if (!parsedSqlDb) {
      return res.status(400).json({ error: 'Belum ada file dump SQL yang diunggah. Silakan unggah file SQL Anda terlebih dahulu.' });
    }

    try {
      const tableNames = parsedSqlDb.tableNames;
      const schemaMap = parsedSqlDb.schemaMap;

      // Automatically sync master catalogs (Doctors, Polyclinics, Rooms, ICD-10, ICD-9, Tariffs) from SQL upload
      syncMasterCatalogsFromUploadedSql(schemaMap, customMapping);

      const findTable = (key: string, candidates: string[]) => {
        if (customMapping?.tables?.[key]) {
          return customMapping.tables[key];
        }
        for (const cand of candidates) {
          const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
          if (match) return match;
        }
        for (const cand of candidates) {
          const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
          if (match) return match;
        }
        return null;
      };

      const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
        const [tableKey, columnKey] = key.split('.');
        if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
          return customMapping.columns[tableKey][columnKey];
        }
        if (!tableName || !schemaMap[tableName]) return defaultCol;
        const columns = schemaMap[tableName];
        for (const cand of candidates) {
          const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
          if (match) return match;
        }
        for (const cand of candidates) {
          const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
          if (match) return match;
        }
        return columns[0] || defaultCol;
      };

      // Map main tables
      const regTable = findTable('regpas', ['regpas', 'registrasi_pasien', 'pendaftaran', 'reg_pasien', 'registrasi', 't_registrasi', 'pendaftaran_pasien']) || 'regpas';
      const pasTable = findTable('pasien', ['pasien', 'patient', 'm_pasien', 'mst_pasien', 'pasien_mst']) || 'pasien';

      const regNoreg = findColumn(regTable, 'regpas.noreg', ['noreg', 'no_reg', 'noregister', 'no_register', 'no_registrasi', 'id_reg', 'id_pendaftaran'], 'noreg');
      const regNopasien = findColumn(regTable, 'regpas.nopasien', ['nopasien', 'no_pasien', 'no_rm', 'norm', 'id_pasien'], 'nopasien');
      const regIdbagian = findColumn(regTable, 'regpas.idbagian', ['idbagian', 'id_bagian', 'kd_bagian', 'id_poli', 'kd_poli', 'id_ruangan', 'kd_ruangan'], 'idbagian');
      const regIddokter = findColumn(regTable, 'regpas.iddokter', ['iddokter', 'id_dokter', 'kd_dokter', 'iddpjp', 'kd_dpjp', 'dokter_id'], 'iddokter');
      const regNosep = findColumn(regTable, 'regpas.nosep', ['nosep', 'no_sep', 'sep', 'sep_bpjs'], 'nosep');
      const regJenisrawat = findColumn(regTable, 'regpas.jenisrawat', ['jenisrawat', 'jenis_rawat', 'jns_rawat', 'rawat', 'jenis_pelayanan'], 'jenisrawat');
      const regTglreg = findColumn(regTable, 'regpas.tglreg', ['tglreg', 'tgl_reg', 'tgl_masuk', 'tglmasuk', 'tglregis', 'tanggal_masuk'], 'tglreg');
      const regTglpulang = findColumn(regTable, 'regpas.tglpulang', ['tglpulang', 'tgl_pulang', 'tgl_keluar', 'tanggal_pulang'], 'tglpulang');
      const regStatus = findColumn(regTable, 'regpas.status', ['status', 'status_pasien', 'status_pulang', 'status_reg'], 'status');
      const regIdpenjamin = findColumn(regTable, 'regpas.idpenjamin', ['idpenjamin', 'id_penjamin', 'kd_penjamin', 'cara_bayar', 'carabayar', 'penjamin'], 'idpenjamin');

      const pasNopasien = findColumn(pasTable, 'pasien.nopasien', ['nopasien', 'no_pasien', 'no_rm', 'norm', 'id_pasien'], 'nopasien');
      const pasNamapasien = findColumn(pasTable, 'pasien.namapasien', ['namapasien', 'nama_pasien', 'nama', 'patient_name', 'nama_lengkap'], 'namapasien');
      const pasNik = findColumn(pasTable, 'pasien.nik', ['nik', 'no_nik', 'noktp', 'ktp', 'no_ktp'], 'nik');
      const pasNokartu = findColumn(pasTable, 'pasien.nokartu', ['nokartu', 'no_kartu', 'no_bpjs', 'nobpjs', 'no_kartu_bpjs', 'bpjs'], 'nokartu');
      const pasTanggallahir = findColumn(pasTable, 'pasien.tanggallahir', ['tanggallahir', 'tgl_lahir', 'tanggal_lahir', 'birth_date'], 'tanggallahir');
      const pasJeniskelamin = findColumn(pasTable, 'pasien.jeniskelamin', ['jeniskelamin', 'jenis_kelamin', 'jk', 'jkel', 'gender', 'sex'], 'jeniskelamin');
      const pasAlamat = findColumn(pasTable, 'pasien.alamat', ['alamat', 'alamat_pasien', 'alamat_tinggal', 'alamat_rumah'], 'alamat');

      const regData = parsedSqlDb.data[regTable] || [];
      const pasData = parsedSqlDb.data[pasTable] || [];

      const regRows: any[] = [];
      for (const r of regData) {
        const matchingPas = pasData.find(p => p[pasNopasien] === r[regNopasien]);
        regRows.push({
          noreg: r[regNoreg] || '',
          nopasien: r[regNopasien] || '',
          idbagian: r[regIdbagian] || '',
          iddokter: r[regIddokter] || '',
          nosep: r[regNosep] || '',
          jenisrawat: r[regJenisrawat] || '',
          tglreg: r[regTglreg] || '',
          tglpulang: r[regTglpulang] || '',
          status: r[regStatus] || '',
          idpenjamin: r[regIdpenjamin] || '',
          namapasien: matchingPas ? matchingPas[pasNamapasien] : '',
          nik: matchingPas ? matchingPas[pasNik] : '',
          nokartu: matchingPas ? matchingPas[pasNokartu] : '',
          tanggallahir: matchingPas ? matchingPas[pasTanggallahir] : '',
          jeniskelamin: matchingPas ? matchingPas[pasJeniskelamin] : '',
          alamat: matchingPas ? matchingPas[pasAlamat] : ''
        });
      }

      let importedCount = 0;

      for (const reg of regRows) {
        const exists = db.registrasi.some(r => r.id === `reg-simrs-${reg.noreg}`);
        if (exists) continue;

        let bagianName = 'Poliklinik Umum';
        const bagianTbl = findTable('bagian', ['_ref_bagian', 'ref_bagian', 'bagian', 'poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian']);
        if (bagianTbl && reg.idbagian) {
          const bagId = findColumn(bagianTbl, 'bagian.idbagian', ['idbagian', 'id_bagian', 'kd_bagian', 'id_poli', 'kd_poli'], 'idbagian');
          const bagName = findColumn(bagianTbl, 'bagian.namabagian', ['namabagian', 'nama_bagian', 'nama_poli', 'nama'], 'namabagian');

          const bagData = parsedSqlDb.data[bagianTbl] || [];
          const matchedBag = bagData.find(b => b[bagId] === reg.idbagian);
          if (matchedBag) {
            bagianName = matchedBag[bagName] || 'Poliklinik Umum';
          }
        }

        const isRawatInap = 
          reg.jenisrawat === '1' || 
          String(reg.jenisrawat).toLowerCase().includes('inap') || 
          String(reg.jenisrawat).toLowerCase().includes('ranap') ||
          (!reg.jenisrawat && (
            bagianName.toLowerCase().includes('ruang') || 
            bagianName.toLowerCase().includes('bangsal') || 
            bagianName.toLowerCase().includes('rawat inap') ||
            bagianName.toLowerCase().includes('icu')
          ));

        let poliId: string | undefined = undefined;
        let ruanganId: string | undefined = undefined;

        if (isRawatInap) {
          let existingBangsal = db.bangsal.find(b => b.nama.toLowerCase() === bagianName.toLowerCase());
          if (!existingBangsal) {
            existingBangsal = {
              id: `bang-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              nama: bagianName,
              kapasitas: 12
            };
            db.bangsal.push(existingBangsal);
            saveToMongoCol('bangsal', existingBangsal);
          }
          
          let existingRuangan = db.ruangan.find(r => r.bangsalId === existingBangsal!.id);
          if (!existingRuangan) {
            existingRuangan = {
              id: `ruang-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              bangsalId: existingBangsal.id,
              nomor: 'Kamar 102',
              kelas: 'Kelas 1',
              status: 'Tersedia'
            };
            db.ruangan.push(existingRuangan);
            saveToMongoCol('ruangan', existingRuangan);
          }
          ruanganId = existingRuangan.id;
        } else {
          let existingPoli = db.poli.find(p => p.nama.toLowerCase() === bagianName.toLowerCase());
          if (!existingPoli) {
            existingPoli = {
              id: `pol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              nama: bagianName,
              kodeBPJS: `P${Math.floor(100 + Math.random() * 900)}`
            };
            db.poli.push(existingPoli);
            saveToMongoCol('poli', existingPoli);
          }
          poliId = existingPoli.id;
        }

        let dokterId = 'dr-adi';
        if (reg.iddokter) {
          const doctorStr = String(reg.iddokter);
          let existingDokter = db.dokter.find(d => d.id === doctorStr);
          if (!existingDokter) {
            existingDokter = {
              id: doctorStr,
              nama: `dr. Pelayanan SIMRS (${doctorStr})`,
              spesialisasi: isRawatInap ? 'Spesialis Penyakit Dalam' : 'Dokter Umum',
              sip: `SIP-${doctorStr}-2026`,
              status: 'Aktif'
            };
            db.dokter.push(existingDokter);
            saveToMongoCol('dokter', existingDokter);
          }
          dokterId = existingDokter.id;
        }

        const details = fetchEMRDetailsFromUploadedSql(reg.noreg, schemaMap, customMapping);

        const newReg: RegistrasiPasien = {
          id: `reg-simrs-${reg.noreg}`,
          noRM: reg.nopasien || 'RM-Unknown',
          nik: reg.nik || '3200000000000000',
          noBPJS: reg.nokartu || '0000000000000',
          sep: reg.nosep || '',
          rujukan: isRawatInap ? 'Rujukan Rawat Inap' : 'Puskesmas',
          nama: reg.namapasien || 'Pasien Tanpa Nama',
          tanggalLahir: reg.tanggallahir ? new Date(reg.tanggallahir).toISOString().split('T')[0] : '1980-01-01',
          jenisKelamin: reg.jeniskelamin === 'P' || reg.jeniskelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
          alamat: reg.alamat || 'Alamat tidak terisi',
          penjamin: (reg.idpenjamin === 1 || String(reg.nokartu).length > 5 || reg.idpenjamin === 'BPJS' || String(reg.idpenjamin).toLowerCase().includes('bpjs')) ? 'BPJS Kesehatan' : 'Umum',
          dokterId: dokterId,
          poliId: poliId,
          ruanganId: ruanganId,
          tanggalMasuk: reg.tglreg ? new Date(reg.tglreg).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          tanggalPulang: reg.tglpulang ? new Date(reg.tglpulang).toISOString().split('T')[0] : undefined,
          status: reg.status === 'Pulang' || reg.tglpulang ? 'Pulang' : 'Rawat',
          isDeleted: false,
          createdAt: new Date().toISOString()
        };

        db.registrasi.unshift(newReg);
        saveToMongoCol('registrasi', newReg);

        if (details.resume) {
          const newEMR: RekamMedis = {
            id: `rm-simrs-${reg.noreg}`,
            registrasiId: newReg.id,
            resumeMedis: `Keluhan Utama: ${details.resume.keluhanutama || ''}. Riwayat Penyakit: ${details.resume.riwayatpenyakit || ''}. Diagnosa Masuk: ${details.resume.diagnosamasuk || ''}. Diagnosa Utama: ${details.resume.diagnosautama || ''}.`,
            soap: `S: Keluhan ${details.resume.keluhanutama || ''}\nO: Tensi ${details.resume.tekanandarah || ''}, Suhu ${details.resume.suhu || ''}C, Nadi ${details.resume.hr || ''}, Nafas ${details.resume.rr || ''}, GCS ${details.resume.kesadaran || ''}\nA: Diagnosa ${details.resume.diagnosautama || ''}\nP: Terapi obat: ${details.resume.obatyangdiberikan || ''}`,
            diagnosaUtamaId: details.resume.diagnosautama || 'A09.9',
            diagnosaSekunderIds: details.codes10 ? details.codes10.map(c => c.kodeicd10).filter(Boolean) : [],
            komplikasi: [],
            komorbid: [],
            operasiIds: details.codes9 ? details.codes9.map(c => c.kodeicd9).filter(Boolean) : [],
            tindakanLain: details.resume.obatyangdiberikan || '',
            laboratorium: details.resume.laboratorium || (details.labs ? details.labs.map(l => `${l.keterangan}: ${l.nilai} ${l.satuan}`).join(', ') : ''),
            radiologi: details.resume.radiologi || (details.rads ? details.rads.map(r => r.uraian).join(', ') : ''),
            obat: details.resume.obatyangdiberikan || (details.obats ? details.obats.map(o => `${o.nama_obat} (qty: ${o.qty})`).join(', ') : ''),
            kondisiPulang: reg.status === 'Pulang' ? 'Perbaikan' : 'Belum Sembuh',
            updatedAt: new Date().toISOString()
          };
          db.rekamMedis.push(newEMR);
          saveToMongoCol('rekamMedis', newEMR);
        }

        importedCount++;
      }

      addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Sinkronisasi File SQL', 'Pengaturan Sistem', `Berhasil mengimpor ${importedCount} data registrasi dan EMR dari file dump SQL SIMRS.`);
      
      return res.json({
        success: true,
        count: importedCount,
        message: `Berhasil mengimpor ${importedCount} data registrasi dan rekam medis dari file dump SQL SIMRS Anda ke sistem secara lokal.`
      });
    } catch (err: any) {
      console.error('Error syncing from uploaded SQL:', err);
      return res.status(500).json({ error: `Gagal sinkronisasi data dari file SQL: ${err.message}` });
    }
  }

  const isDefaultHost = !host || host === '192.168.1.50';
  
  // Let's check if we already synchronized these to avoid duplicate injection spam
  const hasSynced = db.registrasi.some(r => r.id.startsWith('reg-simrs-'));
  if (hasSynced && isDefaultHost) {
    return res.json({ success: true, count: 0, message: 'Data simulasi SIMRS sebelumnya sudah terpasang.' });
  }

  // Check if we can connect to a REAL database
  if (!isDefaultHost && host && database && username) {
    try {
      const actualPassword = (password === '•••••••••••••' || !password) ? '' : password;
      
      const connection = await mysql.createConnection({
        host,
        port: parseInt(port || '3306', 10),
        database,
        user: username,
        password: actualPassword,
        connectTimeout: 4000
      });

      console.log(`Connected to real SIMRS Database: ${database} at ${host}`);

      // Discover database schema tables and columns
      const [tableRows]: any[] = await connection.execute(`
        SELECT TABLE_NAME 
        FROM INFORMATION_SCHEMA.TABLES 
        WHERE TABLE_SCHEMA = ?
      `, [database]);
      
      const tableNames = tableRows.map((r: any) => r.TABLE_NAME || r.table_name || '');
      
      const [columnRows]: any[] = await connection.execute(`
        SELECT TABLE_NAME, COLUMN_NAME 
        FROM INFORMATION_SCHEMA.COLUMNS 
        WHERE TABLE_SCHEMA = ?
      `, [database]);

      const schemaMap: Record<string, string[]> = {};
      for (const col of columnRows) {
        const tbl = col.TABLE_NAME || col.table_name;
        const clm = col.COLUMN_NAME || col.column_name;
        if (tbl && clm) {
          if (!schemaMap[tbl]) schemaMap[tbl] = [];
          schemaMap[tbl].push(clm);
        }
      }

      // Automatically sync master catalogs (Doctors, Polyclinics, Rooms, ICD-10, ICD-9, Tariffs) from live MySQL connection
      await syncMasterCatalogs(connection, schemaMap, customMapping);

      const findTable = (key: string, candidates: string[]) => {
        if (customMapping?.tables?.[key]) {
          return customMapping.tables[key];
        }
        for (const cand of candidates) {
          const match = tableNames.find((t: any) => t.toLowerCase() === cand.toLowerCase());
          if (match) return match;
        }
        for (const cand of candidates) {
          const match = tableNames.find((t: any) => t.toLowerCase().includes(cand.toLowerCase()));
          if (match) return match;
        }
        return null;
      };

      const findColumn = (tableName: string, key: string, candidates: string[], defaultCol: string) => {
        const [tableKey, columnKey] = key.split('.');
        if (tableKey && columnKey && customMapping?.columns?.[tableKey]?.[columnKey]) {
          return customMapping.columns[tableKey][columnKey];
        }
        if (!tableName || !schemaMap[tableName]) return defaultCol;
        const columns = schemaMap[tableName];
        for (const cand of candidates) {
          const match = columns.find(c => c.toLowerCase() === cand.toLowerCase());
          if (match) return match;
        }
        for (const cand of candidates) {
          const match = columns.find(c => c.toLowerCase().includes(cand.toLowerCase()));
          if (match) return match;
        }
        return columns[0] || defaultCol;
      };

      // Map main tables
      const regTable = findTable('regpas', ['regpas', 'registrasi_pasien', 'pendaftaran', 'reg_pasien', 'registrasi', 't_registrasi', 'pendaftaran_pasien']) || 'regpas';
      const pasTable = findTable('pasien', ['pasien', 'patient', 'm_pasien', 'mst_pasien', 'pasien_mst']) || 'pasien';

      const regNoreg = findColumn(regTable, 'regpas.noreg', ['noreg', 'no_reg', 'noregister', 'no_register', 'no_registrasi', 'id_reg', 'id_pendaftaran'], 'noreg');
      const regNopasien = findColumn(regTable, 'regpas.nopasien', ['nopasien', 'no_pasien', 'no_rm', 'norm', 'id_pasien'], 'nopasien');
      const regIdbagian = findColumn(regTable, 'regpas.idbagian', ['idbagian', 'id_bagian', 'kd_bagian', 'id_poli', 'kd_poli', 'id_ruangan', 'kd_ruangan'], 'idbagian');
      const regIddokter = findColumn(regTable, 'regpas.iddokter', ['iddokter', 'id_dokter', 'kd_dokter', 'iddpjp', 'kd_dpjp', 'dokter_id'], 'iddokter');
      const regNosep = findColumn(regTable, 'regpas.nosep', ['nosep', 'no_sep', 'sep', 'sep_bpjs'], 'nosep');
      const regJenisrawat = findColumn(regTable, 'regpas.jenisrawat', ['jenisrawat', 'jenis_rawat', 'jns_rawat', 'rawat', 'jenis_pelayanan'], 'jenisrawat');
      const regTglreg = findColumn(regTable, 'regpas.tglreg', ['tglreg', 'tgl_reg', 'tgl_masuk', 'tglmasuk', 'tglregis', 'tanggal_masuk'], 'tglreg');
      const regTglpulang = findColumn(regTable, 'regpas.tglpulang', ['tglpulang', 'tgl_pulang', 'tgl_keluar', 'tanggal_pulang'], 'tglpulang');
      const regStatus = findColumn(regTable, 'regpas.status', ['status', 'status_pasien', 'status_pulang', 'status_reg'], 'status');
      const regIdpenjamin = findColumn(regTable, 'regpas.idpenjamin', ['idpenjamin', 'id_penjamin', 'kd_penjamin', 'cara_bayar', 'carabayar', 'penjamin'], 'idpenjamin');

      const pasNopasien = findColumn(pasTable, 'pasien.nopasien', ['nopasien', 'no_pasien', 'no_rm', 'norm', 'id_pasien'], 'nopasien');
      const pasNamapasien = findColumn(pasTable, 'pasien.namapasien', ['namapasien', 'nama_pasien', 'nama', 'patient_name', 'nama_lengkap'], 'namapasien');
      const pasNik = findColumn(pasTable, 'pasien.nik', ['nik', 'no_nik', 'noktp', 'ktp', 'no_ktp'], 'nik');
      const pasNokartu = findColumn(pasTable, 'pasien.nokartu', ['nokartu', 'no_kartu', 'no_bpjs', 'nobpjs', 'no_kartu_bpjs', 'bpjs'], 'nokartu');
      const pasTanggallahir = findColumn(pasTable, 'pasien.tanggallahir', ['tanggallahir', 'tgl_lahir', 'tanggal_lahir', 'birth_date'], 'tanggallahir');
      const pasJeniskelamin = findColumn(pasTable, 'pasien.jeniskelamin', ['jeniskelamin', 'jenis_kelamin', 'jk', 'jkel', 'gender', 'sex'], 'jeniskelamin');
      const pasAlamat = findColumn(pasTable, 'pasien.alamat', ['alamat', 'alamat_pasien', 'alamat_tinggal', 'alamat_rumah'], 'alamat');

      // Query pendaftaran & pasien with dynamically resolved tables and columns
      const [regRows]: any[] = await connection.execute(`
        SELECT 
          r.${regNoreg} AS noreg,
          r.${regNopasien} AS nopasien,
          r.${regIdbagian} AS idbagian,
          r.${regIddokter} AS iddokter,
          r.${regNosep} AS nosep,
          r.${regJenisrawat} AS jenisrawat,
          r.${regTglreg} AS tglreg,
          r.${regTglpulang} AS tglpulang,
          r.${regStatus} AS status,
          r.${regIdpenjamin} AS idpenjamin,
          p.${pasNamapasien} AS namapasien,
          p.${pasNik} AS nik,
          p.${pasNokartu} AS nokartu,
          p.${pasTanggallahir} AS tanggallahir,
          p.${pasJeniskelamin} AS jeniskelamin,
          p.${pasAlamat} AS alamat
        FROM ${regTable} r
        LEFT JOIN ${pasTable} p ON r.${regNopasien} = p.${pasNopasien}
        ORDER BY r.${regTglreg} DESC
        LIMIT 40
      `);

      let importedCount = 0;
      const tempRegistrasi: RegistrasiPasien[] = [];
      const tempRekamMedis: RekamMedis[] = [];

      for (const reg of regRows) {
        // Prevent importing duplicates
        const exists = db.registrasi.some(r => r.id === `reg-simrs-${reg.noreg}`) || tempRegistrasi.some(r => r.id === `reg-simrs-${reg.noreg}`);
        if (exists) continue;

        // Fetch poliklinik / ward name from _ref_bagian if possible
        let bagianName = 'Poliklinik Umum';
        const bagianTbl = findTable('bagian', ['_ref_bagian', 'ref_bagian', 'bagian', 'poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian']);
        if (bagianTbl && reg.idbagian) {
          const bagId = findColumn(bagianTbl, 'bagian.idbagian', ['idbagian', 'id_bagian', 'kd_bagian', 'id_poli', 'kd_poli'], 'idbagian');
          const bagName = findColumn(bagianTbl, 'bagian.namabagian', ['namabagian', 'nama_bagian', 'nama_poli', 'nama'], 'namabagian');

          try {
            const [bagianRows]: any[] = await connection.execute(
              `SELECT ${bagName} AS namabagian FROM ${bagianTbl} WHERE ${bagId} = ?`, 
              [reg.idbagian]
            );
            if (bagianRows && bagianRows.length > 0) {
              bagianName = bagianRows[0].namabagian;
            }
          } catch (e) {
            console.warn('Gagal query _ref_bagian:', e);
          }
        }

        // Determine Rawat Inap (Ranap) vs Rawat Jalan (Ralan)
        const isRawatInap = 
          reg.jenisrawat === '1' || 
          String(reg.jenisrawat).toLowerCase().includes('inap') || 
          String(reg.jenisrawat).toLowerCase().includes('ranap') ||
          (!reg.jenisrawat && (
            bagianName.toLowerCase().includes('ruang') || 
            bagianName.toLowerCase().includes('bangsal') || 
            bagianName.toLowerCase().includes('rawat inap') ||
            bagianName.toLowerCase().includes('icu')
          ));

        // Dynamically resolve and register Poliklinik or Ruangan/Bangsal if they do not exist
        let poliId: string | undefined = undefined;
        let ruanganId: string | undefined = undefined;

        if (isRawatInap) {
          let existingBangsal = db.bangsal.find(b => b.nama.toLowerCase() === bagianName.toLowerCase());
          if (!existingBangsal) {
            existingBangsal = {
              id: `bang-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              nama: bagianName,
              kapasitas: 12
            };
            db.bangsal.push(existingBangsal);
            saveToMongoCol('bangsal', existingBangsal);
          }
          
          let existingRuangan = db.ruangan.find(r => r.bangsalId === existingBangsal!.id);
          if (!existingRuangan) {
            existingRuangan = {
              id: `ruang-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              bangsalId: existingBangsal.id,
              nomor: 'Kamar 102',
              kelas: 'Kelas 1',
              status: 'Tersedia'
            };
            db.ruangan.push(existingRuangan);
            saveToMongoCol('ruangan', existingRuangan);
          }
          ruanganId = existingRuangan.id;
        } else {
          let existingPoli = db.poli.find(p => p.nama.toLowerCase() === bagianName.toLowerCase());
          if (!existingPoli) {
            existingPoli = {
              id: `pol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              nama: bagianName,
              kodeBPJS: `P${Math.floor(100 + Math.random() * 900)}`
            };
            db.poli.push(existingPoli);
            saveToMongoCol('poli', existingPoli);
          }
          poliId = existingPoli.id;
        }

        // Dynamically map and register Doctor if they do not exist
        let dokterId = 'dr-adi';
        if (reg.iddokter) {
          const doctorStr = String(reg.iddokter);
          let existingDokter = db.dokter.find(d => d.id === doctorStr);
          if (!existingDokter) {
            existingDokter = {
              id: doctorStr,
              nama: `dr. Pelayanan SIMRS (${doctorStr})`,
              spesialisasi: isRawatInap ? 'Spesialis Penyakit Dalam' : 'Dokter Umum',
              sip: `SIP-${doctorStr}-2026`,
              status: 'Aktif'
            };
            db.dokter.push(existingDokter);
            saveToMongoCol('dokter', existingDokter);
          }
          dokterId = existingDokter.id;
        }

        // Fetch EMR details and linked medical logs
        const details = await fetchEMRDetailsAdaptive(connection, reg.noreg, schemaMap, customMapping);

        // Map registration table
        const newReg: RegistrasiPasien = {
          id: `reg-simrs-${reg.noreg}`,
          noRM: reg.nopasien || 'RM-Unknown',
          nik: reg.nik || '3200000000000000',
          noBPJS: reg.nokartu || '0000000000000',
          sep: reg.nosep || '',
          rujukan: isRawatInap ? 'Rujukan Rawat Inap' : 'Puskesmas',
          nama: reg.namapasien || 'Pasien Tanpa Nama',
          tanggalLahir: reg.tanggallahir ? new Date(reg.tanggallahir).toISOString().split('T')[0] : '1980-01-01',
          jenisKelamin: reg.jeniskelamin === 'P' || reg.jeniskelamin === 'Perempuan' ? 'Perempuan' : 'Laki-laki',
          alamat: reg.alamat || 'Alamat tidak terisi',
          penjamin: (reg.idpenjamin === 1 || String(reg.nokartu).length > 5 || reg.idpenjamin === 'BPJS' || String(reg.idpenjamin).toLowerCase().includes('bpjs')) ? 'BPJS Kesehatan' : 'Umum',
          dokterId: dokterId,
          poliId: poliId,
          ruanganId: ruanganId,
          tanggalMasuk: reg.tglreg ? new Date(reg.tglreg).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
          tanggalPulang: reg.tglpulang ? new Date(reg.tglpulang).toISOString().split('T')[0] : undefined,
          status: reg.status === 'Pulang' || reg.tglpulang ? 'Pulang' : 'Rawat',
          isDeleted: false,
          createdAt: new Date().toISOString()
        };

        // Construct EMR text representation from real tables
        let resumeMedisText = details.resume?.keluhanutama 
          ? `Keluhan Utama: ${details.resume.keluhanutama}. Riwayat Penyakit: ${details.resume.riwayatpenyakit || '-'}. Diagnosa Masuk: ${details.resume.diagnosamasuk || '-'}. Diagnosa Utama Dokter: ${details.resume.diagnosautama || '-'}.`
          : `Pasien terdaftar untuk pelayanan medis ${isRawatInap ? 'Rawat Inap' : 'Rawat Jalan'} di bagian ${bagianName}.`;

        let soapText = `S: Pasien mengeluh ${details.resume?.keluhanutama || 'gejala klinis'}.\nO: Pemeriksaan fisik menunjukkan kondisi umum sedang. Kesadaran: ${details.resume?.kesadaran || 'Compos Mentis'}. TD: ${details.resume?.tekanandarah || '120/80'} mmHg, HR: ${details.resume?.hr || '80'} bpm, Temp: ${details.resume?.suhu || '36.5'} C, RR: ${details.resume?.rr || '18'} x/m.\nA: Evaluasi klinis dokter mengindikasikan diagnosa utama ${details.resume?.diagnosautama || 'Kondisi Medis'}.\nP: Diberikan rencana pengobatan simtomatis dan monitoring berkelanjutan.`;

        let labText = details.labs.length > 0 
          ? details.labs.map(l => `- Hasil Lab (Tgl ${new Date(l.tglinput).toLocaleDateString()}): Nilai=${l.nilai} ${l.satuan || ''}, Rujukan=${l.nilai_rujukan || '-'}. Ket=${l.keterangan || '-'}`).join('\n')
          : (details.resume?.laboratorium || 'Hasil pemeriksaan laboratorium tidak ditemukan.');

        let radText = details.rads.length > 0
          ? details.rads.map(r => `- Hasil Rontgen/USG: ${r.uraian || '-'}`).join('\n')
          : (details.resume?.radiologi || 'Hasil pemeriksaan radiologi tidak ditemukan.');

        let obatText = details.obats.length > 0
          ? details.obats.map(o => `- ${o.nama_obat || 'Obat ID'} (Qty: ${o.qty || 0})`).join('\n')
          : (details.resume?.obatyangdiberikan || 'Tidak ada catatan pemberian resep obat luar.');

        // Map primary diagnoses from real `icd10` table
        const primaryIcd = details.codes10.find(c => c.jenisicd10 === '1' || c.kasus === 'B') || details.codes10[0];
        const secondaryIcds = details.codes10.filter(c => c !== primaryIcd).map(c => c.kodeicd10);
        const procedureCodes = details.codes9.map(c => c.kodeicd9);

        const newEMR: RekamMedis = {
          id: `rm-simrs-${reg.noreg}`,
          registrasiId: newReg.id,
          resumeMedis: resumeMedisText,
          soap: soapText,
          diagnosaUtamaId: primaryIcd ? primaryIcd.kodeicd10 : undefined,
          diagnosaSekunderIds: secondaryIcds,
          komplikasi: [],
          komorbid: [],
          operasiIds: procedureCodes,
          tindakanLain: details.tindakans.length > 0 ? details.tindakans.map(t => `Tindakan ID: ${t.idtindakan} (Biaya: ${t.biaya})`).join(', ') : 'Pemeriksaan rutin',
          laboratorium: labText,
          radiologi: radText,
          obat: obatText,
          kondisiPulang: reg.tglpulang ? 'Perbaikan' : 'Sembuh',
          updatedAt: new Date().toISOString()
        };

        tempRegistrasi.push(newReg);
        tempRekamMedis.push(newEMR);
        importedCount++;
      }

      // "COMMIT TRANSACTION" - Atomic operational write to Casemix database
      db.registrasi.unshift(...tempRegistrasi);
      db.rekamMedis.push(...tempRekamMedis);

      for (const r of tempRegistrasi) {
        await saveToMongoCol('registrasi', r);
      }
      for (const e of tempRekamMedis) {
        await saveToMongoCol('rekamMedis', e);
      }

      await connection.end();

      addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Sinkronisasi SIMRS MySQL', 'Pengaturan Sistem', `Koneksi nyata sukses. Berhasil menarik ${importedCount} data pasien dari tabel regpas secara live.`);
      return res.json({ success: true, count: importedCount, message: `Sukses terhubung ke database live! Berhasil menarik ${importedCount} data pasien secara real-time.` });

    } catch (realErr: any) {
      console.error('Real database sync failed:', realErr);
      
      let errorType = 'Error Sinkronisasi';
      let status = 500;
      let userMsg = realErr.message || 'Koneksi ditolak atau timeout.';

      if (realErr.code === 'ETIMEDOUT' || realErr.message.includes('timeout')) {
        errorType = 'Database Timeout';
        userMsg = 'Koneksi ke database MySQL SIMRS mengalami timeout. Silakan periksa kembali konfigurasi host/port, firewall, atau tunnel VPN Anda.';
      } else if (realErr.code === 'ECONNREFUSED' || realErr.message.includes('lost connection') || realErr.message.includes('handshake')) {
        errorType = 'Lost Connection';
        userMsg = 'Koneksi terputus atau ditolak oleh server MySQL SIMRS. Pastikan database MySQL menyala dan menerima koneksi eksternal.';
      } else if (realErr.code === 'ER_ACCESS_DENIED_ERROR' || realErr.message.includes('Access denied')) {
        errorType = 'Invalid Credential';
        userMsg = 'Kredensial database tidak valid (username atau password salah). Harap koreksi kredensial Anda di menu pengaturan.';
      } else if (realErr.code === 'ER_BAD_DB_ERROR') {
        errorType = 'Invalid Database';
        userMsg = 'Nama database yang dimasukkan tidak ditemukan di server MySQL tersebut.';
      } else if (realErr.code === 'ER_NO_SUCH_TABLE' || (realErr.message && realErr.message.includes('Table') && realErr.message.includes('doesn\'t exist'))) {
        errorType = 'Table Not Found';
        userMsg = `Tabel SIMRS yang dibutuhkan tidak ditemukan: ${realErr.message}. Harap verifikasi Mapping Database Anda.`;
      } else if (realErr.code === 'ER_BAD_FIELD_ERROR' || (realErr.message && realErr.message.includes('Unknown column'))) {
        errorType = 'Column Not Found';
        userMsg = `Kolom yang dipetakan tidak ditemukan pada tabel SIMRS: ${realErr.message}. Harap verifikasi Mapping Kolom Anda.`;
      } else if (realErr.message && (realErr.message.includes('Mapping') || realErr.message.includes('map'))) {
        errorType = 'Invalid Mapping';
        userMsg = `Pemetaan database tidak valid atau tidak lengkap. Harap sesuaikan nama tabel dan nama kolom pada tab Pemetaan (Mapping).`;
      }

      addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Gagal Sinkronisasi SIMRS', 'Pengaturan Sistem', `${errorType}: ${realErr.message}`);
      return res.status(status).json({ error: userMsg, errorType });
    }
  }
});

app.post('/api/database/schema', async (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });

  const { host, port, database, username, password } = req.body;

  if (host === 'uploaded_sql') {
    if (!parsedSqlDb) {
      return res.status(400).json({ error: 'Belum ada file dump SQL yang diunggah. Silakan unggah file SQL Anda terlebih dahulu.' });
    }
    return res.json({
      success: true,
      tableNames: parsedSqlDb.tableNames,
      schemaMap: parsedSqlDb.schemaMap,
      isFallback: false
    });
  }

  if (!host || host === '192.168.1.50' || !database || !username) {
    // Return sample schema map for fallback / demonstration if they use local/simulated
    const sampleTableNames = ['regpas', 'pasien', 'ri_resume', 'hasil_lab', 'hasil_radiologi', 'obat', 'icd10', 'icd9', 'tindakan', '_ref_bagian'];
    const sampleSchemaMap: Record<string, string[]> = {
      regpas: ['noreg', 'nopasien', 'idbagian', 'iddokter', 'nosep', 'jenisrawat', 'tglreg', 'tglpulang', 'status', 'idpenjamin'],
      pasien: ['nopasien', 'namapasien', 'nik', 'nokartu', 'tanggallahir', 'jeniskelamin', 'alamat'],
      ri_resume: ['noreg', 'keluhanutama', 'riwayatpenyakit', 'diagnosamasuk', 'diagnosautama', 'tekanandarah', 'suhu', 'hr', 'rr', 'kesadaran', 'laboratorium', 'radiologi', 'obatyangdiberikan'],
      hasil_lab: ['noreg', 'nilai', 'nilai_rujukan', 'satuan', 'keterangan', 'tglinput'],
      hasil_radiologi: ['noreg', 'uraian'],
      obat: ['noreg', 'nama_obat', 'qty'],
      icd10: ['noreg', 'kodeicd10', 'jenisicd10'],
      icd9: ['noreg', 'kodeicd9'],
      tindakan: ['noreg', 'biaya', 'idtindakan'],
      _ref_bagian: ['idbagian', 'namabagian']
    };
    return res.json({ success: true, tableNames: sampleTableNames, schemaMap: sampleSchemaMap, isFallback: true });
  }

  try {
    const actualPassword = (password === '•••••••••••••' || !password) ? '' : password;
    
    const connection = await mysql.createConnection({
      host,
      port: parseInt(port || '3306', 10),
      database,
      user: username,
      password: actualPassword,
      connectTimeout: 4000
    });

    const [tableRows]: any[] = await connection.execute(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ?
    `, [database]);
    
    const tableNames = tableRows.map((r: any) => r.TABLE_NAME || r.table_name || '');
    
    const [columnRows]: any[] = await connection.execute(`
      SELECT TABLE_NAME, COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ?
    `, [database]);

    const schemaMap: Record<string, string[]> = {};
    for (const col of columnRows) {
      const tbl = col.TABLE_NAME || col.table_name;
      const clm = col.COLUMN_NAME || col.column_name;
      if (tbl && clm) {
        if (!schemaMap[tbl]) schemaMap[tbl] = [];
        schemaMap[tbl].push(clm);
      }
    }

    await connection.end();

    res.json({ success: true, tableNames, schemaMap, isFallback: false });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Gagal memuat skema database SIMRS.' });
  }
});

// Patients and Registration CRUD
app.get('/api/patients', (req, res) => {
  const results = db.registrasi
    .filter(r => !r.isDeleted)
    .map(reg => {
      const dpjp = db.dokter.find(d => d.id === reg.dokterId);
      const rm = db.rekamMedis.find(m => m.registrasiId === reg.id);
      const grp = db.grouper.find(g => g.registrasiId === reg.id);
      const vrf = db.verifikasi.find(v => v.registrasiId === reg.id);
      const pnd = db.pending.find(p => p.registrasiId === reg.id);
      const dsp = db.dispute.find(d => d.registrasiId === reg.id);

      return {
        ...reg,
        dokterName: dpjp ? dpjp.nama : 'Unknown',
        hasEMR: !!rm,
        hasCoding: rm ? !!(rm.diagnosaUtamaId || rm.diagnosaSekunderIds.length || rm.operasiIds.length) : false,
        hasGrouping: !!grp,
        verifikasiStatus: vrf ? vrf.status : 'Pending',
        pendingStatus: pnd ? pnd.status : 'None',
        disputeStatus: dsp ? dsp.status : 'None',
        diagnosaUtama: rm?.diagnosaUtamaId || null,
        totalTarifRS: grp?.tarifRS || 0,
        totalTarifINA: grp?.tarifINACBG || 0,
      };
    });
  res.json(results);
});

app.post('/api/patients', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { noRM, nik, noBPJS, sep, rujukan, nama, tanggalLahir, jenisKelamin, alamat, penjamin, dokterId, poliId, ruanganId, tanggalMasuk, tanggalPulang } = req.body;
  
  // Calculate LOS if both dates exist
  let calculatedLos = 1;
  if (tanggalMasuk && tanggalPulang) {
    const masuk = new Date(tanggalMasuk);
    const pulang = new Date(tanggalPulang);
    const diffTime = Math.abs(pulang.getTime() - masuk.getTime());
    calculatedLos = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
  }

  const newReg: RegistrasiPasien = {
    id: `reg-${Date.now()}`,
    noRM,
    nik,
    noBPJS,
    sep: sep || `1112R0100726V${Math.floor(Math.random() * 1000000)}`,
    rujukan: rujukan || 'IGD Rumah Sakit',
    nama,
    tanggalLahir,
    jenisKelamin,
    alamat,
    penjamin,
    dokterId,
    poliId,
    ruanganId,
    tanggalMasuk,
    tanggalPulang,
    los: calculatedLos,
    status: tanggalPulang ? 'Pulang' : 'Rawat',
    isDeleted: false,
    createdAt: new Date().toISOString()
  };

  db.registrasi.unshift(newReg);
  saveToMongoCol('registrasi', newReg);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Registrasi Pasien', 'Registrasi', `Berhasil mendaftarkan pasien ${nama} (No RM: ${noRM}).`);
  res.json(newReg);
});

app.put('/api/patients/:id', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { id } = req.params;
  const index = db.registrasi.findIndex(r => r.id === id);
  if (index === -1) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

  // Update logic and recalculate LOS
  const current = db.registrasi[index];
  const updated = { ...current, ...req.body };
  
  if (updated.tanggalMasuk && updated.tanggalPulang) {
    const masuk = new Date(updated.tanggalMasuk);
    const pulang = new Date(updated.tanggalPulang);
    const diffTime = Math.abs(pulang.getTime() - masuk.getTime());
    updated.los = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
    updated.status = 'Pulang';
  }

  db.registrasi[index] = updated;
  saveToMongoCol('registrasi', updated);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Edit Pasien', 'Registrasi', `Mengubah data pasien ${updated.nama} (${updated.noRM}).`);
  res.json(updated);
});

app.delete('/api/patients/:id', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { id } = req.params;
  const index = db.registrasi.findIndex(r => r.id === id);
  if (index === -1) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

  db.registrasi[index].isDeleted = true;
  saveToMongoCol('registrasi', db.registrasi[index]);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Hapus Pasien', 'Registrasi', `Menghapus pasien ID: ${id}.`);
  res.json({ success: true });
});

// Catalog / Master Data API
app.get('/api/master-data', (req, res) => {
  res.json({
    dokter: db.dokter,
    poli: db.poli,
    bangsal: db.bangsal,
    ruangan: db.ruangan,
    icd10: db.icd10,
    icd9: db.icd9,
    tarif: db.tarif
  });
});

app.post('/api/master-data/icd10/toggle-favorite', (req, res) => {
  const { code } = req.body;
  const codeObj = db.icd10.find(c => c.code === code);
  if (codeObj) {
    codeObj.isFavorite = !codeObj.isFavorite;
    saveToMongoCol('icd10', codeObj);
    res.json({ success: true, isFavorite: codeObj.isFavorite });
  } else {
    res.status(404).json({ error: 'Kode tidak ditemukan.' });
  }
});

app.post('/api/master-data/icd9/toggle-favorite', (req, res) => {
  const { code } = req.body;
  const codeObj = db.icd9.find(c => c.code === code);
  if (codeObj) {
    codeObj.isFavorite = !codeObj.isFavorite;
    saveToMongoCol('icd9', codeObj);
    res.json({ success: true, isFavorite: codeObj.isFavorite });
  } else {
    res.status(404).json({ error: 'Kode tidak ditemukan.' });
  }
});

// EMR / Rekam Medis APIs
app.get('/api/medical-records/:registrasiId', (req, res) => {
  const { registrasiId } = req.params;
  let record = db.rekamMedis.find(r => r.registrasiId === registrasiId);
  if (!record) {
    // Return a blank EMR skeleton
    record = {
      id: `rmrec-${Date.now()}`,
      registrasiId,
      resumeMedis: '',
      soap: '',
      diagnosaSekunderIds: [],
      komplikasi: [],
      komorbid: [],
      operasiIds: [],
      tindakanLain: '',
      laboratorium: '',
      radiologi: '',
      obat: '',
      kondisiPulang: 'Sembuh',
      updatedAt: new Date().toISOString()
    };
  }
  res.json(record);
});

app.post('/api/medical-records', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const record: RekamMedis = req.body;
  const index = db.rekamMedis.findIndex(r => r.registrasiId === record.registrasiId);

  record.updatedAt = new Date().toISOString();
  if (index !== -1) {
    db.rekamMedis[index] = { ...db.rekamMedis[index], ...record };
  } else {
    db.rekamMedis.push(record);
  }

  // Record DPJP digital signature if dokter DPJP is doing it
  if (currentUser.role === 'Dokter DPJP' && !record.digitalSignatureDPJP) {
    record.digitalSignatureDPJP = `DISETUJUI SECARA DIGITAL OLEH ${currentUser.fullName} [${new Date().toLocaleString()}]`;
  }

  saveToMongoCol('rekamMedis', record);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Simpan Rekam Medis', 'Rekam Medis', `Menyimpan rekam medis / resume pasien.`);
  res.json(record);
});

// INA-CBG Grouper APIs
app.get('/api/grouper/:registrasiId', (req, res) => {
  const grp = db.grouper.find(g => g.registrasiId === req.params.registrasiId);
  res.json(grp || null);
});

app.post('/api/grouper/run', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { registrasiId } = req.body;

  const reg = db.registrasi.find(r => r.id === registrasiId);
  const emr = db.rekamMedis.find(r => r.registrasiId === registrasiId);

  if (!reg || !emr) {
    return res.status(400).json({ error: 'Data registrasi atau EMR tidak lengkap untuk proses grouping.' });
  }

  // Business Logic Simulation: Generate realistic INA-CBG code
  const codePrefix = emr.diagnosaUtamaId ? emr.diagnosaUtamaId.charAt(0) : 'K';
  const severity = emr.diagnosaSekunderIds.length > 2 ? 3 : emr.diagnosaSekunderIds.length > 0 ? 2 : 1;
  const cmgMap: Record<string, string> = {
    'U': 'U - SPECIAL PURPOSES & COVID',
    'A': 'A - INFEKSI SALURAN PERNAPASAN',
    'O': 'O - PENYALURAN DAN TINDAKAN OBSTETRI',
    'I': 'I - KARDIOVASKULAR',
    'E': 'E - ENDOKRIN & METABOLIK',
    'N': 'N - GENITOURINARIA',
  };

  const cmg = cmgMap[codePrefix] || 'K - SISTEM PENCERNAAN';
  const code = `${codePrefix}-4-12-${'I'.repeat(severity)}`;
  
  // Calculate pricing
  const isIcu = reg.ruanganId === 'rm-icu1';
  let baseTarif = 4500000;
  if (codePrefix === 'U') baseTarif = 12000000; // COVID
  if (codePrefix === 'O') baseTarif = 8900000;  // SC
  if (codePrefix === 'N') baseTarif = 3500000;  // CKD

  const severityMultiplier = severity === 3 ? 1.8 : severity === 2 ? 1.4 : 1.0;
  let tarifINACBG = Math.round(baseTarif * severityMultiplier);
  let topUp = 0;

  // Special procedures top-up
  const procedures = {
    nicu: isIcu && reg.tanggalLahir ? (new Date().getFullYear() - new Date(reg.tanggalLahir).getFullYear() < 1) : false,
    ventilator: emr.operasiIds.includes('93.90'),
    dialisis: emr.operasiIds.includes('39.95'),
    kemoterapi: emr.operasiIds.includes('99.25'),
    radioterapi: false,
    covid: emr.diagnosaUtamaId === 'U07.1',
    trauma: false,
    neonatal: false,
    obstetri: emr.operasiIds.includes('74.1'),
  };

  if (procedures.ventilator) topUp += 3500000;
  if (procedures.dialisis) topUp += 1200000;
  if (procedures.kemoterapi) topUp += 2500000;

  // Estimated RS Tarif vs INA-CBG
  const tarifRS = reg.los ? (reg.los * 450000) + (emr.operasiIds.length * 5000000) + 1500000 : 2500000;

  const result: GrouperResult = {
    id: `grp-${Date.now()}`,
    registrasiId,
    code,
    description: `INA-CBG GROUPER RESOLVED: ${cmg} (Severity ${severity})`,
    severity: severity as 1 | 2 | 3,
    cmg,
    specialCMG: topUp > 0 ? `Special Procedure CMG Topup: Rp ${topUp.toLocaleString()}` : undefined,
    tarifINACBG,
    tarifRS,
    topUp,
    specialProcedures: procedures,
    groupedAt: new Date().toISOString()
  };

  // Save to DB
  const index = db.grouper.findIndex(g => g.registrasiId === registrasiId);
  if (index !== -1) {
    db.grouper[index] = result;
  } else {
    db.grouper.push(result);
  }

  saveToMongoCol('grouper', result);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Running Grouper INA-CBG', 'Casemix Grouper', `Grouping otomatis sukses. Code: ${code}. Tarif INA-CBG: Rp ${tarifINACBG.toLocaleString()}`);
  res.json(result);
});

// Internal Verification Checklist APIs
app.get('/api/verification/:registrasiId', (req, res) => {
  const vrf = db.verifikasi.find(v => v.registrasiId === req.params.registrasiId);
  res.json(vrf || null);
});

app.post('/api/verification', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const payload: VerifikasiInternal = req.body;
  
  const index = db.verifikasi.findIndex(v => v.registrasiId === payload.registrasiId);
  
  payload.verifikatorId = currentUser.id;
  payload.verifiedAt = new Date().toISOString();
  if (!payload.digitalSignatureVerifikator) {
    payload.digitalSignatureVerifikator = `APPROVED BY VERIFIER ${currentUser.fullName} [${new Date().toLocaleString()}]`;
  }

  if (index !== -1) {
    db.verifikasi[index] = { ...db.verifikasi[index], ...payload };
  } else {
    db.verifikasi.push(payload);
  }

  saveToMongoCol('verifikasi', payload);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Verifikasi Internal', 'Verifikasi', `Melakukan verifikasi berkas klaim dengan status: ${payload.status}`);
  res.json(payload);
});

// Pending Claims APIs
app.get('/api/pending', (req, res) => {
  const list = db.pending.map(p => {
    const reg = db.registrasi.find(r => r.id === p.registrasiId);
    return { ...p, pasienNama: reg ? reg.nama : 'Unknown', noRM: reg ? reg.noRM : '' };
  });
  res.json(list);
});

app.post('/api/pending', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { registrasiId, alasanPending } = req.body;

  const newPending: PendingKlaim = {
    id: `pnd-${Date.now()}`,
    registrasiId,
    alasanPending,
    tanggal: new Date().toISOString(),
    petugasId: currentUser.id,
    status: 'Unresolved',
    riwayat: [`Pending diinisiasi oleh ${currentUser.username}: ${alasanPending}`]
  };

  db.pending.push(newPending);
  saveToMongoCol('pending', newPending);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Inisiasi Pending Klaim', 'Pending', `Klaim dipending untuk registrasi ID: ${registrasiId}`);
  res.json(newPending);
});

app.post('/api/pending/resolve/:id', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { id } = req.params;
  const { perbaikanNote, uploadedRevisionUrl } = req.body;

  const index = db.pending.findIndex(p => p.id === id);
  if (index === -1) return res.status(404).json({ error: 'Pending record not found' });

  const item = db.pending[index];
  item.status = 'Resolved';
  item.perbaikanNote = perbaikanNote;
  item.uploadedRevisionUrl = uploadedRevisionUrl || '#';
  item.resubmittedAt = new Date().toISOString();
  item.riwayat.push(`Di-resolve oleh ${currentUser.username} pada ${new Date().toLocaleString()} dengan catatan: ${perbaikanNote}`);

  saveToMongoCol('pending', item);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Resolve Pending Klaim', 'Pending', `Perbaikan pending klaim dikirim.`);
  res.json(item);
});

// Dispute Claims APIs
app.get('/api/dispute', (req, res) => {
  const list = db.dispute.map(d => {
    const reg = db.registrasi.find(r => r.id === d.registrasiId);
    return { ...d, pasienNama: reg ? reg.nama : 'Unknown', noRM: reg ? reg.noRM : '' };
  });
  res.json(list);
});

app.post('/api/dispute', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { registrasiId, alasan, perbaikan } = req.body;

  const newDispute: DisputeKlaim = {
    id: `dsp-${Date.now()}`,
    registrasiId,
    alasan,
    perbaikan,
    timeline: [
      { title: 'Klaim Diserahkan', date: new Date().toISOString().split('T')[0], description: 'Sistem e-Klaim' },
      { title: 'Dispute BPJS', date: new Date().toISOString().split('T')[0], description: alasan }
    ],
    lampiran: [],
    status: 'Open'
  };

  db.dispute.push(newDispute);
  saveToMongoCol('dispute', newDispute);
  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Tambah Dispute Klaim', 'Dispute', `Mencatat dispute BPJS untuk pasien ID: ${registrasiId}`);
  res.json(newDispute);
});

// E-Klaim submission API
app.post('/api/eklaim/submit', (req, res) => {
  if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
  const { registrasiId } = req.body;

  const reg = db.registrasi.find(r => r.id === registrasiId);
  const emr = db.rekamMedis.find(r => r.registrasiId === registrasiId);
  const grp = db.grouper.find(g => g.registrasiId === registrasiId);

  if (!reg || !emr || !grp) {
    return res.status(400).json({ error: 'Pasien belum memiliki data EMR atau INA-CBG yang lengkap untuk klaim.' });
  }

  // XML / TXT payload generation mock
  const xmlPayload = `
<KlaimBPJS>
  <Hospital>RS Sebening Kasih</Hospital>
  <NoRM>${reg.noRM}</NoRM>
  <NoBPJS>${reg.noBPJS}</NoBPJS>
  <SEP>${reg.sep}</SEP>
  <AdmissionDate>${reg.tanggalMasuk}</AdmissionDate>
  <DischargeDate>${reg.tanggalPulang || ''}</DischargeDate>
  <DiagnosisUtama>${emr.diagnosaUtamaId}</DiagnosisUtama>
  <DiagnosisSekunder>${emr.diagnosaSekunderIds.join(',')}</DiagnosisSekunder>
  <Procedures>${emr.operasiIds.join(',')}</Procedures>
  <INACBGCode>${grp.code}</INACBGCode>
  <INACBGTarif>${grp.tarifINACBG}</INACBGTarif>
  <RSTarif>${grp.tarifRS}</RSTarif>
</KlaimBPJS>
  `;

  addAuditLog(currentUser.id, currentUser.username, currentUser.role, 'Submit e-Klaim', 'E-Klaim', `Berhasil generate XML klaim & kirim BPJS bridging untuk ${reg.nama}`);
  res.json({
    success: true,
    xmlPayload,
    status: 'Success',
    pdfUrl: `https://api.sebeningkasih.com/claims/download/${reg.noRM}.pdf`
  });
});

// AUDIT TRAIL ENDPOINT
app.get('/api/audit-trail', (req, res) => {
  res.json(db.audits);
});

// ANALYTICS & DASHBOARD REALTIME STATUS
app.get('/api/analytics', (req, res) => {
  const registeredCount = db.registrasi.filter(r => !r.isDeleted).length;
  const codingCompleted = db.rekamMedis.filter(rm => rm.diagnosaUtamaId).length;
  const verifiedCount = db.verifikasi.filter(v => v.status === 'Approved').length;
  const pendingCount = db.pending.filter(p => p.status === 'Unresolved').length;
  const disputeCount = db.dispute.filter(d => d.status === 'Open' || d.status === 'In Progress').length;

  // Calculte Case Mix Index (CMI), BOR, TOI, BTO
  // Formula simulation based on hospital parameters
  const totalTarifINA = db.grouper.reduce((sum, g) => sum + g.tarifINACBG, 0);
  const totalTarifRS = db.grouper.reduce((sum, g) => sum + g.tarifRS, 0);
  const cmi = totalTarifINA > 0 ? Number((totalTarifINA / totalTarifRS).toFixed(2)) : 1.15;
  const totalLos = db.registrasi.filter(r => !r.isDeleted && r.los).reduce((sum, r) => sum + (r.los || 0), 0);
  const completedPatients = db.registrasi.filter(r => !r.isDeleted && r.status === 'Pulang').length;
  const avgLos = completedPatients > 0 ? Number((totalLos / completedPatients).toFixed(1)) : 4.2;

  // Bed Occupancy Rate (BOR), TOI, BTO mock with realistic updates based on patient status
  const totalBeds = 53; // Melati + Flamboyan + Bougenville + ICU (from mock data cap)
  const activePatients = db.registrasi.filter(r => !r.isDeleted && r.status === 'Rawat').length;
  const bor = Math.round((activePatients / totalBeds) * 100) || 68;
  const toi = 2.4; // Turn Over Interval
  const bto = 4.1; // Bed Turn Over

  res.json({
    realtime: {
      pasienHariIni: registeredCount,
      klaimTotal: db.grouper.length,
      pending: pendingCount,
      dispute: disputeCount,
      verified: verifiedCount,
      belumCoding: registeredCount - codingCompleted,
      belumVerifikasi: codingCompleted - verifiedCount,
      cmi,
      avgLos,
      bor,
      toi,
      bto,
      revenue: totalTarifINA,
      revenueRS: totalTarifRS
    },
    byDoctor: MOCK_DOKTER.map(d => {
      const pCount = db.registrasi.filter(r => r.dokterId === d.id && !r.isDeleted).length;
      return { name: d.nama, value: pCount };
    }),
    byPoli: MOCK_POLI.map(p => {
      const pCount = db.registrasi.filter(r => r.poliId === p.id && !r.isDeleted).length;
      return { name: p.nama, value: pCount };
    }),
    byRuang: MOCK_RUANGAN.map(r => {
      const pCount = db.registrasi.filter(rg => rg.ruanganId === r.id && !rg.isDeleted).length;
      return { name: `Kamar ${r.nomor} (${r.kelas})`, value: pCount };
    })
  });
});

// --- GEMINI AI FEATURES INTEGRATION ---

// AI Chatbot Casemix Endpoint
app.post('/api/ai/chatbot', async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });

  try {
    if (!ai) {
      // Fallback response if GEMINI_API_KEY is missing
      return res.json({
        response: `[DEMO MODE] Terimakasih atas pertanyaan Anda: "${message}". Kunci API Gemini belum diatur di Settings > Secrets, sehingga asisten merespons menggunakan algoritma Casemix internal rumah sakit.\n\nSIM Casemix RS Sebening Kasih mendukung chatbot interaktif, pencarian ICD menggunakan bahasa Indonesia, serta konsultasi regulasi INA-CBG.`
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: message,
      config: {
        systemInstruction: `You are an expert Indonesian Hospital Casemix Consultant, INA-CBG Coder, and National Health Insurance (JKN/BPJS) auditor at RS Sebening Kasih. 
You advise on ICD-10 coding guidelines, ICD-9CM surgical codes, BPJS Claim disputes, and SNARS hospital accreditation. 
Respond in professional, polite, and helpful Indonesian. Keep answers direct and structurally clear.`
      }
    });

    res.json({ response: response.text });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Gagal memanggil Gemini AI. Hubungi Administrator.' });
  }
});

// AI Analyze EMR Resume for Smart Coding recommendations
app.post('/api/ai/analyze-resume', async (req, res) => {
  const { resumeText } = req.body;
  if (!resumeText) return res.status(400).json({ error: 'Teks resume medis kosong.' });

  try {
    if (!ai) {
      // Return high-fidelity mock AI recommendation if no Gemini key exists
      return res.json({
        diagnosaUtama: { code: 'A09.9', description: 'Gastroenteritis and colitis of unspecified origin', confidence: 95 },
        diagnosaSekunder: [
          { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications', confidence: 85 },
          { code: 'I10', description: 'Essential (primary) hypertension', confidence: 80 }
        ],
        komorbiditas: ['Diabetes Mellitus', 'Hypertension'],
        komplikasi: ['Dehidrasi Sedang'],
        severity: 'Moderate',
        drgPrediction: 'K-4-10-II (Penyakit Pencernaan Sedang)',
        tarifINACBG: 6750000,
        pendingProbability: 'Low (15%)',
        disputeProbability: 'Low (10%)',
        missingTindakan: 'Rehidrasi Cairan Infus',
        isComplete: true,
        summary: 'Resume lengkap. Mengindikasikan infeksi pencernaan dengan komorbiditas metabolik dan kardiovaskular.'
      });
    }

    // Call real Gemini API
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: `Analisislah teks resume medis pasien berikut dan sarankan kode ICD-10 (Diagnosa Utama & Sekunder) serta ICD-9CM (Prosedur), serta berikan prediksi komorbid, komplikasi, severity, missing diagnosis, missing tindakan, tingkat risiko pending klaim BPJS, serta ringkasan klinis.\n\nResume Medis:\n"${resumeText}"`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            diagnosaUtama: {
              type: 'OBJECT',
              properties: {
                code: { type: 'STRING' },
                description: { type: 'STRING' },
                confidence: { type: 'NUMBER' }
              },
              required: ['code', 'description']
            },
            diagnosaSekunder: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  code: { type: 'STRING' },
                  description: { type: 'STRING' },
                  confidence: { type: 'NUMBER' }
                },
                required: ['code', 'description']
              }
            },
            komorbiditas: {
              type: 'ARRAY',
              items: { type: 'STRING' }
            },
            komplikasi: {
              type: 'ARRAY',
              items: { type: 'STRING' }
            },
            severity: { type: 'STRING', description: 'Mild, Moderate, or Severe' },
            drgPrediction: { type: 'STRING' },
            tarifINACBG: { type: 'INTEGER' },
            pendingProbability: { type: 'STRING', description: 'e.g., High (80%), Low (15%)' },
            disputeProbability: { type: 'STRING', description: 'e.g., Medium (40%)' },
            missingTindakan: { type: 'STRING' },
            isComplete: { type: 'BOOLEAN' },
            summary: { type: 'STRING' }
          },
          required: ['diagnosaUtama', 'diagnosaSekunder', 'severity', 'drgPrediction', 'pendingProbability', 'summary']
        }
      }
    });

    const outputText = response.text || '{}';
    res.json(JSON.parse(outputText));
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Gagal menganalisis resume menggunakan AI.' });
  }
});


// Serve Front-End
if (process.env.NODE_ENV !== 'production') {
  createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  }).then((vite) => {
    app.use(vite.middlewares);
    
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`SIM Casemix running in Dev on http://0.0.0.0:${PORT}`);
    });
  });
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIM Casemix running on http://0.0.0.0:${PORT}`);
  });
}
