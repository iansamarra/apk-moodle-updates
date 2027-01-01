'use strict';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

function decodeBase64(value) {
  if (typeof value !== 'string' || !value) throw new Error('binary_response_missing');
  const binary = atob(value.replace(/\s/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function safeFilename(value) {
  const cleaned = String(value || 'Blurpp-entrega').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._ ()-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 150);
  const base = cleaned.replace(/\.docx$/i, '') || 'Blurpp-entrega';
  return base + '.docx';
}

function createDriveMoodleIO({
  http,
  fetchImpl = globalThis.fetch,
  FormDataImpl = globalThis.FormData,
  BlobImpl = globalThis.Blob,
  getDriveToken,
  getMoodleToken,
  getMoodleBaseUrl
} = {}) {
  if (typeof http !== 'function' || typeof fetchImpl !== 'function' ||
      typeof FormDataImpl !== 'function' || typeof BlobImpl !== 'function' ||
      typeof getDriveToken !== 'function' || typeof getMoodleToken !== 'function' ||
      typeof getMoodleBaseUrl !== 'function') {
    throw new TypeError('Faltan dependencias del conector Drive/Moodle.');
  }

  async function exportLatestDriveFile(fileId, options = {}) {
    if (typeof fileId !== 'string' || !/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) throw new Error('drive_file_id_invalid');
    const token = await getDriveToken();
    const meta = await http('GET', 'https://www.googleapis.com/drive/v3/files/' +
      encodeURIComponent(fileId) + '?fields=name,mimeType,modifiedTime', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (meta.status !== 200 || !meta.data || meta.data.mimeType !== 'application/vnd.google-apps.document') {
      throw new Error('drive_file_not_google_doc');
    }
    const mimeType = options.mimeType || DOCX_MIME;
    if (mimeType !== DOCX_MIME) throw new Error('drive_export_format_not_allowed');
    const exported = await http('GET', 'https://www.googleapis.com/drive/v3/files/' +
      encodeURIComponent(fileId) + '/export?mimeType=' + encodeURIComponent(mimeType), {
      headers: { Authorization: 'Bearer ' + token },
      binario: true
    });
    if (exported.status !== 200) throw new Error('drive_export_failed');
    const bytes = decodeBase64(exported.data);
    if (!bytes.length || bytes.length > MAX_UPLOAD_BYTES) throw new Error('drive_export_size_invalid');
    return {
      filename: safeFilename(meta.data.name),
      bytes,
      modifiedTime: meta.data.modifiedTime || null,
      mimeType
    };
  }

  async function uploadFile({ filename, bytes } = {}) {
    if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > MAX_UPLOAD_BYTES) {
      throw new Error('moodle_upload_size_invalid');
    }
    const name = safeFilename(filename);
    const token = await getMoodleToken();
    const base = String(await getMoodleBaseUrl() || '').replace(/\/+$/, '');
    const parsed = new URL(base);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error('moodle_base_url_invalid');
    }

    // FormData + Blob preserves the DOCX bytes. Never put binary content in a JS string.
    const form = new FormDataImpl();
    const blob = new BlobImpl([bytes], { type: DOCX_MIME });
    form.append('file_1', blob, name);
    let response;
    try {
      response = await fetchImpl(base + '/webservice/upload.php?token=' + encodeURIComponent(token), {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        body: form
      });
    } catch (error) {
      throw new Error('moodle_upload_network_or_cors: ' + String(error?.message || error));
    }
    if (!response?.ok || response.status !== 200) throw new Error('moodle_file_upload_failed_http_' + (response?.status || 0));
    let data;
    try { data = await response.json(); } catch { throw new Error('moodle_upload_response_invalid'); }
    if (!Array.isArray(data) || !data[0]?.itemid) throw new Error('moodle_file_upload_failed');
    return { itemid: Number(data[0].itemid), filename: name };
  }

  return Object.freeze({ exportLatestDriveFile, uploadFile });
}

const driveMoodleIoApi = { DOCX_MIME, MAX_UPLOAD_BYTES, createDriveMoodleIO, decodeBase64, safeFilename };
if (typeof module !== 'undefined' && module.exports) module.exports = driveMoodleIoApi;
if (typeof window !== 'undefined') window.BlurppDriveMoodleIO = driveMoodleIoApi;
