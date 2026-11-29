import { round, sum } from '../utils.js';

export function computeTotals(sales, expenses) {
  const revenue = round(sum(sales, (s) => s.total));
  const cost = round(sum(sales, (s) => s.cost));
  const exp = round(sum(expenses, (e) => e.amount));
  const gross = round(revenue - cost);
  return { revenue, cost, gross, exp, net: round(gross - exp), count: sales.length };
}

export function topProducts(sales, limit = 6) {
  const map = new Map();
  for (const s of sales) {
    for (const i of s.items) {
      const key = i.productId || i.name;
      const row = map.get(key) || { name: i.name, qty: 0, revenue: 0, profit: 0 };
      row.qty += Number(i.qty) || 0;
      row.revenue += (Number(i.qty) || 0) * (Number(i.salePrice) || 0);
      row.profit += (Number(i.qty) || 0) * ((Number(i.salePrice) || 0) - (Number(i.costPrice) || 0));
      map.set(key, row);
    }
  }
  return [...map.values()]
    .map((r) => ({ ...r, qty: round(r.qty), revenue: round(r.revenue), profit: round(r.profit) }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, limit);
}
