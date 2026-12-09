import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const A4_W = 210;
const A4_H = 297;

export async function downloadCvPdf(filename = 'Kabenyuk-Nikolay-CV.pdf') {
  const root = document.getElementById('pdf-resume');
  if (!root) throw new Error('pdf-resume not found');

  root.classList.add('is-capturing');
  try {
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
