/* ---------- sign-in ---------- */
async function enter(preloaded) {
  SRV.booting = true;
  try {
    let boot = preloaded !== undefined ? preloaded : await fetchBootstrap();
    let prof = boot && boot.me ? boot.me : null;
    if (!prof) {
      const { data } = await sb.auth.getSession();
      const uid = data.session && data.session.user && data.session.user.id;
      if (!uid) throw new Error('session');
      const pr = await sb.from('profiles').select('*').eq('id', uid).single();
      if (pr.error || !pr.data) { await sb.auth.signOut(); throw new Error('profile'); }
      prof = pr.data; boot = null;
    }
    if (prof.status !== 'active') { await sb.auth.signOut(); throw new Error('profile'); }
    if (prof.role === 'courier' || prof.role === 'technician') { SRV.leaving = true; try { await sb.auth.signOut(); } catch (e) {} location.replace('/app/courier-v2/'); return; }
    const me = userObj(prof); const uid = me.id;
    SRV.me = { userId: uid, must: me.mustChange }; SRV.stamp = null; SRV.tst = null; CUR = uid;
    let db;
    if (me.mustChange) {
      db = defaults(); db.users = [me];
    } else if (boot && Array.isArray(boot.employees)) {
      if (boot.tst && typeof boot.tst === 'object') SRV.tst = boot.tst;
      db = buildDbFromBootstrap(boot);
    } else {
      const [tr, d] = await Promise.all([sb.rpc('data_stamp_tables'), fetchAll()]);
      if (!tr.error && tr.data && typeof tr.data === 'object') SRV.tst = tr.data;
      db = d;
    }
    adopt(db); $('#loginRoot').innerHTML = ''; document.body.classList.add('authed');
    UI.page = firstPage(); render(true);
    if (me.mustChange) pwModal(true); else { zohoResult(); dpSync(); }
  } finally {
    SRV.booting = false;
  }
}
async function bootServer() {
  if (!sbConfig()) return false;
  SRV.on = true; document.body.classList.add('srv');
  try { await loadScript(SB_CDN, SB_SRI); } catch (e) { showLogin(t('auth.offline')); return true; }
  /* each tab keeps its own session, so it also keeps its own lock: a frozen background tab can no longer block sign-in in the others */
  const tabLock = (() => { let q = Promise.resolve(); return (name, timeout, run) => { const r = q.then(() => run()); q = r.catch(() => {}); return r; }; })();
  sb = window.supabase.createClient(OR_CONFIG.url, OR_CONFIG.anonKey, { auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: tabLock } });
  sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && document.body.classList.contains('authed')) { DB = defaults(); showLogin(SRV.leaving ? '' : t('auth.expired')); } SRV.leaving = false; });
  const { data } = await sb.auth.getSession();
  if (data.session) { try { await enter(); return true; } catch (e) {} }
  showLogin(); return true;
}
/* opened inside a preview pane (for example a chat app) instead of a real browser tab: it cannot reach the server */
const inPreview = () => { try { if (window.self !== window.top) return true; } catch (e) { return true; } return !/^(file|https?):$/.test(location.protocol); };
function showLogin(msg, keepUser) {
  if (!msg && inPreview()) msg = t('auth.preview');
  SRV.me = null; document.body.classList.remove('authed'); closeModal();
  document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'ar' ? 'rtl' : 'ltr';
  const root = $('#loginRoot');
  root.innerHTML = `<div class="login"><form class="lcard glass" id="lform" autocomplete="on" novalidate>
    <div class="lbrand"><span class="logo"><img alt="oceanrise" src="${LOGO_SRC}"></span><div class="wordmark"><b>ocean<em>rise</em></b><small>3PL LOGISTICS</small></div></div>
    <h1>${esc(t('auth.title'))}</h1><p>${esc(t('auth.sub'))}</p>
    <div class="fld"><label for="lu">${esc(t('auth.user'))}</label><input class="in" id="lu" name="username" autocomplete="username" autocapitalize="off" spellcheck="false" dir="ltr" placeholder="E-001" value="${esc(keepUser || '')}"></div>
    <div class="fld"><label for="lp">${esc(t('auth.pass'))}</label><div class="pwrap"><input class="in" id="lp" name="password" type="password" autocomplete="current-password" dir="ltr"><button type="button" class="pw-eye" data-act="eye" aria-label="${esc(t('auth.show'))}">${ic('eye')}</button></div></div>
    <div class="lerr" id="lerr" role="alert">${msg ? esc(msg) : ''}</div>
    <button class="btn pri lgo" type="submit">${esc(t('auth.signin'))}</button>
    <div class="llang"><button type="button" class="${LANG === 'en' ? 'on' : ''}" data-act="loginLang" data-v="en">English</button><button type="button" class="${LANG === 'ar' ? 'on' : ''}" data-act="loginLang" data-v="ar">${esc(t('lang.arName'))}</button></div>
  </form></div>`;
  const f = $('#lform'), err = m => { $('#lerr').textContent = m; f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); };
  f.onsubmit = async e => {
    e.preventDefault();
    const u = $('#lu').value.replace(/\s+/g, ''), p = $('#lp').value; if (!u || !p) { err(t('auth.bad')); return; }
    const b = $('.lgo', f); b.disabled = true;
    try {
      const r = await fn('login', { username: u, password: p });
      if (r.ok) {
        const [s, boot] = await Promise.all([
          sb.auth.setSession({ access_token: r.data.access_token, refresh_token: r.data.refresh_token }),
          fetchBootstrap(r.data.access_token)
        ]);
        if (s.error) { err(t('auth.offline')); }
        else { try { await enter(boot); return; } catch (x) { err(t('auth.bad')); } }
      } else if (r.status === 429) err(t('auth.locked', { s: 15 })); else err(t('auth.bad'));
    } catch (x) { err(t('auth.offline')); }
    b.disabled = false;
  };
  setTimeout(() => $(keepUser ? '#lp' : '#lu')?.focus(), 60);
}
A_.loginLang = d => { const u = $('#lu')?.value; LANG = d.v; setPref('lang', LANG); applyShell(); showLogin('', u); };
A_.eye = () => { const i = $('#lp'); i.type = i.type === 'password' ? 'text' : 'password'; $('.pw-eye').innerHTML = ic(i.type === 'password' ? 'eye' : 'eye-off'); i.focus(); };
A_.logout = async () => { try { await flush(); } catch (e) {} DB = defaults(); UI.page = 'overview'; showLogin(); SRV.leaving = true; try { await sb.auth.signOut(); } catch (e) {} SRV.leaving = false; };

