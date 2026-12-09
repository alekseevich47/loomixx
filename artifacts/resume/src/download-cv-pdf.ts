const A4_W = 210;
const A4_H = 297;

const PDF_ROOT_ID = 'pdf-resume';

/** Макет PDF рендерится только по кнопке, поэтому ждём его появления (пара кадров). */
function waitForRoot(timeoutMs = 2000): Promise<HTMLElement> {
  const started = performance.now();

  return new Promise((resolve, reject) => {
    const tick = () => {
      const el = document.getElementById(PDF_ROOT_ID);
      if (el) return resolve(el);
      if (performance.now() - started > timeoutMs) return reject(new Error('pdf-resume not found'));
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/** html2canvas рисует уже загруженные картинки — ждём их, иначе кадр будет пустым. */
function waitForImages(root: HTMLElement) {
  const pending = Array.from(root.querySelectorAll('img'))
    .filter((img) => !img.complete)
    .map(
      (img) =>
        new Promise<void>((resolve) => {
          img.addEventListener('load', () => resolve(), { once: true });
          img.addEventListener('error', () => resolve(), { once: true });
        }),
    );
  return Promise.all(pending);
}

export async function downloadCvPdf(filename = 'Kabenyuk-Nikolay-CV.pdf') {
  // html2canvas + jsPDF тяжёлые (~700 КБ) — грузим только при экспорте.
  const [root, { default: html2canvas }, { jsPDF }] = await Promise.all([
    waitForRoot(),
    import('html2canvas'),
    import('jspdf'),
  ]);

  root.classList.add('is-capturing');
  try {
    await document.fonts?.ready;
    await waitForImages(root);

    const canvas = await html2canvas(root, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#f7f7f5',
      logging: false,
      width: root.scrollWidth,
      height: root.scrollHeight,
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const img = canvas.toDataURL('image/jpeg', 0.93);
    const ratio = canvas.height / canvas.width;
    let drawH = A4_W * ratio;
    let drawW = A4_W;

    if (drawH > A4_H) {
      drawH = A4_H;
      drawW = A4_H / ratio;
    }

    const offsetX = (A4_W - drawW) / 2;
    pdf.addImage(img, 'JPEG', offsetX, 0, drawW, drawH);

    const rootW = root.offsetWidth || 1;
    const rootH = root.offsetHeight || 1;
    const rootRect = root.getBoundingClientRect();

    root.querySelectorAll<HTMLAnchorElement>('a.pdf-link[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (!href) return;
      const r = a.getBoundingClientRect();
      pdf.link(
        offsetX + ((r.left - rootRect.left) / rootW) * drawW,
        ((r.top - rootRect.top) / rootH) * drawH,
        Math.max((r.width / rootW) * drawW, 10),
        Math.max((r.height / rootH) * drawH, 3.5),
        { url: href },
      );
    });

    pdf.save(filename);
  } finally {
    root.classList.remove('is-capturing');
  }
}
