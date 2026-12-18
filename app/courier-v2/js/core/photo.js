/* photos picked or taken in the fleet pages: made smaller in the phone, then stored in the user's own folder */
import { CONFIG } from '../config.js';
import * as api from './api.js';
import { S } from './store.js';
import { today, uid12 } from './util.js';

/* long side at most 2048 px, JPEG; steps the quality down if it would pass the storage limit */
export async function shrink(file) {
  if (!/^image\//.test(file.type || '') || /gif$/i.test(file.type)) return file;
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { try { bmp = await createImageBitmap(file); } catch (e2) { return file; } }
  const k = Math.min(1, CONFIG.photoMaxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  let q = CONFIG.photoQuality, blob = null;
  for (let i = 0; i < 4; i++) {
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (!blob || blob.size <= CONFIG.photoMaxBytes) break;
    q -= 0.12;
  }
  return blob ? new File([blob], (file.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
}

/* upload; answers the file record kept in the maintenance report (extra: e.g. { side: 'front' }) */
export async function store(file, extra = {}) {
  const f = await shrink(file);
  const id = 'F-' + uid12();
  const path = `${S.me.empId || 'unlinked'}/mnt/${id}-${String(f.name || 'photo.jpg').replace(/[^A-Za-z0-9._-]/g, '_')}`;
  await api.upload(CONFIG.filesBucket, path, f, f.type);
  return { id, name: f.name, type: f.type || 'image/jpeg', size: f.size, kind: 'photo', at: today(), by: S.me.name, path, ...extra };
}

/* a short-lived link to show a stored photo */
const urls = new Map();
export async function url(path) {
  const hit = urls.get(path); if (hit && hit.until > Date.now()) return hit.u;
  const r = await api.sb.storage.from(CONFIG.filesBucket).createSignedUrl(path, 600);
  if (r.error) throw r.error;
  urls.set(path, { u: r.data.signedUrl, until: Date.now() + 540000 });
  return r.data.signedUrl;
}
/* fill every <img data-path> inside root */
export function fill(root) {
  root.querySelectorAll('img[data-path]').forEach(async img => { try { img.src = await url(img.dataset.path); } catch (e) { img.alt = '×'; } });
}
