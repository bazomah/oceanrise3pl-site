/* Working-hours notice: as soon as a courier's shift starts he is told that actual working hours are 8, followed by
   up to 3 optional hours paid by productivity, and he acknowledges it once per shift (courier_shift_ack, migration v40).
   It shows only while the running shift has no acknowledgement yet; before v40 the shift row has no ack_at, so nothing shows. */
import * as api from '../core/api.js';
import { S } from '../core/store.js';
import { t } from '../core/i18n.js';
import { esc } from '../core/util.js';
import { ic, toast, openSheet, closeSheet, sheetOpen, setBusy } from '../core/ui.js';

export const HOURS_VER = 1;
let shownFor = null;

const needs = () => {
  const c = S.shift && S.shift.current;
  return !!(c && Object.prototype.hasOwnProperty.call(c, 'ack_at') && !c.ack_at);
};

export function check() {
  if (!needs() || sheetOpen() || S.page === 'shift') return;
  const c = S.shift.current;
  if (shownFor === c.id) return;
  shownFor = c.id;
  const rows = [['clock', 'hrs.r1'], ['wallet', 'hrs.r2'], ['bell', 'hrs.r3'], ['alert', 'hrs.r4']]
    .map(([i, k]) => `<li>${ic(i)}<span>${esc(t(k))}</span></li>`).join('');
  openSheet({
    title: t('hrs.title'), desc: t('hrs.desc'), locked: true,
    body: `<div class="hrs-box"><div class="hrs-big"><b>8</b><span>${esc(t('hrs.actual'))}</span><i>+</i><b>3</b><span>${esc(t('hrs.optional'))}</span></div><ul class="hrs-list">${rows}</ul></div>`,
    foot: `<button type="button" class="btn dark big" data-act="hrsAck">${ic('check')}<span>${esc(t('hrs.ack'))}</span></button>`
  });
}

export const actions = {
  hrsAck: async (d, e) => {
    const el = e && e.target && e.target.closest('[data-act]');
    if (el) setBusy(el, true);
    try {
      const r = await api.shiftAck(HOURS_VER);
      if (r.ready && S.shift.current) S.shift.current.ack_at = new Date().toISOString();
      closeSheet(true); toast(t('hrs.thanks'));
    } catch (e) {
      if (el) setBusy(el, false); toast(t('hrs.fail'), 'bad');
    }
  }
};