/* ---------- change password ---------- */
function pwModal(locked) {
  openModal({
    title: t('auth.changePw'), desc: locked ? t('auth.must') : t('auth.pwHint'), locked: !!locked, size: 'sm',
    fields: [{ id: 'old', label: t('auth.old'), type: 'password', req: true, wide: true }, { id: 'nw', label: t('auth.new'), type: 'password', req: true, wide: true, hint: t('auth.pwHint') }, { id: 'nw2', label: t('auth.new2'), type: 'password', req: true, wide: true }],
    submit: t('act.save'), noCancel: !!locked,
    onSubmit: v => {
      if (v.nw !== v.nw2) return t('auth.mismatch');
      if (v.nw.length < 8 || !/[A-Za-z]/.test(v.nw) || !/[0-9]/.test(v.nw)) return t('auth.weak');
      (async () => {
        const r = await fn('change-password', { oldPassword: v.old, newPassword: v.nw });
        if (!r.ok) { toast(r.status === 429 ? t('auth.locked', { s: 15 }) : t(r.data.error === 'wrongOld' ? 'auth.wrongOld' : r.data.error === 'same' ? 'auth.same' : r.data.error === 'leaked' ? 'auth.leaked' : 'auth.weak'), 'warn'); return; }
        closeModal(); toast(t('auth.pwDone'));
        if (SRV.me && SRV.me.must) { SRV.me.must = false; try { adopt(await fetchAll()); UI.page = firstPage(); render(true); } catch (e) { toast(t('sync.fail'), 'bad'); } }
      })();
      return false;
    }
  });
}
A_.changePw = () => pwModal(false);

