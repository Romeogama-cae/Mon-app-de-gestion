import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PaletteKey } from '../components/ThemeControls';
import { Activity, AppState } from '../types';
import { AuthProfile, getInitials, isValidAvatarDataUrl } from './auth';
import { DAILY_EXPENSE_TARGET, getExpenseStatusMeta } from './expenseStatus';
import { flattenTransactions, formatDisplayDate } from './storage';

type RGB = [number, number, number];

interface PdfTheme {
  primary: string;
  strong: string;
  mid: string;
  soft: string;
  line: string;
  heroFrom: string;
  heroTo: string;
  barRev: string;
  barDep: string;
  ink: string;
  mute: string;
  pieColors: string[];
}

const PDF_THEMES: Record<PaletteKey, PdfTheme> = {
  emerald: {
    primary: '#145a3d',
    strong: '#0d3d29',
    mid: '#23885d',
    soft: '#e6f4ed',
    line: '#d6e3dc',
    heroFrom: '#0e4a31',
    heroTo: '#23845a',
    barRev: '#2c9c6b',
    barDep: '#104931',
    ink: '#101714',
    mute: '#5b6962',
    pieColors: ['#145a3d', '#2c9c6b', '#0d8a7a', '#63b88f', '#3b82f6', '#d97706', '#7c3aed', '#64748b'],
  },
  blue: {
    primary: '#1d4ed8',
    strong: '#1e3a8a',
    mid: '#3b82f6',
    soft: '#e5edfe',
    line: '#d4def0',
    heroFrom: '#173791',
    heroTo: '#2c68e8',
    barRev: '#3b82f6',
    barDep: '#1e3a8a',
    ink: '#0f172a',
    mute: '#526079',
    pieColors: ['#1d4ed8', '#3b82f6', '#0ea5e9', '#1e3a8a', '#6366f1', '#14b8a6', '#f59e0b', '#64748b'],
  },
  cyan: {
    primary: '#0e6f87',
    strong: '#084a5c',
    mid: '#1096b5',
    soft: '#dff2f7',
    line: '#cde1e8',
    heroFrom: '#094f63',
    heroTo: '#1188a8',
    barRev: '#22b2d4',
    barDep: '#0b5163',
    ink: '#0d2129',
    mute: '#4a6670',
    pieColors: ['#0e6f87', '#22b2d4', '#0d9488', '#084a5c', '#3b82f6', '#67c8de', '#d97706', '#64748b'],
  },
  ocean: {
    primary: '#332ea3',
    strong: '#1e1a6b',
    mid: '#4f49cc',
    soft: '#e9e8fa',
    line: '#d5d4e8',
    heroFrom: '#1d1870',
    heroTo: '#4941c4',
    barRev: '#635ee0',
    barDep: '#231e75',
    ink: '#141438',
    mute: '#545475',
    pieColors: ['#332ea3', '#635ee0', '#8b5cf6', '#1e1a6b', '#3b82f6', '#ec4899', '#14b8a6', '#64748b'],
  },
  red: {
    primary: '#a61c28',
    strong: '#6e1019',
    mid: '#cf2f3d',
    soft: '#fbe6e8',
    line: '#e8d4d6',
    heroFrom: '#75111b',
    heroTo: '#c42b3a',
    barRev: '#e04f5c',
    barDep: '#75141e',
    ink: '#261012',
    mute: '#705154',
    pieColors: ['#a61c28', '#e04f5c', '#f97316', '#6e1019', '#db2777', '#eab308', '#8b5cf6', '#64748b'],
  },
  coral: {
    primary: '#b83b28',
    strong: '#7d2518',
    mid: '#dc5742',
    soft: '#fceae6',
    line: '#e8d6d2',
    heroFrom: '#872618',
    heroTo: '#d1523c',
    barRev: '#eb6d57',
    barDep: '#87281a',
    ink: '#261511',
    mute: '#705650',
    pieColors: ['#b83b28', '#eb6d57', '#f59e0b', '#7d2518', '#ec4899', '#14b8a6', '#6366f1', '#64748b'],
  },
  yellow: {
    primary: '#8c6200',
    strong: '#5e4100',
    mid: '#c48f04',
    soft: '#fbf2d4',
    line: '#e4dbb9',
    heroFrom: '#664600',
    heroTo: '#a87804',
    barRev: '#d9a411',
    barDep: '#7a5500',
    ink: '#221d0c',
    mute: '#665c3f',
    pieColors: ['#8c6200', '#e5a800', '#d97706', '#5e4100', '#65a30d', '#f59e0b', '#0d9488', '#64748b'],
  },
  orange: {
    primary: '#b84d06',
    strong: '#7d3303',
    mid: '#df6c12',
    soft: '#fdecd9',
    line: '#e6d5c5',
    heroFrom: '#873703',
    heroTo: '#cf610d',
    barRev: '#f08424',
    barDep: '#873905',
    ink: '#24170c',
    mute: '#6c5745',
    pieColors: ['#b84d06', '#f08424', '#eab308', '#7d3303', '#dc2626', '#0d9488', '#6366f1', '#64748b'],
  },
  berry: {
    primary: '#6c1f51',
    strong: '#4a1236',
    mid: '#993575',
    soft: '#f5e5ef',
    line: '#e3d5df',
    heroFrom: '#4e143a',
    heroTo: '#943070',
    barRev: '#c0569a',
    barDep: '#5a1742',
    ink: '#22121f',
    mute: '#685364',
    pieColors: ['#6c1f51', '#c0569a', '#ec4899', '#4a1236', '#8b5cf6', '#f97316', '#0ea5e9', '#64748b'],
  },
  slate: {
    primary: '#1f2937',
    strong: '#111827',
    mid: '#4b5563',
    soft: '#eceef2',
    line: '#d8dce3',
    heroFrom: '#111827',
    heroTo: '#374151',
    barRev: '#64748b',
    barDep: '#111827',
    ink: '#141418',
    mute: '#5b5d68',
    pieColors: ['#1f2937', '#64748b', '#94a3b8', '#334155', '#0ea5e9', '#10b981', '#d97706', '#8b5cf6'],
  },
};

