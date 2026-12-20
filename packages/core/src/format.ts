/**
 * Display helpers shared by every Meal Direct app. Money is integer kobo
 * (1/100 NGN); never do float math on it before the final divide here.
 * Formatting is done by hand rather than Intl so output is identical on every
 * Android build, whatever ICU data the device ships.
 */

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Integer kobo -> "₦12,345" (kobo shown only when non-zero: "₦12,345.50"). */
export function formatKobo(kobo?: number | null): string {
  if (typeof kobo !== 'number' || Number.isNaN(kobo)) return '₦0';
  const negative = kobo < 0;
  const abs = Math.abs(Math.round(kobo));
  const naira = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = groupThousands(String(naira)) + (rem ? `.${String(rem).padStart(2, '0')}` : '');
  return `${negative ? '-' : ''}₦${body}`;
}

export function koboToNaira(kobo?: number | null): number {
  if (typeof kobo !== 'number' || Number.isNaN(kobo)) return 0;
  return kobo / 100;
}

/** Naira input (string or number) -> integer kobo ("300" -> 30000). */
export function nairaToKobo(naira: string | number): number {
  const n = typeof naira === 'number' ? naira : parseFloat(naira);
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 100);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** Campuses run on Lagos time (UTC+1, no DST). */
const LAGOS_OFFSET_MIN = 60;

function toLagos(value: string): Date | null {
  const d = new Date(value.includes('T') || value.length <= 10 ? value : value.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return null;
  // Date-only strings are calendar dates, not instants: keep them as-is.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return new Date(d.getTime() + LAGOS_OFFSET_MIN * 60_000);
}

/** ISO date -> "23 Jun 2026". */
export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const d = toLagos(value);
  if (!d) return value;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** ISO datetime -> 24-hour "18:20" (Lagos). */
export function formatTime(value?: string | null): string {
  if (!value) return '';
  const d = toLagos(value);
  if (!d) return '';
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/** ISO datetime -> "23 Jun 2026, 18:20" (Lagos). */
export function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  const date = formatDate(value);
  const time = formatTime(value);
  return time ? `${date}, ${time}` : date;
}

/** "3m ago", "2h ago", "4d ago". */
export function timeAgo(value?: string | null): string {
  if (!value) return '';
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

/** Backend clock "HH:MM:SS" -> "HH:MM". */
export function formatClock(value?: string | null): string {
  return value ? value.slice(0, 5) : '';
}

/** Today as YYYY-MM-DD in Lagos time. */
export function todayISO(): string {
  const d = new Date(Date.now() + LAGOS_OFFSET_MIN * 60_000);
  return d.toISOString().slice(0, 10);
}

/** "pending_payment" -> "Pending Payment". */
export function titleize(s?: string | null): string {
  if (!s) return '—';
  return s
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

export function shortId(id?: string | null): string {
  return id ? id.slice(0, 8) : '—';
}

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/** Raw backend status -> display tone (same mapping as the web admin). */
export function statusTone(status?: string | null): Tone {
  const s = (status ?? '').toLowerCase();
  if (['approved', 'active', 'verified', 'paid', 'delivered', 'completed', 'resolved', 'success', 'available', 'received', 'processed', 'ok', 'healthy', 'up', 'on'].includes(s))
    return 'success';
  if (['pending', 'pending_payment', 'draft', 'open', 'investigating', 'preparing', 'low', 'processing', 'requested', 'initiated', 'not_received', 'not_verified', 'required', 'degraded', 'test'].includes(s))
    return 'warning';
  if (['suspended', 'deactivated', 'cancelled', 'expired', 'refunded', 'rejected', 'failed', 'sold_out', 'mismatch', 'abandoned', 'down', 'error', 'frozen', 'off'].includes(s))
    return 'danger';
  if (['accepted', 'confirmed', 'assigned', 'in_progress', 'out_for_delivery', 'ready'].includes(s))
    return 'info';
  return 'neutral';
}

/** Shift a YYYY-MM-DD date by whole days. */
export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Compact naira for stat tiles: ₦1.2m, ₦45.3k. */
export function formatKoboShort(kobo?: number | null): string {
  const n = (kobo ?? 0) / 100;
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `₦${(n / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}m`;
  if (abs >= 10_000) return `₦${(n / 1000).toFixed(abs >= 100_000 ? 0 : 1)}k`;
  return formatKobo(kobo);
}
