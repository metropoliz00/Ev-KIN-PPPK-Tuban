import { jsPDF } from 'jspdf';
import { EvaluationInput, EvaluationResult } from '../types';

interface PdfCriterion {
  name: string;
  weightLabel: string;
  weightValue: number;
  score: number;
  color: [number, number, number];
}

const PREDICATE_COLORS: Record<string, [number, number, number]> = {
  'SANGAT BAIK': [16, 185, 129],     // Emerald 500
  'BAIK': [37, 99, 235],             // Blue 600
  'BUTUH PERBAIKAN': [245, 158, 11], // Amber 500
  'KURANG': [239, 68, 68],           // Red 500
  'SANGAT KURANG': [220, 38, 38],    // Red 600
  'BELUM DIISI': [100, 116, 139],    // Slate 500
};

interface LoadedImage {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  width: number;
  height: number;
}

const loadLogoImage = async (url: string): Promise<LoadedImage | null> => {
  try {
    const safeUrl = url.includes('google.com/search') ? '/assets/bird_logo_transparent.png' : url;
    const response = await fetch(safeUrl, { mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(blob);
    });

    const dims = await new Promise<{ width: number; height: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 });
      img.onerror = () => resolve({ width: 1, height: 1 });
      img.src = dataUrl;
    });

    const format: 'JPEG' | 'PNG' = blob.type.includes('png') ? 'PNG' : 'JPEG';
    return { dataUrl, format, width: dims.width, height: dims.height };
  } catch {
    return null;
  }
};