export interface DayPdfOptions {
  profile?: Pick<AuthProfile, 'displayName' | 'avatarDataUrl'>;
  palette?: PaletteKey;
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function pdfNumber(value: number): string {
  return Math.round(value)
    .toLocaleString('fr-FR')
    .replace(/[\u00A0\u202F]/g, ' ');
}

function pdfFC(value: number): string {
  return `${pdfNumber(value)} FC`;
}

function formatPct(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} %` : `${String(rounded).replace('.', ',')} %`;
}

function statusRgb(level: 'good' | 'normal' | 'high'): {
  bg: RGB;
  border: RGB;
  text: RGB;
} {
  if (level === 'good') {
    return {
      bg: [220, 252, 231],
      border: [34, 197, 94],
      text: [20, 83, 45],
    };
  }
  if (level === 'normal') {
    return {
      bg: [254, 249, 195],
      border: [234, 179, 8],
      text: [113, 63, 18],
    };
  }
  return {
    bg: [254, 226, 226],
    border: [239, 68, 68],
    text: [127, 29, 29],
  };
}

function getLastAutoTableY(doc: jsPDF, fallback: number): number {
  const maybe = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable;
  return typeof maybe?.finalY === 'number' ? maybe.finalY : fallback;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function renderGradientBannerDataUrl(
  widthPx: number,
  heightPx: number,
  fromHex: string,
  toHex: string
): string {
  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, widthPx, heightPx);
  grad.addColorStop(0, fromHex);
  grad.addColorStop(1, toHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, widthPx, heightPx);

  // Subtle geometric accent highlights
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(widthPx * 0.92, heightPx * 0.12, heightPx * 0.72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.beginPath();
  ctx.arc(widthPx * 0.08, heightPx * 1.15, heightPx * 0.65, 0, Math.PI * 2);
  ctx.fill();

  return canvas.toDataURL('image/png');
}

/**
 * Renders a circular cropped avatar (no border ring) or a clean translucent monogram.
 */
async function renderCircularAvatarDataUrl(
  displayName: string,
  avatarDataUrl?: string
): Promise<string> {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  let drawnPhoto = false;
  if (isValidAvatarDataUrl(avatarDataUrl)) {
    const img = await loadImage(avatarDataUrl);
    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const side = Math.min(iw, ih);
      const sx = (iw - side) / 2;
      const sy = (ih - side) / 2;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      drawnPhoto = true;
    }
  }

  if (!drawnPhoto) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 98px Helvetica, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(getInitials(displayName), size / 2, size / 2 + 4);
  }

  ctx.restore();
  return canvas.toDataURL('image/png');
}

interface ChartSlice {
  label: string;
  value: number;
  color: string;
}

/**
 * Renders a crisp high-DPI circular donut/pie chart to PNG for embedding in jsPDF.
 */
function renderDonutChartDataUrl(
  slices: ChartSlice[],
  centerTop: string,
  centerBottom: string,
  theme: PdfTheme,
  options?: { showPercentOnSlices?: boolean; emptyColor?: string }
): string {
  const size = 460;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.44;
  const innerR = size * 0.255;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.clearRect(0, 0, size, size);

  const positive = slices.filter((s) => s.value > 0);
  const total = positive.reduce((acc, s) => acc + s.value, 0);

  if (total <= 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2, true);
    ctx.fillStyle = options?.emptyColor || '#e2e8f0';
    ctx.fill();
  } else {
    let startAngle = -Math.PI / 2;
    const isSingle = positive.length === 1;

    for (const s of positive) {
      const sliceAngle = (s.value / total) * Math.PI * 2;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
      ctx.closePath();
      ctx.fillStyle = s.color;
      ctx.fill();

      if (!isSingle) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Draw % label directly inside slice when wide enough
      if (options?.showPercentOnSlices && s.value / total >= 0.08) {
        const midAngle = startAngle + sliceAngle / 2;
        const labelR = (outerR + innerR) / 2;
        const lx = cx + Math.cos(midAngle) * labelR;
        const ly = cy + Math.sin(midAngle) * labelR;
        const pct = Math.round((s.value / total) * 100);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px Helvetica, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${pct}%`, lx, ly);
      }

      startAngle = endAngle;
    }
  }

  // White inner disk
  ctx.beginPath();
  ctx.arc(cx, cy, innerR - 1, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Center value & label
  ctx.fillStyle = theme.ink;
  ctx.font = centerTop.length > 9 ? 'bold 40px Helvetica, Arial, sans-serif' : 'bold 54px Helvetica, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(centerTop, cx, cy - 12);

  ctx.fillStyle = theme.mute;
  ctx.font = '600 22px Helvetica, Arial, sans-serif';
  ctx.fillText(centerBottom, cx, cy + 28);

  return canvas.toDataURL('image/png');
}

