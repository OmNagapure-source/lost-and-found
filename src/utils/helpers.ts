import type { ItemComment, ItemStatus, ItemType, LostFoundItem, MatchResult } from '../types';

const BT_ID_PATTERN = /^(24|25|26)BT(\d{3,4})$/;

const MATCH_STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'near',
  'lost',
  'found',
  'this',
  'that',
  'have',
  'has',
  'was',
]);

/**
 * Strips whitespace, uppercases, and validates 24BT/25BT/26BT + 3 or 4 non-zero digits.
 * Pads 3-digit numeric suffixes to 4 digits so they align with the backend's 4-digit check.
 */
export function normalizeBtId(raw: string): { valid: boolean; normalized: string; error?: string } {
  const cleaned = raw.replace(/\s+/g, '').toUpperCase();
  if (!cleaned) {
    return { valid: false, normalized: '', error: 'Enter your BT ID (for example 24BT0076).' };
  }
  const match = cleaned.match(BT_ID_PATTERN);
  if (!match) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'Use 24BT, 25BT, or 26BT followed by 3 or 4 digits (e.g. 24BT0076).',
    };
  }
  const prefix = match[1];
  const digits = match[2];
  if (/^0+$/.test(digits)) {
    return {
      valid: false,
      normalized: cleaned,
      error: 'BT ID digits cannot be all zeros.',
    };
  }
  const padded = digits.length === 3 ? `0${digits}` : digits;
  return { valid: true, normalized: `${prefix}BT${padded}` };
}

export function normalizeDateString(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})T/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str;
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeItem(raw: Partial<LostFoundItem>): LostFoundItem {
  const type: ItemType = raw.type === 'found' ? 'found' : 'lost';
  const status: ItemStatus =
    raw.status === 'returned' || raw.status === 'hidden' ? raw.status : 'open';
  const comments: ItemComment[] = Array.isArray(raw.comments)
    ? raw.comments.map((c) => ({
        id: String(c?.id ?? ''),
        name: String(c?.name ?? ''),
        text: String(c?.text ?? ''),
        createdAt: String(c?.createdAt ?? ''),
        ...(c?.studentId !== undefined ? { studentId: String(c.studentId ?? '') } : {}),
      }))
    : [];

  const holding = raw.holding === 'with_me' || raw.holding === 'submitted' ? raw.holding : '';
  const photoStr = String(raw.photo ?? '').trim();

  return {
    id: String(raw.id ?? ''),
    type,
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Other'),
    description: String(raw.description ?? ''),
    location: String(raw.location ?? 'Other'),
    date: normalizeDateString(raw.date),
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    phone: String(raw.phone ?? '').trim(),
    holding,
    place: String(raw.place ?? ''),
    department: String(raw.department ?? ''),
    photo: isSafeHttpUrl(photoStr) ? photoStr : '',
    status,
    createdAt: String(raw.createdAt ?? ''),
    likes: Number(raw.likes) || 0,
    liked: Boolean(raw.liked),
    comments,
    ...(raw.studentId !== undefined ? { studentId: String(raw.studentId ?? '') } : {}),
    ...(raw.flags !== undefined ? { flags: Number(raw.flags) || 0 } : {}),
  };
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatTimeAgo(isoOrDate: string): string {
  if (!isoOrDate) return 'Recently';
  const timestamp = new Date(isoOrDate).getTime();
  if (Number.isNaN(timestamp)) return 'Recently';
  const diffSec = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}

export function formatReadableDate(dateStr: string): string {
  const normalized = normalizeDateString(dateStr);
  if (!normalized) return '—';
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return normalized;
  const dt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(dt.getTime())) return normalized;
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function tokenizeTitle(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !MATCH_STOP_WORDS.has(w));
  return new Set(words);
}

/**
 * Possible matches: opposite type, same category, status open.
 * Same location = +2, each shared title word = +1. Top 3 above 0.
 */
