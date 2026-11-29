// مسح الباركود بالكاميرا: BarcodeDetector عند توفره، وإلا مكتبة ZXing
import { BrowserMultiFormatReader } from '@zxing/browser';

export async function startScanner(video, onResult) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('المتصفح لا يدعم الكاميرا');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: 'environment' },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  });

  video.srcObject = stream;
  video.setAttribute('playsinline', 'true');
  video.muted = true;
  await video.play().catch(() => {});

  let stopped = false;
  let timer = null;
  let controls = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearTimeout(timer);
    try {
      controls?.stop();
    } catch (e) {
      /* ignore */
    }
    stream.getTracks().forEach((t) => t.stop());
    if (video.srcObject) video.srcObject = null;
  };

  const emit = (value) => {
    const v = String(value || '').trim();
    if (!v || stopped) return;
    try {
      navigator.vibrate?.(70);
    } catch (e) {
      /* ignore */
    }
    stop();
    onResult(v);
  };

  if ('BarcodeDetector' in window) {
    let detector;
    try {
      detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar', 'qr_code'],
      });
    } catch (e) {
      detector = new window.BarcodeDetector();
    }
    const tick = async () => {
      if (stopped) return;
      try {
        const codes = await detector.detect(video);
        if (codes && codes.length && codes[0].rawValue) {
          emit(codes[0].rawValue);
          return;
        }
      } catch (e) {
        /* تجاهل إطارات غير صالحة */
      }
      if (!stopped) timer = setTimeout(tick, 180);
    };
    timer = setTimeout(tick, 350);
  } else {
    const reader = new BrowserMultiFormatReader();
    controls = await reader.decodeFromVideoElement(video, (result) => {
      if (result) emit(result.getText());
    });
  }

  return stop;
}