/**
 * Draws a crisp vector checkbox centered inside a jsPDF table cell.
 */
function drawCheckbox(
  doc: jsPDF,
  cx: number,
  cy: number,
  state: 'checked' | 'partial' | 'unchecked',
  checkedRgb: RGB
) {
  const size = 4.2;
  const x = cx - size / 2;
  const y = cy - size / 2;

  if (state === 'checked') {
    doc.setFillColor(...checkedRgb);
    doc.setDrawColor(...checkedRgb);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, size, size, 0.7, 0.7, 'FD');

    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.55);
    doc.line(x + 0.9, y + 2.2, x + 1.8, y + 3.1);
    doc.line(x + 1.8, y + 3.1, x + 3.4, y + 1.15);
  } else if (state === 'partial') {
    doc.setFillColor(244, 246, 245);
    doc.setDrawColor(...checkedRgb);
    doc.setLineWidth(0.4);
    doc.roundedRect(x, y, size, size, 0.7, 0.7, 'FD');

    doc.setDrawColor(...checkedRgb);
    doc.setLineWidth(0.6);
    doc.line(x + 0.95, cy, x + size - 0.95, cy);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(168, 176, 172);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, size, size, 0.7, 0.7, 'FD');
  }
}

function drawSectionHeading(doc: jsPDF, y: number, margin: number, title: string, theme: PdfTheme) {
  const primaryRgb = hexToRgb(theme.primary);
  const inkRgb = hexToRgb(theme.ink);
  doc.setFillColor(...primaryRgb);
  doc.roundedRect(margin, y - 4, 2.2, 5.4, 0.8, 0.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...inkRgb);
  doc.text(title, margin + 4.5, y);
}

