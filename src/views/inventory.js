import { deleteInventory, get, saveInventory, uid } from '../store.js';
import { arDate, arShort, esc, money, num, refresh, sum } from '../utils.js';
import { confirmDialog, toast } from '../ui.js';
import { printInventory } from '../print.js';

let draft = null;

export function renderInventory(root) {
  const { inventories, settings, products } = get();
  const cur = settings.currency;

  if (draft) return renderDraft(root);

  root.innerHTML = `
    <div class="page-head">
      <h2>الجرد</h2>
      <button class="btn primary" id="start">بدء جرد جديد</button>
    </div>
    ${
      products.length
        ? `<p class="muted small">الجرد يقارن الكميات المسجلة في النظام بالكميات الفعلية على الرفوف، ويمكنه تحديث المخزون تلقائيًا.</p>`
        : `<div class="empty">أضف منتجات أولًا من صفحة المنتجات لتبدأ الجرد.</div>`
    }

    <section class="card mt">
      <h3>كشوف الجرد السابقة <span class="count">${num(inventories.length)}</span></h3>
      ${
        inventories.length
          ? inventories
              .map((inv) => {
                const value = sum(inv.items, (i) => i.countedQty * i.cost);
                const diffs = inv.items.filter((i) => i.diff !== 0).length;
                return `<div class="item" data-id="${inv.id}">
              <div class="item-main">
                <div class="item-title">جرد ${arDate(new Date(inv.at))}</div>
                <div class="item-sub">
                  <span class="chip">${num(inv.items.length)} صنف</span>
                  <span class="chip">قيمة ${money(value, cur)}</span>
                  <span class="chip ${diffs ? 'warn-chip' : ''}">${diffs ? `${num(diffs)} فرق` : 'مطابق'}</span>
                </div>
              </div>
              <div class="item-side">
                <div class="row gap tight">
                  <button class="btn tiny" data-print>PDF</button>
                  <button class="btn tiny danger-ghost" data-del>حذف</button>
                </div>
              </div>
            </div>`;
              })
              .join('')
          : `<div class="empty">لا توجد كشوف جرد بعد</div>`
      }
    </section>`;

  root.querySelector('#start').onclick = () => {
    if (!products.length) return toast('أضف منتجات أولًا', 'warn');
    draft = {
      note: '',
      applyStock: true,
      items: products.map((p) => ({
        productId: p.id,
        name: p.name,
        barcode: p.barcode,
        unit: p.unit,
        systemQty: Number(p.stock) || 0,
        counted: '',
        cost: Number(p.costPrice) || 0,
        price: Number(p.salePrice) || 0,
      })),
    };
    refresh();
  };

  root.querySelectorAll('[data-id]').forEach((row) => {
    const id = row.dataset.id;
    const inv = inventories.find((i) => i.id === id);
    row.querySelector('[data-print]').onclick = () => printInventory(inv, get().settings);
    row.querySelector('[data-del]').onclick = async () => {
      const ok = await confirmDialog('حذف كشف الجرد هذا؟', { okText: 'حذف', danger: true });
      if (!ok) return;
      deleteInventory(id);
      toast('تم الحذف');
      refresh();
    };
  });
}

