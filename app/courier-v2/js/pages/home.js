/* الرئيسية: المناوبة، حالة الموقع، أبطال اليوم، الخدمات، ملفي، أدائي */
import { S, myVehicle, vehicleLabel, leaveBalance, leaveTotal } from '../core/store.js';
import { t, fmtDate, fmtTime, lang } from '../core/i18n.js';
import { esc, nf, r2 } from '../core/util.js';
import { ic } from '../core/ui.js';
import { pushBanner } from '../core/push.js';
import { podium } from './top3.js';
import { hotCard } from './hot.js';
import { readyHTML } from './ready.js';
import { isApp } from '../core/native.js';

export const SERVICES = [
  ['leave', 'calendar', 'svc.leave'], ['advance', 'receipt', 'svc.advance'], ['custody', 'briefcase', 'svc.custody'],
  ['general', 'file', 'svc.general'], ['maint', 'wrench', 'svc.maint']
];

const initial = n => esc(String(n || '?').trim().charAt(0) || '?');
function duration(startIso) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(startIso).getTime()) / 60000));
  const h = Math.floor(m / 60);
  return lang() === 'ar' ? `${h} س ${m % 60} د` : `${h}h ${m % 60}m`;
}

function shiftCard() {
  const cur = S.shift.current, v = myVehicle();
  const on = !!cur, due = !on && S.shift.due;
  if (due) return `<section class="card shift" id="shift-due" aria-label="${esc(t('page.shift'))}">
    <div class="row"><span class="badge-ic y">${ic('camera')}</span>
      <div class="grow"><b class="t16">${esc(t('shift.dueT'))}</b><span class="mut t13">${esc(t('shift.dueSub', { d: fmtDate(new Date(due.ended_at).toLocaleDateString('en-CA')), t: fmtTime(due.ended_at) }))}</span></div></div>
    <div class="tile"><span class="mut t12">${esc(t('shift.vehicle'))}</span><b dir="auto">${esc(due.vehicle_label || due.vehicle_id)}</b></div>
    <div class="note y">${ic('info')}<span>${esc(t('shift.dueD'))}</span></div>
    <a class="btn yellow big" href="#/shift?m=late">${ic('camera')}${esc(t('shift.dueBtn'))}</a>
  </section>`;
  const sv = on && cur.vehicle_id ? S.vehicles.find(x => x.id === cur.vehicle_id) : null;
  const vName = on ? (sv ? vehicleLabel(sv) : cur.vehicle_id || vehicleLabel(v)) : vehicleLabel(v);
  return `<section class="card shift ${on ? 'on' : ''}" aria-label="${esc(t('page.shift'))}">
    <div class="row">
      <span class="badge-ic ${on ? 'y' : ''}">${ic('clock')}</span>
      <div class="grow"><b class="t16">${esc(t(on ? 'shift.active' : 'shift.none'))}</b>
        <span class="mut t13">${esc(on ? t('shift.since', { t: fmtTime(cur.started_at) }) : t('shift.noneSub'))}</span></div>
    </div>
    <div class="grid2">
      <div class="tile"><span class="mut t12">${esc(t('shift.vehicle'))}</span><b dir="auto">${esc(vName || t('shift.noVehicle'))}</b></div>
      <div class="tile"><span class="mut t12">${esc(t('shift.duration'))}</span><b>${on ? esc(duration(cur.started_at)) : '—'}</b></div>
    </div>
    <a class="btn ${on ? 'dark' : 'yellow'} big" href="#/shift?m=${on ? 'end' : 'start'}">${ic('camera')}${esc(t(on ? 'shift.end' : 'shift.start'))}</a>
    <span class="mut t12 center">${esc(t(on ? 'shift.needPhotos' : 'shift.cameraOnly'))}</span>
  </section>`;
}

