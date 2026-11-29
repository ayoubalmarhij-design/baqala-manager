// أدوات مساعدة عامة: أرقام، تواريخ، نطاقات التقارير

export function num(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return v.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function money(n, cur) {
  return `${num(n)} ${cur || ''}`.trim();
}

export const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
export const round = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const pad = (n) => String(n).padStart(2, '0');

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function parseDayKey(k) {
  const [y, m, d] = String(k).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function arDate(d) {
  return d.toLocaleDateString('ar-EG-u-nu-latn', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function arShort(d) {
  return d.toLocaleDateString('ar-EG-u-nu-latn', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function timeStr(iso) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// نطاق اليوم / الأسبوع (يبدأ السبت) / الشهر
export function ranges(ref, period) {
  const d = new Date(ref);
  if (period === 'week') {
    const back = (d.getDay() + 1) % 7; // السبت = بداية الأسبوع
    const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
    const end = new Date(start.getTime() + 7 * 864e5 - 1);
    return { start, end };
  }
  if (period === 'month') {
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, -1);
    return { start, end };
  }
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const end = new Date(start.getTime() + 864e5 - 1);
  return { start, end };
}

export function inRange(iso, range) {
  const t = new Date(iso).getTime();
  return t >= range.start.getTime() && t <= range.end.getTime();
}

export const periodLabel = (p) => ({ day: 'يومي', week: 'أسبوعي', month: 'شهري' }[p] || p);

export function refresh() {
  window.dispatchEvent(new Event('app:refresh'));
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
}
