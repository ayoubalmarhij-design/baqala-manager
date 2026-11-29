import { addProduct, deleteProduct, get, updateProduct } from '../store.js';
import { esc, money, num, refresh } from '../utils.js';
import { confirmDialog, modal, scanModal, toast } from '../ui.js';

const UNITS = ['قطعة', 'كرتون', 'كجم', 'لتر', 'علبة', 'كيس', 'حزمة', 'متر'];

export function openProductForm({ product = null, barcode = '', onSaved = null } = {}) {
  const isEdit = Boolean(product?.id);
  const p = product || { barcode, name: '', specs: '', unit: 'قطعة', salePrice: '', costPrice: '', stock: '' };
  modal(
    `<h3 class="sheet-title">${isEdit ? 'تعديل منتج' : 'إضافة منتج جديد'}</h3>
     <div class="form">
       <label class="field">
         <span>الباركود</span>
         <div class="row gap">
           <input class="input num" id="f-barcode" inputmode="numeric" value="${esc(p.barcode)}" placeholder="امسح أو اكتب الباركود">
           <button type="button" class="btn icon" id="f-scan" title="مسح بالكاميرا">📷</button>
         </div>
       </label>
       <label class="field"><span>اسم المنتج *</span><input class="input" id="f-name" value="${esc(p.name)}" placeholder="مثال: أرز بسمتي"></label>
       <label class="field"><span>المواصفات</span><input class="input" id="f-specs" value="${esc(p.specs)}" placeholder="مثال: 5 كجم / عبوة 1 لتر"></label>
       <div class="grid2">
         <label class="field"><span>الوحدة</span>
           <select class="input" id="f-unit">${UNITS.map((u) => `<option ${u === p.unit ? 'selected' : ''}>${u}</option>`).join('')}</select>
         </label>
         <label class="field"><span>الكمية المتوفرة</span><input class="input num" id="f-stock" inputmode="decimal" value="${esc(p.stock)}" placeholder="0"></label>
       </div>
       <div class="grid2">
         <label class="field"><span>سعر البيع *</span><input class="input num" id="f-sale" inputmode="decimal" value="${esc(p.salePrice)}" placeholder="0"></label>
         <label class="field"><span>سعر التكلفة</span><input class="input num" id="f-cost" inputmode="decimal" value="${esc(p.costPrice)}" placeholder="0"></label>
       </div>
       <p class="hint">سعر التكلفة يُستخدم في حساب الأرباح تلقائيًا.</p>
       <div class="row gap end">
         <button class="btn ghost" data-cancel>إلغاء</button>
         <button class="btn primary" data-save>${isEdit ? 'حفظ التعديلات' : 'إضافة المنتج'}</button>
       </div>
     </div>`,
    {
      onMount(body, close) {
        const q = (id) => body.querySelector(id);
        q('#f-scan').onclick = () =>
          scanModal((code) => {
            q('#f-barcode').value = code;
            toast('تم قراءة الباركود');
          });
        q('[data-cancel]').onclick = close;
        q('[data-save]').onclick = () => {
          const name = q('#f-name').value.trim();
          const sale = Number(q('#f-sale').value);
          if (!name) return toast('اكتب اسم المنتج', 'err');
          if (!(sale > 0)) return toast('اكتب سعر بيع صحيح', 'err');
          const data = {
            barcode: q('#f-barcode').value.trim(),
            name,
            specs: q('#f-specs').value.trim(),
            unit: q('#f-unit').value,
            salePrice: sale,
            costPrice: Number(q('#f-cost').value) || 0,
            stock: Number(q('#f-stock').value) || 0,
          };
          const saved = isEdit ? updateProduct(product.id, data) : addProduct(data);
          close();
          toast(isEdit ? 'تم تحديث المنتج' : 'تمت إضافة المنتج');
          onSaved?.(saved);
          refresh();
        };
        setTimeout(() => q('#f-name').focus(), 120);
      },
    }
  );
}

export function renderProducts(root) {
  const { products, settings } = get();
  const cur = settings.currency;
  root.innerHTML = `
    <div class="page-head">
      <h2>المنتجات <span class="count">${num(products.length)}</span></h2>
      <div class="row gap">
        <button class="btn" id="findScan">📷</button>
        <button class="btn primary" id="addP">+ منتج</button>
      </div>
    </div>
    <input class="input" id="pq" placeholder="ابحث بالاسم أو الباركود…">
    <div id="plist" class="list" style="margin-top:10px"></div>`;

  const list = root.querySelector('#plist');
  const search = root.querySelector('#pq');

  const paint = () => {
    const q = search.value.trim().toLowerCase();
    const items = products.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || String(p.barcode || '').includes(q) || String(p.specs || '').toLowerCase().includes(q)
    );
    if (!items.length) {
      list.innerHTML = `<div class="empty">${products.length ? 'لا توجد نتائج مطابقة' : 'لم تُضف منتجات بعد. ابدأ بإضافة منتج أو امسح باركود.'}</div>`;
      return;
    }
    list.innerHTML = items
      .map((p) => {
        const low = Number(p.stock) <= Number(settings.lowStock);
        return `<div class="item" data-id="${p.id}">
          <div class="item-main">
            <div class="item-title">${esc(p.name)} ${p.specs ? `<span class="muted small">· ${esc(p.specs)}</span>` : ''}</div>
            <div class="item-sub">
              <span class="chip">${esc(p.unit)}</span>
              <span class="chip">بيع ${money(p.salePrice, cur)}</span>
              <span class="chip">تكلفة ${money(p.costPrice, cur)}</span>
              ${p.barcode ? `<span class="chip mono">${esc(p.barcode)}</span>` : ''}
            </div>
          </div>
          <div class="item-side">
            <div class="stock ${low ? 'low' : ''}">${num(p.stock)}</div>
            <div class="muted small">${low ? 'كمية منخفضة' : 'متوفر'}</div>
            <div class="row gap tight">
              <button class="btn tiny" data-edit>تعديل</button>
              <button class="btn tiny danger-ghost" data-del>حذف</button>
            </div>
          </div>
        </div>`;
      })
      .join('');
  };

  list.addEventListener('click', async (e) => {
    const row = e.target.closest('.item');
    if (!row) return;
    const p = products.find((x) => x.id === row.dataset.id);
    if (!p) return;
    if (e.target.closest('[data-edit]')) openProductForm({ product: p });
    if (e.target.closest('[data-del]')) {
      const ok = await confirmDialog(`حذف «${p.name}» من قائمة المنتجات؟ (لن تُحذف مبيعاته السابقة)`, { okText: 'حذف', danger: true });
      if (ok) {
        deleteProduct(p.id);
        toast('تم حذف المنتج');
        refresh();
      }
    }
  });

  search.addEventListener('input', paint);
  root.querySelector('#addP').onclick = () => openProductForm();
  root.querySelector('#findScan').onclick = () =>
    scanModal((code) => {
      const p = products.find((x) => String(x.barcode || '') === code);
      if (p) {
        search.value = code;
        paint();
        toast(`تم العثور على ${p.name}`);
      } else {
        toast('باركود غير مسجل — أضفه كمنتج جديد', 'warn');
        openProductForm({ barcode: code });
      }
    });

  paint();
}