/* no switch: the state follows the shift */
function locationCard() {
  const on = !!S.shift.current;
  let st = 'off';
  if (on) st = { denied: 'denied', unsupported: 'denied', weak: 'weak', on: 'on' }[S.loc.state] || 'searching';
  const title = { on: 'loc.on', off: 'loc.off', denied: 'loc.denied', weak: 'loc.weak', searching: 'loc.searching' }[st];
  let sub = t({ on: 'loc.onSub', off: 'loc.offSub', denied: 'loc.deniedSub', weak: 'loc.weakSub', searching: 'loc.searchingSub' }[st]);
  if (st === 'on') sub = S.loc.failed ? t('loc.sendFail') : S.loc.sentAt ? t('loc.lastSent', { t: fmtTime(new Date(S.loc.sentAt)) }) : t('loc.notSent');
  const cls = st === 'denied' ? 'denied' : st === 'off' ? 'off' : st === 'on' ? 'on' : 'wait';
  return `<section class="card loc ${cls}" aria-label="${esc(t('loc.title'))}" aria-live="polite">
    <div class="row"><span class="loc-dot" aria-hidden="true">${ic(st === 'denied' ? 'pinOff' : 'pin')}</span>
    <div class="grow"><b class="t15">${esc(t(title))}</b><span class="t12 ${st === 'denied' ? '' : 'mut'}">${esc(sub)}</span></div></div>
    ${on ? `<p class="loc-note t12">${ic('info')}<span>${esc(t(isApp ? 'loc.appNote' : 'loc.keepOpen'))}</span></p>` : ''}
  </section>`;
}

function profileCards() {
  const e = S.emp;
  if (!e) return `<div class="note">${ic('info')}<span>${esc(t('me.noFile'))}</span></div>`;
  const total = leaveTotal(), bal = leaveBalance(), pct = total ? Math.round((bal / total) * 100) : 0;
  return `<section class="grid2">
    <div class="card pad16"><span class="mut t12">${esc(t('me.title'))}</span><b class="t15">${esc(e.job || t('app.name'))}</b><span class="mut t13" dir="ltr">${esc(e.id)}</span></div>
    <div class="card pad16"><span class="mut t12">${esc(t('me.balance'))}</span>
      <div class="row base"><b class="t26">${nf(bal)}</b><span class="mut t13">${esc(t('me.ofDays', { n: total }))}</span></div>
      <div class="bar" aria-hidden="true"><i style="width:${pct}%"></i></div></div>
  </section>`;
}

function perfCard() {
  if (S.perf === undefined) return '';
  const x = S.perf;
  if (!x) return `<section class="card pad16"><h2 class="t16">${esc(t('perf.title'))}</h2><span class="mut t13">${esc(t('perf.none'))}</span></section>`;
  const accept = x.notified ? r2((x.accepted / x.notified) * 100) + '%' : '—';
  const kv = [['perf.completed', nf(x.completed)], ['perf.notified', nf(x.notified)], ['perf.declined', nf(x.declined)], ['perf.accept', accept], ['perf.workH', nf(r2(x.actual_h || 0))], ['perf.lostH', nf(r2(x.lost_h || 0))]];
  return `<section class="card pad16 stack12">
    <div><h2 class="t16">${esc(t('perf.title'))}</h2><span class="mut t12">${esc(t('perf.sub'))}</span></div>
    <div class="grid3">${kv.map(([k, v]) => `<div class="tile"><b class="t18">${esc(v)}</b><span class="mut t11">${esc(t(k))}</span></div>`).join('')}</div>
  </section>`;
}

export function render() {
  const h = new Date().getHours();
  const name = (S.emp && S.emp.name) || S.me.name || '';
  return `<div class="page">
    <header class="top">
      <button type="button" class="avatar" data-act="profile" aria-label="${esc(name)}">${initial(name)}</button>
      <div class="grow"><span class="mut t13">${esc(t(h < 12 ? 'greet.morning' : 'greet.evening'))}</span><b class="t18">${esc(name)}</b></div>
    </header>
    <main class="stack16">
      ${readyHTML(S.app)}
      ${shiftCard()}
      ${locationCard()}
      ${hotCard()}
      <a class="card pad16 stack12 link" href="#/top3" aria-label="${esc(t('top3.open'))}">
        <div class="row between base"><h2 class="t16">${esc(t('top3.title'))}</h2><span class="mut t12">${esc(t('top3.sub'))}</span></div>
        ${podium(true)}
      </a>
      ${pushBanner()}
      <section class="stack10"><h2 class="t16">${esc(t('svc.title'))}</h2>
        <div class="grid3">${SERVICES.map(([k, i, l]) => `<button type="button" class="svc" data-act="newReq" data-type="${k}"><span class="svc-ic">${ic(i)}</span><span class="t13 b6">${esc(t(l))}</span></button>`).join('')}</div>
      </section>
      ${profileCards()}
      ${perfCard()}
    </main>
  </div>`;
}
