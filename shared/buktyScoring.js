// BUKTY (Bantuan UKT Yatim) - Shared Domain Logic, Scoring Engine & Sanitization Helpers
// Single source of truth imported by both frontend (src/) and backend Cloudflare Pages Functions (functions/).

export const ADMIN_PASSING_SCORE = 75;

// 13 Target Provinces of BUKTY Program
export const TARGET_PROVINCES = [
  'Jawa Timur',
  'Jawa Barat',
  'DI Yogyakarta',
  'Sumatera Barat',
  'Sumatera Utara',
  'DKI Jakarta',
  'Banten',
  'Sumatera Selatan',
  'Sulawesi Selatan',
  'Riau',
  'Lampung',
  'Jawa Tengah',
  'Aceh',
];

export const AGAMA_LIST = [
  'Islam',
  'Kristen Protestan',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
];

export const STATUS_YATIM_LIST = [
  'Yatim Piatu',
  'Yatim',
  'Orang Tua Lengkap',
];

export const CAMPUS_STOP_WORDS = new Set([
  'universitas',
  'institut',
  'politeknik',
  'negeri',
  'islam',
  'agama',
  'uin',
  'iain',
  'stain',
  'dan',
  'di',
]);

export function formatRupiah(value) {
  if (!value && value !== 0) return '';
  const cleanNumber = value.toString().replace(/\D/g, '');
  if (!cleanNumber) return '';
  return cleanNumber.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parseRupiah(val) {
  if (!val && val !== 0) return 0;
  return parseFloat(val.toString().replace(/[^0-9]/g, '')) || 0;
}

export function isTargetProvince(provinsi) {
  if (!provinsi) return false;
  const normalized = String(provinsi).trim().toLowerCase();
  return TARGET_PROVINCES.some((p) => {
    const target = p.toLowerCase();
    return (
      normalized === target ||
      (target === 'di yogyakarta' && normalized === 'yogyakarta') ||
      (target === 'aceh' && normalized === 'nanggroe aceh darussalam')
    );
  });
}

export function toWibIso(value, fallbackIso = '2026-11-25T23:59:59+07:00', seconds = '59') {
  const raw = String(value || '').trim();
  if (!raw) return fallbackIso;
  if (/([+-]\d{2}:\d{2}|Z)$/i.test(raw)) return raw;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return `${raw}:${seconds}+07:00`;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) return `${raw}+07:00`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return `${raw}T23:59:59+07:00`;
  return fallbackIso;
}

// Check BUKTY auto-screening criteria
export function checkBuktyEligibility(r) {
  const flags = [];
  const religion = (r?.agama || '').trim().toLowerCase();
  if (religion !== 'islam') flags.push('Agama bukan Islam');

  if (!isTargetProvince(r?.provinsi)) flags.push('Di luar 13 provinsi program');

  const jenisPt = (r?.jenis_pt || 'PTN').trim().toUpperCase();
  if (jenisPt !== 'PTN') flags.push('Bukan Perguruan Tinggi Negeri (PTN)');

  const isMaba = (r?.status_mahasiswa || '') === 'Mahasiswa Baru';
  const ipkVal = parseFloat(String(r?.ipk || '').replace(',', '.')) || 0;
  if (!isMaba && ipkVal < 3.0) flags.push('IPK di bawah 3.00');

  const otherSch = (r?.sedang_beasiswa_lain || '').trim().toLowerCase();
  if (otherSch === 'ya' || otherSch === 'pernah') {
    flags.push('Sedang menerima beasiswa lain');
  }

  return {
    isQualified: flags.length === 0,
    flags,
  };
}

// BUKTY Priority Scoring Formula (0 - 100):
// 35% Status Yatim + 45% Rasio Beban UKT/Penghasilan + 20% Tanggungan Keluarga
export function calculateBuktyScores(r) {
  const ukt = parseRupiah(r?.nominal_ukt);
  const income = parseRupiah(r?.penghasilan_ortu);
  const adjustedIncome = income === 0 ? 100000 : income;
  const ratio = ukt / adjustedIncome;

  // A. Rasio Beban UKT (45%)
  const score_ratio = Math.min(ratio * 100, 100);

  // B. Status Yatim Priority (35%)
  const yatimRaw = (r?.status_yatim || '').trim().toLowerCase();
  const kondisiRaw = (r?.kondisi_khusus || '').trim().toLowerCase();
  let score_yatim = 30;
  if (yatimRaw === 'yatim piatu') score_yatim = 100;
  else if (yatimRaw === 'yatim') score_yatim = 90;
  else if (!yatimRaw && kondisiRaw.includes('meninggal')) score_yatim = 90;

  // C. Tanggungan Keluarga (20%)
  const tanggungan = parseInt(r?.jumlah_tanggungan, 10) || 0;
  let score_tanggungan = 30;
  if (tanggungan >= 5) score_tanggungan = 100;
  else if (tanggungan === 4) score_tanggungan = 85;
  else if (tanggungan === 3) score_tanggungan = 70;
  else if (tanggungan === 2) score_tanggungan = 50;

  const score_total = score_yatim * 0.35 + score_ratio * 0.45 + score_tanggungan * 0.2;

  return {
    score_yatim,
    score_ratio: parseFloat(score_ratio.toFixed(2)),
    score_tanggungan,
    score_total: parseFloat(score_total.toFixed(2)),
    raw_ratio: ratio,
    raw_ukt: ukt,
    raw_tanggungan: tanggungan,
  };
}

