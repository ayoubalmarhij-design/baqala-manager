// توليد ملفات PDF عبر الطباعة (حفظ كـ PDF) بتنسيق عربي منسق
import { arDate, arShort, esc, money, num, periodLabel, sum, timeStr } from './utils.js';

const baseCss = `
  *{box-sizing:border-box}
  body{margin:0;font-family:'Tahoma','Segoe UI','Arial',sans-serif;color:#12211f;direction:rtl;background:#fff}
  .sheet{padding:0 6mm;max-width:210mm;margin:0 auto}
  .head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;border-bottom:3px solid #0f766e;padding-bottom:12px;margin-bottom:14px}
  .brand{display:flex;align-items:center;gap:10px}
  .logo{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#0f766e,#14b8a6);color:#fff;
        display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700}
  .shop{font-size:20px;font-weight:700;line-height:1.2}
  .shop small{display:block;font-size:11px;font-weight:400;color:#6b807c;margin-top:3px}
  .doc-title{font-size:17px;font-weight:700;color:#0f766e;margin-bottom:4px}
  .doc-sub{font-size:11px;color:#6b807c;line-height:1.6;text-align:left}
  .cards{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:0 0 16px}
  .cards.four{grid-template-columns:repeat(4,1fr)}
  .card{border:1px solid #e2eae8;border-radius:9px;padding:8px 9px;background:#f7faf9}
  .card .lbl{font-size:10px;color:#6b807c;margin-bottom:3px}
  .card .val{font-size:13px;font-weight:700}
  .card.net{background:#e9f7f4;border-color:#b7e3da}
  .card.warn{background:#fff5e8;border-color:#f3dcbb}
  .card.neg .val{color:#b91c1c}
  h4{margin:16px 0 7px;font-size:12.5px;color:#0f766e;border-right:3px solid #14b8a6;padding-right:7px}
  table{width:100%;border-collapse:collapse;font-size:10.5px}
  thead th{background:#0f766e;color:#fff;padding:6px 5px;font-weight:600;text-align:right;font-size:10px}
  thead th:first-child{border-radius:0 6px 0 0}
  thead th:last-child{border-radius:6px 0 0 0}
  tbody td{padding:5px;border-bottom:1px solid #eef3f2;text-align:right;vertical-align:top}
  tbody tr:nth-child(even){background:#f8fbfa}
  tfoot td{padding:6px 5px;font-weight:700;background:#eef6f4;border-top:1.5px solid #b7e3da}
  .num{font-variant-numeric:tabular-nums;white-space:nowrap}
  .pos{color:#0f766e;font-weight:600}
  .negv{color:#b91c1c;font-weight:600}
  .muted{color:#839793}
  .empty{padding:14px;text-align:center;color:#839793;border:1px dashed #dbe5e2;border-radius:8px;font-size:11px}
  .sign{display:flex;justify-content:space-between;margin-top:26px;font-size:10.5px;color:#5d726e}
  .sign div{width:45%;border-top:1px dashed #b9c9c6;padding-top:6px;text-align:center}
  .foot{margin-top:14px;border-top:1px solid #e2eae8;padding-top:7px;font-size:9.5px;color:#8aa09c;display:flex;justify-content:space-between}
  .badge{display:inline-block;padding:1px 6px;border-radius:20px;font-size:9px;background:#eef6f4;color:#0f766e}
  @page{size:A4;margin:12mm 8mm}
  @media print{ body{-webkit-print-color-adjust:exact;print-color-adjust:exact} }
`;