/* ---------- generated accounts ---------- */
const fmtPw = p => p.slice(0, 5) + '-' + p.slice(5);
function credModal(title, who, username, password) {
  const pw = fmtPw(password);
  openModal({
    title, desc: who ? `${who}` : t('acct.createdD'), size: 'sm', noSubmit: true, cancel: t('acct.done'),
    body: `<p class="credNote">${esc(t('acct.createdD'))}</p>
      <div class="cred"><div class="crow"><span>${esc(t('acct.user'))}</span><b dir="ltr">${esc(username)}</b><button type="button" class="iconbtn sm" data-act="copyText" data-v="${esc(username)}" aria-label="${esc(t('acct.copy'))}">${ic('copy')}</button></div>
      <div class="crow"><span>${esc(t('acct.pass'))}</span><b dir="ltr" class="pwv">${esc(pw)}</b><button type="button" class="iconbtn sm" data-act="copyText" data-v="${esc(pw)}" aria-label="${esc(t('acct.copy'))}">${ic('copy')}</button></div></div>
      <div class="note info" style="margin:12px 0 0">${ic('info')}<div>${esc(t('acct.once'))}</div></div>`,
    extraFoot: btn('copyText', t('acct.copyBoth'), { icon: 'copy', data: { v: `${username}\n${pw}` } }) + btn('printCred', t('acct.print'), { icon: 'download', data: { u: username, p: pw, n: who || '' } })
  });
}
A_.copyText = d => {
  const done = () => toast(t('acct.copied'));
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(d.v).then(done, () => {});
  else { const ta = document.createElement('textarea'); ta.value = d.v; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
};
A_.printCred = d => {
  const w = window.open('', '_blank', 'width=460,height=560'); if (!w) return;
  const h = s => esc(s);
  w.document.write(`<!doctype html><meta charset="utf-8"><title>oceanrise</title><body style="font:16px system-ui;padding:36px;color:#0a2038"><h2 style="margin:0">ocean<span style="color:#1c8fd8">rise</span></h2><small>3PL LOGISTICS</small><hr style="margin:18px 0">${d.n ? `<p><b>${h(d.n)}</b></p>` : ''}<p>${h(t('acct.user'))}<br><b style="font:700 24px monospace">${h(d.u)}</b></p><p>${h(t('acct.pass'))}<br><b style="font:700 24px monospace">${h(d.p)}</b></p><p style="color:#556">${h(t('acct.once'))}</p>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 250);
};

const accErr = r => t(r.data.error === 'clash' ? 'acct.clash' : r.data.error === 'username' ? 'acct.badUser' : r.data.error === 'forbidden' ? 'sync.denied' : 'acct.fail');
async function createAccount(payload, who) {
  const r = await fn('provision', { action: 'create', ...payload });
  if (!r.ok) { toast(accErr(r), 'bad'); return null; }
  const u = r.data.user; DB.users.push(u); SNAP.users.set(u.id, sig(userRow(u)));
  credModal(t('acct.created'), who, r.data.username, r.data.password); render(); return u;
}
async function provisionEmployee(e) {
  save(); await flush();
  const ex = DB.users.find(x => x.empId === e.id);
  if (ex) return resetPassword(ex, `${e.name} · ${e.id}`);
  await createAccount({ empId: e.id, name: e.name, email: e.email || '', role: empKind(e) === 'courier' ? 'courier' : empKind(e) === 'technician' ? 'technician' : 'employee' }, `${e.name} · ${e.id}`);
}
async function resetPassword(u, who) {
  await flush();
  const r = await fn('provision', { action: 'reset', userId: u.id });
  if (!r.ok) { toast(accErr(r), 'bad'); return; }
  u.mustChange = true; credModal(t('acct.reset'), who, r.data.username, r.data.password);
}
async function deleteAccount(id) {
  const r = await fn('provision', { action: 'delete', userId: id });
  if (!r.ok) { toast(accErr(r), 'bad'); return; }
  DB.users = DB.users.filter(u => u.id !== id); SNAP.users.delete(id); toast(t('toast.deleted'), 'warn'); render();
}
A_.resetPw = d => { const u = DB.users.find(x => x.id === d.id); if (!u) return; closeModal(); confirmBox({ title: t('acct.resetBtn'), text: t('acct.resetConfirm'), ok: t('acct.resetBtn'), danger: false, onOk: () => setTimeout(() => resetPassword(u, userName(u)), 50) }); };
A_.resetEmpPw = d => { const e = emp(d.id); const u = DB.users.find(x => x.empId === d.id); if (!u) return provisionEmployee(e); A_.resetPw({ id: u.id }); };