function drawContinuationHeader(doc: jsPDF, date: string, userName: string, theme: PdfTheme) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const primaryRgb = hexToRgb(theme.primary);
  const muteRgb = hexToRgb(theme.mute);
  const lineRgb = hexToRgb(theme.line);

  doc.setFillColor(...primaryRgb);
  doc.rect(0, 0, pageWidth, 3.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...primaryRgb);
  doc.text('Résumé de la journée', margin, 11.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muteRgb);
  doc.text(`${userName} · ${formatDisplayDate(date)}`, pageWidth - margin, 11.5, { align: 'right' });

  doc.setDrawColor(...lineRgb);
  doc.setLineWidth(0.3);
  doc.line(margin, 14, pageWidth - margin, 14);
}

export async function downloadDaySummaryPdf(
  state: AppState,
  date: string,
  options?: DayPdfOptions
): Promise<void> {
  const paletteKey: PaletteKey = options?.palette || 'emerald';
  const theme = PDF_THEMES[paletteKey] || PDF_THEMES.emerald;
  const primaryRgb = hexToRgb(theme.primary);
  const strongRgb = hexToRgb(theme.strong);
  const midRgb = hexToRgb(theme.mid);
  const softRgb = hexToRgb(theme.soft);
  const lineRgb = hexToRgb(theme.line);
  const inkRgb = hexToRgb(theme.ink);
  const muteRgb = hexToRgb(theme.mute);

  const userName = options?.profile?.displayName?.trim() || 'Mon espace';
  const avatarSrc = options?.profile?.avatarDataUrl;

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const monthKey = date.slice(0, 7);
  const activities: Activity[] = (state.days[monthKey]?.[date] || [])
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time));

  const all = flattenTransactions(state);
  const deps = all.filter((x) => x.t === 'dep');
  const dayExpenses = deps
    .filter((x) => x.d === date)
    .sort((a, b) => a.id.localeCompare(b.id));
  const dayTotal = dayExpenses.reduce((sum, x) => sum + x.a, 0);
  const meta = getExpenseStatusMeta(dayTotal);
  const expStatusRgb = statusRgb(meta.level);

  // Build grouped activities (no duplicates)
  const taskMap = new Map<
    string,
    {
      name: string;
      times: string[];
      domains: string[];
      total: number;
      done: number;
      onTime: number;
    }
  >();
  for (const a of activities) {
    const key = a.name.trim().toLowerCase();
    const existing = taskMap.get(key);
    const isDoneOnly = a.done && !a.onTime;
    if (existing) {
      existing.times.push(a.time);
      if (!existing.domains.includes(a.cat)) existing.domains.push(a.cat);
      existing.total += 1;
      if (isDoneOnly) existing.done += 1;
      if (a.onTime) existing.onTime += 1;
    } else {
      taskMap.set(key, {
        name: a.name.trim(),
        times: [a.time],
        domains: [a.cat],
        total: 1,
        done: isDoneOnly ? 1 : 0,
        onTime: a.onTime ? 1 : 0,
      });
    }
  }
  const groupedTasks = Array.from(taskMap.values());

  const totalTasks = activities.length;
  const doneOnlyCount = activities.filter((a) => a.done && !a.onTime).length;
  const onTimeCount = activities.filter((a) => a.onTime).length;
  const completedCount = doneOnlyCount + onTimeCount;
  const remainingCount = activities.filter((a) => !a.done && !a.onTime).length;
  const pctDone = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

  // Build grouped expenses (no duplicates)
  const groupedMap = new Map<
    string,
    { category: string; count: number; total: number; notes: string[] }
  >();
  for (const tx of dayExpenses) {
    const existing = groupedMap.get(tx.c);
    const cleanNote = (tx.n || '').trim();
    if (existing) {
      existing.count += 1;
      existing.total += tx.a;
      if (cleanNote && !existing.notes.includes(cleanNote)) {
        existing.notes.push(cleanNote);
      }
    } else {
      groupedMap.set(tx.c, {
        category: tx.c,
        count: 1,
        total: tx.a,
        notes: cleanNote ? [cleanNote] : [],
      });
    }
  }
  const groupedExpenses = Array.from(groupedMap.values()).sort((a, b) => b.total - a.total);

  // Pre-render banner gradient & circular user avatar
  const [bannerImg, avatarImg] = await Promise.all([
    Promise.resolve(renderGradientBannerDataUrl(1400, 310, theme.heroFrom, theme.heroTo)),
    renderCircularAvatarDataUrl(userName, avatarSrc),
  ]);

  // ========== THEMED HEADER BANNER ==========
  const bannerH = 44;
  if (bannerImg) {
    doc.addImage(bannerImg, 'PNG', 0, 0, pageWidth, bannerH);
  } else {
    doc.setFillColor(...primaryRgb);
    doc.rect(0, 0, pageWidth, bannerH, 'F');
  }

  // Top-left: circular user photo (no circular line/border) + user's name
  const avatarSize = 13.5;
  if (avatarImg) {
    doc.addImage(avatarImg, 'PNG', margin, 6.2, avatarSize, avatarSize);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text(userName, margin + avatarSize + 3.5, 11.8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(235, 242, 239);
  doc.text('Mes ressources', margin + avatarSize + 3.5, 16.2);

  // Top-right: generation date
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(235, 242, 239);
  doc.text(
    `Généré le ${formatDisplayDate(new Date().toISOString().slice(0, 10))}`,
    pageWidth - margin,
    12.5,
    { align: 'right' }
  );

  // Subtle hairline inside header separating profile strip and centered title
  const hrFrom = hexToRgb(theme.heroFrom);
  const hrColor: RGB = [
    Math.min(255, Math.round(hrFrom[0] + (255 - hrFrom[0]) * 0.35)),
    Math.min(255, Math.round(hrFrom[1] + (255 - hrFrom[1]) * 0.35)),
    Math.min(255, Math.round(hrFrom[2] + (255 - hrFrom[2]) * 0.35)),
  ];
  doc.setDrawColor(...hrColor);
  doc.setLineWidth(0.25);
  doc.line(margin, 22.8, pageWidth - margin, 22.8);

  // CENTERED DOCUMENT TITLE
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('Résumé de la journée', pageWidth / 2, 31.8, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(242, 247, 244);
  doc.text(formatDisplayDate(date), pageWidth / 2, 38.6, { align: 'center' });

  // ========== KPI SUMMARY STRIP ==========
  const boxY = bannerH + 7;
  const boxH = 21;
  const gap = 4.5;
  const halfW = (contentWidth - gap) / 2;

  // Left card: Tasks progress (themed)
  doc.setFillColor(...softRgb);
  doc.setDrawColor(...lineRgb);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, boxY, halfW, boxH, 3, 3, 'FD');
  doc.setFillColor(...primaryRgb);
  doc.roundedRect(margin, boxY, 2.2, boxH, 1, 1, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...primaryRgb);
  doc.text('PROGRESSION DES TÂCHES', margin + 5.5, boxY + 6.5);
  doc.setFontSize(12);
  doc.setTextColor(...inkRgb);
  doc.text(`${completedCount}/${totalTasks} cochées (${pctDone} %)`, margin + 5.5, boxY + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muteRgb);
  doc.text(`Faites : ${doneOnlyCount} · À l'heure : ${onTimeCount}`, margin + 5.5, boxY + 18);

  // Right card: Daily expenses & colored threshold state (semantic green/yellow/red)
  const rightX = margin + halfW + gap;
  doc.setFillColor(...expStatusRgb.bg);
  doc.setDrawColor(...expStatusRgb.border);
  doc.setLineWidth(0.45);
  doc.roundedRect(rightX, boxY, halfW, boxH, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...expStatusRgb.text);
  doc.text(`DÉPENSES DU JOUR · ${meta.label.toUpperCase()}`, rightX + 5, boxY + 6.5);
  doc.setFontSize(12);
  doc.text(pdfFC(dayTotal), rightX + 5, boxY + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Seuil journalier : ${pdfFC(DAILY_EXPENSE_TARGET)}`, rightX + 5, boxY + 18);

  // ========== SECTION 1: TÂCHES & DIAGRAMME CIRCULAIRE DE PROGRESSION ==========
  let cursorY = boxY + boxH + 11;
  drawSectionHeading(doc, cursorY, margin, '1. Tâches & progression de la journée', theme);

  // Visual progress chart card
  const progCardY = cursorY + 4;
  const progCardH = 44;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...lineRgb);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, progCardY, contentWidth, progCardH, 3, 3, 'FD');

  const taskChartSlices: ChartSlice[] = [
    { label: "À l'heure", value: onTimeCount, color: theme.primary },
    { label: 'Faites', value: doneOnlyCount, color: theme.barRev },
    { label: 'Restantes', value: remainingCount, color: theme.soft },
  ];
  const taskChartImg = renderDonutChartDataUrl(
    taskChartSlices,
    `${pctDone}%`,
    'cochées',
    theme,
    { emptyColor: theme.soft }
  );
  if (taskChartImg) {
    doc.addImage(taskChartImg, 'PNG', margin + 5, progCardY + 3, 38, 38);
  }

  // Legend beside progress donut
  const legendX = margin + 49;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...inkRgb);
  doc.text('Répartition des tâches', legendX, progCardY + 10);

  const legendItems = [
    {
      label: "À l'heure",
      count: onTimeCount,
      pct: totalTasks > 0 ? (onTimeCount / totalTasks) * 100 : 0,
      color: theme.primary,
    },
    {
      label: 'Faites',
      count: doneOnlyCount,
      pct: totalTasks > 0 ? (doneOnlyCount / totalTasks) * 100 : 0,
      color: theme.barRev,
    },
    {
      label: 'Restantes à faire',
      count: remainingCount,
      pct: totalTasks > 0 ? (remainingCount / totalTasks) * 100 : 0,
      color: theme.soft,
      border: true,
    },
  ];

  let ly = progCardY + 18;
  for (const item of legendItems) {
    const swRgb = hexToRgb(item.color);
    doc.setFillColor(...swRgb);
    if (item.border) {
      doc.setDrawColor(...lineRgb);
      doc.setLineWidth(0.3);
      doc.roundedRect(legendX, ly - 3, 3.6, 3.6, 0.8, 0.8, 'FD');
    } else {
      doc.roundedRect(legendX, ly - 3, 3.6, 3.6, 0.8, 0.8, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...inkRgb);
    doc.text(item.label, legendX + 5.5, ly - 0.1);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...muteRgb);
    doc.text(
      `${item.count}  (${formatPct(item.pct)})`,
      pageWidth - margin - 6,
      ly - 0.1,
      { align: 'right' }
    );
    ly += 7;
  }

  // Horizontal theme progress bar inside card footer
  const barX = legendX;
  const barW = pageWidth - margin - 6 - legendX;
  const barY = progCardY + 37.5;
  doc.setFillColor(...softRgb);
  doc.roundedRect(barX, barY, barW, 2.6, 1.3, 1.3, 'F');
  if (pctDone > 0) {
    doc.setFillColor(...primaryRgb);
    doc.roundedRect(barX, barY, Math.max(2.6, (barW * pctDone) / 100), 2.6, 1.3, 1.3, 'F');
  }

  cursorY = progCardY + progCardH + 5;

  if (activities.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...muteRgb);
    doc.text('Aucune activité planifiée pour ce jour.', margin, cursorY + 4);
    cursorY += 12;
  } else {
    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, top: 20, bottom: 16 },
      head: [['Heure(s)', 'Activité', 'Domaine', 'Fait', "À l'heure"]],
      body: groupedTasks.map((t) => [
        t.times.join(', '),
        t.total > 1 ? `${t.name} (×${t.total})` : t.name,
        t.domains.join(', '),
        t.total > 1 ? `${t.done}/${t.total}` : '',
        t.total > 1 ? `${t.onTime}/${t.total}` : '',
      ]),
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 3,
        textColor: inkRgb,
        lineColor: lineRgb,
        lineWidth: 0.15,
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [250, 251, 250],
      },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        0: { cellWidth: 28 },
        2: { cellWidth: 24 },
        3: { cellWidth: 22, halign: 'center' },
        4: { cellWidth: 24, halign: 'center' },
      },
      didDrawCell(hookData) {
        if (hookData.section !== 'body') return;
        const rowTask = groupedTasks[hookData.row.index];
        if (!rowTask) return;

        if (hookData.column.index === 3) {
          const checkState =
            rowTask.done === rowTask.total
              ? 'checked'
              : rowTask.done > 0
                ? 'partial'
                : 'unchecked';
          const offsetX =
            rowTask.total > 1
              ? hookData.cell.x + 4.5
              : hookData.cell.x + hookData.cell.width / 2;
          const cy = hookData.cell.y + hookData.cell.height / 2;
          drawCheckbox(doc, offsetX, cy, checkState, primaryRgb);
        }

        if (hookData.column.index === 4) {
          const checkState =
            rowTask.onTime === rowTask.total
              ? 'checked'
              : rowTask.onTime > 0
                ? 'partial'
                : 'unchecked';
          const offsetX =
            rowTask.total > 1
              ? hookData.cell.x + 4.5
              : hookData.cell.x + hookData.cell.width / 2;
          const cy = hookData.cell.y + hookData.cell.height / 2;
          drawCheckbox(doc, offsetX, cy, checkState, midRgb);
        }
      },
      didParseCell(hookData) {
        if (hookData.section !== 'body') return;
        const rowTask = groupedTasks[hookData.row.index];
        if (!rowTask) return;
        if ((hookData.column.index === 3 || hookData.column.index === 4) && rowTask.total > 1) {
          hookData.cell.styles.halign = 'right';
        }
      },
      didDrawPage(hookData) {
        if (hookData.pageNumber > 1) {
          drawContinuationHeader(doc, date, userName, theme);
        }
      },
    });
    cursorY = getLastAutoTableY(doc, cursorY + 20) + 11;
  }

  // ========== SECTION 2: DÉPENSES & DIAGRAMME CIRCULAIRE DES POURCENTAGES ==========
  const neededForExp = groupedExpenses.length > 0 ? 78 : 30;
  if (cursorY + neededForExp > pageHeight - 18) {
    doc.addPage();
    drawContinuationHeader(doc, date, userName, theme);
    cursorY = 24;
  }

  drawSectionHeading(doc, cursorY, margin, '2. Dépenses du jour & répartition (%)', theme);

  if (groupedExpenses.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...muteRgb);
    doc.text('Aucune dépense enregistrée pour ce jour.', margin, cursorY + 8);
    cursorY += 16;
  } else {
    // Visual expense pie chart card
    const maxLegendRows = Math.min(groupedExpenses.length, 6);
    const pieCardH = Math.max(46, 16 + maxLegendRows * 6.3);
    const pieCardY = cursorY + 4;

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...lineRgb);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, pieCardY, contentWidth, pieCardH, 3, 3, 'FD');

    const pieSlices: ChartSlice[] = groupedExpenses.map((g, idx) => ({
      label: g.category,
      value: g.total,
      color: theme.pieColors[idx % theme.pieColors.length],
    }));

    const expChartImg = renderDonutChartDataUrl(
      pieSlices,
      pdfNumber(dayTotal),
      'FC dépensés',
      theme,
      { showPercentOnSlices: true, emptyColor: theme.soft }
    );
    if (expChartImg) {
      const chartSize = 40;
      const chartY = pieCardY + (pieCardH - chartSize) / 2;
      doc.addImage(expChartImg, 'PNG', margin + 5, chartY, chartSize, chartSize);
    }

    // Legend with exact percentages & FC amounts
    const eLegendX = margin + 50;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...inkRgb);
    doc.text('Pourcentages par catégorie', eLegendX, pieCardY + 9.5);

    const shown = groupedExpenses.slice(0, 6);
    let ely = pieCardY + 16.5;
    shown.forEach((g, idx) => {
      const pct = dayTotal > 0 ? (g.total / dayTotal) * 100 : 0;
      const swRgb = hexToRgb(theme.pieColors[idx % theme.pieColors.length]);
      doc.setFillColor(...swRgb);
      doc.roundedRect(eLegendX, ely - 2.9, 3.4, 3.4, 0.7, 0.7, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.7);
      doc.setTextColor(...inkRgb);
      const labelText = g.count > 1 ? `${g.category} (×${g.count})` : g.category;
      doc.text(labelText.slice(0, 26), eLegendX + 5.2, ely - 0.1);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...muteRgb);
      doc.text(pdfFC(g.total), pageWidth - margin - 23, ely - 0.1, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...primaryRgb);
      doc.text(formatPct(pct), pageWidth - margin - 6, ely - 0.1, { align: 'right' });
      ely += 6.1;
    });

    if (groupedExpenses.length > 6) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.8);
      doc.setTextColor(...muteRgb);
      doc.text(
        `+ ${groupedExpenses.length - 6} autre(s) catégorie(s) détaillée(s) dans le tableau ci-dessous.`,
        eLegendX,
        pieCardY + pieCardH - 3.5
      );
    }

    cursorY = pieCardY + pieCardH + 5;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: margin, right: margin, top: 20, bottom: 16 },
      head: [['Catégorie', 'Note', 'Part (%)', 'Montant (FC)']],
      body: groupedExpenses.map((g) => {
        const pct = dayTotal > 0 ? (g.total / dayTotal) * 100 : 0;
        return [
          g.count > 1 ? `${g.category} (×${g.count})` : g.category,
          g.notes.length > 0 ? g.notes.join(' · ') : '—',
          formatPct(pct),
          pdfFC(g.total),
        ];
      }),
      foot: [['Total', meta.label, '100 %', pdfFC(dayTotal)]],
      styles: {
        font: 'helvetica',
        fontSize: 9,
        cellPadding: 3,
        textColor: inkRgb,
        lineColor: lineRgb,
        lineWidth: 0.15,
      },
      alternateRowStyles: {
        fillColor: [250, 251, 250],
      },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      footStyles: {
        fillColor: expStatusRgb.bg,
        textColor: expStatusRgb.text,
        fontStyle: 'bold',
      },
      columnStyles: {
        2: { cellWidth: 24, halign: 'right' },
        3: { cellWidth: 34, halign: 'right' },
      },
      didDrawPage(hookData) {
        if (hookData.pageNumber > 1) {
          drawContinuationHeader(doc, date, userName, theme);
        }
      },
    });
    cursorY = getLastAutoTableY(doc, cursorY + 20) + 11;
  }

  // ========== SECTION 3: HISTORIQUE DES ÉTATS JOURNALIERS ==========
  const byDay = new Map<string, number>();
  for (const item of deps) {
    byDay.set(item.d, (byDay.get(item.d) || 0) + item.a);
  }
  const recentDays = Array.from(byDay.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 14);

  if (recentDays.length > 0) {
    if (cursorY > pageHeight - 62) {
      doc.addPage();
      drawContinuationHeader(doc, date, userName, theme);
      cursorY = 24;
    }
    drawSectionHeading(doc, cursorY, margin, '3. Historique des états journaliers', theme);

    autoTable(doc, {
      startY: cursorY + 4,
      margin: { left: margin, right: margin, top: 20, bottom: 16 },
      head: [['Date', 'Total (FC)', 'État']],
      body: recentDays.map(([d, total]) => {
        const m = getExpenseStatusMeta(total);
        return [formatDisplayDate(d), pdfFC(total), m.label];
      }),
      styles: {
        font: 'helvetica',
        fontSize: 8.8,
        cellPadding: 2.7,
        lineColor: lineRgb,
        lineWidth: 0.15,
      },
      alternateRowStyles: {
        fillColor: [250, 251, 250],
      },
      headStyles: {
        fillColor: strongRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
      },
      didParseCell(hookData) {
        if (hookData.section === 'body' && hookData.column.index === 2) {
          const entry = recentDays[hookData.row.index];
          if (!entry) return;
          const m = getExpenseStatusMeta(entry[1]);
          const colors = statusRgb(m.level);
          hookData.cell.styles.fillColor = colors.bg;
          hookData.cell.styles.textColor = colors.text;
        }
      },
      didDrawPage(hookData) {
        if (hookData.pageNumber > 1) {
          drawContinuationHeader(doc, date, userName, theme);
        }
      },
    });
  }

  // ========== THEMED FOOTER ON EVERY PAGE ==========
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...lineRgb);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 11.5, pageWidth - margin, pageHeight - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...muteRgb);
    doc.text(`${userName} · Mes ressources`, margin, pageHeight - 7);
    doc.text(`Page ${p} / ${totalPages}`, pageWidth - margin, pageHeight - 7, { align: 'right' });
  }

  doc.save(`journee-${date}.pdf`);
}

export async function downloadDailyExpensesPdf(
  state: AppState,
  date: string,
  options?: DayPdfOptions
): Promise<void> {
  await downloadDaySummaryPdf(state, date, options);
}
