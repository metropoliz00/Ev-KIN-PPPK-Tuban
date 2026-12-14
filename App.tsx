
import React, { useState, useMemo } from 'react';
import { 
  EvaluationInput,
  IntegrityLevel,
} from './types';
import { calculateEvaluation, convertShortHoursToTks } from './utils/calculations';
import InputSection from './components/InputSection';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';
import { generateEvaluationPdf } from './utils/pdfGenerator';

const App: React.FC = () => {
  const [formData, setFormData] = useState<EvaluationInput>({
    nama: '',
    nip: '',
    unitKerja: '',
    tmtAwal: '',
    tmtAkhir: '',
    contractType: '',
    discipline: {
      absencesN: '',
      shortHoursN: '',
      absencesNMinus1: '',
      shortHoursNMinus1: '',
      absentMoreThan28Days: false,
      absent10DaysConsecutive: false,
      absentMoreThan28DaysNMinus1: false,
      absent10DaysConsecutiveNMinus1: false,
    },
    skpPredicate: '',
    integrity: '',
    jobAvailability: '',
    behaviorPredicate: '',
    qualification: {
      educationMatched: false,
      trainingJP: '',
      moocOrientation: false,
    },
    isHealthy: false,
  });

  const convertedTksN = convertShortHoursToTks(formData.discipline.shortHoursN);
  const totalTksN = Number(formData.discipline.absencesN || 0) + convertedTksN;
  const convertedTksNMinus1 = convertShortHoursToTks(formData.discipline.shortHoursNMinus1 ?? '');
  const totalTksNMinus1 = Number(formData.discipline.absencesNMinus1 || 0) + convertedTksNMinus1;

  const effectiveMaxTks =
    formData.contractType === '5_YEARS'
      ? Math.max(totalTksN, totalTksNMinus1)
      : totalTksN;

  const hasOver28Flag =
    formData.discipline.absentMoreThan28Days ||
    (formData.contractType === '5_YEARS' && !!formData.discipline.absentMoreThan28DaysNMinus1);

  const lockedIntegrity: IntegrityLevel | null =
    effectiveMaxTks >= 28 || hasOver28Flag
      ? 'BERAT'
      : effectiveMaxTks >= 21
      ? 'SEDANG'
      : effectiveMaxTks >= 3
      ? 'RINGAN'
      : null;

  const effectiveFormData: EvaluationInput = useMemo(
    () => (lockedIntegrity ? { ...formData, integrity: lockedIntegrity } : formData),
    [formData, lockedIntegrity]
  );

  const result = useMemo(() => calculateEvaluation(effectiveFormData), [effectiveFormData]);

  const updateFormData = (path: string, value: any) => {
    const parts = path.split('.');
    if (parts.length === 1) {
      setFormData(prev => ({ ...prev, [parts[0]]: value }));
    } else {
      setFormData(prev => ({
        ...prev,
        [parts[0]]: {
          ...(prev[parts[0] as keyof EvaluationInput] as any),
          [parts[1]]: value
        }
      }));
    }
  };

  const handleAbsencesNChange = (rawVal: string) => {
    if (rawVal === '') {
      updateFormData('discipline.absencesN', '');
      return;
    }
    const val = Math.max(0, Number(rawVal));
    updateFormData('discipline.absencesN', val);
    if (val + convertedTksN >= 28) {
      updateFormData('discipline.absentMoreThan28Days', true);
    }
  };

  const handleShortHoursNChange = (rawVal: string) => {
    if (rawVal === '') {
      updateFormData('discipline.shortHoursN', '');
      return;
    }
    const val = Math.max(0, Number(rawVal));
    updateFormData('discipline.shortHoursN', val);
    if (Number(formData.discipline.absencesN || 0) + convertShortHoursToTks(val) >= 28) {
      updateFormData('discipline.absentMoreThan28Days', true);
    }
  };

  const handleAbsencesNMinus1Change = (rawVal: string) => {
    if (rawVal === '') {
      updateFormData('discipline.absencesNMinus1', '');
      return;
    }
    const val = Math.max(0, Number(rawVal));
    updateFormData('discipline.absencesNMinus1', val);
    if (val + convertedTksNMinus1 >= 28) {
      updateFormData('discipline.absentMoreThan28DaysNMinus1', true);
    }
  };

  const handleShortHoursNMinus1Change = (rawVal: string) => {
    if (rawVal === '') {
      updateFormData('discipline.shortHoursNMinus1', '');
      return;
    }
    const val = Math.max(0, Number(rawVal));
    updateFormData('discipline.shortHoursNMinus1', val);
    if (Number(formData.discipline.absencesNMinus1 || 0) + convertShortHoursToTks(val) >= 28) {
      updateFormData('discipline.absentMoreThan28DaysNMinus1', true);
    }
  };

  const chartData = [
    { name: 'Disiplin', score: result.scoreDiscipline, weight: '40%' },
    { name: 'SKP', score: result.scoreSKP, weight: '15%' },
    { name: 'Integritas', score: result.scoreIntegrity, weight: '10%' },
    { name: 'Jabatan', score: result.scoreJob, weight: '10%' },
    { name: 'Perilaku', score: result.scoreBehavior, weight: '15%' },
    { name: 'Kualifikasi', score: result.scoreQualification, weight: '10%' },
  ];

  // Logo default menggunakan gambar burung berlatar transparan
  const [logoUrl, setLogoUrl] = useState<string>('/assets/bird_logo_transparent.png');
  const [isLogoModalOpen, setIsLogoModalOpen] = useState<boolean>(false);
  const [tempLogoInput, setTempLogoInput] = useState<string>('');
  const [logoNotification, setLogoNotification] = useState<string | null>(null);
  const [isPdfWarningOpen, setIsPdfWarningOpen] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  const handleOpenPdfWarning = () => {
    setIsPdfWarningOpen(true);
  };

  const handleConfirmDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      await generateEvaluationPdf(effectiveFormData, result, logoUrl);
    } finally {
      setIsDownloadingPdf(false);
      setIsPdfWarningOpen(false);
    }
  };

  const handleApplyLogoUrl = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;

    if (trimmed.includes('google.com/search')) {
      setLogoUrl('/assets/bird_logo_transparent.png');
      setLogoNotification('Tautan Google Search dikonversi ke gambar burung transparan.');
    } else {
      setLogoUrl(trimmed);
      setLogoNotification(null);
    }
    setIsLogoModalOpen(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setLogoUrl(reader.result);
          setLogoNotification(null);
          setIsLogoModalOpen(false);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const inputClass = "w-full px-4 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none transition-all";
  const labelClass = "block text-sm font-bold text-slate-700 mb-1.5 ml-1";

  return (
    <div className="min-h-screen pb-10 bg-slate-50 flex flex-col">
      <header className="bg-gradient-to-r from-amber-600 to-yellow-500 text-white py-8 px-4 shadow-lg sticky top-0 z-50">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <div 
              onClick={() => {
                setTempLogoInput(logoUrl);
                setIsLogoModalOpen(true);
              }}
              title="Klik untuk mengubah logo"
              className="w-20 h-20 bg-white rounded-2xl shadow-lg shadow-amber-900/20 ring-2 ring-amber-100/90 flex items-center justify-center overflow-hidden p-2 transition-transform hover:scale-105 duration-300 cursor-pointer relative group"
            >
               <img 
                 src={logoUrl} 
                 alt="Logo" 
                 className="w-full h-full object-contain drop-shadow-sm transition-all"
                 onError={(e) => {
                   (e.currentTarget as HTMLImageElement).src = '/assets/bird_logo_transparent.png';
                 }}
               />
               <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-2xl text-[10px] font-bold text-white uppercase text-center p-1 leading-tight">
                 Ubah Logo
               </div>
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight uppercase leading-tight">Simulasi Evaluasi PPPK Warung Kopi</h1>
              <p className="text-amber-50 font-medium opacity-90 border-t border-white/20 mt-1 pt-1">Sistem Evaluasi Kinerja</p>
            </div>
          </div>
          <div className="bg-amber-900/20 backdrop-blur-sm px-6 py-3 rounded-2xl border border-white/10 flex items-center gap-3">
             <div className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse"></div>
             <span className="text-sm font-semibold tracking-wide uppercase">SE NO 800.1.5.3/1283/414.203/2025</span>
          </div>
        </div>
      </header>

      {/* Modal Pengaturan Logo */}
      {isLogoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="text-lg font-black text-slate-800">Pengaturan Logo Header & PDF</h3>
              <button 
                onClick={() => setIsLogoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-sm"
              >
                ✕
              </button>
            </div>

            <div className="flex items-center gap-4 bg-slate-50 p-3 rounded-2xl border border-slate-100">
              <div className="w-16 h-16 bg-white rounded-xl flex items-center justify-center border border-slate-200 overflow-hidden p-1 shadow-sm shrink-0">
                <img 
                  src={logoUrl} 
                  alt="Preview" 
                  className="h-full w-auto object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/assets/bird_logo_transparent.png';
                  }}
                />
              </div>
              <div className="text-xs text-slate-600">
                <p className="font-bold text-slate-800">Logo Saat Ini</p>
                <p className="text-[11px] text-slate-500 break-all line-clamp-2 mt-0.5">{logoUrl}</p>
              </div>
            </div>

            {logoNotification && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-medium">
                {logoNotification}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Masukkan URL Gambar Langsung (.jpg, .png, .webp)
              </label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:ring-2 focus:ring-amber-500 outline-none" 
                  placeholder="https://example.com/gambar-burung.png"
                  value={tempLogoInput}
                  onChange={(e) => setTempLogoInput(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => handleApplyLogoUrl(tempLogoInput)}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-bold text-xs shrink-0"
                >
                  Terapkan
                </button>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 italic">
                *Catatan: Jika menyalin dari Google Images, gunakan "Salin tautan gambar" (bukan tautan halaman pencarian).
              </p>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <label className="block text-xs font-bold text-slate-700 mb-2">Pilih Cepat Preset</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('/assets/bird_logo_transparent.png');
                    setTempLogoInput('/assets/bird_logo_transparent.png');
                    setLogoNotification(null);
                    setIsLogoModalOpen(false);
                  }}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                    logoUrl === '/assets/bird_logo_transparent.png' 
                      ? 'border-amber-500 bg-amber-50/50 text-amber-900 font-bold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <img src="/assets/bird_logo_transparent.png" alt="Burung" className="w-8 h-8 rounded-lg object-contain" />
                  <div className="text-xs">
                    <p className="font-bold">Logo Burung</p>
                    <p className="text-[10px] opacity-75">Background Transparan</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl('https://tubankab.go.id/files/2018-04/logo-tuban.jpg');
                    setTempLogoInput('https://tubankab.go.id/files/2018-04/logo-tuban.jpg');
                    setLogoNotification(null);
                    setIsLogoModalOpen(false);
                  }}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 transition-all ${
                    logoUrl.includes('tubankab.go.id') 
                      ? 'border-amber-500 bg-amber-50/50 text-amber-900 font-bold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <img src="https://tubankab.go.id/files/2018-04/logo-tuban.jpg" alt="Tuban" className="w-8 h-8 rounded-lg object-contain" />
                  <div className="text-xs">
                    <p className="font-bold">Pemkab Tuban</p>
                    <p className="text-[10px] opacity-75">Logo Resmi Tuban</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Atau Upload Gambar dari Perangkat</label>
              <input 
                type="file" 
                accept="image/*"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal Peringatan Sebelum Download PDF */}
      {isPdfWarningOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-amber-100 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black text-slate-800">Peringatan</h3>
                <p className="mt-2 text-sm font-medium text-slate-600 leading-relaxed">
                  Hasil skor ini hanyalah sebagai gambaran semata, jangan dijadikan acuan hasil sebenarnya!
                </p>
                <p className="mt-2 text-sm font-bold text-amber-700">
                  Salam Kopi Cangkir Pahit ☕
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={() => setIsPdfWarningOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-sm transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={handleConfirmDownloadPdf}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 hover:from-amber-700 hover:to-yellow-600 text-white font-black text-sm shadow-md transition-all active:scale-95 disabled:opacity-60"
              >
                {isDownloadingPdf ? 'Memproses PDF...' : 'Konfirmasi & Unduh PDF'}
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-4 mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-grow">
        <div className="lg:col-span-7 space-y-6">
          <InputSection title="Identitas Pegawai">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Nama Lengkap</label>
                <input type="text" className={inputClass} value={formData.nama} onChange={e => updateFormData('nama', e.target.value)} placeholder="Masukkan Nama Sesuai SK" />
              </div>
              <div>
                <label className={labelClass}>NIP / NI PPPK</label>
                <input type="text" className={inputClass} value={formData.nip} onChange={e => updateFormData('nip', e.target.value)} placeholder="Masukkan NIP" />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>Unit Kerja</label>
                <input type="text" className={inputClass} value={formData.unitKerja} onChange={e => updateFormData('unitKerja', e.target.value)} placeholder="Nama Sekolah / OPD" />
              </div>
              <div>
                <label className={labelClass}>Jenis Kontrak</label>
                <select className={inputClass} value={formData.contractType} onChange={e => updateFormData('contractType', e.target.value)}>
                  <option value="">-- Pilih Jenis Kontrak --</option>
                  <option value="1_YEAR">1 Tahun</option>
                  <option value="5_YEARS">5 Tahun</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass}>TMT Awal</label>
                  <input type="date" className={inputClass} value={formData.tmtAwal} onChange={e => updateFormData('tmtAwal', e.target.value)} />
                </div>
                <div>
                  <label className={labelClass}>TMT Akhir</label>
                  <input type="date" className={inputClass} value={formData.tmtAkhir} onChange={e => updateFormData('tmtAkhir', e.target.value)} />
                </div>
              </div>
            </div>
          </InputSection>

          <InputSection title="Disiplin & Kehadiran" description="Data TKS (Tanpa Keterangan Sah) dan Akumulasi Kekurangan Jam Kerja">
            <div className="space-y-6">
              {formData.contractType === '5_YEARS' && (
                <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 transition-all hover:bg-white hover:shadow-sm">
                   <div className="flex justify-between items-center mb-4">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span>
                      Penilaian Tahun N-1 (Tahun Sebelumnya)
                    </h4>
                    <span className="text-[10px] font-black bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full uppercase">Bobot 40%</span>
                   </div>
                   <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                            <label className={labelClass}>TKS Thn N-1 (Hari)</label>
                            <input 
                              type="number" 
                              min="0"
                              placeholder="0"
                              className={`${inputClass} ${totalTksNMinus1 >= 28 ? 'border-red-500 bg-red-50' : ''}`}
                              value={formData.discipline.absencesNMinus1} 
                              onChange={e => handleAbsencesNMinus1Change(e.target.value)} 
                            />
                        </div>
                        <div>
                            <label className={labelClass}>Kurang Jam Thn N-1 (Jam)</label>
                            <input 
                              type="number" 
                              min="0"
                              step="any"
                              placeholder="0"
                              className={`${inputClass} ${Number(formData.discipline.shortHoursNMinus1 || 0) >= 157.5 ? 'border-amber-500 bg-amber-50' : ''}`}
                              value={formData.discipline.shortHoursNMinus1} 
                              onChange={e => handleShortHoursNMinus1Change(e.target.value)} 
                            />
                        </div>
                   </div>
                   {(formData.discipline.absencesNMinus1 !== '' || formData.discipline.shortHoursNMinus1 !== '') && (
                     <div className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${totalTksNMinus1 >= 28 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-blue-50/70 border-blue-200 text-blue-800'}`}>
                       <span>Konversi kurang jam (7,5 jam = 1 TKS): <strong>+{convertedTksNMinus1} TKS</strong></span>
                       <span>Total TKS terhitung: <strong>{totalTksNMinus1} Hari</strong></span>
                       {Number(formData.discipline.shortHoursNMinus1 || 0) >= 157.5 && totalTksNMinus1 < 28 && !formData.discipline.absent10DaysConsecutiveNMinus1 && (
                         <span className="w-full text-amber-700">Kurang jam &ge; 157,5 jam: <strong>-10 poin</strong></span>
                       )}
                     </div>
                   )}

                   <div className="space-y-3 pt-2 border-t border-slate-200">
                    <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${formData.discipline.absentMoreThan28DaysNMinus1 ? 'bg-red-50 border-red-200' : 'bg-white border-slate-100 hover:border-red-200'}`}>
                        <label className="text-sm font-medium text-slate-700 leading-tight pr-4">
                        Ketidakhadiran tanpa keterangan sah lebih dari atau sama dengan 28 hari (Thn N-1)
                        </label>
                        <input 
                        type="checkbox" 
                        className="w-5 h-5 accent-red-600 rounded cursor-pointer" 
                        checked={formData.discipline.absentMoreThan28DaysNMinus1} 
                        onChange={e => updateFormData('discipline.absentMoreThan28DaysNMinus1', e.target.checked)} 
                        />
                    </div>
                    <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${formData.discipline.absent10DaysConsecutiveNMinus1 ? 'bg-red-50 border-red-200' : 'bg-white border-slate-100 hover:border-red-200'}`}>
                        <label className="text-sm font-medium text-slate-700 leading-tight pr-4">
                        Ketidakhadiran 10 hari berturut-turut tanpa keterangan sah (Thn N-1)
                        </label>
                        <input 
                        type="checkbox" 
                        className="w-5 h-5 accent-red-600 rounded cursor-pointer" 
                        checked={formData.discipline.absent10DaysConsecutiveNMinus1} 
                        onChange={e => updateFormData('discipline.absent10DaysConsecutiveNMinus1', e.target.checked)} 
                        />
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 transition-all hover:bg-white hover:shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                    Penilaian Tahun N (Tahun Berjalan)
                  </h4>
                  {formData.contractType === '5_YEARS' && (
                    <span className="text-[10px] font-black bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full uppercase">Bobot 60%</span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label className={labelClass}>TKS Tahun N (Hari)</label>
                      <input 
                        type="number" 
                        min="0"
                        placeholder="0"
                        className={`${inputClass} ${totalTksN >= 28 ? 'border-red-500 bg-red-50' : ''}`}
                        value={formData.discipline.absencesN} 
                        onChange={e => handleAbsencesNChange(e.target.value)} 
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Kurang Jam Thn N (Jam)</label>
                      <input 
                        type="number" 
                        min="0"
                        step="any"
                        placeholder="0"
                        className={`${inputClass} ${Number(formData.discipline.shortHoursN || 0) >= 157.5 ? 'border-amber-500 bg-amber-50' : ''}`}
                        value={formData.discipline.shortHoursN} 
                        onChange={e => handleShortHoursNChange(e.target.value)} 
                      />
                    </div>
                </div>
                {(formData.discipline.absencesN !== '' || formData.discipline.shortHoursN !== '') && (
                  <div className={`mb-4 px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${totalTksN >= 28 ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50/70 border-amber-200 text-amber-800'}`}>
                    <span>Konversi kurang jam (7,5 jam = 1 TKS): <strong>+{convertedTksN} TKS</strong></span>
                    <span>Total TKS terhitung: <strong>{totalTksN} Hari</strong></span>
                    {Number(formData.discipline.shortHoursN || 0) >= 157.5 && totalTksN < 28 && !formData.discipline.absent10DaysConsecutive && (
                      <span className="w-full text-red-700">Kurang jam &ge; 157,5 jam: <strong>-10 poin</strong></span>
                    )}
                  </div>
                )}
                
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${formData.discipline.absentMoreThan28Days ? 'bg-red-50 border-red-200' : 'bg-white border-slate-100 hover:border-red-200'}`}>
                    <label className="text-sm font-medium text-slate-700 leading-tight pr-4">
                      Ketidakhadiran tanpa keterangan sah lebih dari atau sama dengan 28 hari (Thn N)
                    </label>
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 accent-red-600 rounded cursor-pointer" 
                      checked={formData.discipline.absentMoreThan28Days} 
                      onChange={e => updateFormData('discipline.absentMoreThan28Days', e.target.checked)} 
                    />
                  </div>
                  <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${formData.discipline.absent10DaysConsecutive ? 'bg-red-50 border-red-200' : 'bg-white border-slate-100 hover:border-red-200'}`}>
                    <label className="text-sm font-medium text-slate-700 leading-tight pr-4">
                      Ketidakhadiran 10 hari berturut-turut tanpa keterangan sah (Thn N)
                    </label>
                    <input 
                      type="checkbox" 
                      className="w-5 h-5 accent-red-600 rounded cursor-pointer" 
                      checked={formData.discipline.absent10DaysConsecutive} 
                      onChange={e => updateFormData('discipline.absent10DaysConsecutive', e.target.checked)} 
                    />
                  </div>
                </div>
              </div>
            </div>
          </InputSection>

          <InputSection title="Capaian Kinerja (SKP) & Perilaku">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Predikat SKP (Bobot 15%)</label>
                <select className={inputClass} value={formData.skpPredicate} onChange={e => updateFormData('skpPredicate', e.target.value)}>
                  <option value="">-- Pilih Predikat SKP --</option>
                  <option value="SANGAT_BAIK">Sangat Baik</option>
                  <option value="BAIK">Baik</option>
                  <option value="BUTUH_PERBAIKAN">Butuh Perbaikan</option>
                  <option value="KURANG">Kurang</option>
                  <option value="SANGAT_KURANG">Sangat Kurang</option>
                  <option value="TIDAK_MENGUMPULKAN">Tidak Mengumpulkan</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Perilaku Kerja (360°) (Bobot 15%)</label>
                <select className={inputClass} value={formData.behaviorPredicate} onChange={e => updateFormData('behaviorPredicate', e.target.value)}>
                  <option value="">-- Pilih Predikat Perilaku --</option>
                  <option value="SANGAT_BAIK">Sangat Baik</option>
                  <option value="BAIK">Baik</option>
                  <option value="BUTUH_PERBAIKAN">Butuh Perbaikan</option>
                  <option value="KURANG">Kurang</option>
                  <option value="SANGAT_KURANG">Sangat Kurang</option>
                </select>
              </div>
            </div>
          </InputSection>

          <InputSection title="Integritas & Ketersediaan Jabatan">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 ml-1">
                  <label className="block text-sm font-bold text-slate-700">Hukuman Disiplin (LHKASN/LHKPN)</label>
                  {lockedIntegrity && (
                    <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full uppercase shrink-0">
                      Terkunci Otomatis
                    </span>
                  )}
                </div>
                <select
                  className={`${inputClass} ${lockedIntegrity ? 'bg-slate-100 border-amber-300 text-slate-700 cursor-not-allowed opacity-90' : ''}`}
                  value={lockedIntegrity ?? formData.integrity}
                  disabled={lockedIntegrity !== null}
                  onChange={e => updateFormData('integrity', e.target.value)}
                >
                  <option value="">-- Pilih Hukuman Disiplin --</option>
                  <option value="NIHIL">Nihil / Tidak Ada Pelanggaran</option>
                  <option value="RINGAN">Ringan</option>
                  <option value="SEDANG">Sedang</option>
                  <option value="BERAT">Berat</option>
                </select>
                {lockedIntegrity && (
                  <p className="text-[11px] font-semibold text-amber-700 mt-1.5 ml-1">
                    Terkunci ke kategori <strong>{lockedIntegrity === 'RINGAN' ? 'Ringan' : lockedIntegrity === 'SEDANG' ? 'Sedang' : 'Berat'}</strong> (TKS {effectiveMaxTks >= 3 ? `${effectiveMaxTks} hari` : '≥ 28 hari'}).
                  </p>
                )}
              </div>
              <div>
                <label className={labelClass}>Formasi Jabatan (Bobot 10%)</label>
                <select className={inputClass} value={formData.jobAvailability} onChange={e => updateFormData('jobAvailability', e.target.value)}>
                  <option value="">-- Pilih Formasi Jabatan --</option>
                  <option value="AVAILABLE">Tersedia</option>
                  <option value="NOT_AVAILABLE">Tidak Tersedia</option>
                  <option value="GURU_JAM_KURANG">Guru Jam Kurang (Linearitas)</option>
                </select>
              </div>
            </div>
          </InputSection>

          <InputSection title="Kualifikasi & Pengembangan (Bobot 10%)">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <label className="text-sm font-bold text-slate-700">Kesesuaian Pendidikan (Ijazah vs Jabatan)</label>
                <input type="checkbox" className="w-6 h-6 accent-amber-500" checked={formData.qualification.educationMatched} onChange={e => updateFormData('qualification.educationMatched', e.target.checked)} />
              </div>
              <div>
                <label className={labelClass}>Total JP Pengembangan Kompetensi</label>
                <input type="number" min="0" placeholder="0" className={inputClass} value={formData.qualification.trainingJP} onChange={e => updateFormData('qualification.trainingJP', e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))} />
              </div>
              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <label className="text-sm font-bold text-slate-700">Penyelesaian Orientasi MOOC</label>
                <input type="checkbox" className="w-6 h-6 accent-amber-500" checked={formData.qualification.moocOrientation} onChange={e => updateFormData('qualification.moocOrientation', e.target.checked)} />
              </div>
              <div className="flex items-center justify-between p-4 bg-red-50 rounded-2xl border border-red-100 mt-6 transition-all hover:bg-red-100/50">
                <div className="flex flex-col">
                    <label className="text-sm font-black text-red-700 uppercase tracking-tighter">Kesehatan Jasmani & Rohani</label>
                    <span className="text-[10px] text-red-600/70 font-medium italic">Prasyarat utama perpanjangan kontrak</span>
                </div>
                <input type="checkbox" className="w-6 h-6 accent-red-600" checked={formData.isHealthy} onChange={e => updateFormData('isHealthy', e.target.checked)} />
              </div>
            </div>
          </InputSection>
        </div>

        <div className="lg:col-span-5">
          <div className="sticky top-32 space-y-6">
            <div className="bg-white rounded-[2rem] shadow-2xl border border-slate-100 overflow-hidden transform transition-all">
              <div className={`p-8 text-white text-center transition-all duration-700 relative ${result.predicate === 'BELUM DIISI' || result.isEligible ? 'bg-slate-900' : 'bg-red-950'}`}>
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <svg className="w-24 h-24" fill="currentColor" viewBox="0 0 20 20"><path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" /><path fillRule="evenodd" d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z" clipRule="evenodd" /></svg>
                </div>
                <h3 className="text-xs font-black opacity-60 uppercase tracking-[0.2em] mb-3">Nilai Akhir Evaluasi</h3>
                <div className="text-7xl font-black tracking-tighter drop-shadow-lg">{result.totalScore.toFixed(2)}</div>
                <div className={`mt-5 inline-flex items-center px-6 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg ${
                  result.predicate === 'BELUM DIISI' ? 'bg-slate-600 text-white' :
                  result.predicate === 'SANGAT BAIK' ? 'bg-emerald-500 text-white' :
                  result.predicate === 'BAIK' ? 'bg-blue-600 text-white' :
                  result.predicate === 'BUTUH PERBAIKAN' ? 'bg-amber-500 text-white' : 'bg-red-600 text-white'
                }`}>
                  {result.predicate}
                </div>
              </div>
              
              <div className="p-8">
                <div className="h-64 w-full mb-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ left: -10, right: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 10, fontWeight: 700, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip 
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', fontSize: '12px', fontWeight: 'bold' }}
                      />
                      <Bar dataKey="score" radius={[0, 12, 12, 0]} barSize={24}>
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={
                            index === 0 ? (entry.score < 50 ? '#ef4444' : '#f59e0b') : 
                            index === 1 ? '#3b82f6' :
                            index === 2 ? '#ef4444' :
                            index === 3 ? '#10b981' :
                            index === 4 ? '#8b5cf6' : '#6366f1'
                          } />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className={`mt-4 p-6 rounded-[1.5rem] border-2 text-center transition-all ${
                  result.predicate === 'BELUM DIISI' ? 'bg-slate-50 border-slate-200' :
                  result.isEligible ? 'bg-emerald-50/50 border-emerald-100' : 'bg-red-50/50 border-red-100'
                }`}>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Simpulan Rekomendasi</p>
                  <p className={`text-sm font-bold leading-relaxed tracking-tight ${
                    result.predicate === 'BELUM DIISI' ? 'text-slate-600' :
                    result.isEligible ? 'text-emerald-900' : 'text-red-900'
                  }`}>
                    {result.recommendation}
                  </p>
                </div>

                <button 
                  onClick={handleOpenPdfWarning}
                  className="w-full mt-8 bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-700 hover:via-rose-700 hover:to-amber-700 text-white font-black py-4 rounded-2xl shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95 group"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 group-hover:animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  DOWNLOAD HASIL (.PDF)
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-20 py-10 border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="text-slate-500 font-bold text-sm tracking-tight">
            Sistem Evaluasi Kinerja &copy; 2026
          </p>
          <p className="text-slate-400 text-xs mt-1 font-semibold opacity-80">
            Dev by Metropoliz00 | Tanjung Awar-awar
          </p>
        </div>
      </footer>
    </div>
  );
};

export default App;
