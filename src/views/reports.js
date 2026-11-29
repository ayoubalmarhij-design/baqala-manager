import { get } from '../store.js';
import { arDate, arShort, esc, inRange, money, num, periodLabel, ranges, round, sum, timeStr } from '../utils.js';
import { computeTotals, topProducts } from './analytics.js';
import { printSalesReport } from '../print.js';

export function renderReports(root) {
  const { sales, expenses, settings } = get();
  const cur = settings.currency;
  let period = 'day';
  let refDate = new Date();

  root.innerHTML = `
    <div class="page-head"><h2>التقارير والأرباح</h2></div>

    <div class="segmented" id="periods">
      <button data-p="day" class="active">يومي</button>
      <button data-p="week">أسبوعي</button>
      <button data-p="month">شهري</button>
    </div>

    <div class="row gap mt">
      <button class="btn icon" id="prev">›</button>
      <input class="input" type="date" id="ref">
      <button class="btn icon" id="next">‹</button>
    </div>

    <div id="report"></div>`;

  const refInput = root.querySelector('#ref');
  refInput.value = new Date().toISOString().slice(0, 10);

  const paint = () => {
    const range = ranges(refDate, period);
    const rs = sales.filter((s) => inRange(s.at, range));
    const re = expenses.filter((e) => inRange(e.at, range));
    const totals = computeTotals(rs, re);
    const top = topProducts(rs, 6);
    const label = period === 'day' ? arDate(range.start) : `${arShort(range.start)} — ${arShort(range.end)}`;

    root.querySelector('#report').innerHTML = `
      <div class="report-head">
        <div>
          <div class="rh-title">تقرير ${periodLabel(period)}</div>
          <div class="muted small">${esc(label)}</div>
        </div>
        <button class="btn primary" id="pdf">⬇️ تصدير PDF</button>
      </div>

      <div class="stat-row two">
        <div class="stat"><div class="lbl">المبيعات</div><div class="val num">${money(totals.revenue, cur)}</div><div class="muted small">${num(totals.count)} فاتورة</div></div>
        <div class="stat ${totals.net < 0 ? 'bad' : 'good'}"><div class="lbl">صافي الربح</div><div class="val num">${money(totals.net, cur)}</div><div class="muted small">مبيعات − تكلفة − مصروفات</div></div>
      </div>

      <div class="stat-row">
        <div class="stat"><div class="lbl">تكلفة البضاعة</div><div class="val num">${money(totals.cost, cur)}</div></div>
        <div class="stat"><div class="lbl">الربح الإجمالي</div><div class="val num">${money(totals.gross, cur)}</div></div>
        <div class="stat"><div class="lbl">المصروفات</div><div class="val num">${money(totals.exp, cur)}</div></div>
      </div>

      <section class="card">
        <h3>الفواتير <span class="count">${num(rs.length)}</span></h3>
        ${
          rs.length
            ? `<div class="table-wrap"><table class="tbl">
                <thead><tr><th>الوقت</th><th>الأصناف</th><th>الإجمالي</th><th>الربح</th></tr></thead>
                <tbody>${rs
                  .map(
                    (s) => `<tr>
                    <td class="num">${timeStr(s.at)}<div class="muted small">${arShort(new Date(s.at))}</div></td>
                    <td>${esc(s.items.map((i) => `${i.name} ×${num(i.qty)}`).join('، '))}</td>
                    <td class="num">${money(s.total, cur)}</td>
                    <td class="num pos">${money(s.profit, cur)}</td>
                  </tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
            : `<div class="empty">لا توجد مبيعات في هذه الفترة</div>`
        }
      </section>

      <section class="card">
        <h3>مصروفات الفترة</h3>
        ${
          re.length
            ? `<div class="table-wrap"><table class="tbl">
                <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>المبلغ</th></tr></thead>
                <tbody>${re
                  .map(
                    (e) => `<tr><td class="num">${arShort(new Date(e.at))}</td><td>${esc(e.category)}</td>
                    <td>${esc(e.note || '—')}</td><td class="num negv">${money(e.amount, cur)}</td></tr>`
                  )
                  .join('')}</tbody>
                <tfoot><tr><td colspan="3">الإجمالي</td><td class="num">${money(totals.exp, cur)}</td></tr></tfoot>
              </table></div>`
            : `<div class="empty">لا توجد مصروفات في هذه الفترة</div>`
        }
      </section>

      <section class="card">
        <h3>الأكثر مبيعًا</h3>
        ${
          top.length
            ? `<div class="table-wrap"><table class="tbl">
                <thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>الإيراد</th><th>الربح</th></tr></thead>
                <tbody>${top
                  .map(
                    (t, i) => `<tr><td class="num">${i + 1}</td><td>${esc(t.name)}</td>
                    <td class="num">${num(t.qty)}</td><td class="num">${money(t.revenue, cur)}</td>
                    <td class="num pos">${money(t.profit, cur)}</td></tr>`
                  )
                  .join('')}</tbody>
              </table></div>`
            : `<div class="empty">لا توجد بيانات كافية</div>`
        }
      </section>`;

    root.querySelector('#pdf').onclick = () =>
      printSalesReport({ settings, period, range, sales: rs, expenses: re, top, totals });
  };

  root.querySelector('#periods').addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    period = b.dataset.p;
    root.querySelectorAll('#periods button').forEach((x) => x.classList.toggle('active', x === b));
    paint();
  });

  const shift = (dir) => {
    if (period === 'day') refDate = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + dir);
    if (period === 'week') refDate = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate() + 7 * dir);
    if (period === 'month') refDate = new Date(refDate.getFullYear(), refDate.getMonth() + dir, 1);
    refInput.value = new Date(refDate.getTime() - refDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    paint();
  };

  root.querySelector('#prev').onclick = () => shift(-1);
  root.querySelector('#next').onclick = () => shift(1);
  refInput.onchange = () => {
    if (!refInput.value) return;
    refDate = new Date(refInput.value + 'T12:00:00');
    paint();
  };

  paint();
}

// تصدير مساعد للاستخدام في لوحة التحكم السريعة
export { round, sum };
