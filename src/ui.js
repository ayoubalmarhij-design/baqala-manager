// عناصر واجهة مشتركة: تنبيهات، نوافذ، تأكيد، مسح بالكاميرا
import { esc } from './utils.js';
import { startScanner } from './scan.js';

export function toast(msg, kind = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => {
    el.classList.remove('in');
    setTimeout(() => el.remove(), 250);
  }, 2400);
}

export function modal(html, { onMount, className = '' } = {}) {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="sheet ${className}" role="dialog" aria-modal="true">
      <button class="sheet-close" aria-label="إغلاق">✕</button>
      <div class="sheet-body">${html}</div>
    </div>`;
  document.body.appendChild(overlay);
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    overlay.classList.add('out');
    setTimeout(() => overlay.remove(), 180);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('.sheet-close').onclick = close;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });
  onMount?.(overlay.querySelector('.sheet-body'), close);
  return close;
}

export function confirmDialog(message, { okText = 'تأكيد', danger = false } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const finish = (val, close) => {
      if (answered) return;
      answered = true;
      close();
      resolve(val);
    };
    modal(
      `<p class="confirm-msg">${esc(message)}</p>
       <div class="row gap end">
         <button class="btn ghost" data-no>إلغاء</button>
         <button class="btn ${danger ? 'danger' : 'primary'}" data-yes>${esc(okText)}</button>
       </div>`,
      {
        onMount(body, close) {
          body.querySelector('[data-no]').onclick = () => finish(false, close);
          body.querySelector('[data-yes]').onclick = () => finish(true, close);
        },
      }
    );
  });
}

export function scanModal(onResult) {
  return modal(
    `<h3 class="sheet-title">مسح الباركود</h3>
     <div class="scan-wrap">
       <video id="scanVideo" playsinline muted></video>
       <div class="scan-frame"></div>
       <div class="scan-msg" id="scanMsg">جارٍ تشغيل الكاميرا…</div>
     </div>
     <p class="hint">قرّب الكاميرا من الباركود. إذا لم تعمل الكاميرا يمكنك كتابة الرقم يدويًا.</p>`,
    {
      className: 'scan-sheet',
      onMount(body, close) {
        const video = body.querySelector('#scanVideo');
        const msg = body.querySelector('#scanMsg');
        let stopFn = null;
        startScanner(video, (code) => {
          close();
          onResult(code);
        })
          .then((stop) => {
            stopFn = stop;
            msg.textContent = 'وجّه الكاميرا نحو الباركود';
          })
          .catch((err) => {
            msg.innerHTML = `تعذر تشغيل الكاميرا: ${esc(err.message || err)}<br><span class="muted">تأكد من السماح بالكاميرا ومن فتح التطبيق عبر HTTPS</span>`;
          });
        const observer = new MutationObserver(() => {
          if (!document.body.contains(video)) {
            stopFn?.();
            observer.disconnect();
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      },
    }
  );
}
