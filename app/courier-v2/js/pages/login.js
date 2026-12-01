/* تسجيل الدخول، تغيير كلمة السر لأول دخول، وتنبيه الحسابات الإدارية */
import { CONFIG } from '../config.js';
import * as api from '../core/api.js';
import { t, lang, setLang } from '../core/i18n.js';
import { $, esc } from '../core/util.js';
import { ic, setBusy } from '../core/ui.js';

const brand = () => `<div class="brand">
  <img src="${CONFIG.base}icons/icon-192.png" alt="" width="88" height="88">
  <div class="wordmark" dir="ltr"><b>ocean</b><span>rise</span></div>
  <span class="t14 b6">${esc(t('app.name'))}</span>
</div>`;
const langBtns = () => `<div class="row center gap8">
  <button type="button" class="pillbtn ${lang() === 'ar' ? 'on' : ''}" data-act="setLang" data-v="ar">العربية</button>
  <button type="button" class="pillbtn ${lang() === 'en' ? 'on' : ''}" data-act="setLang" data-v="en">English</button>
</div>`;
const pwInput = (id, label, ac) => `<div class="fld"><label for="${id}">${esc(label)}</label>
  <div class="pwrap"><input class="in" id="${id}" type="password" autocomplete="${ac}" dir="ltr" required>
  <button type="button" class="eye" data-act="eye" data-for="${id}" aria-label="${esc(t('auth.show'))}">${ic('eye')}</button></div></div>`;

export function renderLogin(msg = '', keepUser = '') {
  return `<div class="auth">
    <div class="auth-top">${brand()}</div>
    <form class="auth-card stack16" id="lform" novalidate>
      <div><h1 class="t22">${esc(t('auth.title'))}</h1><p class="mut t14">${esc(t('auth.sub'))}</p></div>
      <div class="fld"><label for="lu">${esc(t('auth.user'))}</label>
        <input class="in" id="lu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="E-001" value="${esc(keepUser)}" required></div>
      ${pwInput('lp', t('auth.pass'), 'current-password')}
      <p class="err" id="lerr" role="alert">${esc(msg)}</p>
      <button type="submit" class="btn yellow big">${esc(t('auth.signin'))}</button>
      ${langBtns()}
    </form>
    <p class="mut t12 center">Ocean Rise 3PL Logistics</p>
  </div>`;
}

export function bindLogin(root, onSignedIn) {
  const f = $('#lform', root);
  const err = m => { $('#lerr', root).textContent = m; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); };
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const u = $('#lu', root).value.replace(/\s+/g, ''), p = $('#lp', root).value;
    if (!u || !p) { err(t('auth.bad')); return; }
    const b = $('button[type="submit"]', f); setBusy(b, true, '…');
    try {
      const r = await api.signIn(u, p);
      if (r.ok) { await onSignedIn(); return; }
      err(r.status === 429 ? t('auth.locked', { s: 15 }) : r.status === 0 ? t('auth.offline') : t('auth.bad'));
    } catch (x) { err(t('auth.offline')); }
    setBusy(b, false);
  });
  setTimeout(() => $(($('#lu', root).value ? '#lp' : '#lu'), root)?.focus(), 60);
}

export function renderPw() {
  return `<div class="auth">
    <div class="auth-top">${brand()}</div>
    <form class="auth-card stack16" id="pwform" novalidate>
      <div><h1 class="t22">${esc(t('pw.title'))}</h1><p class="mut t14">${esc(t('pw.must'))}</p></div>
      ${pwInput('pw-old', t('pw.old'), 'current-password')}
      ${pwInput('pw-new', t('pw.new'), 'new-password')}
      ${pwInput('pw-new2', t('pw.new2'), 'new-password')}
      <small class="mut">${esc(t('pw.hint'))}</small>
      <p class="err" id="pwerr" role="alert"></p>
      <button type="submit" class="btn yellow big">${esc(t('act.save'))}</button>
      <button type="button" class="btn ghost" data-act="logout">${ic('logout')}${esc(t('auth.logout'))}</button>
    </form>
  </div>`;
}
export function bindPw(root, onDone) {
  const f = $('#pwform', root);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const o = $('#pw-old', root).value, n = $('#pw-new', root).value, n2 = $('#pw-new2', root).value;
    const err = m => { $('#pwerr', root).textContent = m; };
    if (n !== n2) return err(t('pw.mismatch'));
    if (n.length < 8 || !/[A-Za-z]/.test(n) || !/[0-9]/.test(n)) return err(t('pw.weak'));
    const b = $('button[type="submit"]', f); setBusy(b, true, '…');
    try {
      const r = await api.changePassword(o, n);
      if (!r.ok) {
        setBusy(b, false);
        const code = r.data && r.data.error;
        return err(r.status === 429 ? t('auth.locked', { s: 15 }) : t(code === 'wrongOld' ? 'pw.wrongOld' : code === 'same' ? 'pw.same' : code === 'leaked' ? 'pw.leaked' : 'pw.weak'));
      }
      await onDone();
    } catch (x) { setBusy(b, false); err(t('auth.offline')); }
  });
}

export function renderStaff(name) {
  return `<div class="auth"><div class="auth-top">${brand()}</div>
    <div class="auth-card stack16"><h1 class="t20">${esc(t('auth.staffT'))}</h1><p class="t14">${esc(t('auth.staffD', { n: name }))}</p>
      <button type="button" class="btn yellow big" data-act="toDash">${esc(t('auth.toDash'))}</button>
      <button type="button" class="btn ghost" data-act="logout">${ic('logout')}${esc(t('auth.logout'))}</button></div></div>`;
}

export const actions = {
  eye: d => {
    const i = document.getElementById(d.for); if (!i) return;
    const show = i.type === 'password'; i.type = show ? 'text' : 'password';
    const b = document.querySelector(`[data-act="eye"][data-for="${d.for}"]`);
    if (b) { b.innerHTML = ic(show ? 'eyeOff' : 'eye'); b.setAttribute('aria-label', t(show ? 'auth.hide' : 'auth.show')); }
    i.focus();
  },
  setLang: d => { setLang(d.v); window.dispatchEvent(new Event('cv2:relogin')); }
};
