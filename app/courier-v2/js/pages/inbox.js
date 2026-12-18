/* الإشعارات: رسائل الإدارة (صفوف هذا المندوب فقط) */
import { S, inboxUnread } from '../core/store.js';
import * as api from '../core/api.js';
import { t, ago, fmtDate, fmtTime, lang } from '../core/i18n.js';
import { esc, online } from '../core/util.js';
import { ic, chip, empty, openSheet, toast } from '../core/ui.js';

export async function load() {
  const before = JSON.stringify(S.inbox.items.map(i => [i.id, i.read_at]));
  try {
    S.inbox.items = await api.inbox(S.me.uid);
    S.inbox.loaded = true;
    try { if (navigator.setAppBadge) { const n = inboxUnread(); n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } } catch (e) {}
  } catch (e) { S.inbox.loaded = true; }
  return before !== JSON.stringify(S.inbox.items.map(i => [i.id, i.read_at]));
}

async function mark(ids) {
  ids = ids.filter(id => S.inbox.items.some(i => i.id === id && !i.read_at));
  if (!ids.length || !online()) return;
  try {
    await api.markRead(ids);
    const at = new Date().toISOString();
    S.inbox.items.forEach(i => { if (ids.includes(i.id)) i.read_at = at; });
    window.dispatchEvent(new Event('cv2:render'));
  } catch (e) { toast(t('err.save'), 'bad'); }
}

/* notices the system writes carry an English copy; show the one in the app's language */
const loc = n => (lang() === 'en' && n.meta && n.meta.title_en ? { title: n.meta.title_en, body: n.meta.body_en || n.body } : { title: n.title, body: n.body });

export function render() {
  const items = S.inbox.items, unread = inboxUnread();
  const list = !S.inbox.loaded ? `<div class="mut">${esc(t('nt.loading'))}</div>`
    : items.length ? `<section class="list">${items.map(n => `<button type="button" class="item nt ${n.read_at ? '' : 'unread'}" data-act="ntOpen" data-id="${esc(n.id)}">
        <span class="item-ic">${ic('inbox')}</span>
        <span class="grow"><b class="t14" dir="auto">${esc(loc(n).title)}</b><span class="t13 clamp2" dir="auto">${esc(loc(n).body)}</span><span class="mut t12">${esc([t('nk.' + n.kind), n.sender_name, ago(n.created_at)].filter(Boolean).join(' · '))}</span></span>
        ${n.read_at ? '' : '<i class="udot" aria-hidden="true"></i>'}
      </button>`).join('')}</section>`
    : empty(t('nt.empty'), '', 'inbox');
  return `<div class="page">
    <header class="top"><div class="grow"><h1 class="t22">${esc(t('nt.title'))}</h1><span class="mut t13">${esc(t('nt.sub'))}</span></div></header>
    <div class="row between">${chip(unread ? t('nt.unread', { n: unread }) : t('nt.allRead'), unread ? 'dark' : '')}
      ${unread ? `<button type="button" class="btn ghost sm" data-act="ntReadAll">${ic('check')}${esc(t('nt.readAll'))}</button>` : ''}</div>
    <main class="stack16">${list}</main>
  </div>`;
}

const bodyLines = txt => String(txt || '').replace(/\r\n?/g, '\n').split('\n').map(l => (l.trim() ? `<p dir="auto">${esc(l)}</p>` : '<p class="gap" aria-hidden="true"></p>')).join('');

export function open(id) {
  const n = S.inbox.items.find(x => x.id === id); if (!n) return;
  openSheet({
    title: loc(n).title,
    desc: `${t('nk.' + n.kind)} · ${fmtDate(n.created_at)} · ${fmtTime(n.created_at)}`,
    /* each line takes its own direction: Arabic lines right to left, English lines left to right */
    body: `<div class="t15 nbody">${bodyLines(loc(n).body)}</div>${n.sender_name ? `<p class="mut t13" dir="auto">${esc(t('nt.from'))}: ${esc(n.sender_name)}</p>` : ''}`,
    /* a maintenance notice opens its report */
    foot: n.meta && (n.meta.ref_kind === 'maint' || n.meta.ref_kind === 'accident') && n.meta.ref ? `<button type="button" class="btn dark big" data-act="${S.me && S.me.role === 'technician' ? 'tkOpen' : 'maintDetail'}" data-id="${esc(n.meta.ref)}">${esc(t('act.details'))}</button>` : ''
  });
  mark([n.id]);
}

export const actions = {
  ntOpen: d => open(d.id),
  ntReadAll: () => mark(S.inbox.items.filter(i => !i.read_at).map(i => i.id))
};
