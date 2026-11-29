// تخزين محلي بالكامل (بدون أي خدمة سحابية أو Firebase)
import { round } from './utils.js';

const KEY = 'baqala-data-v1';

const defaults = () => ({
  settings: {
    shopName: 'بقالة',
    currency: 'ر.ي',
    phone: '',
    lowStock: 5,
    weekStart: 'sat',
  },
  products: [],
  sales: [],
  expenses: [],
  inventories: [],
  lastBackup: null,
});

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    return {
      ...defaults(),
      ...parsed,
      settings: { ...defaults().settings, ...(parsed.settings || {}) },
    };
  } catch (err) {
    console.warn('تعذر قراءة البيانات المحفوظة', err);
    return defaults();
  }
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (err) {
    console.error('تعذر الحفظ', err);
  }
}

export const get = () => state;

export function setSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  save();
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- المنتجات ----------
export function findByBarcode(code) {
  const c = String(code || '').trim();
  if (!c) return null;
  return state.products.find((p) => String(p.barcode || '').trim() === c) || null;
}

export function addProduct(data) {
  const product = {
    id: uid(),
    barcode: String(data.barcode || '').trim(),
    name: String(data.name || '').trim(),
    specs: String(data.specs || '').trim(),
    unit: data.unit || 'قطعة',
    salePrice: round(data.salePrice),
    costPrice: round(data.costPrice),
    stock: round(data.stock),
    createdAt: new Date().toISOString(),
  };
  state.products.unshift(product);
  save();
  return product;
}

export function updateProduct(id, patch) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return null;
  Object.assign(p, patch, { salePrice: round(patch.salePrice ?? p.salePrice), costPrice: round(patch.costPrice ?? p.costPrice), stock: round(patch.stock ?? p.stock) });
  save();
  return p;
}

export function deleteProduct(id) {
  state.products = state.products.filter((p) => p.id !== id);
  save();
}

export function adjustStock(id, delta) {
  const p = state.products.find((x) => x.id === id);
  if (!p) return;
  p.stock = round((Number(p.stock) || 0) + Number(delta || 0));
  save();
}

// ---------- المبيعات ----------
export function recordSale(items, note = '') {
  const clean = items.map((i) => ({
    productId: i.productId,
    name: i.name,
    unit: i.unit,
    barcode: i.barcode || '',
    qty: round(i.qty),
    salePrice: round(i.salePrice),
    costPrice: round(i.costPrice),
  }));
  const total = round(clean.reduce((s, i) => s + i.qty * i.salePrice, 0));
  const cost = round(clean.reduce((s, i) => s + i.qty * i.costPrice, 0));
  const sale = {
    id: uid(),
    at: new Date().toISOString(),
    items: clean,
    total,
    cost,
    profit: round(total - cost),
    note: String(note || ''),
  };
  state.sales.unshift(sale);
  for (const it of clean) {
    const p = state.products.find((x) => x.id === it.productId);
    if (p) p.stock = round((Number(p.stock) || 0) - it.qty);
  }
  save();
  return sale;
}

export function deleteSale(id) {
  const sale = state.sales.find((s) => s.id === id);
  if (!sale) return;
  for (const it of sale.items) {
    const p = state.products.find((x) => x.id === it.productId);
    if (p) p.stock = round((Number(p.stock) || 0) + it.qty);
  }
  state.sales = state.sales.filter((s) => s.id !== id);
  save();
}

// ---------- المصروفات ----------
export function addExpense(data) {
  const expense = {
    id: uid(),
    at: data.at || new Date().toISOString(),
    category: data.category || 'أخرى',
    amount: round(data.amount),
    note: String(data.note || ''),
  };
  state.expenses.unshift(expense);
  save();
  return expense;
}

export function deleteExpense(id) {
  state.expenses = state.expenses.filter((e) => e.id !== id);
  save();
}

// ---------- الجرد ----------
export function saveInventory(record) {
  state.inventories.unshift(record);
  if (record.applyStock) {
    for (const it of record.items) {
      const p = state.products.find((x) => x.id === it.productId);
      if (p) p.stock = round(it.countedQty);
    }
  }
  save();
  return record;
}

export function deleteInventory(id) {
  state.inventories = state.inventories.filter((i) => i.id !== id);
  save();
}

// ---------- النسخ الاحتياطي ----------
export function exportPayload() {
  return {
    app: 'baqala-manager',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    products: state.products,
    sales: state.sales,
    expenses: state.expenses,
    inventories: state.inventories,
  };
}

export function importPayload(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.products)) {
    throw new Error('ملف النسخة الاحتياطية غير صالح');
  }
  state = {
    ...defaults(),
    settings: { ...defaults().settings, ...(data.settings || {}) },
    products: data.products || [],
    sales: Array.isArray(data.sales) ? data.sales : [],
    expenses: Array.isArray(data.expenses) ? data.expenses : [],
    inventories: Array.isArray(data.inventories) ? data.inventories : [],
    lastBackup: new Date().toISOString(),
  };
  save();
  return state;
}

export function markBackup() {
  state.lastBackup = new Date().toISOString();
  save();
}

export function clearAll() {
  state = defaults();
  save();
}
