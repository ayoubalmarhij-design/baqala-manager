import { addExpense, deleteExpense, get } from '../store.js';
import { arShort, esc, money, monthKey, num, refresh, sum } from '../utils.js';
import { confirmDialog, toast } from '../ui.js';

const CATEGORIES = ['إيجار', 'كهرباء وماء', 'مواصلات', 'رواتب', 'تسويق', 'صيانة', 'مشتريات نقدية', 'أخرى'];

export function renderExpenses(root) {
  const { expenses, settings } = get();
  const cur = settings.currency;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
  const thisMonth = monthKey(now);
  const monthExpenses = expenses.filter((e) => monthKey(new Date(e.at)) === thisMonth);
  const todayTotal = sum(expenses.filter((e) => new Date(e.at) >= today), (e) => e.amount);
  const monthTotal = sum(monthExpenses, (e) => e.amount);

  root.innerHTML = `
    <div class="page-head"><h2>المصروفات</h2></div>

    <div class="stat-row">
      <div class="stat"><div class="lbl">مصروف اليوم</div><div class="val num">${money(todayTotal, cur)}</div></div>
      <div class="stat"><div class="lbl">مصروف الشهر</div><div class="val num">${money(monthTotal, cur)}</div></div>
      <div class="stat"><div class="lbl">عدد العمليات</div><div class="val num">${num(monthExpenses.length)}</div></div>
    </div>

    <section class="card">
      <h3>تسجيل مصروف</h3>
      <div class="form">
        <div class="grid2">
          <label class="field"><span>المبلغ *</span><input class="input num" id="e-amount" inputmode="decimal" placeholder="0"></label>
          <label class="field"><span>البند</span>
            <select class="input" id="e-cat">${CATEGORIES.map((c) => `<option>${c}</option>`).join('')}</select>
          </label>
        </div>
        <div class="grid2">
          <label class="field"><span>التاريخ</span><input class="input" type="date" id="e-date"></label>
          <label class="field"><span>البيان</span><input class="input" id="e-note" placeholder="مثال: فاتورة كهرباء أكتوبر"></label>
        </div>
        <button class="btn primary block" id="e-save">+ إضافة المصروف</button>
      </div>
    </section>

    <div class="row between mt">
      <h3>سجل المصروفات</h3>
      <input class="input slim" type="month" id="f-month" value="${thisMonth}">
    </div>
    <div id="elist" class="list"></div>`;

  const amount = root.querySelector('#e-amount');
  const date = root.querySelector('#e-date');
  const note = root.querySelector('#e-note');
  const cat = root.querySelector('#e-cat');
  const listEl = root.querySelector('#elist');
  const monthFilter = root.querySelector('#f-month');
  date.value = new Date().toISOString().slice(0, 10);

  const paint = () => {
    const mk = monthFilter.value || thisMonth;
    const items = get().expenses.filter((e) => monthKey(new Date(e.at)) === mk);
    if (!items.length) {
      listEl.innerHTML = `<div class="empty">لا توجد مصروفات مسجلة في هذا الشهر</div>`;
      return;
    }
    const total = sum(items, (e) => e.amount);
    listEl.innerHTML =
      items
        .map(
          (e) => `<div class="item" data-id="${e.id}">
        <div class="item-main">
          <div class="item-title">${esc(e.category)} ${e.note ? `<span class="muted small">· ${esc(e.note)}</span>` : ''}</div>
          <div class="item-sub"><span class="chip">${arShort(new Date(e.at))}</span></div>
        </div>
        <div class="item-side">
          <div class="num negv">${money(e.amount, cur)}</div>
          <button class="btn tiny danger-ghost" data-del>حذف</button>
        </div>
      </div>`
        )
        .join('') +
      `<div class="list-total"><span>إجمالي الشهر</span><span class="num">${money(total, cur)}</span></div>`;

    listEl.querySelectorAll('[data-del]').forEach((btn) => {
      btn.onclick = async (ev) => {
        const id = ev.target.closest('.item').dataset.id;
        const ok = await confirmDialog('حذف هذا المصروف؟', { okText: 'حذف', danger: true });
        if (!ok) return;
        deleteExpense(id);
        toast('تم الحذف');
        refresh();
      };
    });
  };

  root.querySelector('#e-save').onclick = () => {
    const val = Number(amount.value);
    if (!(val > 0)) return toast('اكتب مبلغًا صحيحًا', 'err');
    const d = date.value ? new Date(date.value + 'T12:00:00') : new Date();
    addExpense({ amount: val, category: cat.value, note: note.value.trim(), at: d.toISOString() });
    toast('تم تسجيل المصروف');
    refresh();
  };

  amount.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') root.querySelector('#e-save').click();
  });
  monthFilter.addEventListener('change', paint);
  paint();
}
