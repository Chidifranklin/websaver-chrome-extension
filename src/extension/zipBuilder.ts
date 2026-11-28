import JSZip from 'jszip';
import { ExtensionConfig } from './types';
import { generateExtensionFiles } from './extensionFiles';

/**
 * Renders crisp PNG icons (16x16, 48x48, 128x128) on an HTML5 Canvas
 * so the downloaded Chrome extension loads cleanly with zero missing assets.
 */
export function renderExtensionIconPng(size: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }

    const r = Math.round(size * 0.22);

    // Rounded Cobalt/Slate square background
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.lineTo(size - r, 0);
    ctx.quadraticCurveTo(size, 0, size, r);
    ctx.lineTo(size, size - r);
    ctx.quadraticCurveTo(size, size, size - r, size);
    ctx.lineTo(r, size);
    ctx.quadraticCurveTo(0, size, 0, size - r);
    ctx.lineTo(0, r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#2563EB');
    grad.addColorStop(1, '#1D4ED8');
    ctx.fillStyle = grad;
    ctx.fill();

    // Clean geometric bookmark-arrow glyph
    ctx.fillStyle = '#FFFFFF';
    const padX = size * 0.27;
    const padTop = size * 0.2;
    const width = size - padX * 2;
    const height = size * 0.6;
    const notchDepth = size * 0.14;
    const cr = Math.max(1.2, size * 0.06);

    ctx.beginPath();
    ctx.moveTo(padX + cr, padTop);
    ctx.lineTo(padX + width - cr, padTop);
    ctx.quadraticCurveTo(padX + width, padTop, padX + width, padTop + cr);
    ctx.lineTo(padX + width, padTop + height);
    ctx.lineTo(size / 2, padTop + height - notchDepth);
    ctx.lineTo(padX, padTop + height);
    ctx.lineTo(padX, padTop + cr);
    ctx.quadraticCurveTo(padX, padTop, padX + cr, padTop);
    ctx.closePath();
    ctx.fill();

    // Small cobalt accent line inside bookmark for 48px+ icons
    if (size >= 48) {
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = Math.max(2, size * 0.055);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(size * 0.4, size * 0.45);
      ctx.lineTo(size * 0.47, size * 0.52);
      ctx.lineTo(size * 0.61, size * 0.37);
      ctx.stroke();
    }

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode icon PNG'));
    }, 'image/png');
  });
}

export async function downloadExtensionZip(config: ExtensionConfig): Promise<void> {
  const zip = new JSZip();
  const root = zip.folder('websaver-chrome-extension');
  if (!root) throw new Error('Unable to initialize zip archive');

  const files = generateExtensionFiles(config);
  for (const file of files) {
    root.file(file.path, file.content);
  }

  const iconsFolder = root.folder('icons');
  if (iconsFolder) {
    const sizes = [16, 48, 128];
    const blobs = await Promise.all(sizes.map((s) => renderExtensionIconPng(s)));
    sizes.forEach((size, idx) => {
      iconsFolder.file(`icon${size}.png`, blobs[idx]);
    });
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(zipBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'websaver-chrome-extension.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