export function computeMatches(
  target: { id?: string; type: ItemType; category: string; location: string; title: string },
  allItems: LostFoundItem[],
): MatchResult[] {
  if (!target.category || !target.type) return [];
  const oppositeType: ItemType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = tokenizeTitle(target.title);
  const targetLoc = target.location.trim().toLowerCase();
  const targetCat = target.category.trim().toLowerCase();

  const scored: MatchResult[] = [];
  for (const item of allItems) {
    if (target.id && item.id === target.id) continue;
    if (item.status !== 'open') continue;
    if (item.type !== oppositeType) continue;
    if (item.category.trim().toLowerCase() !== targetCat) continue;

    const sameLocation = Boolean(targetLoc && item.location.trim().toLowerCase() === targetLoc);
    const candidateWords = tokenizeTitle(item.title);
    const sharedWords: string[] = [];
    for (const w of targetWords) {
      if (candidateWords.has(w)) sharedWords.push(w);
    }

    const score = (sameLocation ? 2 : 0) + sharedWords.length;
    if (score > 0) {
      scored.push({ item, score, sameLocation, sharedWords });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
    })
    .slice(0, 3);
}

/**
 * Resizes an image File to a maximum of 800px on its longest side and outputs
 * base64 JPEG string WITHOUT the data URL prefix.
 */
export async function resizeImageToBase64(file: File, maxDim = 800): Promise<{
  base64: string;
  previewUrl: string;
}> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      throw new Error('Invalid image dimensions.');
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported on this browser.');
    }

    // White background so transparent PNGs become clean JPEGs
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    let base64 = dataUrl.split(',')[1] || '';

    // Retry with lighter compression if close to backend's 2MB base64 limit
    if (base64.length > 1800000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.62);
      base64 = dataUrl.split(',')[1] || '';
    }
    if (base64.length > 1950000) {
      throw new Error('Image is still too large after resizing. Try a different photo.');
    }

    return { base64, previewUrl: dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted contexts
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildItemShareUrl(itemId: string): string {
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#item-${encodeURIComponent(itemId)}`;
}

export function buildMailtoHref(email: string, subject: string): string {
  const safeEmail = email.trim();
  if (!safeEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) return '#';
  return `mailto:${encodeURIComponent(safeEmail)}?subject=${encodeURIComponent(subject)}`;
}

/**
 * Escapes CSV cell and protects against spreadsheet formula injection by prefixing
 * cells starting with =, +, -, @ with a single apostrophe.
 */
function csvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportItemsToCsv(items: LostFoundItem[]): void {
  const headers = [
    'ID',
    'Type',
    'Status',
    'Flags',
    'Title',
    'Category',
    'Location',
    'Date',
    'Holding',
    'Place',
    'Department',
    'Poster Name',
    'Poster Email',
    'Poster Phone',
    'Student ID',
    'Likes',
    'Comments Count',
    'Description',
    'Created At',
    'Photo URL',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.type,
      item.status,
      item.flags ?? 0,
      item.title,
      item.category,
      item.location,
      item.date,
      item.holding,
      item.place,
      item.department,
      item.name,
      item.email,
      item.phone,
      item.studentId ?? '',
      item.likes,
      item.comments.length,
      item.description,
      item.createdAt,
      item.photo,
    ]
      .map(csvCell)
      .join(','),
  );

  const csvContent = `\uFEFF${[headers.map(csvCell).join(','), ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = getTodayDateInput();
  link.href = url;
  link.setAttribute('download', `campus-lost-found-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseHashRoute():
  | { kind: 'admin' }
  | { kind: 'item'; itemId: string }
  | { kind: 'none' } {
  const hash = window.location.hash || '';
  if (hash === '#admin' || hash.startsWith('#admin?')) {
    return { kind: 'admin' };
  }
  if (hash.startsWith('#item-')) {
    const rawId = hash.slice('#item-'.length).trim();
    if (rawId) {
      try {
        return { kind: 'item', itemId: decodeURIComponent(rawId) };
      } catch {
        return { kind: 'item', itemId: rawId };
      }
    }
  }
  return { kind: 'none' };
}

export function clearHash(): void {
  if (window.location.hash) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
}
