import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

let cachedWordmarkPng: Buffer | null = null;

async function loadCleanTransparentWordmark(): Promise<Buffer> {
  if (cachedWordmarkPng) return cachedWordmarkPng;

  const sharp = (await import('sharp')).default;
  const wordmarkPath = join(process.cwd(), 'public', 'novora', 'novora-wordmark.png');
  const rawBytes = await readFile(wordmarkPath);

  const { data, info } = await sharp(rawBytes)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const out = Buffer.from(data);
  for (let i = 0; i < out.length; i += 4) {
    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];
    const a = out[i + 3];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);

    if (lum >= 232 && chroma < 18) {
      out[i + 3] = 0;
    } else if (lum >= 204 && chroma < 26) {
      const feather = Math.min(1, Math.max(0, (232 - lum) / 28));
      out[i + 3] = Math.round(a * feather);
    }
  }

  const trimmed = await sharp(out, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .trim({ threshold: 4 })
    .png()
    .toBuffer();

  cachedWordmarkPng = trimmed;
  return trimmed;
}

/**
 * Deterministically stamps the official NOVORA company wordmark cleanly onto
 * the top-left paper margin of every generated sketch (`底稿`).
 * Off-white background pixels are knocked out to true alpha so no rectangular
 * box ever appears on warm watercolor parchment.
 */
export async function stampNovoraLetterheadOnSketch(sketchBytes: Buffer): Promise<Buffer> {
  if (!Buffer.isBuffer(sketchBytes) || sketchBytes.length === 0) {
    throw new Error('Failed to stamp official NOVORA letterhead onto empty sketch buffer.');
  }
  const sharp = (await import('sharp')).default;
  const baseMeta = await sharp(sketchBytes).metadata();
  const width = baseMeta.width ?? 0;
  const height = baseMeta.height ?? 0;
  if (width < 256 || height < 256) {
    throw new Error('Failed to stamp official NOVORA letterhead: invalid sketch dimensions.');
  }

  const cleanMark = await loadCleanTransparentWordmark();
  const targetMarkWidth = Math.max(120, Math.round(width * 0.21));
  const resizedMark = await sharp(cleanMark)
    .resize({ width: targetMarkWidth, kernel: 'lanczos3', withoutEnlargement: false })
    .png()
    .toBuffer();

  const top = Math.max(12, Math.round(height * 0.036));
  const left = Math.max(14, Math.round(width * 0.042));

  const stamped = await sharp(sketchBytes)
    .composite([{ input: resizedMark, top, left, blend: 'over' }])
    .png({ compressionLevel: 9 })
    .toBuffer();

  const outMeta = await sharp(stamped).metadata();
  if (!outMeta.width || outMeta.width < 256 || !outMeta.height || outMeta.height < 256 || stamped.equals(sketchBytes)) {
    throw new Error('Failed to verify official NOVORA letterhead stamp on sketch output.');
  }
  return stamped;
}
