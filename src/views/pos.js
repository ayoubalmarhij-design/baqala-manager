import { findByBarcode, get, recordSale } from '../store.js';
import { esc, money, num, refresh } from '../utils.js';
import { modal, scanModal, toast } from '../ui.js';
import { openProductForm } from './products.js';
import { printReceipt } from '../print.js';

let cart = []; // {productId, name, unit, barcode, qty, salePrice, costPrice}

export function renderPos(root) {
  const { settings, sales } = get();
  const cur = settings.currency;
  const products = get().products;

  root.innerHTML = `
    <div class="pos">
      <section class="card scan-card">
        <div class="row gap">
          <input class="input big num" id="bc" inputmode="numeric" autocomplete="off"
                 placeholder="امسح الباركود أو اكتبه ثم Enter" />
          <button class="btn primary icon big" id="cam">📷</button>
        </div>
        <div class="muted small" id="scanHint">جارٍ المسح… جاهز</div>
      </section>

      <section class="card">
        <div class="row between">
          <h3>السلة <span class="count" id="cCount">0</span></h3>
          <button class="btn tiny ghost" id="clearCart">تفريغ</button>
        </div>
        <div id="cartBody"></div>
        <div class="totals" id="totals"></div>
        <button class="btn primary big block" id="checkout">إتمام البيع</button>
      </section>

      <section class="card">
        <h3>بيع سريع بنقرة واحدة</h3>
        <div class="chips" id="quick"></div>
        <p class="hint">الأصناف الأكثر مبيعًا تظهر أولًا حسب سجل مبيعاتك.</p>
      </section>

      <section class="card">
        <h3>إضافة يدوية بدون باركود</h3>
        <input class="input" id="search" placeholder="اكتب اسم المنتج…">
        <div id="searchRes" class="list compact"></div>
      </section>
    </div>`;

  const bc = root.querySelector('#bc');
  const cartBody = root.querySelector('#cartBody');
  const totalsEl = root.querySelector('#totals');
  const quick = root.querySelector('#quick');
  const searchRes = root.querySelector('#searchRes');

  const addToCart = (p, qty = 1) => {
    const line = cart.find((c) => c.productId === p.id);
    if (line) line.qty = Number((line.qty + qty).toFixed(2));
    else cart.push({ productId: p.id, name: p.name, unit: p.unit, barcode: p.barcode, qty, salePrice: Number(p.salePrice) || 0, costPrice: Number(p.costPrice) || 0 });
    paintCart();
    toast(`${p.name} أُضيف للسلة`);
  };

  const paintCart = () => {
    root.querySelector('#cCount').textContent = num(cart.length);
    if (!cart.length) {
      cartBody.innerHTML = `<div class="empty">السلة فارغة — امسح باركود أو اختر صنفًا</div>`;
    } else {
      cartBody.innerHTML = cart
        .map(
          (c, i) => `<div class="cart-line">
        <div class="cl-main">
          <div class="item-title">${esc(c.name)}</div>
          <div class="item-sub"><span class="chip">${esc(c.unit)}</span>
            <span class="muted small">سعر الوحدة:</span>
            <input class="input tiny-input num" inputmode="decimal" value="${num(c.salePrice)}" data-price="${i}">
          </div>
        </div>
        <div class="qty">
          <button class="btn tiny" data-dec="${i}">−</button>
          <input class="input qty-input num" inputmode="decimal" value="${num(c.qty)}" data-qty="${i}">
          <button class="btn tiny" data-inc="${i}">+</button>
        </div>
        <div class="cl-total num">${money(c.qty * c.salePrice, cur)}</div>
        <button class="btn tiny danger-ghost" data-rm="${i}">✕</button>
      </div>`
        )
        .join('');
    }
    const total = cart.reduce((s, c) => s + c.qty * c.salePrice, 0);
    const cost = cart.reduce((s, c) => s + c.qty * c.costPrice, 0);
    totalsEl.innerHTML = `
      <div class="trow"><span>عدد القطع</span><span class="num">${num(cart.reduce((s, c) => s + c.qty, 0))}</span></div>
      <div class="trow"><span>التكلفة</span><span class="num muted">${money(cost, cur)}</span></div>
      <div class="trow"><span>الربح المتوقع</span><span class="num pos">${money(total - cost, cur)}</span></div>
      <div class="trow total"><span>الإجمالي</span><span class="num">${money(total, cur)}</span></div>`;
  };

  const paintQuick = () => {
    const counts = new Map();
    for (const s of sales) for (const it of s.items) counts.set(it.productId, (counts.get(it.productId) || 0) + it.qty);
    let picks = products
      .filter((p) => p.id)
      .slice()
      .sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0))
      .slice(0, 10);
    if (!picks.length) {
      quick.innerHTML = `<div class="empty">أضف منتجات أولًا لتظهر هنا</div>`;
      return;
    }
    quick.innerHTML = picks
      .map(
        (p) => `<button class="quick-chip" data-quick="${p.id}">
        <span class="qc-name">${esc(p.name)}</span>
        <span class="qc-price num">${money(p.salePrice, cur)}</span>
      </button>`
      )
      .join('');
  };

  const paintSearch = () => {
    const q = root.querySelector('#search').value.trim().toLowerCase();
    if (!q) {
      searchRes.innerHTML = '';
      return;
    }
    const found = products.filter((p) => p.name.toLowerCase().includes(q) || String(p.barcode || '').includes(q)).slice(0, 8);
    searchRes.innerHTML = found.length
      ? found
          .map(
            (p) => `<button class="mini-row" data-pick="${p.id}">
          <span>${esc(p.name)} ${p.specs ? `<span class="muted small">· ${esc(p.specs)}</span>` : ''}</span>
          <span class="num">${money(p.salePrice, cur)}</span></button>`
          )
          .join('')
      : `<button class="mini-row" data-new>لا يوجد منتج بهذا الاسم — <strong>إضافة منتج جديد</strong></button>`;
  };

  // أحداث
  bc.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = bc.value.trim();
    bc.value = '';
    if (!code) return;
    const p = findByBarcode(code);
    if (p) addToCart(p);
    else {
      if (!products.length) return openProductForm({ barcode: code, onSaved: (np) => addToCart(np) });
      modal(
        `<h3 class="sheet-title">باركود غير مسجل</h3>
         <p class="muted">الباركود <span class="mono">${esc(code)}</span> غير موجود في المنتجات.</p>
         <div class="row gap end"><button class="btn ghost" data-close>إغلاق</button>
         <button class="btn primary" data-add>إضافة كمنتج جديد</button></div>`,
        {
          onMount(body, close) {
            body.querySelector('[data-close]').onclick = close;
            body.querySelector('[data-add]').onclick = () => {
              close();
              openProductForm({ barcode: code, onSaved: (np) => addToCart(np) });
            };
          },
        }
      );
    }
  });

  root.querySelector('#cam').onclick = () =>
    scanModal((code) => {
      const p = findByBarcode(code);
      if (p) addToCart(p);
      else {
        toast(`باركود ${code} غير مسجل`, 'warn');
        openProductForm({ barcode: code, onSaved: (np) => addToCart(np) });
      }
    });

  cartBody.addEventListener('click', (e) => {
    const t = e.target;
    if (t.dataset.inc !== undefined) {
      cart[+t.dataset.inc].qty = Number((cart[+t.dataset.inc].qty + 1).toFixed(2));
      paintCart();
    } else if (t.dataset.dec !== undefined) {
      const i = +t.dataset.dec;
      cart[i].qty = Number((cart[i].qty - 1).toFixed(2));
      if (cart[i].qty <= 0) cart.splice(i, 1);
      paintCart();
    } else if (t.dataset.rm !== undefined) {
      cart.splice(+t.dataset.rm, 1);
      paintCart();
    }
  });

  cartBody.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.qty !== undefined) {
      const v = Number(t.value);
      if (v > 0) cart[+t.dataset.qty].qty = v;
    }
    if (t.dataset.price !== undefined) {
      const v = Number(t.value);
      if (v >= 0) cart[+t.dataset.price].salePrice = v;
    }
    const total = cart.reduce((s, c) => s + c.qty * c.salePrice, 0);
    const cost = cart.reduce((s, c) => s + c.qty * c.costPrice, 0);
    root.querySelector('#totals').innerHTML = `
      <div class="trow"><span>عدد القطع</span><span class="num">${num(cart.reduce((s, c) => s + c.qty, 0))}</span></div>
      <div class="trow"><span>التكلفة</span><span class="num muted">${money(cost, cur)}</span></div>
      <div class="trow"><span>الربح المتوقع</span><span class="num pos">${money(total - cost, cur)}</span></div>
      <div class="trow total"><span>الإجمالي</span><span class="num">${money(total, cur)}</span></div>`;
  });

  root.querySelector('#clearCart').onclick = () => {
    cart = [];
    paintCart();
  };

  root.querySelector('#checkout').onclick = () => {
    if (!cart.length) return toast('السلة فارغة', 'warn');
    const sale = recordSale(cart, '');
    cart = [];
    paintCart();
    paintQuick();
    refresh();
    modal(
      `<h3 class="sheet-title">تم تسجيل البيع ✅</h3>
       <div class="receipt-summary">
         <div class="trow"><span>عدد الأصناف</span><span class="num">${num(sale.items.length)}</span></div>
         <div class="trow"><span>التكلفة</span><span class="num muted">${money(sale.cost, cur)}</span></div>
         <div class="trow"><span>الربح</span><span class="num pos">${money(sale.profit, cur)}</span></div>
         <div class="trow total"><span>الإجمالي</span><span class="num">${money(sale.total, cur)}</span></div>
       </div>
       <div class="row gap end">
         <button class="btn ghost" data-close>تم</button>
         <button class="btn primary" data-print>🖨️ طباعة الفاتورة</button>
       </div>`,
      {
        onMount(body, close) {
          body.querySelector('[data-close]').onclick = close;
          body.querySelector('[data-print]').onclick = () => printReceipt(sale, get().settings);
        },
      }
    );
  };

  quick.addEventListener('click', (e) => {
    const b = e.target.closest('[data-quick]');
    if (!b) return;
    const p = products.find((x) => x.id === b.dataset.quick);
    if (p) addToCart(p);
  });

  root.querySelector('#search').addEventListener('input', paintSearch);
  searchRes.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const p = products.find((x) => x.id === pick.dataset.pick);
      if (p) addToCart(p);
      root.querySelector('#search').value = '';
      paintSearch();
      return;
    }
    if (e.target.closest('[data-new]')) openProductForm({ onSaved: (np) => addToCart(np) });
  });

  paintCart();
  paintQuick();
  setTimeout(() => {
    if (document.body.contains(bc)) bc.focus();
  }, 120);
}
