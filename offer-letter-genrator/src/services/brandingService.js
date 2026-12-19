import { supabase } from '../lib/supabaseClient';
import { handleServiceCall, compressAndUploadToStorage } from './serviceHelpers';

export async function fetchChapterBranding(chapterCode) {
  return handleServiceCall(async () => {
    const { data, error } = await supabase
      .from('chapter_branding')
      .select('*')
      .eq('chapter_code', chapterCode)
      .single();
    if (error && error.code !== 'PGRST116') throw error;
    return data || null;
  }, 'brandingService.fetchChapterBranding');
}

export async function saveChapterBranding(chapterCode, brandingPayload) {
  return handleServiceCall(async () => {
    const payload = { ...brandingPayload, chapter_code: chapterCode, updated_at: new Date().toISOString() };
    const { data, error } = await supabase
      .from('chapter_branding')
      .upsert(payload, { onConflict: 'chapter_code' })
      .select()
      .single();
    if (error) throw error;
    return data;
  }, 'brandingService.saveChapterBranding');
}

export async function uploadBrandingAsset(fileOrDataUrl, chapterCode, assetKind = 'logo') {
  return handleServiceCall(async () => {
    return await compressAndUploadToStorage(fileOrDataUrl, 'chapter-assets', `${chapterCode}/${assetKind}`);
  }, 'brandingService.uploadBrandingAsset');
}