function renderDraft(root) {
  const cur = get().settings.currency;
  root.innerHTML = `
    <div class="page-head">
      <h2>جرد جديد</h2>
      <div class="row gap">
        <button class="btn ghost" id="cancel">إلغاء</button>
        <button class="btn primary" id="save">حفظ الجرد</button>
      </div>
    </div>
    <p class="muted small">اكتب الكمية الفعلية لكل صنف. اتركها فارغة إذا كانت مطابقة لكمية النظام.</p>

    <div class="stat-row" id="dstats"></div>

    <div class="list" id="dlist">
      ${draft.items
        .map(
          (i, idx) => `<div class="item" data-idx="${idx}">
        <div class="item-main">
          <div class="item-title">${esc(i.name)}</div>
          <div class="item-sub">
            <span class="chip">${esc(i.unit || 'قطعة')}</span>
            <span class="chip">النظام: ${num(i.systemQty)}</span>
            ${i.barcode ? `<span class="chip mono">${esc(i.barcode)}</span>` : ''}
          </div>
        </div>
        <div class="count-input">
          <input class="input num" inputmode="decimal" data-count="${idx}" value="${esc(i.counted)}" placeholder="${num(i.systemQty)}">
          <span class="diff ${diffClass(i)}" data-diff="${idx}">${diffText(i)}</span>
        </div>
      </div>`
        )
        .join('')}
    </div>

    <section class="card mt">
      <label class="field"><span>ملاحظات الجرد</span>
        <textarea class="input" id="dnote" rows="2" placeholder="مثال: جرد نهاية الشهر، توجد أصناف منتهية الصلاحية">${esc(draft.note)}</textarea>
      </label>
      <label class="check"><input type="checkbox" id="dapply" ${draft.applyStock ? 'checked' : ''}> تحديث كميات المخزون وفق الجرد</label>
    </section>`;

  const paintStats = () => {
    const counted = draft.items.map((i) => countedOf(i));
    const value = draft.items.reduce((s, i, idx) => s + counted[idx] * i.cost, 0);
    const diffs = draft.items.filter((i, idx) => counted[idx] - i.systemQty !== 0).length;
    root.querySelector('#dstats').innerHTML = `
      <div class="stat"><div class="lbl">قيمة الجرد</div><div class="val num">${money(value, cur)}</div></div>
      <div class="stat"><div class="lbl">أصناف مختلفة</div><div class="val num">${num(diffs)}</div></div>
      <div class="stat"><div class="lbl">إجمالي الكميات</div><div class="val num">${num(sum(draft.items, (i) => countedOf(i)))}</div></div>`;
  };

  root.querySelector('#dlist').addEventListener('input', (e) => {
    const idx = e.target.dataset.count;
    if (idx === undefined) return;
    draft.items[+idx].counted = e.target.value;
    const cell = root.querySelector(`[data-diff="${idx}"]`);
    cell.textContent = diffText(draft.items[+idx]);
    cell.className = `diff ${diffClass(draft.items[+idx])}`;
    paintStats();
  });

  root.querySelector('#dnote').addEventListener('input', (e) => {
    draft.note = e.target.value;
  });
  root.querySelector('#dapply').addEventListener('change', (e) => {
    draft.applyStock = e.target.checked;
  });

  root.querySelector('#cancel').onclick = async () => {
    const ok = await confirmDialog('إلغاء الجرد الحالي دون حفظ؟', { okText: 'إلغاء الجرد', danger: true });
    if (!ok) return;
    draft = null;
    refresh();
  };

  root.querySelector('#save').onclick = () => {
    const items = draft.items.map((i) => {
      const countedQty = countedOf(i);
      return {
        productId: i.productId,
        name: i.name,
        barcode: i.barcode,
        unit: i.unit,
        systemQty: i.systemQty,
        countedQty,
        diff: Number((countedQty - i.systemQty).toFixed(2)),
        cost: i.cost,
        price: i.price,
      };
    });
    const record = {
      id: uid(),
      at: new Date().toISOString(),
      items,
      note: draft.note,
      applyStock: draft.applyStock,
    };
    saveInventory(record);
    draft = null;
    toast('تم حفظ الجرد');
    refresh();
    setTimeout(() => printInventory(record, get().settings), 400);
  };

  paintStats();
}

function countedOf(i) {
  const v = Number(i.counted);
  return i.counted === '' || Number.isNaN(v) ? Number(i.systemQty) : v;
}

function diffOf(i) {
  return Number((countedOf(i) - Number(i.systemQty)).toFixed(2));
}

function diffText(i) {
  const d = diffOf(i);
  if (d === 0) return 'مطابق';
  return `${d > 0 ? '+' : ''}${num(d)}`;
}

function diffClass(i) {
  const d = diffOf(i);
  if (d === 0) return 'ok';
  return d > 0 ? 'up' : 'down';
}