export const generateEvaluationPdf = async (
  formData: EvaluationInput,
  result: EvaluationResult,
  customLogoUrl?: string
): Promise<void> => {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2; // 182mm

  // ==========================================
  // 1. KOP HEADER (Vektor Tajam Sesuai Tampilan Depan)
  // ==========================================
  const kopHeight = 34;
  const steps = 70;
  const stepWidth = pageWidth / steps;

  // Gradient horizontal halus: amber-600 (217, 119, 6) -> yellow-500 (234, 179, 8)
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const r = Math.round(217 + (234 - 217) * t);
    const g = Math.round(119 + (179 - 119) * t);
    const b = Math.round(6 + (8 - 6) * t);
    doc.setFillColor(r, g, b);
    doc.rect(i * stepWidth, 0, stepWidth + 0.3, kopHeight, 'F');
  }

  // Area Logo
  const logoBoxX = margin;
  const logoBoxY = 6;
  const logoBoxSize = 22;

  // Ambil logo resolusi tinggi dari URL tampilan depan (fallback ke logo burung transparan / Tuban)
  const targetLogo = customLogoUrl || '/assets/bird_logo_transparent.png';
  const logoImg =
    (await loadLogoImage(targetLogo)) ??
    (await loadLogoImage('/assets/bird_logo_transparent.png')) ??
    (await loadLogoImage('https://tubankab.go.id/files/2018-04/logo-tuban.jpg')) ??
    null;

  if (logoImg) {
    // Jika format JPEG (tidak transparan, mis. logo Tuban), beri bingkai putih agar rapi
    if (logoImg.format !== 'PNG') {
      doc.setFillColor(180, 83, 9);
      doc.roundedRect(logoBoxX + 0.5, logoBoxY + 0.6, logoBoxSize, logoBoxSize, 3.5, 3.5, 'F');
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(254, 243, 199);
      doc.setLineWidth(0.3);
      doc.roundedRect(logoBoxX, logoBoxY, logoBoxSize, logoBoxSize, 3.5, 3.5, 'FD');
    }

    const innerPad = logoImg.format === 'PNG' ? 0.5 : 1.6;
    const maxBox = logoBoxSize - innerPad * 2;
    const ratio = logoImg.width / logoImg.height;
    let drawW = maxBox;
    let drawH = maxBox;
    if (ratio > 1) {
      drawH = maxBox / ratio;
    } else {
      drawW = maxBox * ratio;
    }
    const drawX = logoBoxX + (logoBoxSize - drawW) / 2;
    const drawY = logoBoxY + (logoBoxSize - drawH) / 2;
    doc.addImage(logoImg.dataUrl, logoImg.format, drawX, drawY, drawW, drawH);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(logoBoxX, logoBoxY, logoBoxSize, logoBoxSize, 3.5, 3.5, 'F');
    doc.setTextColor(180, 83, 9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text('PEMKAB', logoBoxX + logoBoxSize / 2, logoBoxY + 9.5, { align: 'center' });
    doc.text('TUBAN', logoBoxX + logoBoxSize / 2, logoBoxY + 14, { align: 'center' });
  }

  // Teks Judul Utama (Vektor Tajam)
  const textX = logoBoxX + logoBoxSize + 5;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.text('SIMULASI EVALUASI PPPK WARUNG KOPI', textX, 14.5);

  // Garis pemisah tipis di bawah judul (border-t border-white/20)
  doc.setDrawColor(254, 243, 199);
  doc.setLineWidth(0.25);
  doc.line(textX, 17.3, 134, 17.3);

  // Subjudul
  doc.setTextColor(255, 251, 235);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text('Sistem Evaluasi Kinerja', textX, 23);

  // Badge SE NO di sisi kanan (seperti header tampilan depan)
  const badgeX = 140;
  const badgeY = 11.5;
  const badgeW = 56;
  const badgeH = 11;
  doc.setFillColor(180, 83, 9); // Amber 700
  doc.setDrawColor(252, 211, 77); // Amber 300
  doc.setLineWidth(0.25);
  doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 2.8, 2.8, 'FD');

  // Titik kuning
  doc.setFillColor(253, 224, 71);
  doc.circle(badgeX + 4.2, badgeY + badgeH / 2, 1.0, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('SE NO 800.1.5.3/1283/414.203/2025', badgeX + 7, badgeY + 6.6);

  // Sub-banner info dokumen di bawah kop
  doc.setFillColor(15, 23, 42); // Slate 900
  doc.rect(0, kopHeight, pageWidth, 6, 'F');
  doc.setTextColor(253, 224, 71); // Yellow 300
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.text('LAPORAN HASIL SIMULASI EVALUASI KINERJA PPPK', margin, kopHeight + 4.1);
  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Tanggal Cetak: ${new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`,
    pageWidth - margin,
    kopHeight + 4.1,
    { align: 'right' }
  );

  // ==========================================
  // 2. SECTION A: IDENTITAS PEGAWAI
  // ==========================================
  let y = 45;
  doc.setFillColor(245, 158, 11);
  doc.roundedRect(margin, y, 1.8, 5, 0.8, 0.8, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('A. IDENTITAS PEGAWAI', margin + 4, y + 4);

  y += 7;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 27, 3, 3, 'FD');

  const contractLabel =
    formData.contractType === '1_YEAR'
      ? '1 Tahun'
      : formData.contractType === '5_YEARS'
      ? '5 Tahun'
      : '-';

  const periodLabel =
    formData.tmtAwal || formData.tmtAkhir
      ? `${formData.tmtAwal || '-'} s.d. ${formData.tmtAkhir || '-'}`
      : '-';

  const drawField = (label: string, value: string, x: number, rowY: number, maxW: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, rowY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    const clipped = doc.splitTextToSize(value || '-', maxW)[0] || '-';
    doc.text(`: ${clipped}`, x + 28, rowY);
  };

  drawField('Nama Lengkap', formData.nama || '-', margin + 5, y + 7.5, 62);
  drawField('NIP / NI PPPK', formData.nip || '-', margin + 5, y + 14.5, 62);
  drawField('Unit Kerja', formData.unitKerja || '-', margin + 5, y + 21.5, 62);

  drawField('Masa Kontrak', contractLabel, margin + 96, y + 7.5, 55);
  drawField('Periode Kontrak', periodLabel, margin + 96, y + 14.5, 55);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Kesehatan', margin + 96, y + 21.5);
  doc.setFontSize(8.5);
  if (result.predicate === 'BELUM DIISI') {
    doc.setTextColor(100, 116, 139);
    doc.text(': Belum Diisi', margin + 124, y + 21.5);
  } else if (formData.isHealthy) {
    doc.setTextColor(5, 150, 105);
    doc.text(': Memenuhi Syarat', margin + 124, y + 21.5);
  } else {
    doc.setTextColor(220, 38, 38);
    doc.text(': Tidak Memenuhi Syarat', margin + 124, y + 21.5);
  }

  // ==========================================
  // 3. HERO SCORE & PREDIKAT SUMMARY CARD
  // ==========================================
  y += 32;
  const isNeutral = result.predicate === 'BELUM DIISI';
  const heroBg: [number, number, number] =
    isNeutral || result.isEligible ? [15, 23, 42] : [69, 10, 10];

  doc.setFillColor(...heroBg);
  doc.roundedRect(margin, y, contentWidth, 27, 4, 4, 'F');

  // Subtle decorative highlight strip on left of hero card
  const predColor = PREDICATE_COLORS[result.predicate] || [100, 116, 139];
  doc.setFillColor(...predColor);
  doc.roundedRect(margin, y, 3.5, 27, 2, 2, 'F');

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('NILAI AKHIR EVALUASI', margin + 9, y + 7);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.text(result.totalScore.toFixed(2), margin + 9, y + 19);

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('/ 100.00', margin + 37, y + 19);

  // Vertical divider inside hero card
  doc.setDrawColor(51, 65, 85);
  doc.setLineWidth(0.3);
  doc.line(margin + 66, y + 5, margin + 66, y + 22);

  // Right side: Predicate Badge + Status
  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.text('PREDIKAT KINERJA', margin + 72, y + 7);

  doc.setFillColor(...predColor);
  doc.roundedRect(margin + 72, y + 9.5, 48, 7.5, 3.5, 3.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(result.predicate, margin + 96, y + 14.5, { align: 'center' });

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  const statusSummary = isNeutral
    ? 'Status: Data simulasi belum lengkap'
    : result.isEligible
    ? 'Status: Memenuhi kriteria evaluasi perpanjangan'
    : 'Status: Tidak memenuhi syarat perpanjangan';
  doc.text(statusSummary, margin + 72, y + 22.5);

  // ==========================================
  // 4. SECTION B: VISUALISASI & RINCIAN PENILAIAN
  // ==========================================
  y += 33;
  doc.setFillColor(59, 130, 246); // Blue 500
  doc.roundedRect(margin, y, 1.8, 5, 0.8, 0.8, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('B. VISUALISASI & RINCIAN SKOR PER KRITERIA', margin + 4, y + 4);

  y += 7;
  // Table Header
  doc.setFillColor(30, 41, 59); // Slate 800
  doc.roundedRect(margin, y, contentWidth, 8, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('KRITERIA PENILAIAN', margin + 4, y + 5.2);
  doc.text('BOBOT', margin + 62, y + 5.2, { align: 'center' });
  doc.text('GRAFIK CAPAIAN (0 - 100)', margin + 104, y + 5.2, { align: 'center' });
  doc.text('SKOR', margin + 150, y + 5.2, { align: 'center' });
  doc.text('TERBOBOT', margin + 171, y + 5.2, { align: 'center' });

  const criteria: PdfCriterion[] = [
    {
      name: 'Disiplin & Kehadiran',
      weightLabel: '40%',
      weightValue: 0.4,
      score: result.scoreDiscipline,
      color: result.scoreDiscipline < 50 ? [239, 68, 68] : [245, 158, 11],
    },
    {
      name: 'Capaian Kinerja (SKP)',
      weightLabel: '15%',
      weightValue: 0.15,
      score: result.scoreSKP,
      color: [59, 130, 246],
    },
    {
      name: 'Integritas (LHKASN/LHKPN)',
      weightLabel: '10%',
      weightValue: 0.1,
      score: result.scoreIntegrity,
      color: [239, 68, 68],
    },
    {
      name: 'Formasi Jabatan',
      weightLabel: '10%',
      weightValue: 0.1,
      score: result.scoreJob,
      color: [16, 185, 129],
    },
    {
      name: 'Perilaku Kerja (360°)',
      weightLabel: '15%',
      weightValue: 0.15,
      score: result.scoreBehavior,
      color: [139, 92, 246],
    },
    {
      name: 'Kualifikasi & Kompetensi',
      weightLabel: '10%',
      weightValue: 0.1,
      score: result.scoreQualification,
      color: [99, 102, 241],
    },
  ];

  y += 9;
  const rowHeight = 10.5;
  criteria.forEach((item, idx) => {
    const rowY = y + idx * rowHeight;
    if (idx % 2 === 0) {
      doc.setFillColor(255, 255, 255);
    } else {
      doc.setFillColor(248, 250, 252);
    }
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.rect(margin, rowY, contentWidth, rowHeight, 'FD');

    // Color dot
    doc.setFillColor(...item.color);
    doc.circle(margin + 5, rowY + 5.2, 1.5, 'F');

    // Criterion label
    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(item.name, margin + 9, rowY + 6.1);

    // Weight pill
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin + 56, rowY + 2.6, 12, 5.2, 1.5, 1.5, 'F');
    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(item.weightLabel, margin + 62, rowY + 6.1, { align: 'center' });

    // Visual Progress Bar
    const barX = margin + 74;
    const barY = rowY + 3.2;
    const barW = 60;
    const barH = 4;
    doc.setFillColor(226, 232, 240);
    doc.roundedRect(barX, barY, barW, barH, 2, 2, 'F');

    const clampedScore = Math.max(0, Math.min(100, item.score));
    const fillW = (clampedScore / 100) * barW;
    if (fillW > 0) {
      doc.setFillColor(...item.color);
      doc.roundedRect(barX, barY, Math.max(fillW, 2.5), barH, 2, 2, 'F');
    }

    // Score value
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(item.score.toFixed(1), margin + 150, rowY + 6.2, { align: 'center' });

    // Weighted contribution
    const weighted = item.score * item.weightValue;
    doc.setTextColor(...item.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(weighted.toFixed(2), margin + 171, rowY + 6.2, { align: 'center' });
  });

  // ==========================================
  // 5. SECTION C: SIMPULAN REKOMENDASI
  // ==========================================
  y += criteria.length * rowHeight + 8;
  doc.setFillColor(16, 185, 129);
  doc.roundedRect(margin, y, 1.8, 5, 0.8, 0.8, 'F');
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('C. SIMPULAN & REKOMENDASI EVALUASI', margin + 4, y + 4);

  y += 7;
  const recTextLines = doc.splitTextToSize(result.recommendation, contentWidth - 16);
  const recBoxH = Math.max(20, 10 + recTextLines.length * 4.8);

  if (isNeutral) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
  } else if (result.isEligible) {
    doc.setFillColor(236, 253, 245); // Emerald 50
    doc.setDrawColor(167, 243, 208); // Emerald 200
  } else {
    doc.setFillColor(254, 242, 242); // Red 50
    doc.setDrawColor(254, 202, 202); // Red 200
  }
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, recBoxH, 3, 3, 'FD');

  // Left accent bar inside recommendation box
  if (isNeutral) {
    doc.setFillColor(100, 116, 139);
  } else if (result.isEligible) {
    doc.setFillColor(16, 185, 129);
  } else {
    doc.setFillColor(220, 38, 38);
  }
  doc.roundedRect(margin, y, 3, recBoxH, 1.5, 1.5, 'F');

  doc.setTextColor(
    isNeutral ? 71 : result.isEligible ? 6 : 127,
    isNeutral ? 85 : result.isEligible ? 95 : 29,
    isNeutral ? 105 : result.isEligible ? 70 : 29
  );
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(recTextLines, margin + 8, y + 7.5, { lineHeightFactor: 1.35 });

  // ==========================================
  // 6. SIGNATURE & FOOTER
  // ==========================================
  const sigY = Math.max(y + recBoxH + 10, 252);
  const dateText = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Tuban, ${dateText}`, margin + contentWidth - 4, sigY, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('Petugas Verifikator', margin + contentWidth - 4, sigY + 5, {
    align: 'right',
  });

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(margin + contentWidth - 54, sigY + 21, margin + contentWidth - 4, sigY + 21);

  // Page Footer
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin, 286, pageWidth - margin, 286);

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text(
    'Simulasi Evaluasi Kinerja PPPK Kabupaten Tuban  |  Dev by Metropoliz00 | Kabupaten Tuban',
    pageWidth / 2,
    291,
    { align: 'center' }
  );

  const safeName = (formData.nama || 'Tanpa_Nama').trim().replace(/\s+/g, '_');
  doc.save(`Evaluasi_PPPK_${safeName}.pdf`);
};