function wrap({ shopName, phone, title, subtitle, body, landscape = false }) {
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title>
  <style>${baseCss}${landscape ? '@page{size:A4 landscape;margin:10mm 8mm}' : ''}</style></head>
  <body><div class="sheet">
    <div class="head">
      <div class="brand">
        <div class="logo">🛒</div>
        <div class="shop">${esc(shopName)}<small>${esc(phone || 'إدارة المبيعات والمخزون')}</small></div>
      </div>
      <div class="doc-sub"><div class="doc-title">${esc(title)}</div>${subtitle}</div>
    </div>
    ${body}
    <div class="sign"><div>توقيع المسؤول</div><div>الختم</div></div>
    <div class="foot"><span>تم إنشاء هذا التقرير آليًا — ${esc(arDate(new Date()))}</span><span>${esc(shopName)}</span></div>
  </div></body></html>`;
}

function showPrint(html) {
  const root = document.getElementById('print-root');
  if (!root) return;
  root.innerHTML = html;
  const cleanup = () => {
    root.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  const go = () => {
    window.print();
    setTimeout(() => {
      if (root.innerHTML) cleanup();
    }, 60000);
  };
  setTimeout(go, 120);
}

export function printSalesReport({ settings, period, range, sales, expenses, top, totals }) {
  const cur = settings.currency;
  const rangeText = period === 'day' ? arDate(range.start) : `${arShort(range.start)} — ${arShort(range.end)}`;

  const cards = `
    <div class="cards">
      <div class="card"><div class="lbl">إجمالي المبيعات</div><div class="val num">${money(totals.revenue, cur)}</div></div>
      <div class="card"><div class="lbl">تكلفة البضاعة</div><div class="val num">${money(totals.cost, cur)}</div></div>
      <div class="card"><div class="lbl">الربح الإجمالي</div><div class="val num">${money(totals.gross, cur)}</div></div>
      <div class="card warn"><div class="lbl">المصروفات</div><div class="val num">${money(totals.exp, cur)}</div></div>
      <div class="card net ${totals.net < 0 ? 'neg' : ''}"><div class="lbl">صافي الربح</div><div class="val num">${money(totals.net, cur)}</div></div>
      <div class="card"><div class="lbl">عدد الفواتير</div><div class="val num">${num(totals.count)}</div></div>
    </div>`;

  const salesRows = sales.length
    ? sales
        .map(
          (s) => `<tr>
        <td class="num">${timeStr(s.at)}</td>
        <td class="num">${new Date(s.at).toLocaleDateString('ar-EG-u-nu-latn')}</td>
        <td>${esc(s.items.map((i) => `${i.name} ×${num(i.qty)}`).join('، '))}</td>
        <td class="num">${num(s.items.length)}</td>
        <td class="num">${money(s.total, cur)}</td>
        <td class="num muted">${money(s.cost, cur)}</td>
        <td class="num pos">${money(s.profit, cur)}</td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="7" class="muted" style="text-align:center;padding:14px">لا توجد مبيعات في هذه الفترة</td></tr>`;

  const expenseRows = expenses.length
    ? expenses
        .map(
          (e) => `<tr><td class="num">${new Date(e.at).toLocaleDateString('ar-EG-u-nu-latn')}</td>
          <td>${esc(e.category)}</td><td>${esc(e.note || '—')}</td>
          <td class="num negv">${money(e.amount, cur)}</td></tr>`
        )
        .join('')
    : `<tr><td colspan="4" class="muted" style="text-align:center;padding:14px">لا توجد مصروفات</td></tr>`;

  const topRows = top.length
    ? top
        .map(
          (t, i) => `<tr><td class="num">${i + 1}</td><td>${esc(t.name)}</td>
          <td class="num">${num(t.qty)}</td><td class="num">${money(t.revenue, cur)}</td></tr>`
        )
        .join('')
    : `<tr><td colspan="4" class="muted" style="text-align:center;padding:14px">لا توجد بيانات</td></tr>`;

  const body = `
    ${cards}
    <h4>تفاصيل المبيعات</h4>
    <table>
      <thead><tr><th>الوقت</th><th>التاريخ</th><th>الأصناف</th><th>عدد الأصناف</th><th>الإجمالي</th><th>التكلفة</th><th>الربح</th></tr></thead>
      <tbody>${salesRows}</tbody>
      <tfoot><tr><td colspan="4">الإجمالي</td><td class="num">${money(totals.revenue, cur)}</td>
      <td class="num">${money(totals.cost, cur)}</td><td class="num">${money(totals.gross, cur)}</td></tr></tfoot>
    </table>

    <h4>المصروفات</h4>
    <table>
      <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>المبلغ</th></tr></thead>
      <tbody>${expenseRows}</tbody>
      <tfoot><tr><td colspan="3">إجمالي المصروفات</td><td class="num">${money(totals.exp, cur)}</td></tr></tfoot>
    </table>

    <h4>الأصناف الأكثر مبيعًا</h4>
    <table>
      <thead><tr><th>#</th><th>الصنف</th><th>الكمية المباعة</th><th>الإيراد</th></tr></thead>
      <tbody>${topRows}</tbody>
    </table>

    <h4>الملخص المالي</h4>
    <table>
      <tbody>
        <tr><td>إجمالي المبيعات</td><td class="num">${money(totals.revenue, cur)}</td></tr>
        <tr><td>يُطرح: تكلفة البضاعة المباعة</td><td class="num">${money(totals.cost, cur)}</td></tr>
        <tr><td><strong>الربح الإجمالي</strong></td><td class="num"><strong>${money(totals.gross, cur)}</strong></td></tr>
        <tr><td>يُطرح: المصروفات التشغيلية</td><td class="num">${money(totals.exp, cur)}</td></tr>
        <tr><td><strong>صافي الربح</strong></td><td class="num ${totals.net < 0 ? 'negv' : 'pos'}"><strong>${money(totals.net, cur)}</strong></td></tr>
      </tbody>
    </table>`;

  showPrint(
    wrap({
      shopName: settings.shopName,
      phone: settings.phone,
      title: `تقرير ${periodLabel(period)}`,
      subtitle: `<div>الفترة: ${esc(rangeText)}</div><div class="muted">عدد الفواتير: ${num(totals.count)}</div>`,
      body,
    })
  );
}

export function printInventory(record, settings) {
  const cur = settings.currency;
  const items = record.items;
  const totalCost = sum(items, (i) => i.countedQty * i.cost);
  const totalSale = sum(items, (i) => i.countedQty * i.price);
  const totalDiff = sum(items, (i) => i.diff);
  const totalDiffValue = sum(items, (i) => i.diff * i.cost);

  const rows = items.length
    ? items
        .map(
          (i) => `<tr>
        <td>${esc(i.name)}</td>
        <td class="num muted">${esc(i.barcode || '—')}</td>
        <td>${esc(i.unit || 'قطعة')}</td>
        <td class="num">${num(i.systemQty)}</td>
        <td class="num"><strong>${num(i.countedQty)}</strong></td>
        <td class="num ${i.diff < 0 ? 'negv' : i.diff > 0 ? 'pos' : ''}">${i.diff === 0 ? '—' : (i.diff > 0 ? '+' : '') + num(i.diff)}</td>
        <td class="num">${money(i.cost, cur)}</td>
        <td class="num">${money(i.countedQty * i.cost, cur)}</td>
      </tr>`
        )
        .join('')
    : `<tr><td colspan="8" class="muted" style="text-align:center;padding:14px">لا توجد أصناف</td></tr>`;

  const body = `
    <div class="cards four">
      <div class="card"><div class="lbl">عدد الأصناف</div><div class="val num">${num(items.length)}</div></div>
      <div class="card"><div class="lbl">إجمالي الكميات</div><div class="val num">${num(sum(items, (i) => i.countedQty))}</div></div>
      <div class="card net"><div class="lbl">قيمة الجرد (تكلفة)</div><div class="val num">${money(totalCost, cur)}</div></div>
      <div class="card"><div class="lbl">قيمة الجرد (بيع)</div><div class="val num">${money(totalSale, cur)}</div></div>
    </div>
    <div class="cards four" style="grid-template-columns:repeat(3,1fr)">
      <div class="card ${totalDiffValue < 0 ? 'warn' : ''}"><div class="lbl">صافي فرق الكميات</div><div class="val num">${totalDiff > 0 ? '+' : ''}${num(totalDiff)}</div></div>
      <div class="card ${totalDiffValue < 0 ? 'warn' : ''}"><div class="lbl">قيمة الفرق بالتكلفة</div><div class="val num">${money(totalDiffValue, cur)}</div></div>
      <div class="card"><div class="lbl">ربح متوقع عند البيع</div><div class="val num">${money(totalSale - totalCost, cur)}</div></div>
    </div>
    <h4>كشف الجرد التفصيلي</h4>
    <table>
      <thead><tr><th>الصنف</th><th>الباركود</th><th>الوحدة</th><th>كمية النظام</th><th>الكمية الفعلية</th><th>الفرق</th><th>سعر التكلفة</th><th>القيمة</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td colspan="7">إجمالي قيمة الجرد</td><td class="num">${money(totalCost, cur)}</td></tr></tfoot>
    </table>
    ${
      record.note
        ? `<h4>ملاحظات الجرد</h4><div style="font-size:11px;border:1px solid #e2eae8;border-radius:8px;padding:8px">${esc(record.note)}</div>`
        : ''
    }`;

  showPrint(
    wrap({
      shopName: settings.shopName,
      phone: settings.phone,
      title: 'كشف جرد المخزون',
      subtitle: `<div>تاريخ الجرد: ${esc(arDate(new Date(record.at)))}</div><div class="muted">رقم الجرد: ${esc(record.id)}</div>`,
      body,
      landscape: true,
    })
  );
}

export function printReceipt(sale, settings) {
  const cur = settings.currency;
  const rows = sale.items
    .map(
      (i) => `<tr><td style="text-align:right">${esc(i.name)}</td>
      <td class="num" style="text-align:center">${num(i.qty)}</td>
      <td class="num" style="text-align:left">${num(i.salePrice)}</td>
      <td class="num" style="text-align:left">${money(i.qty * i.salePrice, '')}</td></tr>`
    )
    .join('');
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>فاتورة</title><style>
    body{font-family:'Tahoma','Segoe UI',sans-serif;direction:rtl;margin:0;padding:6px;color:#111;font-size:12px}
    .t{text-align:center;margin-bottom:6px}
    .t h3{margin:0;font-size:15px}
    .t div{font-size:10px;color:#555}
    table{width:100%;border-collapse:collapse;font-size:11px}
    th{border-bottom:1px solid #333;padding:3px 2px;text-align:right;font-size:10px}
    td{border-bottom:1px dotted #ccc;padding:3px 2px}
    .tot{display:flex;justify-content:space-between;font-size:13px;font-weight:700;border-top:2px solid #111;margin-top:6px;padding-top:5px}
    .foot{text-align:center;font-size:9px;color:#666;margin-top:8px}
    @page{size:80mm auto;margin:4mm}
  </style></head><body>
    <div class="t"><h3>${esc(settings.shopName)}</h3><div>${esc(arDate(new Date(sale.at)))} — ${esc(timeStr(sale.at))}</div></div>
    <table><thead><tr><th>الصنف</th><th style="text-align:center">كمية</th><th style="text-align:left">سعر</th><th style="text-align:left">مبلغ</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="tot"><span>الإجمالي</span><span>${money(sale.total, cur)}</span></div>
    <div class="foot">شكرًا لتعاملكم معنا<br>رقم الفاتورة: ${esc(sale.id.toUpperCase())}</div>
  </body></html>`;
  showPrint(html);
}
