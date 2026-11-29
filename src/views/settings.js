import { clearAll, exportPayload, get, importPayload, markBackup, setSettings } from '../store.js';
import { arDate, download, esc, money, num, refresh, sum } from '../utils.js';
import { confirmDialog, toast } from '../ui.js';

export function renderSettings(root) {
  const { settings, products, sales, expenses, inventories, lastBackup } = get();
  const lowCount = products.filter((p) => Number(p.stock) <= Number(settings.lowStock)).length;
  const stockValue = sum(products, (p) => Number(p.stock) * Number(p.costPrice));

  root.innerHTML = `
    <div class="page-head"><h2>الإعدادات والنسخ الاحتياطي</h2></div>

    <section class="card">
      <h3>بيانات المحل</h3>
      <div class="form">
        <label class="field"><span>اسم المحل</span><input class="input" id="s-name" value="${esc(settings.shopName)}"></label>
        <div class="grid2">
          <label class="field"><span>العملة</span><input class="input" id="s-cur" value="${esc(settings.currency)}" placeholder="ر.ي"></label>
          <label class="field"><span>حد التنبيه للمخزون</span><input class="input num" id="s-low" inputmode="numeric" value="${esc(settings.lowStock)}"></label>
        </div>
        <label class="field"><span>رقم الهاتف (يظهر في التقارير)</span><input class="input" id="s-phone" inputmode="tel" value="${esc(settings.phone)}"></label>
        <button class="btn primary block" id="s-save">حفظ الإعدادات</button>
      </div>
    </section>

    <section class="card">
      <h3>النسخ الاحتياطي والمشاركة</h3>
      <p class="muted small">النسخة تحتوي كل المنتجات والمبيعات والمصروفات وكشوف الجرد. تُحفظ كملف على هاتفك ويمكنك إرسالها إلى واتساب أو تلجرام أو Google Drive.</p>
      <div class="row gap wrap">
        <button class="btn primary" id="backup-share">📤 نسخة احتياطية ومشاركة</button>
        <button class="btn" id="backup-save">⬇️ حفظ على الهاتف</button>
        <button class="btn" id="restore">♻️ استعادة نسخة</button>
      </div>
      <p class="hint">آخر نسخة احتياطية: ${lastBackup ? esc(arDate(new Date(lastBackup))) : 'لم تُنشئ نسخة بعد'}</p>
      <input type="file" id="restore-file" accept="application/json,.json" hidden>
    </section>

    <section class="card">
      <h3>ملخص البيانات</h3>
      <div class="kv"><span>المنتجات</span><span class="num">${num(products.length)}</span></div>
      <div class="kv"><span>أصناف منخفضة المخزون</span><span class="num ${lowCount ? 'negv' : ''}">${num(lowCount)}</span></div>
      <div class="kv"><span>قيمة المخزون بالتكلفة</span><span class="num">${money(stockValue, settings.currency)}</span></div>
      <div class="kv"><span>المبيعات المسجلة</span><span class="num">${num(sales.length)}</span></div>
      <div class="kv"><span>المصروفات المسجلة</span><span class="num">${num(expenses.length)}</span></div>
      <div class="kv"><span>كشوف الجرد</span><span class="num">${num(inventories.length)}</span></div>
    </section>

    <section class="card">
      <h3>تثبيت التطبيق على الهاتف</h3>
      <p class="muted small">افتح التطبيق من متصفح الهاتف ثم اضغط «تثبيت» أو «إضافة إلى الشاشة الرئيسية» ليعمل كتطبيق مستقل بدون إنترنت.</p>
      <button class="btn block" id="install">📲 تثبيت التطبيق</button>
    </section>

    <section class="card danger-zone">
      <h3>حذف البيانات</h3>
      <p class="muted small">سيتم حذف كل شيء من هذا الجهاز. أنشئ نسخة احتياطية أولًا.</p>
      <button class="btn danger block" id="reset">حذف جميع البيانات</button>
    </section>

    <p class="muted small center" style="padding:8px 0 4px">تطبيق إدارة البقالة — يعمل محليًا على جهازك بدون Firebase أو أي خدمة سحابية</p>`;

  root.querySelector('#s-save').onclick = () => {
    setSettings({
      shopName: root.querySelector('#s-name').value.trim() || 'بقالة',
      currency: root.querySelector('#s-cur').value.trim() || 'ر.ي',
      phone: root.querySelector('#s-phone').value.trim(),
      lowStock: Number(root.querySelector('#s-low').value) || 0,
    });
    toast('تم حفظ الإعدادات');
    refresh();
  };

  root.querySelector('#backup-share').onclick = () => runBackup(true);
  root.querySelector('#backup-save').onclick = () => runBackup(false);

  root.querySelector('#restore').onclick = () => root.querySelector('#restore-file').click();
  root.querySelector('#restore-file').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const ok = await confirmDialog(
        `استعادة نسخة احتياطية تحتوي ${data.products?.length || 0} منتجًا و${data.sales?.length || 0} فاتورة؟ سيتم استبدال البيانات الحالية.`,
        { okText: 'استعادة', danger: true }
      );
      if (!ok) {
        e.target.value = '';
        return;
      }
      importPayload(data);
      toast('تمت استعادة النسخة الاحتياطية');
      refresh();
    } catch (err) {
      toast(err.message || 'تعذر قراءة الملف', 'err');
    } finally {
      e.target.value = '';
    }
  };

  root.querySelector('#install').onclick = async () => {
    const prompt = window.__installPrompt;
    if (prompt) {
      prompt.prompt();
      await prompt.userChoice;
      window.__installPrompt = null;
    } else {
      toast('من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية»', 'warn');
    }
  };

  root.querySelector('#reset').onclick = async () => {
    const ok = await confirmDialog('حذف كل البيانات نهائيًا من هذا الجهاز؟', { okText: 'حذف الكل', danger: true });
    if (!ok) return;
    clearAll();
    toast('تم حذف البيانات');
    refresh();
  };
}

async function runBackup(share) {
  const data = exportPayload();
  const payload = JSON.stringify(data, null, 2);
  const filename = `baqala-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([payload], filename, { type: 'application/json' });

  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title: 'نسخة احتياطية — بقالتي',
        text: 'نسخة احتياطية لبيانات محل البقالة',
      });
      markBackup();
      toast('تم تجهيز النسخة للمشاركة');
      refresh();
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  download(new Blob([payload], { type: 'application/json' }), filename);
  markBackup();
  toast('تم حفظ النسخة الاحتياطية على الجهاز');
  refresh();
}
