import './style.css';
import { get, markBackup } from './store.js';
import { arDate, dayKey, esc, money, num, round, sum } from './utils.js';
import { renderPos } from './views/pos.js';
import { renderProducts } from './views/products.js';
import { renderInventory } from './views/inventory.js';
import { renderExpenses } from './views/expenses.js';
import { renderReports } from './views/reports.js';
import { renderSettings } from './views/settings.js';
import { computeTotals } from './views/analytics.js';
import { toast } from './ui.js';

const TABS = [
  { id: 'pos', label: 'البيع', icon: '🛒' },
  { id: 'products', label: 'المنتجات', icon: '📦' },
  { id: 'inventory', label: 'الجرد', icon: '📋' },
  { id: 'expenses', label: 'المصروفات', icon: '💸' },
  { id: 'reports', label: 'التقارير', icon: '📊' },
  { id: 'settings', label: 'الإعدادات', icon: '⚙️' },
];

const VIEWS = {
  pos: renderPos,
  products: renderProducts,
  inventory: renderInventory,
  expenses: renderExpenses,
  reports: renderReports,
  settings: renderSettings,
};

let current = 'pos';

function buildShell() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <header id="topbar">
      <div class="brand-row">
        <div class="brand-mark">🛒</div>
        <div>
          <div class="brand-name" id="shopName"></div>
          <div class="brand-date" id="shopDate"></div>
        </div>
      </div>
      <div class="top-stats" id="topStats"></div>
    </header>
    <main id="view"></main>
    <nav id="tabs">
      ${TABS.map(
        (t) => `<button data-tab="${t.id}"><span class="ico">${t.icon}</span><span class="lbl">${t.label}</span></button>`
      ).join('')}
    </nav>`;
  document.getElementById('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (!b) return;
    navigate(b.dataset.tab);
  });
}

function paintHeader() {
  const { settings, sales, expenses } = get();
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const todaySales = sales.filter((s) => new Date(s.at) >= start);
  const todayExp = expenses.filter((e) => new Date(e.at) >= start);
  const totals = computeTotals(todaySales, todayExp);
  document.getElementById('shopName').textContent = settings.shopName;
  document.getElementById('shopDate').textContent = arDate(today);
  document.getElementById('topStats').innerHTML = `
    <div class="ts"><span class="ts-lbl">مبيعات اليوم</span><span class="ts-val num">${money(totals.revenue, settings.currency)}</span></div>
    <div class="ts ok"><span class="ts-lbl">صافي الربح</span><span class="ts-val num">${money(totals.net, settings.currency)}</span></div>`;
}

function navigate(id) {
  current = VIEWS[id] ? id : 'pos';
  document.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === current));
  paintHeader();
  const view = document.getElementById('view');
  view.innerHTML = '';
  VIEWS[current](view);
  window.scrollTo({ top: 0, behavior: 'instant' });
}

window.addEventListener('app:refresh', () => {
  paintHeader();
  const view = document.getElementById('view');
  const scroll = window.scrollY;
  view.innerHTML = '';
  VIEWS[current](view);
  window.scrollTo({ top: scroll, behavior: 'instant' });
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__installPrompt = e;
});

buildShell();
navigate('pos');

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

// تذكير بالنسخ الاحتياطي كل 7 أيام
(function backupReminder() {
  const { lastBackup, sales } = get();
  if (!sales.length) return;
  const last = lastBackup ? new Date(lastBackup).getTime() : 0;
  if (Date.now() - last > 7 * 864e5) {
    setTimeout(() => toast('مرّ أسبوع — أنشئ نسخة احتياطية من الإعدادات', 'warn'), 1500);
  }
})();
