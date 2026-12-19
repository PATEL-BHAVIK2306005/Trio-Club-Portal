import { supabase } from '../lib/supabaseClient';

const LOCAL_DOCS_KEY = 'tcq_documents_cache_v1';
const LOCAL_VERSIONS_KEY = 'tcq_document_versions_cache_v1';

function readLocal(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export async function listChapterDocuments(chapter) {
  const localDocs = readLocal(LOCAL_DOCS_KEY, []).filter(d => d.chapter === chapter);
  try {
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .eq('chapter', chapter)
      .order('updated_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      const merged = [
        ...data,
        ...localDocs.filter(ld => !data.some(d => d.id === ld.id))
      ];
      return merged;
    }
  } catch {
    // fallback to local
  }
  return localDocs;
}

export async function saveDocumentRecord(doc) {
  const now = new Date().toISOString();
  const payload = {
    ...doc,
    id: doc.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `doc-${Date.now()}`),
    updated_at: now
  };

  // Update local cache immediately
  const allLocal = readLocal(LOCAL_DOCS_KEY, []);
  const nextLocal = [payload, ...allLocal.filter(d => d.id !== payload.id)];
  writeLocal(LOCAL_DOCS_KEY, nextLocal);

  try {
    const { data, error } = await supabase
      .from('documents')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (!error && data) return { data, source: 'supabase' };
  } catch {
    // fallback
  }

  return { data: payload, source: 'local' };
}

export async function createDocumentVersion(documentId, contentJson, summary = 'Manual snapshot', createdBy = 'User') {
  const allLocal = readLocal(LOCAL_VERSIONS_KEY, []);
  const existingForDoc = allLocal.filter(v => v.document_id === documentId);
  const nextNum = existingForDoc.length + 1;

  const version = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `ver-${Date.now()}`,
    document_id: documentId,
    version_number: nextNum,
    content_json: contentJson,
    summary,
    created_by: createdBy,
    created_at: new Date().toISOString()
  };

  writeLocal(LOCAL_VERSIONS_KEY, [version, ...allLocal].slice(0, 100));

  try {
    await supabase.from('document_versions').insert(version);
  } catch {
    // ignore if table not migrated yet
  }
  return version;
}

export async function listDocumentVersions(documentId) {
  const localVersions = readLocal(LOCAL_VERSIONS_KEY, []).filter(v => v.document_id === documentId);
  try {
    const { data, error } = await supabase
      .from('document_versions')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data) && data.length > 0) {
      return data;
    }
  } catch {
    // fallback
  }
  return localVersions;
}

export async function uploadOriginalDocx(file, chapter) {
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const path = `${chapter}/${safeName}`;

  try {
    const { error } = await supabase.storage
      .from('documents-originals')
      .upload(path, file, { upsert: false, contentType: file.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });

    if (!error) {
      return { path, storedInCloud: true };
    }
  } catch {
    // fallback when bucket is not yet created
  }

  return { path, storedInCloud: false };
}

export async function downloadOriginalDocx(path, fallbackBlob, filename = 'original.docx') {
  if (path) {
    try {
      const { data, error } = await supabase.storage
        .from('documents-originals')
        .download(path);
      if (!error && data) {
        const url = URL.createObjectURL(data);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        return true;
      }
    } catch {
      // fallback to in-memory blob
    }
  }

  if (fallbackBlob) {
    const url = URL.createObjectURL(fallbackBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return true;
  }
  return false;
}

export async function uploadDocumentAsset(fileOrBlob, chapter, filename = 'asset.png') {
  const safeName = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const path = `${chapter}/${safeName}`;

  try {
    const { error } = await supabase.storage
      .from('documents-assets')
      .upload(path, fileOrBlob, { upsert: true });

    if (!error) {
      const { data } = supabase.storage.from('documents-assets').getPublicUrl(path);
      if (data?.publicUrl) return { url: data.publicUrl, path, storedInCloud: true };
    }
  } catch {
    // fallback to Data URL
  }

  const dataUrl = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(fileOrBlob);
  });

  return { url: dataUrl, path, storedInCloud: false };
}
