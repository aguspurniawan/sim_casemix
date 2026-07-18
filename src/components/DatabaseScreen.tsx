/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  Database, Server, RefreshCw, CheckCircle, AlertTriangle, Play, HelpCircle, 
  Terminal, ShieldCheck, Cpu, Network, Loader2, Code, Cloud, Layers, HardDrive, 
  Eye, EyeOff, ShieldAlert, Wifi, Info, Save, Key, Globe, Check, X,
  Activity, Stethoscope, Bed, Scissors, FileText, Pill, DollarSign, Users, Sparkles
} from 'lucide-react';

async function safeJson(res: Response) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch (e) {
    throw new Error(`Respons server tidak valid (bukan JSON): ${text.substring(0, 100) || '(kosong)'} (Status: ${res.status})`);
  }
}

export default function DatabaseScreen() {
  const [activeTab, setActiveTab] = useState<'mongodb' | 'mysql' | 'bpjs_inacbg' | 'query' | 'modules'>('mongodb');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' | null }>({ text: '', type: null });

  // MySQL SIMRS Connection State
  const [mysqlMode, setMysqlMode] = useState<'direct' | 'upload'>('direct');
  const [uploadingSql, setUploadingSql] = useState(false);
  const [sqlFileInfo, setSqlFileInfo] = useState<{ name: string; size: string; tablesCount?: number } | null>(null);

  const [dbConfig, setDbConfig] = useState({
    host: '192.168.1.50',
    port: '3306',
    database: 'simrs_sebening_kasih',
    username: 'simrs_bridging_user',
    password: '•••••••••••••',
    status: 'Disconnected'
  });
  const [testLoading, setTestLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);

  // Schema Auto-Discovery & Custom Mapping State
  const [schemaMap, setSchemaMap] = useState<Record<string, string[]>>({});
  const [tableNames, setTableNames] = useState<string[]>([]);
  const [isDiscoveringSchema, setIsDiscoveringSchema] = useState(false);
  const [customMapping, setCustomMapping] = useState<{
    tables: Record<string, string>;
    columns: Record<string, Record<string, string>>;
  }>({
    tables: {},
    columns: {}
  });

  // MongoDB Atlas Connection State
  const [mongoUri, setMongoUri] = useState('');
  const [mongoStatus, setMongoStatus] = useState({
    connected: false,
    uri: '',
    database: 'None',
    collections: [] as { name: string; count: number }[]
  });
  const [mongoTestLoading, setMongoTestLoading] = useState(false);
  const [mongoConnectLoading, setMongoConnectLoading] = useState(false);
  const [mongoSyncLoading, setMongoSyncLoading] = useState(false);

  // Integration Config (from Uploaded Images)
  const [integrationConfig, setIntegrationConfig] = useState({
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
    covidStatusUri: 'https://new-api.bpjs-kesehatan.go.id:8080/wsKLB/verifKLB/pengajuan/klaim'
  });
  const [isSavingConfig, setIsSavingConfig] = useState(false);

  // Fetch MongoDB status
  const fetchMongoStatus = async () => {
    try {
      const res = await fetch('/api/database/mongodb/status');
      const data = await safeJson(res);
      if (res.ok) {
        setMongoStatus(data);
        if (data.uri && !mongoUri) {
          setMongoUri(data.uri);
        }
      }
    } catch (err) {
      console.error('Failed to fetch MongoDB status:', err);
    }
  };

  // Fetch Integration Config
  const fetchIntegrationConfig = async () => {
    try {
      const res = await fetch('/api/database/integration-config');
      const data = await safeJson(res);
      if (res.ok && data) {
        setIntegrationConfig(prev => ({
          ...prev,
          ...data
        }));
      }
    } catch (err) {
      console.error('Failed to fetch integration config:', err);
    }
  };

  useEffect(() => {
    fetchMongoStatus();
    fetchIntegrationConfig();
    
    // Load local config cache
    const cachedMySQL = localStorage.getItem('sim_casemix_db_config');
    if (cachedMySQL) {
      try {
        setDbConfig(JSON.parse(cachedMySQL));
      } catch (e) {}
    }
    const cachedMongo = localStorage.getItem('sim_casemix_mongo_uri');
    if (cachedMongo && !mongoUri) {
      setMongoUri(cachedMongo);
    }

    const cachedSchema = localStorage.getItem('sim_casemix_discovered_schema');
    if (cachedSchema) {
      try {
        const parsed = JSON.parse(cachedSchema);
        setSchemaMap(parsed.schemaMap || {});
        setTableNames(parsed.tableNames || []);
      } catch (e) {}
    }
    const cachedCustomMapping = localStorage.getItem('sim_casemix_custom_mapping');
    if (cachedCustomMapping) {
      try {
        setCustomMapping(JSON.parse(cachedCustomMapping));
      } catch (e) {}
    }
  }, []);

  // Save Config to Server
  const handleSaveIntegrationConfig = async (e: React.FormEvent, customMsg?: string) => {
    if (e) e.preventDefault();
    setIsSavingConfig(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/integration-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(integrationConfig)
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setMessage({ 
          text: customMsg || 'Konfigurasi integrasi SIMRS & BPJS VClaim berhasil disimpan ke database!', 
          type: 'success' 
        });
      } else {
        throw new Error(data.error || 'Gagal menyimpan konfigurasi');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal menyimpan konfigurasi.', type: 'error' });
    } finally {
      setIsSavingConfig(false);
    }
  };

  // Generate Encryption Key for SIMRS Setup
  const handleGenerateKey = () => {
    const chars = 'abcdef0123456789';
    let result = '';
    for (let i = 0; i < 64; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setIntegrationConfig(prev => ({
      ...prev,
      encryptionKey: result
    }));
    setMessage({ 
      text: 'Encryption Key baru berhasil di-generate! Silakan salin kunci ini dan simpan di konfigurasi SIMRS Anda.', 
      type: 'success' 
    });
  };

  // MySQL SIMRS handlers
  const handleSaveMySQLConfig = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('sim_casemix_db_config', JSON.stringify(dbConfig));
    setMessage({ text: 'Kredensial database MySQL SIMRS lokal berhasil disimpan.', type: 'success' });
  };

  const handleSqlFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingSql(true);
    setMessage({ text: 'Mempersiapkan pengunggahan segmentasi file SQL...', type: 'info' });
    setSqlFileInfo({
      name: file.name,
      size: (file.size / (1024 * 1024)).toFixed(2) + ' MB'
    });

    const chunkSize = 1024 * 512; // 512 KB per chunk
    const totalChunks = Math.ceil(file.size / chunkSize);
    let errorOccurred = false;
    let finalData = null;

    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      const start = chunkIndex * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      const fileSlice = file.slice(start, end);

      setMessage({
        text: `Mengunggah segmen ${chunkIndex + 1} dari ${totalChunks} (${Math.round((chunkIndex / totalChunks) * 100)}%)...`,
        type: 'info'
      });

      try {
        // Read chunk as ArrayBuffer
        const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(fileSlice);
        });

        // Convert ArrayBuffer to Base64 in chunks to prevent memory/call stack exceed errors
        let binary = '';
        const bytes = new Uint8Array(arrayBuffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        const base64Chunk = btoa(binary);

        const res = await fetch('/api/database/upload-sql-chunk', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            chunk: base64Chunk,
            chunkIndex,
            totalChunks,
            fileName: file.name
          })
        });

        const data = await safeJson(res);
        if (!res.ok) {
          throw new Error(data.error || `Error pada segmen ${chunkIndex + 1}`);
        }

        if (chunkIndex === totalChunks - 1) {
          finalData = data;
        }
      } catch (err: any) {
        setMessage({
          text: `Gagal memproses file SQL di segmen ke-${chunkIndex + 1}: ${err.message}`,
          type: 'error'
        });
        errorOccurred = true;
        break;
      }
    }

    if (errorOccurred) {
      setUploadingSql(false);
      return;
    }

    if (finalData && finalData.success) {
      const newConf = {
        ...dbConfig,
        host: 'uploaded_sql',
        status: 'Connected'
      };
      setDbConfig(newConf);
      localStorage.setItem('sim_casemix_db_config', JSON.stringify(newConf));
      
      setSqlFileInfo({
        name: file.name,
        size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
        tablesCount: finalData.tableNames.length
      });

      // Set the schema map and table names so the user can map the columns!
      setSchemaMap(finalData.schemaMap);
      setTableNames(finalData.tableNames);
      localStorage.setItem('sim_casemix_discovered_schema', JSON.stringify({
        schemaMap: finalData.schemaMap,
        tableNames: finalData.tableNames
      }));

      // Trigger heuristic mapping
      const defaultTables: Record<string, string> = { ...customMapping.tables };
      const defaultColumns: Record<string, Record<string, string>> = { ...customMapping.columns };
      
      if (!defaultTables.regpas) {
        const found = finalData.tableNames.find((t: string) => ['regpas', 'registrasi_pasien', 'pendaftaran', 'reg_pasien', 'registrasi', 't_registrasi', 'pendaftaran_pasien'].includes(t.toLowerCase()));
        if (found) defaultTables.regpas = found;
      }
      if (!defaultTables.pasien) {
        const found = finalData.tableNames.find((t: string) => ['pasien', 'patient', 'm_pasien', 'mst_pasien', 'pasien_mst'].includes(t.toLowerCase()));
        if (found) defaultTables.pasien = found;
      }
      if (!defaultTables.resume) {
        const found = finalData.tableNames.find((t: string) => ['ri_resume', 'resume_medis', 'resume', 'ri_resume_medis', 'resume_ranap', 'resume_ralan', 'emr_resume', 'ri_resume_pasien'].includes(t.toLowerCase()));
        if (found) defaultTables.resume = found;
      }
      if (!defaultTables.lab) {
        const found = finalData.tableNames.find((t: string) => ['hasil_lab', 'lab_hasil', 'pemeriksaan_lab', 'detail_lab', 'hasil_laboratorium'].includes(t.toLowerCase()));
        if (found) defaultTables.lab = found;
      }
      if (!defaultTables.radiologi) {
        const found = finalData.tableNames.find((t: string) => ['hasil_radiologi', 'radiologi_hasil', 'pemeriksaan_radiologi', 'detail_radiologi', 'hasil_rad', 'hasil_rontgen'].includes(t.toLowerCase()));
        if (found) defaultTables.radiologi = found;
      }
      if (!defaultTables.obat) {
        const found = finalData.tableNames.find((t: string) => ['obat', 'resep_obat', 'detail_obat', 'pemberian_obat', 'resep'].includes(t.toLowerCase()));
        if (found) defaultTables.obat = found;
      }
      if (!defaultTables.icd10) {
        const found = finalData.tableNames.find((t: string) => ['icd10', 'diagnosa_pasien', 'pasien_diagnosa', 'detail_icd10', 'diagnosa'].includes(t.toLowerCase()));
        if (found) defaultTables.icd10 = found;
      }
      if (!defaultTables.icd9) {
        const found = finalData.tableNames.find((t: string) => ['icd9', 'prosedur_pasien', 'pasien_prosedur', 'detail_icd9', 'prosedur'].includes(t.toLowerCase()));
        if (found) defaultTables.icd9 = found;
      }
      if (!defaultTables.tindakan) {
        const found = finalData.tableNames.find((t: string) => ['tindakan', 'tindakan_pasien', 'billing_tindakan', 'detail_tindakan'].includes(t.toLowerCase()));
        if (found) defaultTables.tindakan = found;
      }
      if (!defaultTables.dokter) {
        const found = finalData.tableNames.find((t: string) => ['dokter', 'm_dokter', 'mst_dokter', 'dokter_mst', 'mst_tenaga_medis'].includes(t.toLowerCase()));
        if (found) defaultTables.dokter = found;
      }
      if (!defaultTables.poli) {
        const found = finalData.tableNames.find((t: string) => ['poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian', 'ref_bagian', '_ref_bagian'].includes(t.toLowerCase()));
        if (found) defaultTables.poli = found;
      }
      if (!defaultTables.bangsal) {
        const found = finalData.tableNames.find((t: string) => ['bangsal', 'm_bangsal', 'ref_bangsal'].includes(t.toLowerCase()));
        if (found) defaultTables.bangsal = found;
      }
      if (!defaultTables.kamar) {
        const found = finalData.tableNames.find((t: string) => ['kamar', 'm_kamar', 'ruangan', 'm_ruangan'].includes(t.toLowerCase()));
        if (found) defaultTables.kamar = found;
      }
      if (!defaultTables.icd10_catalog) {
        const found = finalData.tableNames.find((t: string) => ['penyakit', 'mst_icd10', 'ref_icd10', 'ref_icd10_bpjs', 'diagnosa_mst', 'diagnosa'].includes(t.toLowerCase()));
        if (found) defaultTables.icd10_catalog = found;
      }
      if (!defaultTables.icd9_catalog) {
        const found = finalData.tableNames.find((t: string) => ['prosedur', 'mst_icd9', 'ref_icd9', 'ref_icd9_cm', 'prosedur_mst'].includes(t.toLowerCase()));
        if (found) defaultTables.icd9_catalog = found;
      }
      if (!defaultTables.tarif_catalog) {
        const found = finalData.tableNames.find((t: string) => ['tarif', 'm_tarif', 'tarif_tindakan', 'tindakan_mst', 'ref_tarif'].includes(t.toLowerCase()));
        if (found) defaultTables.tarif_catalog = found;
      }

      const newMapping = {
        tables: defaultTables,
        columns: defaultColumns
      };
      setCustomMapping(newMapping);
      localStorage.setItem('sim_casemix_custom_mapping', JSON.stringify(newMapping));

      setMessage({
        text: `SUKSES! File dump SQL '${file.name}' (${(file.size / (1024 * 1024)).toFixed(2)} MB) berhasil diunggah menggunakan pengiriman aman segmentasi (${totalChunks} segmen), didekode, dan diuraikan secara streaming di server. Sistem mendeteksi ${finalData.tableNames.length} tabel. Anda sekarang dapat menggunakan Pemetaan Skema di tab sebelah atau langsung jalankan Sinkronisasi!`,
        type: 'success'
      });
    }
    setUploadingSql(false);
  };

  const handleTestMySQLConnection = async () => {
    setTestLoading(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dbConfig)
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setDbConfig(prev => ({ ...prev, status: 'Connected' }));
        const infoSuffix = (data.version && data.tableCount !== undefined) 
          ? ` (Versi MySQL: ${data.version}, Jumlah Tabel: ${data.tableCount})` 
          : '';
        setMessage({ text: 'Koneksi Sukses! Berhasil terhubung ke database MySQL SIMRS di ' + dbConfig.host + infoSuffix, type: 'success' });
      } else {
        throw new Error(data.error || 'Gagal terhubung');
      }
    } catch (err: any) {
      setDbConfig(prev => ({ ...prev, status: 'Error' }));
      setMessage({ text: err.message || 'Koneksi Gagal. Periksa Host, Port, dan Kredensial Database.', type: 'error' });
    } finally {
      setTestLoading(false);
    }
  };

  const handleSyncMySQLData = async () => {
    setSyncLoading(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...dbConfig,
          customMapping
        })
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setMessage({ 
          text: `SINKRONISASI SUKSES! Berhasil menarik ${data.count} data pasien & EMR terbaru dari tabel SIMRS MySQL secara real-time. Data pendaftaran siap untuk dikodekan menggunakan ICD-10 dan diproses ke Casemix Grouper!`, 
          type: 'success' 
        });
      } else {
        throw new Error(data.error || 'Sinkronisasi gagal');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal melakukan sinkronisasi data.', type: 'error' });
    } finally {
      setSyncLoading(false);
    }
  };

  const handleTableMappingChange = (key: string, value: string) => {
    const updated = {
      ...customMapping,
      tables: {
        ...customMapping.tables,
        [key]: value
      }
    };
    setCustomMapping(updated);
    localStorage.setItem('sim_casemix_custom_mapping', JSON.stringify(updated));
  };

  const handleColumnMappingChange = (tableKey: string, columnKey: string, value: string) => {
    const updated = {
      ...customMapping,
      columns: {
        ...customMapping.columns,
        [tableKey]: {
          ...(customMapping.columns[tableKey] || {}),
          [columnKey]: value
        }
      }
    };
    setCustomMapping(updated);
    localStorage.setItem('sim_casemix_custom_mapping', JSON.stringify(updated));
  };

  const handleDiscoverSchema = async () => {
    setIsDiscoveringSchema(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/schema', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dbConfig)
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setSchemaMap(data.schemaMap);
        setTableNames(data.tableNames);
        localStorage.setItem('sim_casemix_discovered_schema', JSON.stringify({
          schemaMap: data.schemaMap,
          tableNames: data.tableNames
        }));
        
        // Let's populate default mapping selectors heuristically
        const defaultTables: Record<string, string> = { ...customMapping.tables };
        const defaultColumns: Record<string, Record<string, string>> = { ...customMapping.columns };
        
        // heuristic for regpas
        if (!defaultTables.regpas) {
          const found = data.tableNames.find((t: string) => ['regpas', 'registrasi_pasien', 'pendaftaran', 'reg_pasien', 'registrasi', 't_registrasi', 'pendaftaran_pasien'].includes(t.toLowerCase()));
          if (found) defaultTables.regpas = found;
        }
        // heuristic for pasien
        if (!defaultTables.pasien) {
          const found = data.tableNames.find((t: string) => ['pasien', 'patient', 'm_pasien', 'mst_pasien', 'pasien_mst'].includes(t.toLowerCase()));
          if (found) defaultTables.pasien = found;
        }
        // heuristic for resume
        if (!defaultTables.resume) {
          const found = data.tableNames.find((t: string) => ['ri_resume', 'resume_medis', 'resume', 'ri_resume_medis', 'resume_ranap', 'resume_ralan', 'emr_resume', 'ri_resume_pasien'].includes(t.toLowerCase()));
          if (found) defaultTables.resume = found;
        }
        // heuristic for lab
        if (!defaultTables.lab) {
          const found = data.tableNames.find((t: string) => ['hasil_lab', 'lab_hasil', 'pemeriksaan_lab', 'detail_lab', 'hasil_laboratorium'].includes(t.toLowerCase()));
          if (found) defaultTables.lab = found;
        }
        // heuristic for radiologi
        if (!defaultTables.radiologi) {
          const found = data.tableNames.find((t: string) => ['hasil_radiologi', 'radiologi_hasil', 'pemeriksaan_radiologi', 'detail_radiologi', 'hasil_rad', 'hasil_rontgen'].includes(t.toLowerCase()));
          if (found) defaultTables.radiologi = found;
        }
        // heuristic for obat
        if (!defaultTables.obat) {
          const found = data.tableNames.find((t: string) => ['obat', 'resep_obat', 'detail_obat', 'pemberian_obat', 'resep'].includes(t.toLowerCase()));
          if (found) defaultTables.obat = found;
        }
        // heuristic for icd10
        if (!defaultTables.icd10) {
          const found = data.tableNames.find((t: string) => ['icd10', 'diagnosa_pasien', 'pasien_diagnosa', 'detail_icd10', 'diagnosa'].includes(t.toLowerCase()));
          if (found) defaultTables.icd10 = found;
        }
        // heuristic for icd9
        if (!defaultTables.icd9) {
          const found = data.tableNames.find((t: string) => ['icd9', 'prosedur_pasien', 'pasien_prosedur', 'detail_icd9', 'prosedur'].includes(t.toLowerCase()));
          if (found) defaultTables.icd9 = found;
        }
        // heuristic for tindakan
        if (!defaultTables.tindakan) {
          const found = data.tableNames.find((t: string) => ['tindakan', 'tindakan_pasien', 'billing_tindakan', 'detail_tindakan'].includes(t.toLowerCase()));
          if (found) defaultTables.tindakan = found;
        }
        if (!defaultTables.dokter) {
          const found = data.tableNames.find((t: string) => ['dokter', 'm_dokter', 'mst_dokter', 'dokter_mst', 'mst_tenaga_medis'].includes(t.toLowerCase()));
          if (found) defaultTables.dokter = found;
        }
        if (!defaultTables.poli) {
          const found = data.tableNames.find((t: string) => ['poliklinik', 'm_poli', 'ref_poli', 'poli_mst', 'm_bagian', 'ref_bagian', '_ref_bagian'].includes(t.toLowerCase()));
          if (found) defaultTables.poli = found;
        }
        if (!defaultTables.bangsal) {
          const found = data.tableNames.find((t: string) => ['bangsal', 'm_bangsal', 'ref_bangsal'].includes(t.toLowerCase()));
          if (found) defaultTables.bangsal = found;
        }
        if (!defaultTables.kamar) {
          const found = data.tableNames.find((t: string) => ['kamar', 'm_kamar', 'ruangan', 'm_ruangan'].includes(t.toLowerCase()));
          if (found) defaultTables.kamar = found;
        }
        if (!defaultTables.icd10_catalog) {
          const found = data.tableNames.find((t: string) => ['penyakit', 'mst_icd10', 'ref_icd10', 'ref_icd10_bpjs', 'diagnosa_mst', 'diagnosa'].includes(t.toLowerCase()));
          if (found) defaultTables.icd10_catalog = found;
        }
        if (!defaultTables.icd9_catalog) {
          const found = data.tableNames.find((t: string) => ['prosedur', 'mst_icd9', 'ref_icd9', 'ref_icd9_cm', 'prosedur_mst'].includes(t.toLowerCase()));
          if (found) defaultTables.icd9_catalog = found;
        }
        if (!defaultTables.tarif_catalog) {
          const found = data.tableNames.find((t: string) => ['tarif', 'm_tarif', 'tarif_tindakan', 'tindakan_mst', 'ref_tarif'].includes(t.toLowerCase()));
          if (found) defaultTables.tarif_catalog = found;
        }

        const newMapping = {
          tables: defaultTables,
          columns: defaultColumns
        };
        setCustomMapping(newMapping);
        localStorage.setItem('sim_casemix_custom_mapping', JSON.stringify(newMapping));

        setMessage({ 
          text: `Skema database SIMRS berhasil dideteksi! Ditemukan ${data.tableNames.length} tabel. Silakan sesuaikan pemetaan tabel dan kolom di bawah jika diperlukan.`, 
          type: 'success' 
        });
      } else {
        throw new Error(data.error || 'Gagal memuat skema database SIMRS.');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal mendeteksi skema database SIMRS. Pastikan kredensial benar dan database menyala.', type: 'error' });
    } finally {
      setIsDiscoveringSchema(false);
    }
  };

  // MongoDB handlers
  const handleTestMongo = async () => {
    setMongoTestLoading(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/mongodb/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uri: mongoUri })
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setMessage({ text: data.message || 'Koneksi ke MongoDB Atlas berhasil diuji!', type: 'success' });
      } else {
        throw new Error(data.error || 'Gagal terhubung ke MongoDB Atlas.');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal menguji koneksi ke MongoDB Atlas. Pastikan string koneksi benar dan IP Whitelist di MongoDB Atlas sudah diatur.', type: 'error' });
    } finally {
      setMongoTestLoading(false);
    }
  };

  const handleConnectMongo = async () => {
    setMongoConnectLoading(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/mongodb/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uri: mongoUri })
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        localStorage.setItem('sim_casemix_mongo_uri', mongoUri);
        setMessage({ text: 'Sistem berhasil terhubung ke MongoDB Atlas secara Live! Semua data lokal telah dimigrasikan secara cloud.', type: 'success' });
        await fetchMongoStatus();
      } else {
        throw new Error(data.error || 'Gagal menghubungkan ke MongoDB Atlas.');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal menghubungkan ke MongoDB Atlas.', type: 'error' });
    } finally {
      setMongoConnectLoading(false);
    }
  };

  const handleSyncMongo = async () => {
    setMongoSyncLoading(true);
    setMessage({ text: '', type: null });
    try {
      const res = await fetch('/api/database/mongodb/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await safeJson(res);
      if (res.ok && data.success) {
        setMessage({ text: 'Sinkronisasi dua arah data lokal dengan MongoDB Atlas cloud berhasil dilakukan!', type: 'success' });
        await fetchMongoStatus();
      } else {
        throw new Error(data.error || 'Sinkronisasi gagal.');
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal sinkronisasi data dengan MongoDB Atlas.', type: 'error' });
    } finally {
      setMongoSyncLoading(false);
    }
  };

  const getCollectionLabel = (colName: string) => {
    const labels: Record<string, string> = {
      users: 'Kelola Pengguna (RBAC)',
      dokter: 'Data Master Dokter',
      poli: 'Data Master Poliklinik',
      bangsal: 'Data Master Bangsal',
      ruangan: 'Data Master Ruangan Rawat',
      icd10: 'Katalog Kode ICD-10 (Diagnosis)',
      icd9: 'Katalog Kode ICD-9-CM (Prosedur)',
      tarif: 'Data Master Tarif Rumah Sakit',
      registrasi: 'Pendaftaran Pasien & Status Klaim',
      rekamMedis: 'Electronic Medical Records (EMR)',
      grouper: 'Hasil Perhitungan INA-CBG Grouper',
      verifikasi: 'Verifikasi Berkas Internal',
      pending: 'Kasus Pending Klaim BPJS',
      dispute: 'Kasus Dispute Klaim BPJS',
      audits: 'Security Audit Trail & Logs',
      integrationConfig: 'Konfigurasi Integrasi SIMRS & BPJS'
    };
    return labels[colName] || colName;
  };

  return (
    <div id="database_screen" className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div>
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2" id="db_header_title">
          <Database className="w-6 h-6 text-blue-600" />
          Pusat Integrasi Database, SIMRS, & Cloud Atlas
        </h2>
        <p className="text-xs text-slate-500" id="db_header_desc">
          Kelola durabilitas database cloud melalui MongoDB Atlas, sinkronisasi MySQL SIMRS lokal, serta pengaturan web service BPJS VClaim & E-Klaim INACBG secara komprehensif.
        </p>
      </div>

      {/* Info Card - Clarification and Live Storage info */}
      <div className="bg-slate-900 text-slate-100 p-5 rounded-xl border border-slate-800 shadow-lg relative overflow-hidden" id="db_alert_clarification_card">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
        <div className="flex items-start gap-4">
          <div className="p-2.5 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20 shrink-0">
            <Info className="w-5 h-5" />
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-400">PENTING: Informasi Kebutuhan Modul & Driver</h4>
            <div className="text-[11px] text-slate-300 space-y-1.5 leading-relaxed font-medium">
              <p>
                <strong className="text-white">1. Apakah perlu menjalankan `npm install mysql2` saat menarik data?</strong>
              </p>
              <p className="pl-3 border-l border-indigo-500/50">
                <strong className="text-emerald-400">YA, SANGAT PERLU.</strong> Driver <code className="bg-slate-800 px-1 py-0.5 rounded text-white text-[10px] font-mono">mysql2</code> mutlak diperlukan di sisi backend server produksi Anda untuk membuka koneksi TCP/IP secara native ke database MySQL/MariaDB milik SIMRS lokal. Di lingkungan Cloud AI Studio ini, modul driver <code className="bg-slate-800 px-1 py-0.5 rounded text-white text-[10px] font-mono">mysql2</code> sudah sukses kami instalasikan ke sistem!
              </p>
              <p className="pt-1">
                <strong className="text-white">2. Keamanan Data Cloud (MongoDB Atlas):</strong>
              </p>
              <p className="pl-3 border-l border-indigo-500/50">
                Semua entitas data lokal (pasien, audit, klaim, kode favorit) otomatis disinkronkan langsung ke cluster MongoDB Atlas Anda secara persisten jika konektor cloud di bawah ini diaktifkan.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-slate-200 flex gap-2 overflow-x-auto pb-px" id="db_tabs_container">
        <button 
          id="tab_btn_mongodb"
          onClick={() => setActiveTab('mongodb')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border-b-2 transition-colors ${activeTab === 'mongodb' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Koneksi MongoDB Atlas (Penyimpanan Cloud)
        </button>
        <button 
          id="tab_btn_mysql"
          onClick={() => setActiveTab('mysql')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border-b-2 transition-colors ${activeTab === 'mysql' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Integrasi & Bridging SIMRS (MySQL)
        </button>
        <button 
          id="tab_btn_bpjs_inacbg"
          onClick={() => setActiveTab('bpjs_inacbg')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border-b-2 transition-colors ${activeTab === 'bpjs_inacbg' ? 'border-emerald-600 text-emerald-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Integrasi BPJS VClaim & INACBG
        </button>
        <button 
          id="tab_btn_modules"
          onClick={() => setActiveTab('modules')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border-b-2 transition-colors ${activeTab === 'modules' ? 'border-purple-600 text-purple-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Cakupan Modul & Tabel SIMRS {tableNames.length > 0 && `(${tableNames.length} Tabel)`}
        </button>
        <button 
          id="tab_btn_query"
          onClick={() => setActiveTab('query')}
          className={`px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap border-b-2 transition-colors ${activeTab === 'query' ? 'border-slate-800 text-slate-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Panduan Server & Pemetaan Skema
        </button>
      </div>

      {/* Messages */}
      {message.text && (
        <div id="db_alert_message" className={`p-4 text-xs rounded-lg border flex items-start gap-3 ${
          message.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
          message.type === 'error' ? 'bg-rose-50 text-rose-800 border-rose-200' :
          'bg-slate-50 text-slate-800 border-slate-200'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed font-semibold">{message.text}</span>
        </div>
      )}

      {/* Tab Contents: MongoDB Atlas */}
      {activeTab === 'mongodb' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="mongodb_panel">
          {/* Left: Input connection string */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 lg:col-span-2" id="mongo_connection_form_container">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100" id="mongo_form_title">
              <Cloud className="w-4 h-4 text-indigo-500" />
              Koneksi Cluster MongoDB Atlas
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mongo_uri_input">String Koneksi MongoDB Atlas (URI)</label>
                <div className="relative">
                  <input 
                    id="mongo_uri_input"
                    type={showPassword ? "text" : "password"}
                    className="w-full text-xs px-3 py-2.5 pr-10 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                    placeholder="mongodb+srv://user:password@cluster.mongodb.net/sim_casemix?retryWrites=true&w=majority"
                    value={mongoUri}
                    onChange={(e) => setMongoUri(e.target.value)}
                  />
                  <button
                    type="button"
                    id="toggle_mongo_pwd"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
                  Gunakan string koneksi dari MongoDB Atlas cluster Anda. Format default: <code className="bg-slate-50 p-0.5 rounded text-[9px] font-mono text-indigo-700">mongodb+srv://&lt;username&gt;:&lt;password&gt;@&lt;cluster&gt;.mongodb.net/sim_casemix</code>.
                </p>
              </div>

              <div className="flex gap-2.5 pt-2" id="mongo_action_buttons">
                <button
                  type="button"
                  id="btn_test_mongo"
                  onClick={handleTestMongo}
                  disabled={mongoTestLoading || !mongoUri}
                  className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  {mongoTestLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menguji...
                    </>
                  ) : (
                    'Uji Koneksi (Ping)'
                  )}
                </button>

                <button
                  type="button"
                  id="btn_connect_mongo"
                  onClick={handleConnectMongo}
                  disabled={mongoConnectLoading || !mongoUri}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-300 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  {mongoConnectLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menghubungkan & Sinkronkan...
                    </>
                  ) : (
                    'Koneksikan & Sinkronkan Cloud'
                  )}
                </button>
              </div>
            </div>

            <div className="mt-4 p-4 bg-slate-50 rounded-lg border border-slate-100 space-y-2 text-xs text-slate-600 leading-relaxed" id="mongo_help_guide">
              <h5 className="font-bold text-slate-800 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
                Langkah-Langkah Menyiapkan MongoDB Atlas:
              </h5>
              <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-600 font-medium">
                <li>Buat akun gratis di <a href="https://www.mongodb.com/cloud/atlas" target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline font-bold">MongoDB Atlas</a>.</li>
                <li>Buat database baru dengan nama klaster terserah Anda, buat pengguna database (username & password).</li>
                <li>Di menu <strong>Network Access</strong>, tambahkan alamat IP <code className="bg-slate-200 text-slate-800 px-1 rounded font-mono">0.0.0.0/0</code> (untuk mengizinkan akses dari runtime Cloud AI Studio).</li>
                <li>Dapatkan string koneksi Node.js Anda, salin, dan masukkan ke kolom di atas.</li>
              </ol>
            </div>
          </div>

          {/* Right: Status Info & MongoDB Atlas Metrics */}
          <div className="space-y-4" id="mongo_status_sidebar">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100" id="mongo_status_card_title">
                Status MongoDB Atlas
              </h3>

              <div className="flex items-center justify-between" id="mongo_live_status_row">
                <span className="text-xs font-semibold text-slate-500">Status Basis Data</span>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  mongoStatus.connected ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                }`} id="mongo_status_badge">
                  ● {mongoStatus.connected ? 'Terhubung (Cloud)' : 'Belum Terhubung'}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-100 rounded-lg text-xs space-y-1 text-slate-600 font-medium" id="mongo_status_metrics">
                <div>DBMS: <span className="font-bold text-slate-800">MongoDB Atlas Cloud</span></div>
                <div>Nama Database: <span className="font-mono text-slate-800">{mongoStatus.database}</span></div>
                <div>Status Sinkron: <span className={mongoStatus.connected ? "text-emerald-600 font-bold" : "text-slate-500"}>{mongoStatus.connected ? "Sinkronisasi Live Aktif" : "Menunggu Hubungan"}</span></div>
              </div>

              {mongoStatus.connected && (
                <button
                  type="button"
                  id="btn_sync_mongo"
                  onClick={handleSyncMongo}
                  disabled={mongoSyncLoading}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white p-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center justify-center gap-2"
                >
                  {mongoSyncLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sinkronisasi Cloud...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin-slow shrink-0" />
                      Pemicu Sinkron Manual (Cloud Sync)
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Collection Document Count */}
            {mongoStatus.connected && mongoStatus.collections.length > 0 && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3" id="mongo_collections_card">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100" id="mongo_collections_title">
                  <Layers className="w-4 h-4 text-slate-400" />
                  Koleksi Cloud (Collections)
                </h4>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1" id="collections_list">
                  {mongoStatus.collections.map((col, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs border-b border-slate-50 pb-1.5 last:border-0" id={`col_item_${col.name}`}>
                      <span className="font-medium text-slate-600 truncate mr-2" title={col.name}>
                        {getCollectionLabel(col.name)}
                      </span>
                      <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold font-mono text-[10px]">
                        {col.count} dok
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab Contents: MySQL SIMRS */}
      {activeTab === 'mysql' && (
        <div className="space-y-6" id="mysql_panel">
          {/* Method Selection Tabs */}
          <div className="flex gap-2 bg-slate-100 p-1 rounded-lg max-w-md" id="mysql_method_selector">
            <button
              type="button"
              id="mysql_mode_direct_btn"
              onClick={() => setMysqlMode('direct')}
              className={`flex-1 text-center py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                mysqlMode === 'direct' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Metode A: Koneksi Direct (TCP/IP)
            </button>
            <button
              type="button"
              id="mysql_mode_upload_btn"
              onClick={() => {
                setMysqlMode('upload');
                // Auto switch host if we already uploaded it
                if (sqlFileInfo) {
                  setDbConfig(prev => ({ ...prev, host: 'uploaded_sql' }));
                }
              }}
              className={`flex-1 text-center py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                mysqlMode === 'upload' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              Metode B: Unggah SQL Dump (File Besar)
            </button>
          </div>

          {/* Top Panel: Split layout between MySQL credential setup/Upload and SETUP INTEGRASI SIMRS (as shown in image 1) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {mysqlMode === 'direct' ? (
              /* 1. MySQL Kredensial Database (Local Driver mysql2) */
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4" id="mysql_form_container">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Server className="w-4 h-4 text-slate-500" />
                  Kredensial Host MySQL SIMRS (driver: mysql2)
                </h3>
                
                <form onSubmit={handleSaveMySQLConfig} className="space-y-3.5" id="mysql_config_form">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mysql_host">Host IP</label>
                      <input 
                        id="mysql_host"
                        type="text" 
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                        value={dbConfig.host === 'uploaded_sql' ? '192.168.1.50' : dbConfig.host}
                        onChange={(e) => setDbConfig({ ...dbConfig, host: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mysql_port">Port</label>
                      <input 
                        id="mysql_port"
                        type="text" 
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                        value={dbConfig.port}
                        onChange={(e) => setDbConfig({ ...dbConfig, port: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mysql_db">Nama Database SIMRS</label>
                    <input 
                      id="mysql_db"
                      type="text" 
                      className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({ ...dbConfig, database: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mysql_user">Username</label>
                      <input 
                        id="mysql_user"
                        type="text" 
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                        value={dbConfig.username}
                        onChange={(e) => setDbConfig({ ...dbConfig, username: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1" htmlFor="mysql_pwd">Password</label>
                      <input 
                        id="mysql_pwd"
                        type="password" 
                        className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
                        value={dbConfig.password === '•••••••••••••' ? '' : dbConfig.password}
                        onChange={(e) => setDbConfig({ ...dbConfig, password: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex gap-2">
                    <button
                      type="submit"
                      id="btn_save_mysql"
                      className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Simpan Host
                    </button>
                    <button
                      type="button"
                      id="btn_test_mysql"
                      onClick={handleTestMySQLConnection}
                      disabled={testLoading}
                      className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      {testLoading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        'Uji Koneksi (TCP)'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              /* Metode B: Unggah SQL Dump */
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4" id="mysql_upload_container">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <HardDrive className="w-4 h-4 text-blue-500" />
                  Unggah File SQL Dump SIMRS (Streaming Parser)
                </h3>
                
                <div className="space-y-4">
                  <div className="p-6 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl bg-slate-50 text-center space-y-2 relative transition-all">
                    <input
                      type="file"
                      accept=".sql"
                      onChange={handleSqlFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      disabled={uploadingSql}
                    />
                    <Layers className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-700">Pilih atau Seret File .sql Anda ke sini</p>
                      <p className="text-[10px] text-slate-500">Mendukung file backup SQL ukuran besar (Ratusan MB). Diproses line-by-line secara streaming untuk mencegah kelebihan memori (heap out of memory).</p>
                    </div>
                  </div>

                  {uploadingSql && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                        <span className="flex items-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" />
                          Sedang mengunggah & menguraikan file SQL...
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 animate-pulse" style={{ width: '100%' }}></div>
                      </div>
                    </div>
                  )}

                  {sqlFileInfo && (
                    <div className="p-3.5 bg-blue-50 border border-blue-100 rounded-lg text-xs space-y-1.5 text-blue-900">
                      <div className="flex items-center gap-1.5 font-bold">
                        <CheckCircle className="w-4 h-4 text-blue-600" />
                        Status File Terunggah:
                      </div>
                      <div className="pl-5 font-medium space-y-0.5 text-slate-800">
                        <div>Nama File: <span className="font-semibold">{sqlFileInfo.name}</span></div>
                        <div>Ukuran File: <span className="font-semibold">{sqlFileInfo.size}</span></div>
                        {sqlFileInfo.tablesCount !== undefined && (
                          <div>Tabel Terdeteksi: <span className="font-bold text-blue-700">{sqlFileInfo.tablesCount} tabel</span></div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 2. SETUP INTEGRASI SIMRS Layout - Matching Screenshot 1 EXACTLY */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between" id="setup_integrasi_simrs_screenshot1">
              <div>
                <h3 className="text-xs font-bold text-slate-950 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Key className="w-4 h-4 text-amber-500" />
                  SETUP INTEGRASI SIMRS
                </h3>
                
                <div className="mt-4 border border-slate-200 rounded-lg overflow-hidden text-xs">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 font-bold text-slate-800 text-center">
                    Konfigurasi
                  </div>
                  <div className="divide-y divide-slate-200">
                    <div className="flex items-center min-h-[40px]">
                      <div className="w-1/3 bg-slate-50/50 px-4 py-2 font-bold text-slate-600 border-r border-slate-200">
                        Kode RS
                      </div>
                      <div className="w-2/3 px-4 py-2">
                        <input 
                          type="text"
                          id="kode_rs_input"
                          className="w-full bg-transparent border-0 p-0 text-slate-800 font-semibold focus:outline-none focus:ring-0 font-mono"
                          value={integrationConfig.kodeRS}
                          onChange={(e) => setIntegrationConfig({ ...integrationConfig, kodeRS: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center min-h-[40px]">
                      <div className="w-1/3 bg-slate-50/50 px-4 py-2 font-bold text-slate-600 border-r border-slate-200">
                        Encryption Key
                      </div>
                      <div className="w-2/3 px-4 py-2">
                        <input 
                          type="text"
                          id="encryption_key_input"
                          className="w-full bg-transparent border-0 p-0 text-slate-800 focus:outline-none focus:ring-0 font-mono text-[10px] truncate"
                          value={integrationConfig.encryptionKey}
                          onChange={(e) => setIntegrationConfig({ ...integrationConfig, encryptionKey: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center min-h-[40px]">
                      <div className="w-1/3 bg-slate-50/50 px-4 py-2 font-bold text-slate-600 border-r border-slate-200">
                        Generated Datetime
                      </div>
                      <div className="w-2/3 px-4 py-2 font-mono text-slate-500">
                        2025-01-25 09:16:50
                      </div>
                    </div>
                  </div>
                </div>
                
                <p className="text-[10px] text-slate-500 italic mt-3.5 leading-relaxed">
                  Silakan copy Encryption Key tersebut diatas untuk digunakan dalam SIMRS dan dimohon untuk sangat menjaga kerahasiaannya.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  id="btn_generate_key"
                  onClick={handleGenerateKey}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  Generate Key
                </button>
                <button
                  type="button"
                  id="btn_save_simrs_config"
                  onClick={(e) => handleSaveIntegrationConfig(e, 'Setup integrasi SIMRS (Kode RS & Key) berhasil disimpan!')}
                  disabled={isSavingConfig}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  {isSavingConfig ? 'Menyimpan...' : 'Simpan Kunci'}
                </button>
              </div>
            </div>

          </div>

          {/* Action trigger block for syncing data */}
          <div className="bg-emerald-50 border border-emerald-100 p-5 rounded-xl shadow-xs" id="mysql_bridging_trigger_panel">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-center md:text-left">
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5 justify-center md:justify-start">
                  <Play className="w-4 h-4 text-emerald-600 shrink-0" />
                  Mulai Sinkronisasi Data Registrasi & EMR dari MySQL SIMRS
                </h4>
                <p className="text-xs text-slate-600 font-medium">
                  Koneksikan tabel pasien SIMRS lokal ke Casemix. Data ditarik secara live dan di-insert langsung ke database sistem.
                </p>
              </div>
              <button
                type="button"
                id="btn_sync_mysql_large"
                onClick={handleSyncMySQLData}
                disabled={syncLoading}
                className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white px-6 py-3 rounded-lg text-xs font-bold cursor-pointer transition-all shadow-xs flex items-center justify-center gap-2 shrink-0"
              >
                {syncLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Menghubungkan & Menarik Data...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin-slow shrink-0" />
                    Jalankan Sinkronisasi Live SIMRS
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Contents: BPJS VClaim & INACBG (from Image 2) */}
      {activeTab === 'bpjs_inacbg' && (
        <div className="space-y-6" id="bpjs_inacbg_panel">
          {/* Top Panel: Setup Integrasi BPJS (VClaim & COVID-19 as shown in image 2) */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5" id="setup_integrasi_bpjs_form_container">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-emerald-600" />
                SETUP INTEGRASI BPJS & SERVER E-KLAIM INACBG
              </h3>
              <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-bold font-mono">
                API VClaim Ready
              </span>
            </div>

            {/* Quick URL Config from user prompt */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200/60" id="prompt_endpoints_card">
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1" htmlFor="ws_inacbg">Web Service INACBG URL</label>
                <input 
                  id="ws_inacbg"
                  type="text" 
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono text-slate-800"
                  value={integrationConfig.webServiceInacbgUrl}
                  onChange={(e) => setIntegrationConfig({ ...integrationConfig, webServiceInacbgUrl: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1" htmlFor="server_eklaim">Link Server E-Klaim INACBG</label>
                <input 
                  id="server_eklaim"
                  type="text" 
                  className="w-full text-xs px-3 py-2 border border-slate-200 rounded-lg bg-white font-mono text-slate-800"
                  value={integrationConfig.serverEklaimInacbgUrl}
                  onChange={(e) => setIntegrationConfig({ ...integrationConfig, serverEklaimInacbgUrl: e.target.value })}
                />
              </div>
            </div>

            {/* Simulated UI from Image 2 EXACTLY */}
            <form onSubmit={(e) => handleSaveIntegrationConfig(e)} className="space-y-5 text-xs text-slate-700 font-medium">
              
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 font-bold text-slate-800 text-center">
                  SETUP INTEGRASI BPJS
                </div>
                
                <div className="divide-y divide-slate-100">
                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Kode Rumah Sakit :
                    </div>
                    <div className="px-4 py-2 md:col-span-2 flex items-center gap-2">
                      <input 
                        type="text" 
                        className="w-32 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded font-mono font-bold text-amber-900"
                        value={integrationConfig.vclaimKodeRS}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimKodeRS: e.target.value })}
                      />
                      <span className="text-[10px] text-slate-400 font-semibold">( Kode BPJS )</span>
                    </div>
                  </div>

                  <div className="bg-slate-50/40 px-4 py-1.5 font-bold text-slate-800 text-center uppercase tracking-wider text-[10px]">
                    Konfigurasi VClaim
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Enable Integration
                    </div>
                    <div className="px-4 py-2 md:col-span-2 flex items-center gap-4">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input 
                          type="radio" 
                          name="vclaim_enable" 
                          checked={integrationConfig.vclaimEnabled}
                          onChange={() => setIntegrationConfig({ ...integrationConfig, vclaimEnabled: true })}
                        />
                        <span>Enable</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input 
                          type="radio" 
                          name="vclaim_enable" 
                          checked={!integrationConfig.vclaimEnabled}
                          onChange={() => setIntegrationConfig({ ...integrationConfig, vclaimEnabled: false })}
                        />
                        <span>Disable</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Host :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full max-w-md border border-slate-200 px-2.5 py-1 rounded font-mono"
                        value={integrationConfig.vclaimHost}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimHost: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Port :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-24 border border-slate-200 px-2.5 py-1 rounded font-mono"
                        value={integrationConfig.vclaimPort}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimPort: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Consumer ID :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-48 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded font-mono font-bold text-amber-900"
                        value={integrationConfig.vclaimConsumerId}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimConsumerId: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Consumer Secret :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-48 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded font-mono font-bold text-amber-900"
                        value={integrationConfig.vclaimConsumerSecret}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimConsumerSecret: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Service Name :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full max-w-xs border border-slate-200 px-2.5 py-1 rounded font-mono"
                        value={integrationConfig.vclaimServiceName}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, vclaimServiceName: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-50/40 px-4 py-1.5 font-bold text-slate-800 text-center uppercase tracking-wider text-[10px]">
                    Konfigurasi Klaim COVID-19
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Unggah Berkas Web Service URI :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 px-2.5 py-1.5 rounded font-mono text-[11px]"
                        value={integrationConfig.covidUnggahUri}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, covidUnggahUri: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Hapus Berkas Web Service URI :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 px-2.5 py-1.5 rounded font-mono text-[11px]"
                        value={integrationConfig.covidHapusUri}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, covidHapusUri: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Kirim Pengajuan Web Service URI :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 px-2.5 py-1.5 rounded font-mono text-[11px]"
                        value={integrationConfig.covidKirimUri}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, covidKirimUri: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 min-h-[40px] items-center">
                    <div className="bg-slate-50/50 px-4 py-2 font-bold text-slate-600 md:border-r border-slate-200 md:col-span-1">
                      Status Klaim Web Service URI :
                    </div>
                    <div className="px-4 py-2 md:col-span-2">
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 px-2.5 py-1.5 rounded font-mono text-[11px]"
                        value={integrationConfig.covidStatusUri}
                        onChange={(e) => setIntegrationConfig({ ...integrationConfig, covidStatusUri: e.target.value })}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  id="btn_save_bpjs_integrasi"
                  disabled={isSavingConfig}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white px-6 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5"
                >
                  {isSavingConfig ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Simpan Konfigurasi BPJS & INACBG
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Tab Contents: Cakupan Modul & Tabel SIMRS */}
      {activeTab === 'modules' && (
        <div className="space-y-6 animate-in fade-in duration-300" id="modules_panel">
          {/* Header Description */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-50 rounded-lg text-purple-600 border border-purple-100 shrink-0">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Cakupan Modul Fungsional SIMRS Sebening Kasih
                </h3>
                <p className="text-xs text-slate-500">
                  Visualisasi pembagian {tableNames.length > 0 ? tableNames.length : 180} tabel dari basis data MySQL SIMRS Anda ke dalam 12 modul fungsional rumah sakit.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg text-xs leading-relaxed text-slate-600 font-medium">
              <p>
                Sistem e-Klaim Casemix mendeteksi tabel-tabel MySQL Anda dan memetakannya secara otomatis ke modul penunjang klinis atau keuangan yang relevan. Jika tabel di bawah berstatus <span className="text-emerald-600 font-bold">Terdeteksi (Aktif)</span>, sistem dapat membaca dan memproses datanya. Jika berstatus <span className="text-slate-400 font-bold">Tidak Terdeteksi</span>, Anda dapat memetakan tabel kustom Anda pada tab <strong className="text-indigo-600 cursor-pointer" onClick={() => setActiveTab('query')}>Panduan Server & Pemetaan Skema</strong>.
              </p>
            </div>
          </div>

          {/* 12 Modules Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                title: '1. Pendaftaran & Loket Admisi',
                desc: 'Alur admisi pasien, verifikasi kartu BPJS, booking JKN, dan antrean anjungan.',
                icon: Users,
                color: 'text-blue-500 bg-blue-50 border-blue-100',
                tables: ['regpas', 'regbooking', 'pasien', '_ref_desa', '_ref_kecamatan', '_ref_kota', '_ref_provinsi', '_batal_regpas', '_proses_anjungan'],
                features: ['Kunjungan Rawat Jalan/Inap', 'Antrean Booking JKN', 'Biodata & Identitas Pasien', 'Anjungan Mandiri (APM)', 'Wilayah Desa/Kec/Kota']
              },
              {
                title: '2. Gawat Darurat (IGD) & Triage',
                desc: 'Lembar asesmen gawat darurat medis, klasifikasi triage pasien, dan pemantauan berkala.',
                icon: Activity,
                color: 'text-rose-500 bg-rose-50 border-rose-100',
                tables: ['asesmenawal_igd', '_emr_triase', 'monitoring_igd'],
                features: ['Klasifikasi Triage Merah/Kuning/Hijau', 'Asesmen IGD Perawat & Dokter', 'Lembar Monitoring IGD Berkala']
              },
              {
                title: '3. Rawat Jalan & Poliklinik',
                desc: 'Pencatatan medis rawat jalan poliklinik spesialis, profil ringkas ralan, dan surat kontrol JKN.',
                icon: Stethoscope,
                color: 'text-indigo-500 bg-indigo-50 border-indigo-100',
                tables: ['asesmenawal_rajal', 'rj_asesmen', 'rj_profil', 'rj_skdp'],
                features: ['Asesmen Awal Poliklinik', 'SOAP Ralan Dokter & Perawat', 'Penerbitan Surat Kontrol (SKDP)', 'Profil Ringkas Ralan (PRRJ)']
              },
              {
                title: '4. Rawat Inap & Asuhan Keperawatan',
                desc: 'Resume medis rawat inap, pemindahan antar ruangan/bangsal, dan asuhan vital sign keperawatan.',
                icon: Bed,
                color: 'text-cyan-500 bg-cyan-50 border-cyan-100',
                tables: ['ri_asesmen', 'ri_resume', 'ranap_aksi', 'transferpasien', 'transferpasien_barang', 'vitalsign', 'surat_kematian'],
                features: ['Discharge Summary (Resume Medis Ranap)', 'Asesmen Medis & Keperawatan Ranap', 'Transfer Pasien Internal Antar Ward', 'Lembar Vital Sign Keperawatan']
              },
              {
                title: '5. Kamar Operasi (IBS) & Anestesi',
                desc: 'Penjadwalan operasi bedah, asuransi keselamatan bedah (WHO), rekam medis anestesi, dan pasca operasi.',
                icon: Scissors,
                color: 'text-purple-500 bg-purple-50 border-purple-100',
                tables: ['jwoperasi', 'jadwal_operasi', 'laporananestesi', 'laporananestesi_grafik', 'laporanoperasi', 'laporanoperasi_diagnosa', 'laporanoperasi_tindakan', 'timeoutbedah', 'signinbedah', 'signoutbedah'],
                features: ['Penjadwalan Kamar Bedah', 'Laporan Operasi & Penggunaan Implan', 'Surgical Safety Checklist (WHO)', 'Hemodinamik Anestesi Durante/Pasca']
              },
              {
                title: '6. Intensive Care (ICU/NICU)',
                desc: 'Form flowsheet pemantauan pasien kritis, perhitungan balance cairan, dan alat ventilator.',
                icon: Server,
                color: 'text-amber-500 bg-amber-50 border-amber-100',
                tables: ['monitoring_intensive', 'monitoring_intensive_cairan', 'monitoring_intensive_status', 'cheklistint', 'ventilator_monitoring', 'ventilator_soap'],
                features: ['Pemantauan Flowsheet Pasien Kritis', 'Manajemen Monitoring Ventilator', 'Kalkulasi Balance Cairan Per Jam']
              },
              {
                title: '7. Ibu, Kebidanan & Bayi',
                desc: 'Pemantauan persalinan (partograf), data bayi baru lahir, apgar score, dan neonatus intensive.',
                icon: Info,
                color: 'text-pink-500 bg-pink-50 border-pink-100',
                tables: ['bayi', 'observasi_bayi', 'penilaianbayilahir', 'neonatus', 'pengawasan10', 'pengawasan10_detail'],
                features: ['Skor APGAR Bayi Baru Lahir', 'Lembar Partograf Partus Kebidanan', 'Observasi Bayi & Neonatus Intensive']
              },
              {
                title: '8. Penunjang Medis & Rehabilitasi',
                desc: 'Penerimaan rujukan hasil laboratorium LIS, rontgen radiologi, dan program rehab medis KFR.',
                icon: Layers,
                color: 'text-emerald-500 bg-emerald-50 border-emerald-100',
                tables: ['hasil_lab', 'hasil_radiologi', 'lis_results', 'fisioterapi_program', 'fisioterapi_rajalkfr', 'fisioterapi_soap', 'fisioterapi_ujifungsi', 'programterapikfr', 'terapiokupasi_program', 'terapiwicara_program'],
                features: ['Koneksi Hasil LIS Lab Otomatis', 'Expertise Foto Radiologi / Imaging', 'Asesmen & Program Fisioterapi', 'Terapi Wicara & Okupasi (Rehab KFR)']
              },
              {
                title: '9. Farmasi, Apotek & Obat',
                desc: 'E-resep obat rawat jalan/inap, telaah administratif resep, pencatatan pemberian CPO, dan retur.',
                icon: Pill,
                color: 'text-teal-500 bg-teal-50 border-teal-100',
                tables: ['resep_obat', 'obat', 'obat_order', 'obat_racik', 'obat_racik_order', 'obat_return', 'telaah_resep', 'terapi_cpo'],
                features: ['E-Resep Dokter & Dispensing Apotek', 'Telaah Resep Administratif & Klinis', 'Manajemen Obat Racikan & Return', 'Pencatatan Pemberian Obat CPO']
              },
              {
                title: '10. Manajemen Gizi & ADIME',
                desc: 'Asesmen gizi klinis pasien metode ADIME, pemesanan diet bangsal, dan monitoring harian gizi.',
                icon: Code,
                color: 'text-lime-500 bg-lime-50 border-lime-100',
                tables: ['adime', 'diagnosa_gizi', 'monitoring_gizi', 'ri_gizi_order', 'gizi_order'],
                features: ['Asesmen Gizi Terstruktur ADIME', 'Order Diet Makanan Bangsal Inap', 'Monitoring & Intervensi Gizi Berkala']
              },
              {
                title: '11. Casemix, Coding & BPJS Bridging',
                desc: 'Pemetaan ICD-10, ICD-9, pembuatan klaim baru, validasi grouper INA-CBG, dan status berkas BPJS.',
                icon: Terminal,
                color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
                tables: ['idrg10', 'idrg9', 'icd10', 'icd9', '_bpjs_sep', '_bpjs_sep_rwi', 'inacbg_grouper', 'inacbg_pragrouper', 'response_klaim', 'claim_flow_status'],
                features: ['Kode ICD-10 Diagnosis & ICD-9 Prosedur', 'Nomor Surat Eligibilitas Peserta (SEP)', 'Log Response INA-CBG Grouper API', 'Status Tahapan Alur Berkas Klaim']
              },
              {
                title: '12. Kasir Billing & Invoice',
                desc: 'Penerbitan billing biaya tindakan rumah sakit, invoice gabungan, deposit, dan transaksi parsial.',
                icon: DollarSign,
                color: 'text-amber-600 bg-amber-50 border-amber-100',
                tables: ['bayar', 'bayarparsial', 'invoice', '_batal_bayar', '_batal_bayarparsial', '_batal_invoice'],
                features: ['Kalkulasi Biaya Tindakan & Kamar', 'Penerbitan Tagihan Invoice Resmi', 'Pencatatan Transaksi Pembayaran Parsial', 'Log Pembatalan Bayar & Refund']
              }
            ].map((mod, mIdx) => {
              // Count tables actually found in current MySQL/SQL Dump schema
              const foundTablesInSchema = mod.tables.filter(t => 
                tableNames.some(schemaT => schemaT.toLowerCase() === t.toLowerCase())
              );
              const totalTablesInMod = mod.tables.length;
              const hasFoundSome = foundTablesInSchema.length > 0;

              return (
                <div key={mIdx} className="bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden text-slate-800">
                  <div className="p-5 space-y-4">
                    {/* Header */}
                    <div className="flex items-center gap-3">
                      <div className={`p-2.5 rounded-lg border shrink-0 ${mod.color}`}>
                        <mod.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 leading-tight">
                          {mod.title}
                        </h4>
                        <span className="text-[9px] text-slate-400 font-bold block mt-0.5">
                          {foundTablesInSchema.length} dari {totalTablesInMod} Tabel Terdeteksi
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 leading-relaxed font-medium min-h-[48px]">
                      {mod.desc}
                    </p>

                    {/* Features List */}
                    <div className="space-y-1 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100">
                      <span className="block text-[8px] font-bold text-slate-400 uppercase tracking-wider mb-1">Cakupan Fitur Sistem:</span>
                      <ul className="list-disc pl-3.5 space-y-0.5">
                        {mod.features.map((feat, fIdx) => (
                          <li key={fIdx} className="text-[10px] text-slate-600 font-semibold leading-relaxed">
                            {feat}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Tables list with status indicators */}
                    <div className="space-y-1.5">
                      <span className="block text-[8px] font-bold text-purple-600 uppercase tracking-wider">Deteksi Tabel Database:</span>
                      <div className="flex flex-wrap gap-1">
                        {mod.tables.map((tbl, tIdx) => {
                          const isDetected = tableNames.some(schemaT => schemaT.toLowerCase() === tbl.toLowerCase());
                          return (
                            <span 
                              key={tIdx} 
                              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[9px] font-mono font-medium border ${
                                isDetected 
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200/60 font-bold shadow-2xs' 
                                  : 'bg-slate-100 text-slate-400 border-slate-200'
                              }`}
                              title={isDetected ? 'Tabel ditemukan dalam database!' : 'Tabel tidak ditemukan / Belum di-import'}
                            >
                              {isDetected ? <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0" /> : <X className="w-2.5 h-2.5 text-slate-300 shrink-0" />}
                              {tbl}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Actions / Mapping guide */}
                  <div className="bg-slate-50 px-5 py-3 border-t border-slate-100 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-slate-500">
                      Status Integrasi:
                    </span>
                    <span className={`font-bold flex items-center gap-1 ${hasFoundSome ? 'text-purple-600' : 'text-slate-400'}`}>
                      {hasFoundSome ? '⚡ Berhasil Terbaca' : '💤 Belum Terbaca'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab Contents: Query & Server Integration Guide */}
      {activeTab === 'query' && (
        <div className="space-y-6" id="query_panel">
          {/* Node.js Integration Driver clarification detail */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6" id="integration_guide_section">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Code className="w-5 h-5 text-indigo-600" />
                Panduan Pemrograman & Driver MySQL SIMRS (driver: mysql2)
              </h3>
              <p className="text-xs text-slate-500">
                Langkah-langkah pemrograman backend NodeJS untuk menarik data pendaftaran (tb_registrasi) dan rekam medis (tb_resume_medis) dari SIMRS lokal Anda.
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1">
                <ShieldAlert className="w-4 h-4 text-amber-500" />
                Mengapa perlu driver mysql2?
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Driver <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded font-mono">mysql2</code> bertugas membuka koneksi TCP/IP secara native dari Node.js backend langsung ke port server MySQL SIMRS Anda (default <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded font-mono">3306</code>). Tanpa driver ini, program backend tidak dapat mengenali query SQL atau melakukan pertukaran data.
              </p>
              <div className="bg-slate-950 text-slate-100 p-3.5 rounded-lg font-mono text-xs overflow-x-auto">
                # Jalankan perintah ini pada terminal root backend Node.js Anda:
                {"\n"}npm install mysql2
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800">1. Inisialisasi Connection Pool (db.js)</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Menggunakan driver <code className="bg-slate-100 text-slate-800 px-1 py-0.5 rounded font-mono">mysql2/promise</code> yang modern dan mendukung Async/Await:
              </p>
              <div className="bg-slate-950 text-slate-100 p-3.5 rounded-lg font-mono text-[11px] leading-relaxed overflow-x-auto">
{`import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: '${dbConfig.host}',
  port: ${dbConfig.port},
  user: '${dbConfig.username}',
  password: 'PASSWORD_MYSQL_ANDA',
  database: '${dbConfig.database}',
  waitForConnections: true,
  connectionLimit: 15,
  queueLimit: 0
});

export default pool;`}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-800">2. Menarik Data Pasien & Membuat Resume Medis</h4>
              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Contoh query backend untuk mengimpor data pasien yang sedang dirawat secara realtime ke platform e-klaim casemix:
              </p>
              <div className="bg-slate-950 text-slate-100 p-3.5 rounded-lg font-mono text-[11px] leading-relaxed overflow-x-auto">
{`app.get('/api/bridging/tarik-pasien', async (req, res) => {
  try {
    const [rows] = await pool.query(\`
      SELECT 
        r.no_registrasi AS id,
        p.no_rm AS noRM,
        p.nik AS nik,
        p.no_bpjs AS noBPJS,
        r.no_sep AS sep,
        p.nama_pasien AS nama,
        p.tgl_lahir AS tanggalLahir,
        p.jkel AS jenisKelamin,
        r.tgl_masuk AS tanggalMasuk,
        emr.anamnesa_resume AS resumeMedis
      FROM simrs_pendaftaran r
      JOIN simrs_pasien p ON r.id_pasien = p.id_pasien
      LEFT JOIN simrs_emr_resume emr ON r.no_registrasi = emr.no_registrasi
      WHERE r.tgl_masuk >= CURDATE() - INTERVAL 2 DAY
    \`);

    // Proses sinkronisasi ke database sistem e-Klaim
    console.log(\`Sinkronisasi \${rows.length} pasien berhasil!\`);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    console.error('Koneksi MySQL Error:', error);
    res.status(500).json({ error: 'Koneksi ke MySQL SIMRS Gagal.' });
  }
});`}
              </div>
            </div>
          </div>

          {/* Interactive Schema Mapping Panel */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-5" id="schema_mapping_section">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-indigo-600" />
                  Pemetaan Tabel Interaktif (Interactive Schema Mapping)
                </h3>
                <p className="text-xs text-slate-500">
                  Sesuaikan relasi nama tabel dan kolom di MySQL SIMRS lokal Anda agar otomatis dipetakan secara akurat ke Casemix.
                </p>
              </div>
              <button
                type="button"
                id="btn_discover_schema"
                onClick={handleDiscoverSchema}
                disabled={isDiscoveringSchema}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white px-4 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0"
              >
                {isDiscoveringSchema ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Mendeteksi...
                  </>
                ) : (
                  <>
                    <Database className="w-3.5 h-3.5" />
                    Hubungkan & Ambil Skema SIMRS
                  </>
                )}
              </button>
            </div>

            {tableNames.length === 0 ? (
              <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-3">
                <Layers className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-800">Skema Database Belum Dimuat</h4>
                  <p className="text-[11px] text-slate-500 max-w-md mx-auto">
                    Koneksikan database SIMRS Anda terlebih dahulu menggunakan form Kredensial MySQL, lalu klik tombol <strong>Hubungkan & Ambil Skema SIMRS</strong> untuk mendeteksi tabel secara real-time.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDiscoverSchema}
                  className="bg-slate-800 hover:bg-slate-900 text-white px-3.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  Muat Skema Simulasi / Real-Time
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-3.5 rounded-lg text-[11px] font-medium leading-relaxed flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    Sistem mendeteksi <strong>{tableNames.length} tabel</strong> di database Anda secara otomatis menggunakan kecerdasan heuristik. Jika ada penamaan tabel atau kolom yang berbeda dari standar sistem kami, silakan gunakan dropdown di bawah untuk mengubah pemetaannya secara manual.
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {[
                    {
                      key: 'regpas',
                      label: '1. Registrasi / Pendaftaran',
                      desc: 'Tabel kunjungan rawat jalan/inap.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'nopasien', label: 'Nomor RM Pasien' },
                        { key: 'idbagian', label: 'Kode Bagian / Poli' },
                        { key: 'iddokter', label: 'Kode Dokter DPJP' },
                        { key: 'nosep', label: 'Nomor SEP BPJS' },
                        { key: 'jenisrawat', label: 'Jenis Rawat (Ralan/Ranap)' },
                        { key: 'tglreg', label: 'Tanggal Registrasi Masuk' },
                        { key: 'tglpulang', label: 'Tanggal Registrasi Pulang' },
                        { key: 'status', label: 'Status Kepulangan' },
                        { key: 'idpenjamin', label: 'ID Penjamin / Asuransi' },
                      ]
                    },
                    {
                      key: 'pasien',
                      label: '2. Biodata Pasien',
                      desc: 'Tabel rekam medis & identitas pasien.',
                      fields: [
                        { key: 'nopasien', label: 'Nomor RM Pasien' },
                        { key: 'namapasien', label: 'Nama Lengkap Pasien' },
                        { key: 'nik', label: 'NIK / Nomor KTP' },
                        { key: 'nokartu', label: 'Nomor Kartu JKN BPJS' },
                        { key: 'tanggallahir', label: 'Tanggal Lahir Pasien' },
                        { key: 'jeniskelamin', label: 'Jenis Kelamin (L/P)' },
                        { key: 'alamat', label: 'Alamat Lengkap Pasien' },
                      ]
                    },
                    {
                      key: 'resume',
                      label: '3. Resume Medis EMR',
                      desc: 'Catatan rekam medis penunjang & anamnesa.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'keluhanutama', label: 'Keluhan Utama' },
                        { key: 'riwayatpenyakit', label: 'Riwayat Penyakit Dahulu' },
                        { key: 'diagnosamasuk', label: 'Diagnosa Awal Masuk' },
                        { key: 'diagnosautama', label: 'Diagnosa Akhir Utama' },
                        { key: 'tekanandarah', label: 'Tekanan Darah (Tensi)' },
                        { key: 'suhu', label: 'Suhu Tubuh (°C)' },
                        { key: 'hr', label: 'Nadi (Heart Rate)' },
                        { key: 'rr', label: 'Nafas (Respiratory Rate)' },
                        { key: 'kesadaran', label: 'Kesadaran / GCS' },
                        { key: 'laboratorium', label: 'Hasil Laboratorium (Teks)' },
                        { key: 'radiologi', label: 'Hasil Radiologi (Teks)' },
                        { key: 'obatyangdiberikan', label: 'Obat Terapi Pemberian' },
                      ]
                    },
                    {
                      key: 'lab',
                      label: '4. Detail Laboratorium',
                      desc: 'Tabel rincian penunjang laboratorium.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'nilai', label: 'Hasil Nilai Lab' },
                        { key: 'nilai_rujukan', label: 'Nilai Rujukan / Normal' },
                        { key: 'satuan', label: 'Satuan Hasil Lab' },
                        { key: 'keterangan', label: 'Nama Parameter Lab' },
                        { key: 'tglinput', label: 'Tanggal Pemeriksaan Lab' },
                      ]
                    },
                    {
                      key: 'radiologi',
                      label: '5. Detail Radiologi',
                      desc: 'Expertise foto rontgen & imaging.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'uraian', label: 'Uraian Hasil Expertise' },
                      ]
                    },
                    {
                      key: 'obat',
                      label: '6. Detail Resep Obat',
                      desc: 'Pemberian obat rawat jalan/inap.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'nama_obat', label: 'Nama Obat & Dosis' },
                        { key: 'qty', label: 'Jumlah / Quantity' },
                      ]
                    },
                    {
                      key: 'icd10',
                      label: '7. Diagnosa Pasien (ICD-10)',
                      desc: 'Kode penyakit rincian klaim.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'kodeicd10', label: 'Kode ICD-10' },
                        { key: 'jenisicd10', label: 'Jenis Diagnosa (Utama/Sekunder)' },
                      ]
                    },
                    {
                      key: 'icd9',
                      label: '8. Prosedur Pasien (ICD-9)',
                      desc: 'Tindakan bedah & non-bedah.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'kodeicd9', label: 'Kode ICD-9-CM' },
                      ]
                    },
                    {
                      key: 'tindakan',
                      label: '9. Billing Tindakan RS',
                      desc: 'Rincian pembebanan biaya tindakan.',
                      fields: [
                        { key: 'noreg', label: 'Nomor Registrasi (noreg)' },
                        { key: 'biaya', label: 'Jumlah Biaya / Tarif' },
                        { key: 'idtindakan', label: 'Kode / ID Tindakan' },
                      ]
                    },
                    {
                      key: 'dokter',
                      label: '10. Master Dokter',
                      desc: 'Tabel daftar dokter spesialis & umum.',
                      fields: [
                        { key: 'id', label: 'Kode / ID Dokter' },
                        { key: 'nama', label: 'Nama Lengkap Dokter' },
                        { key: 'spesialis', label: 'Spesialisasi / Bidang' },
                        { key: 'sip', label: 'Nomor Surat Izin Praktik (SIP)' },
                      ]
                    },
                    {
                      key: 'poli',
                      label: '11. Master Poliklinik',
                      desc: 'Daftar poliklinik / unit pelayanan jalan.',
                      fields: [
                        { key: 'id', label: 'Kode / ID Poliklinik' },
                        { key: 'nama', label: 'Nama Poliklinik' },
                        { key: 'kode_bpjs', label: 'Kode Poliklinik BPJS' },
                      ]
                    },
                    {
                      key: 'bangsal',
                      label: '12. Master Bangsal',
                      desc: 'Tabel master bangsal rawat inap.',
                      fields: [
                        { key: 'id', label: 'Kode / ID Bangsal' },
                        { key: 'nama', label: 'Nama Bangsal' },
                      ]
                    },
                    {
                      key: 'kamar',
                      label: '13. Master Kamar / Ruangan',
                      desc: 'Kamar rawat inap per bangsal.',
                      fields: [
                        { key: 'id', label: 'Kode / ID Kamar' },
                        { key: 'bangsalId', label: 'Kode Bangsal (FKey)' },
                        { key: 'nomor', label: 'Nomor / Nama Kamar' },
                        { key: 'kelas', label: 'Kelas Kamar (Kelas 1/2/3/Vip)' },
                      ]
                    },
                    {
                      key: 'icd10_catalog',
                      label: '14. Master Diagnosis (ICD-10)',
                      desc: 'Katalog kode referensi ICD-10.',
                      fields: [
                        { key: 'code', label: 'Kode ICD-10' },
                        { key: 'name', label: 'Nama Deskripsi Penyakit' },
                      ]
                    },
                    {
                      key: 'icd9_catalog',
                      label: '15. Master Tindakan (ICD-9-CM)',
                      desc: 'Katalog tindakan / prosedur bedah.',
                      fields: [
                        { key: 'code', label: 'Kode ICD-9-CM' },
                        { key: 'name', label: 'Nama Deskripsi Prosedur' },
                      ]
                    },
                    {
                      key: 'tarif_catalog',
                      label: '16. Master Tarif / Billing',
                      desc: 'Katalog tarif tindakan rumah sakit.',
                      fields: [
                        { key: 'id', label: 'Kode / ID Tarif' },
                        { key: 'name', label: 'Nama Tindakan / Layanan' },
                        { key: 'kelas', label: 'Kelas Layanan' },
                        { key: 'amount', label: 'Besaran Tarif Biaya' },
                      ]
                    }
                  ].map((tblDef) => {
                    const mappedTableName = customMapping.tables[tblDef.key] || '';
                    const columnsList = mappedTableName ? (schemaMap[mappedTableName] || []) : [];

                    return (
                      <div key={tblDef.key} className="bg-slate-50 p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-3 text-slate-800">
                        <div className="space-y-1">
                          <h4 className="text-xs font-bold text-indigo-950 truncate flex items-center gap-1.5" title={tblDef.label}>
                            <HardDrive className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                            {tblDef.label}
                          </h4>
                          <p className="text-[10px] text-slate-500 leading-normal min-h-[30px]">
                            {tblDef.desc}
                          </p>
                        </div>

                        <div className="space-y-2.5 pt-2 border-t border-slate-200">
                          <div>
                            <label className="block text-[9px] font-bold text-slate-500 uppercase mb-0.5">Nama Tabel MySQL</label>
                            <select
                              value={mappedTableName}
                              onChange={(e) => handleTableMappingChange(tblDef.key, e.target.value)}
                              className="w-full text-xs px-2 py-1.5 border border-slate-300 rounded bg-white text-slate-800 font-medium font-mono"
                            >
                              <option value="">-- Autodetect --</option>
                              {tableNames.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                          </div>

                          {mappedTableName && (
                            <div className="space-y-2 bg-white p-2.5 rounded-lg border border-slate-200 max-h-48 overflow-y-auto">
                              <span className="block text-[8px] font-bold text-indigo-600 uppercase tracking-wider mb-1">Pemetaan Kolom</span>
                              {tblDef.fields.map((fld) => {
                                const selectedCol = customMapping.columns[tblDef.key]?.[fld.key] || '';
                                return (
                                  <div key={fld.key} className="flex flex-col gap-0.5 pb-1 border-b border-slate-50 last:border-0">
                                    <span className="text-[9px] font-bold text-slate-600 font-sans">{fld.label}:</span>
                                    <select
                                      value={selectedCol}
                                      onChange={(e) => handleColumnMappingChange(tblDef.key, fld.key, e.target.value)}
                                      className="w-full text-[10px] px-1.5 py-1 border border-slate-200 rounded bg-slate-50 text-slate-700 font-mono"
                                    >
                                      <option value="">-- Auto-Heuristic --</option>
                                      {columnsList.map((col) => (
                                        <option key={col} value={col}>{col}</option>
                                      ))}
                                    </select>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between p-4 bg-indigo-50 border border-indigo-100 rounded-xl gap-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-indigo-600 shrink-0" />
                    <span className="text-xs text-indigo-900 font-bold">Pemetaan skema disimpan secara otomatis ke memori browser lokal Anda.</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncMySQLData}
                    disabled={syncLoading}
                    className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 rounded-lg transition-colors cursor-pointer"
                  >
                    {syncLoading ? 'Sinkronisasi...' : 'Terapkan & Tarik Data Sekarang'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