// Stage 1 Administrative Screening Evaluator (MS/TMS + Registration Score >= 75)
export function evaluateAdminScreening(r, passingScore = ADMIN_PASSING_SCORE) {
  const eligibility = checkBuktyEligibility(r);
  const scores = calculateBuktyScores(r);
  const isBelowPassingScore = scores.score_total < passingScore;
  const reasons = [...eligibility.flags];

  if (isBelowPassingScore) {
    reasons.push(`Skor pendaftaran ${scores.score_total} < ${passingScore}`);
  }

  const isRecommendedPass = eligibility.isQualified && !isBelowPassingScore;

  return {
    eligibility,
    scores,
    passingScore,
    isBelowPassingScore,
    isRecommendedPass,
    recommendation: isRecommendedPass ? 'SARAN_LOLOS' : 'SARAN_GUGUR',
    recommendationLabel: isRecommendedPass ? 'Disarankan Lolos' : 'Disarankan Gugur',
    reasons,
  };
}

export function normalizeText(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactText(val) {
  return String(val || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function pipelinePriority(r) {
  let p = 0;
  if ((r?.interview_batch || '').trim()) p += 4;
  if (['Diterima', 'Lolos Administrasi', 'Cadangan'].includes(r?.status_seleksi)) p += 2;
  return p;
}

export function pickBestByPipeline(list) {
  if (!list || list.length === 0) return null;
  return [...list].sort((a, b) => {
    const diff = pipelinePriority(b) - pipelinePriority(a);
    if (diff !== 0) return diff;
    return (a.id || 0) - (b.id || 0);
  })[0];
}

function isNameMatch(regNama, targetName, targetCompact) {
  if (!targetName && !targetCompact) return false;
  if (normalizeText(regNama) === targetName) return true;
  if (targetCompact && compactText(regNama) === targetCompact) return true;
  return false;
}

export function matchCandidateByNameAndCampus(entry, regs, usedIds = new Set()) {
  const targetName = normalizeText(entry?.nama);
  const targetCompact = compactText(entry?.nama);
  const targetCampus = normalizeText(entry?.perguruan_tinggi);
  const available = (regs || []).filter((r) => !usedIds.has(r.id));

  // Tier 1: Exact normalized name + exact normalized campus
  const tier1Matches = available.filter(
    (r) =>
      isNameMatch(r.nama, targetName, targetCompact) &&
      normalizeText(r.perguruan_tinggi) === targetCampus
  );
  let found = pickBestByPipeline(tier1Matches);

  // Tier 2: Exact normalized name + substring campus match
  if (!found && targetCampus) {
    const tier2Matches = available.filter((r) => {
      if (!isNameMatch(r.nama, targetName, targetCompact)) return false;
      const candCampus = normalizeText(r.perguruan_tinggi);
      return (
        candCampus &&
        (candCampus.includes(targetCampus) || targetCampus.includes(candCampus))
      );
    });
    found = pickBestByPipeline(tier2Matches);
  }

  // Tier 3: Name match with disambiguation if multiple candidates share the same name
  if (!found) {
    const nameMatches = available.filter((r) =>
      isNameMatch(r.nama, targetName, targetCompact)
    );
    if (nameMatches.length === 1) {
      found = nameMatches[0];
    } else if (nameMatches.length > 1 && targetCampus) {
      const allTokens = targetCampus.split(' ').filter((w) => w.length > 2);
      const distinctiveTokens = allTokens.filter((w) => !CAMPUS_STOP_WORDS.has(w));
      let best = null;
      let bestDistinctive = -1;
      let bestTotal = -1;
      let bestPriority = -1;

      for (const cand of nameMatches) {
        const candCampus = normalizeText(cand.perguruan_tinggi);
        const candTokens = new Set(candCampus.split(' ').filter((w) => w.length > 2));
        const distinctiveOverlap = distinctiveTokens.filter(
          (t) => candCampus.includes(t) || candTokens.has(t)
        ).length;
        const totalOverlap = allTokens.filter(
          (t) => candCampus.includes(t) || candTokens.has(t)
        ).length;
        const prio = pipelinePriority(cand);

        if (
          distinctiveOverlap > bestDistinctive ||
          (distinctiveOverlap === bestDistinctive && totalOverlap > bestTotal) ||
          (distinctiveOverlap === bestDistinctive &&
            totalOverlap === bestTotal &&
            prio > bestPriority) ||
          (distinctiveOverlap === bestDistinctive &&
            totalOverlap === bestTotal &&
            prio === bestPriority &&
            best &&
            (cand.id || 0) < (best.id || 0))
        ) {
          best = cand;
          bestDistinctive = distinctiveOverlap;
          bestTotal = totalOverlap;
          bestPriority = prio;
        }
      }

      if (
        best &&
        (bestDistinctive > 0 || (distinctiveTokens.length === 0 && bestTotal > 0))
      ) {
        found = best;
      }
    }
  }

  return found || null;
}

export function sanitizeExternalUrl(url, { allowRelativeFiles = false } = {}) {
  const trimmed = String(url || '').trim();
  if (!trimmed || trimmed === '#') return '';

  if (
    allowRelativeFiles &&
    /^\/api\/files\/[a-zA-Z0-9._%-]+$/.test(trimmed) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return trimmed;
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return trimmed;
    }
  } catch {
    return '';
  }

  return '';
}

export function neutralizeFormula(val) {
  const str = String(val ?? '');
  if (!str) return '';
  const trimmed = str.trimStart();
  if (/^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmed)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(val) {
  const cleaned = String(val ?? '')
    .replace(/\r\n|\r|\n/g, ' ')
    .replace(/\t+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const safe = neutralizeFormula(cleaned);
  return `"${safe.replace(/"/g, '""')}"`;
}
