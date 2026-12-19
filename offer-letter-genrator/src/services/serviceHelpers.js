import { supabase } from '../lib/supabaseClient';

/**
 * Shared error wrapper for all domain services.
 */
export async function handleServiceCall(fn, contextLabel = 'Service') {
  try {
    const result = await fn();
    return { ok: true, data: result, error: null };
  } catch (err) {
    console.error(`[${contextLabel}]`, err);
    return {
      ok: false,
      data: null,
      error: err?.message || 'Unexpected service error'
    };
  }
}

/**
 * Client-side image compression (Canvas -> WebP/JPEG) + upload to Supabase Storage.
 * Returns storage path only (no base64 persisted in DB).
 */
export async function compressImageBlob(fileOrDataUrl, maxWidth = 1280, quality = 0.82) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fileOrDataUrl;
  }

  let srcUrl = null;
  let revoke = false;
  if (typeof fileOrDataUrl === 'string') {
    srcUrl = fileOrDataUrl;
  } else if (fileOrDataUrl instanceof Blob) {
    srcUrl = URL.createObjectURL(fileOrDataUrl);
    revoke = true;
  } else {
    return fileOrDataUrl;
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = srcUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob || fileOrDataUrl), 'image/webp', quality);
    });
  } catch {
    return fileOrDataUrl;
  } finally {
    if (revoke && srcUrl) URL.revokeObjectURL(srcUrl);
  }
}

export async function compressAndUploadToStorage(fileOrDataUrl, bucket = 'chapter-assets', pathPrefix = 'general') {
  const compressed = await compressImageBlob(fileOrDataUrl);
  const safePath = `${pathPrefix}/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.webp`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(safePath, compressed, { upsert: true, contentType: 'image/webp' });

  if (error) throw error;

  const { data: pub } = supabase.storage.from(bucket).getPublicUrl(safePath);
  return {
    path: safePath,
    bucket,
    publicUrl: pub?.publicUrl || null
  };
}
