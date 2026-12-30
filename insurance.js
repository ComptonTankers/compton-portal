/* MOTOR INSURANCE – every hire customer must have a current motor insurance certificate on file.
   One place that works out each customer's cover from everything we hold: certificates uploaded on the customer
   (crm_documents), insurance files brought over from OneDrive (hire_docs) and the account application form.
   X.insurance.status(name) → { st: ok | expiring | expired | nodate | missing, doc, expires, days }
   X.insurance.card(host, name, onChange) draws the Motor insurance card on a customer, contract or agreement. */
(function () {
  const X = window.CT; const { api, esc } = X;
  const ckey = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  const today = () => new Date().toISOString().slice(0, 10);
  const fd = (s) => (s ? new Date(String(s).slice(0, 10) + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–');
  const dd = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 864e5);
  let ALL = null, AT = 0;

  async function load(force) {
    if (ALL && !force && Date.now() - AT < 60e3) return ALL;
    const [cd, hd, ap] = await Promise.all([
      api('crm_documents?select=id,customer,kind,name,path,expires,notes,created_at&kind=ilike.*insurance*&order=created_at.desc').catch(() => []),
      api('hire_docs?select=id,customer,title,path,valid_to,created_at,notes&kind=eq.insurance&order=created_at.desc').catch(() => []),
      api('customer_applications?select=id,customer,data,submitted_at&submitted_at=not.is.null').catch(() => [])]);
    ALL = [...cd.map((d) => ({ src: 'crm', id: d.id, customer: d.customer, name: d.name, path: d.path, expires: d.expires, motor: /motor/i.test(d.kind) || /motor|fleet/i.test(d.name || ''), notes: d.notes, added: d.created_at })),
      ...hd.map((d) => ({ src: 'hire_docs', id: d.id, customer: d.customer, name: d.title, path: d.path, expires: d.valid_to, motor: /motor|fleet/i.test(d.title || ''), notes: d.notes, added: d.created_at, from: 'OneDrive' })),
      ...ap.flatMap((a) => (((a.data || {}).ins_files) || []).map((f) => ({ src: 'app', id: a.id, customer: a.customer, name: f.name || 'Insurance certificate', path: f.path, expires: (a.data || {}).ins_expiry || null, motor: true, added: a.submitted_at, from: 'account form' })))];
    AT = Date.now(); return ALL;
  }
  function statusOf(name) {
    const k = ckey(name), mine = (ALL || []).filter((d) => ckey(d.customer) === k), t = today();
    if (!mine.length) return { st: 'missing', docs: [] };
    // the best certificate: latest expiry date; then a dated one beats an undated one; motor beats other insurance
    const best = [...mine].sort((a, b) => (b.expires || '').localeCompare(a.expires || '') || (b.motor - a.motor) || String(b.added || '').localeCompare(String(a.added || '')))[0];
    if (!best.expires) return { st: 'nodate', doc: best, docs: mine };
    const newer = mine.find((d) => !d.expires && String(d.added || '') > String(best.added || '')); if (best.expires < t && newer) return { st: 'nodate', doc: newer, docs: mine };   // a newer certificate without a date beats an expired one
    const days = dd(t, best.expires);
    return { st: days < 0 ? 'expired' : days <= 30 ? 'expiring' : 'ok', doc: best, expires: best.expires, days, docs: mine };
  }
  const LOOK = {
    ok: ['#15803D', '#ECFDF3', '✓', 'Motor insurance on file'],
    expiring: ['#B45309', '#FFF7ED', '!', 'Motor insurance expiring soon'],
    expired: ['#B91C1C', '#FEF2F2', '✕', 'Motor insurance has expired'],
    nodate: ['#B45309', '#FFF7ED', '?', 'Insurance on file – no expiry date'],
    missing: ['#B91C1C', '#FEF2F2', '✕', 'No motor insurance on file'] };
  const line = (s) => s.st === 'ok' ? `Valid to <b>${fd(s.expires)}</b> · ${s.days} days left` : s.st === 'expiring' ? `Expires <b>${fd(s.expires)}</b> – ${s.days} day${s.days === 1 ? '' : 's'} left. Ask them for the renewal.` : s.st === 'expired' ? `Expired <b>${fd(s.expires)}</b>. Get the renewed certificate before any more kit goes out.` : s.st === 'nodate' ? 'We have a certificate but no expiry date – open it and add the date so we get warned before it runs out.' : 'We must hold a current motor insurance certificate for every hire customer. Upload it below.';

  async function openFile(path) { const w = window.open('', '_blank');
    try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) throw new Error(); const u = URL.createObjectURL(await r.blob()); if (w) w.location.href = u; } catch (e) { if (w) w.close(); alert('Could not open the file.'); } }

  // the shield badge: navy shield with the orange tick / cross, from the Compton icon set
  const shield = (col) => `<svg viewBox="0 0 100 100" width="46" height="46" aria-hidden="true"><path d="M50 8l34 12v26c0 22-15 38-34 46C31 84 16 68 16 46V20z" fill="#fff" stroke="#164698" stroke-width="5" stroke-linejoin="round"/><path d="M30 62h40M34 62l5-14h22l5 14" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="40" cy="66" r="4" fill="${col}"/><circle cx="60" cy="66" r="4" fill="${col}"/></svg>`;

  async function card(host, name, onChange, opt) {
    if (!host) return; opt = opt || {};
    await load(); const s = statusOf(name), [col, bg, ic, ttl] = LOOK[s.st];
    host.innerHTML = `<div class="card" style="border:2px solid ${col};background:${bg};${opt.compact ? 'margin:0 0 12px' : ''}">
      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${shield(col)}
        <div style="flex:1;min-width:220px"><div style="font-size:17px;font-weight:800;color:${col}">${ic} ${ttl}</div><div class="small" style="color:#1F2937">${line(s)}</div>
          ${s.doc ? `<div class="small muted" style="margin-top:2px">${esc(s.doc.name || 'Certificate')}${s.doc.from ? ' · from ' + esc(s.doc.from) : ''}${s.doc.notes ? ' · ' + esc(s.doc.notes) : ''}</div>` : ''}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">${s.doc && s.doc.path ? '<button class="mini" id="ins_open">Open certificate</button>' : ''}${s.doc && s.doc.src !== 'app' ? `<button class="mini" id="ins_date">${s.doc.expires ? 'Change expiry date' : 'Add expiry date'}</button>` : ''}${opt.readonly ? '' : `<button class="mini pri2" id="ins_up">${s.st === 'missing' ? 'Upload motor insurance' : 'Upload new certificate'}</button>`}</div></div>
      <div id="ins_form" style="display:none;margin-top:10px"><div class="form" style="grid-template-columns:1.6fr 1fr 1.4fr auto;align-items:end"><div><label>Certificate (PDF or photo)</label><input type="file" id="ins_f" accept=".pdf,image/*"></div>
        <div><label>Expires <b style="color:#b3261e">*</b></label><input type="date" id="ins_e"></div><div><label>Insurer / policy no.</label><input id="ins_n" placeholder="e.g. Aviva – policy 123456"></div><div><button class="mini pri2" id="ins_go">Save</button></div></div><span id="ins_m" class="small"></span></div>
      <div id="ins_df" style="display:none;margin-top:10px;display:none;gap:8px;align-items:end"><div><label class="small">Expiry date</label><input type="date" id="ins_d2" value="${esc((s.doc && s.doc.expires) || '')}"></div><button class="mini pri2" id="ins_d2go">Save date</button><span id="ins_m2" class="small"></span></div></div>`;
    const q = (id) => host.querySelector('#' + id);
    if (q('ins_open')) q('ins_open').onclick = () => openFile(s.doc.path);
    if (q('ins_up')) q('ins_up').onclick = () => { q('ins_form').style.display = 'block'; };
    if (q('ins_date')) q('ins_date').onclick = () => { q('ins_df').style.display = 'flex'; };
    const done = async () => { await load(true); if (onChange) onChange(); else card(host, name, onChange, opt); };
    if (q('ins_d2go')) q('ins_d2go').onclick = async () => { const v = q('ins_d2').value; if (!v) return; try {
      if (s.doc.src === 'crm') await api('crm_documents?id=eq.' + s.doc.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ expires: v, kind: 'Motor insurance' }) });
      else await api('hire_docs?id=eq.' + s.doc.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ valid_to: v }) });
      await done(); } catch (e) { q('ins_m2').textContent = 'Could not save: ' + e.message; } };
    if (q('ins_go')) q('ins_go').onclick = async () => { const f = q('ins_f').files[0], e = q('ins_e').value, m = q('ins_m');
      if (!f) { m.innerHTML = '<span style="color:#b3261e">Choose the certificate file.</span>'; return; } if (!e) { m.innerHTML = '<span style="color:#b3261e">Add the expiry date – it is how we get warned before it runs out.</span>'; return; }
      if (f.size > 20e6) { m.innerHTML = '<span style="color:#b3261e">That file is over 20 MB.</span>'; return; }
      m.textContent = 'Uploading…';
      try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, path = 'customers/' + (ckey(name) || 'X').slice(0, 40) + '/' + Date.now() + '_' + f.name.replace(/[^\w.-]+/g, '_').slice(-80);
        const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': f.type || 'application/octet-stream' }, body: f });
        if (!r.ok) throw new Error('upload failed (' + r.status + ')');
        const me = (X.me && (X.me.name || X.me.email)) || (ss.user && ss.user.email) || null;
        await api('crm_documents', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: String(name).trim(), kind: 'Motor insurance', name: f.name, path, expires: e, notes: q('ins_n').value.trim() || null, uploaded_by: me }) });
        await done(); } catch (er) { m.innerHTML = '<span style="color:#b3261e">Could not save: ' + esc(er.message) + '</span>'; } };
  }
  X.insurance = { load, status: (n) => statusOf(n), card, LOOK, fd };
})();
