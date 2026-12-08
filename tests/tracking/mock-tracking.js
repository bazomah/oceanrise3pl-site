/* test-only: fake supabase-js + a tiny stand-in for Leaflet (the real one is checked on the live site) */
(() => {
  const cfg = window.__MOCK || {};
  const calls = (window.__calls = []);
  const now = Date.now(), m = n => new Date(now - n * 60000).toISOString();
  const shifts = [
    { id: 'sh-1', user_id: 'u1', emp_id: 'E-001', emp_name: 'مندوب المناديب', vehicle_id: 'V-T01', vehicle_label: 'هيونداي i10 · ص 1', status: 'active', started_at: m(185), ended_at: null, is_test: true },
    { id: 'sh-2', user_id: 'u2', emp_id: 'E-007', emp_name: 'سالم العتيبي', vehicle_id: 'V-002', vehicle_label: 'هايلكس · ب ط 4412', status: 'active', started_at: m(95), ended_at: null, is_test: false },
    { id: 'sh-3', user_id: 'u3', emp_id: 'E-009', emp_name: 'فهد القحطاني', vehicle_id: 'V-003', vehicle_label: 'دينا · ر س 771', status: 'active', started_at: m(40), ended_at: null, is_test: false },
    { id: 'sh-0', user_id: 'u2', emp_id: 'E-007', emp_name: 'سالم العتيبي', vehicle_id: 'V-002', vehicle_label: 'هايلكس · ب ط 4412', status: 'ended', started_at: m(60 * 28), ended_at: m(60 * 17), is_test: false, auto_closed: true }
  ];
  const locs = [
    { user_id: 'u1', lat: 24.7136, lng: 46.6753, acc: 12, state: 'on', updated_at: m(1) },
    { user_id: 'u2', lat: 24.7420, lng: 46.6400, acc: 20, state: 'on', updated_at: m(14) },
    { user_id: 'u3', lat: 24.6900, lng: 46.7200, acc: 30, state: 'denied', updated_at: m(6) }
  ];
  const events = [
    { id: 1, shift_id: 'sh-3', user_id: 'u3', emp_id: 'E-009', kind: 'loc_off', at: m(6) },
    { id: 2, shift_id: 'sh-1', user_id: 'u1', emp_id: 'E-001', kind: 'loc_off', at: m(70) },
    { id: 3, shift_id: 'sh-1', user_id: 'u1', emp_id: 'E-001', kind: 'loc_on', at: m(64) }
  ];
  const log = [];
  for (let i = 0; i <= 180; i += 1) { if (i > 60 && i < 75) continue; log.push({ shift_id: 'sh-1', lat: 24.70 + i * 0.00008, lng: 46.66 + Math.sin(i / 12) * 0.01, acc: 10, at: m(185 - i) }); }
  const photo = (sid, kind, side, extra) => ({ id: sid + kind + side, shift_id: sid, kind, side, path: `E-001/2026-12-01/${kind}-1/${side}.jpg`, taken_at: m(kind === 'start' ? 185 : 2), lat: 24.71, lng: 46.67, acc: 10, bytes: 820000, removed_at: null, ...extra });
  const photos = ['front', 'right', 'back', 'left'].map(s => photo('sh-1', 'start', s, s === 'back' ? { removed_at: m(1) } : {}));
  if (cfg.endPhotos) ['front', 'right', 'back', 'left'].forEach(s => photos.push(photo('sh-1', 'end', s, {})));
  const db = { shifts, courier_locations: locs, shift_events: events, location_log: log, shift_photos: photos };
  const ok = data => ({ data, error: null });
  function query(table) {
    const st = { f: [], single: false };
    const q = {
      select() { return q; }, order() { return q; }, limit() { return q; },
      eq(k, v) { st.f.push(r => r[k] === v); return q; }, in(k, v) { st.f.push(r => v.includes(r[k])); return q; },
      gte(k, v) { st.f.push(r => r[k] >= v); return q; }, lt(k, v) { st.f.push(r => r[k] < v); return q; },
      single() { st.single = true; return q; },
      then(res, rej) { calls.push({ table, n: st.f.length }); if (cfg.fail) return Promise.resolve({ data: null, error: { message: 'down' } }).then(res, rej);
        const rows = (db[table] || []).filter(r => st.f.every(fn => fn(r))); return Promise.resolve(ok(st.single ? rows[0] : rows)).then(res, rej); }
    };
    return q;
  }
  const client = {
    auth: { async getSession() { return { data: { session: cfg.noSession ? null : { access_token: 'a', user: { id: 'staff' } } } }; } },
    async rpc(name) { calls.push({ rpc: name }); if (name === 'shift_staff') return ok(!cfg.noAccess); return { data: null, error: { code: 'PGRST202' } }; },
    from: query,
    storage: { from() { return { async createSignedUrls(paths) { calls.push({ signed: paths.length }); return ok(paths.map(p => ({ path: p, signedUrl: 'https://cvldaddhjgaaqkacdfpe.supabase.co/storage/v1/object/sign/shift-photos/' + p + '?token=t' }))); } }; } }
  };
  window.supabase = { createClient: () => client };

  /* Leaflet stand-in: draws pins as absolutely positioned boxes so the page can be checked */
  const Lc = (window.__L = { markers: 0, polylines: 0, fits: 0, maps: 0, tiles: 0 });
  const mk = () => ({ addTo(x) { if (x && x._add) x._add(this); return this; }, bindTooltip() { return this; }, on() { return this; } });
  window.L = {
    map(id) { Lc.maps++; const el = typeof id === 'string' ? document.getElementById(id) : id; el.classList.add('fake-map');
      return { el, setView() { return this; }, fitBounds() { Lc.fits++; return this; }, panTo() { return this; }, invalidateSize() { return this; }, remove() { el.innerHTML = ''; } }; },
    tileLayer() { Lc.tiles++; return { addTo() { return this; } }; },
    layerGroup() { const g = { items: [], el: null, addTo(mp) { g.el = mp.el; return g; }, _add(it) { g.items.push(it); if (it.html && g.el) { const d = document.createElement('div'); d.className = 'fake-pin'; d.style.cssText = `position:absolute;left:${20 + g.items.length * 22}%;top:${30 + g.items.length * 12}%`; d.innerHTML = it.html; g.el.appendChild(d); } },
      clearLayers() { g.items = []; if (g.el) g.el.querySelectorAll('.fake-pin').forEach(x => x.remove()); } }; return g; },
    marker(ll, o) { Lc.markers++; const it = mk(); it.html = o.icon.html; return it; },
    divIcon(o) { return o; }, polyline() { Lc.polylines++; return mk(); }, circleMarker() { return mk(); }, latLngBounds(p) { return p; }
  };
})();
