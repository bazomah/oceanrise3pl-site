/* أبطال اليوم: الأسماء فقط، بدون أعداد الطلبات */
import { S } from '../core/store.js';
import { t, fmtDate } from '../core/i18n.js';
import { esc } from '../core/util.js';
import { ic, empty } from '../core/ui.js';

const first = n => esc(String(n || '?').trim().charAt(0) || '?');

export function podium(compact) {
  const tp = S.top3;
  if (tp.ready === null) return `<div class="mut t13">${esc(t('common.loading'))}</div>`;
  if (!tp.ready) return `<div class="mut t13">${esc(t('top3.soonD'))}</div>`;
  if (!tp.list.length) return `<div class="mut t13">${esc(t('top3.emptyD'))}</div>`;
  const by = r => tp.list.find(x => Number(x.rank) === r);
  const col = (r, cls) => {
    const p = by(r); if (!p) return '<div></div>';
    return `<div class="pod ${cls}">
      ${r === 1 ? `<span class="crown">${ic('crown')}</span>` : ''}
      <span class="pod-av">${first(p.name)}</span>
      <b class="${r === 1 ? 't14' : 't13'} center">${esc(p.name)}</b>
      <span class="pod-step">${esc(t('top3.r' + r))}</span>
    </div>`;
  };
  return `<div class="podium ${compact ? 'compact' : ''}">${col(2, 'p2')}${col(1, 'p1')}${col(3, 'p3')}</div>`;
}

export function render() {
  const tp = S.top3;
  let body;
  if (tp.ready === false) body = empty(t('top3.soonT'), t('top3.soonD'), 'crown');
  else if (tp.ready && !tp.list.length) body = empty(t('top3.emptyT'), t('top3.emptyD'), 'crown');
  else body = `<section class="card pad16 stack16">${podium(false)}<div class="hr"></div><p class="t14 center">${esc(t('top3.reward'))}</p></section>`;
  return `<div class="page">
    <header class="top"><a class="icon-btn" href="#/home" aria-label="${esc(t('act.back'))}">${ic('back')}</a>
      <div class="grow"><h1 class="t22">${esc(t('top3.title'))}</h1><span class="mut t13">${esc(tp.day ? fmtDate(tp.day) : t('top3.sub'))}</span></div></header>
    <main class="stack16">${body}<p class="mut t12 center">${esc(t('top3.rules'))}</p></main>
  </div>`;
}
