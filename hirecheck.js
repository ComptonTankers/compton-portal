/* HIRE STAGE 2 – DELIVERY & RETURNS
   • Delivery check (on hire): readings, checklist, photos all round, damage already on the unit, the customer signs on the phone →
     a delivery note + on-hire check PDF. Completing it puts the unit On hire.
   • Off-hire check: the same check when it comes back, side by side with the delivery photos, damage found, extra charges
     (fuel, cleaning, tyres, damage… from a price list you can edit) → off-hire report PDF, charges queued to invoice,
     the unit goes to Available, Inspection or the workshop (with a works order, rechargeable if it is customer damage).
   • Off-hire a unit (ends the contract, unit Off-hired) and Exchange a unit (same contract carries on with the new unit,
     broken one to the workshop, downtime days can be left uncharged) – both from the unit page. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
  const today = () => new Date().toISOString().slice(0, 10);
  const fd = (d) => (d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
  const g2 = (v) => '£' + (+v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const me = async () => { try { const s = await X.session(); return (s && s.user && s.user.email) || ''; } catch (e) { return ''; } };
  const post = (t, b) => api(t, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) });
  const patch = (t, b) => api(t, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) });
  const setStatus = (a, s, why, ref) => (X.compliance && X.compliance.setStatus ? X.compliance.setStatus(a, s, why, ref) : patch('assets?id=eq.' + a.id, { status: s }));
  const liveOf = (cons) => cons.find((c) => c.active && (c.rolling || !c.end_date || c.end_date >= today()) && (!c.start_date || c.start_date <= today()));

  const SLOTS = [['front', 'Front'], ['rear', 'Rear'], ['nearside', 'Nearside (left)'], ['offside', 'Offside (right)'], ['plate', 'Hubometer / odometer'], ['fuel', 'Fuel gauge'], ['tank', 'Tank top, valves & hoses'], ['tyres', 'Tyres']];
  const ITEMS = ['Tyres and wheel nuts', 'Lights, reflectors and markings', 'Brakes, air and electrical lines', 'Bodywork, mudguards and bumpers', 'Tank, valves, hoses and couplings', 'Pump / PTO (if fitted)', 'Tank clean and empty', 'Fire extinguisher', 'Spill kit', 'Documents on board (MOT, ADR, tank test)', 'Number plate'];
  const FUEL = ['Full', '3/4', '1/2', '1/4', 'Empty', 'Not applicable'];
  const DECL = {
    'On hire': 'The hirer’s representative confirms the unit above was delivered or collected in the condition recorded here, with the readings, equipment and documents listed, and that the hire is under the hire agreement and the Master Hire Agreement terms. Damage not recorded here and found when the unit comes back may be charged.',
    'Off hire': 'The unit was returned in the condition recorded here. Damage, missing equipment, fuel and cleaning beyond the condition at delivery are charged as listed, under the hire agreement and the Master Hire Agreement terms.' };

  // ---------------- photos ----------------
  const BLOB = {};
  async function compress(file, max = 1280, q = 0.72) {
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { bmp = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = URL.createObjectURL(file); }); }
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, 'image/jpeg', q));
  }
  async function upPhoto(file, folder, name) {
    const blob = await compress(file), ss = await X.session(), cfg = window.SUPABASE_CONFIG, path = folder + '/' + name + '_' + Date.now() + '.jpg';
    const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'image/jpeg' }, body: blob });
    if (!r.ok) throw new Error('upload failed (' + r.status + ')'); BLOB[path] = URL.createObjectURL(blob); return path;
  }
  async function photoUrl(path) {
    if (!path) return ''; if (BLOB[path]) return BLOB[path];
    try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) return ''; return (BLOB[path] = URL.createObjectURL(await r.blob())); } catch (e) { return ''; }
  }
  const fillImgs = (root) => root.querySelectorAll('img[data-p]').forEach(async (im) => { const u = await photoUrl(im.dataset.p); if (u) im.src = u; });
  async function smallData(path, max = 560, q = 0.6) {
    const u = await photoUrl(path); if (!u) return '';
    const im = await new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; }); if (!im) return '';
    const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q);
  }

  // ---------------- shared data ----------------
  let A = [], PRICES = [];
  async function loadAssets() { A = await api('assets?select=id,unit,reg,status,description,make,model,year,active,location&order=unit.asc'); }
  const assetOf = (id) => A.find((a) => a.id === +id);
  const assetByUnit = (u) => A.find((a) => norm(a.unit) === norm(u) || (a.reg && norm(a.reg) === norm(u)));
  const consFor = async (a) => (await api('contracts?select=*&order=start_date.desc')).filter((c) => norm(c.unit) === norm(a.unit) || (a.reg && norm(c.unit) === norm(a.reg)));
  const tabsHtml = (tabs, cur) => `<div class="pv-tabs">${tabs.map(([id, l]) => `<button data-t="${id}" class="${id === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const chargesTotal = (h) => (h.charges || []).reduce((t, c) => t + (+c.qty || 0) * (+c.rate || 0), 0);
  const kindPill = (k) => `<span class="pill ${k === 'On hire' ? 'b' : 'a'}">${k === 'On hire' ? 'Delivery' : 'Off-hire'}</span>`;

  // =====================================================================================================
  // LIST PAGE: Delivery & returns
  // =====================================================================================================
  let LTAB = 'todo';
  X.routes['p-hirechecks'] = async function (el) {
    el.innerHTML = X.head('Delivery & returns', '') + '<div class="empty">Loading…</div>';
    let H = [], cons = [], bks = [];
    try { await loadAssets(); [H, cons, bks, PRICES] = await Promise.all([api('hire_checks?select=id,ref,kind,status,unit,asset_id,customer,check_date,charges,charges_status,damage,contract_id,unit_after&order=id.desc'),
      api('contracts?select=id,unit,customer,start_date,end_date,active,rolling,external_ref&active=is.true'), api('hire_bookings?select=*&status=neq.Cancelled').catch(() => []), api('hire_charge_items?select=*&order=sort.asc,id.asc').catch(() => [])]); }
    catch (e) { el.innerHTML = X.head('Delivery & returns', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const back = A.filter((a) => a.status === 'Off-hired'), hasOn = (c) => H.some((h) => h.kind === 'On hire' && h.contract_id === c.id);
    const goingOut = bks.filter((b) => b.status === 'Booked' && b.start_date && b.start_date <= new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10));
    const newOn = cons.filter((c) => c.start_date && c.start_date >= '2026-12-01' && !hasOn(c)), toInv = H.filter((h) => h.charges_status === 'To invoice'), drafts = H.filter((h) => h.status === 'Draft');
    el.innerHTML = X.head('Delivery & returns', 'Delivery check with the customer’s signature when a unit goes out, off-hire check and extra charges when it comes back. Works on the phone.') +
      X.tiles([{ l: 'Back – needs off-hire check', v: back.length, s: 'units showing Off-hired', c: back.length ? 'a' : '' }, { l: 'Going out (14 days)', v: goingOut.length, s: 'booked units' },
        { l: 'Charges to invoice', v: g2(toInv.reduce((t, h) => t + chargesTotal(h), 0)), s: toInv.length + ' off-hire check' + (toInv.length === 1 ? '' : 's'), c: toInv.length ? 'a' : '' },
        { l: 'Checks started, not finished', v: drafts.length, s: 'drafts' }]) +
      `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="pri2" id="hc_on">+ Delivery check</button><button class="pri2" id="hc_off">+ Off-hire check</button></div></div><div id="hc_tabs"></div>`;
    $('hc_on').onclick = () => (location.hash = '#/p-hirecheck?new=on');
    $('hc_off').onclick = () => (location.hash = '#/p-hirecheck?new=off');
    const row = (h) => `<tr style="cursor:pointer" data-h="${h.id}"><td><b>${esc(h.ref)}</b></td><td>${kindPill(h.kind)}</td><td>${fd(h.check_date)}</td><td><b>${esc(h.unit || '')}</b></td><td>${esc(h.customer || '')}</td><td class="small">${(h.damage || []).length ? (h.damage || []).length + ' damage' : ''}</td><td class="n">${(h.charges || []).length ? g2(chargesTotal(h)) : ''}</td><td>${h.status === 'Complete' ? '<span class="pill g">Complete</span>' : '<span class="pill a">Draft</span>'}${h.charges_status !== 'None' ? ' <span class="pill ' + (h.charges_status === 'To invoice' ? 'a' : '') + '">' + esc(h.charges_status) + '</span>' : ''}</td></tr>`;
    const tbl = (L, empty) => `<div class="box2"><table><thead><tr><th>Check</th><th>Type</th><th>Date</th><th>Unit</th><th>Customer</th><th>Damage</th><th class="n">Charges</th><th>Status</th></tr></thead><tbody>${L.map(row).join('') || `<tr><td colspan="8" class="empty">${empty}</td></tr>`}</tbody></table></div>`;
    const T = {
      todo: (p) => { p.innerHTML = `<div class="card" style="margin:0"><h3>Back from hire – do the off-hire check</h3>${back.length ? back.map((a) => `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #eef1f5"><a href="#/p-asset?u=${a.id}"><b>${esc(a.unit)}</b></a><span class="small muted">${esc(a.description || '')}</span><a class="mini" style="margin-left:auto;text-decoration:none" href="#/p-hirecheck?new=off&u=${a.id}">Off-hire check</a></div>`).join('') : '<div class="hint">Nothing waiting. When you off-hire a unit from its page it shows here until it’s checked.</div>'}</div>
        <div class="card" style="margin-top:12px"><h3>Going out – do the delivery check</h3>${[...goingOut.map((b) => { const a = assetByUnit(b.unit); return `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #eef1f5"><b>${esc(b.unit)}</b><span class="small">${esc(b.customer || '')} · from ${fd(b.start_date)}</span>${a ? `<a class="mini" style="margin-left:auto;text-decoration:none" href="#/p-hirecheck?new=on&u=${a.id}">Delivery check</a>` : ''}</div>`; }),
          ...newOn.map((c) => { const a = assetByUnit(c.unit); return `<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-top:1px solid #eef1f5"><b>${esc(c.unit)}</b><span class="small">${esc(c.customer)} · on hire from ${fd(c.start_date)} · no delivery check yet</span>${a ? `<a class="mini" style="margin-left:auto;text-decoration:none" href="#/p-hirecheck?new=on&u=${a.id}&c=${c.id}">Delivery check</a>` : ''}</div>`; })].join('') || '<div class="hint">Nothing booked to go out in the next 14 days.</div>'}</div>
        ${drafts.length ? `<div class="card" style="margin-top:12px"><h3>Started, not finished</h3>${tbl(drafts, '')}</div>` : ''}`; },
      all: (p) => { p.innerHTML = `<div class="card" style="margin:0">${tbl(H, 'No checks yet.')}</div>`; },
      inv: (p) => { p.innerHTML = `<div class="card" style="margin:0"><h3>Off-hire charges to invoice</h3><div class="hint">Raise these on the customer’s next invoice, then mark them Invoiced (or Waived).</div>${tbl(toInv, 'Nothing to invoice.')}</div>`; },
      prices: (p) => priceList(p)
    };
    const draw = () => { $('hc_tabs').innerHTML = tabsHtml([['todo', 'To do'], ['all', 'All checks (' + H.length + ')'], ['inv', 'Charges to invoice (' + toInv.length + ')'], ['prices', 'Charge price list']], LTAB) + '<div class="pv-pane" id="hc_pane"></div>';
      $('hc_tabs').querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { LTAB = b.dataset.t; draw(); })); T[LTAB]($('hc_pane'));
      $('hc_pane').querySelectorAll('[data-h]').forEach((r) => (r.onclick = () => (location.hash = '#/p-hirecheck?id=' + r.dataset.h))); };
    draw();
  };

  function priceList(p) {
    const L = PRICES.map((x) => Object.assign({}, x));
    const drawP = () => { p.innerHTML = `<div class="card" style="margin:0"><h3>Extra charges price list</h3><div class="hint">Picked from on the off-hire check. Leave the rate blank where it’s worked out each time (cost + 20%, quoted). Prices ex VAT.</div>
      <div class="box2"><table><thead><tr><th>Charge</th><th>Basis</th><th class="n">Rate £</th><th>Group</th><th>In use</th></tr></thead><tbody>
      ${L.map((x, i) => `<tr><td><input data-i="${i}" data-k="item" value="${esc(x.item || '')}" style="width:100%"></td><td><input data-i="${i}" data-k="basis" value="${esc(x.basis || '')}" style="width:140px"></td><td class="n"><input data-i="${i}" data-k="rate" type="number" step="0.01" value="${x.rate ?? ''}" style="width:90px"></td><td><input data-i="${i}" data-k="category" value="${esc(x.category || '')}" style="width:100px"></td><td><input data-i="${i}" data-k="active" type="checkbox" ${x.active !== false ? 'checked' : ''}></td></tr>`).join('')}</tbody></table></div>
      <div style="display:flex;gap:8px;margin-top:8px"><button class="mini" id="pl_add">+ Add a charge</button><button class="mini pri2" id="pl_save">Save price list</button><span id="pl_m" class="small muted"></span></div></div>`;
      p.querySelectorAll('[data-i]').forEach((x) => (x.onchange = () => { const r = L[+x.dataset.i], k = x.dataset.k; r[k] = k === 'active' ? x.checked : k === 'rate' ? (x.value === '' ? null : +x.value) : x.value; r._d = 1; }));
      $('pl_add').onclick = () => { L.push({ item: '', basis: 'each', rate: null, category: '', active: true, sort: 200, _d: 1 }); drawP(); };
      $('pl_save').onclick = async () => { try { for (const r of L.filter((r) => r._d && r.item)) { const b = { item: r.item, basis: r.basis || null, rate: r.rate, category: r.category || null, active: r.active !== false, sort: r.sort || 200 };
        if (r.id) await patch('hire_charge_items?id=eq.' + r.id, b); else Object.assign(r, (await post('hire_charge_items', b))[0]); r._d = 0; } PRICES = L.slice(); $('pl_m').textContent = 'Saved ✓'; } catch (e) { $('pl_m').textContent = 'Could not save: ' + e.message; } };
    };
    drawP();
  }

  // =====================================================================================================
  // THE CHECK (phone friendly)
  // =====================================================================================================
  X.routes['p-hirecheck'] = async function (el) {
    const prm = new URLSearchParams(location.hash.split('?')[1] || '');
    el.innerHTML = X.head('Hire check', '') + '<div class="empty">Loading…</div>';
    let H;
    try {
      await loadAssets(); PRICES = await api('hire_charge_items?select=*&active=is.true&order=sort.asc,id.asc').catch(() => []);
      if (prm.get('id')) H = (await api('hire_checks?select=*&id=eq.' + +prm.get('id')))[0];
      else {
        const kind = prm.get('new') === 'off' ? 'Off hire' : 'On hire', a = prm.get('u') ? assetOf(prm.get('u')) : null;
        H = { id: null, kind, status: 'Draft', agreement_id: prm.get('ag') ? +prm.get('ag') : null, asset_id: a ? a.id : null, unit: a ? a.unit : '', customer: '', contract_id: prm.get('c') ? +prm.get('c') : null, check_date: today(), items: {}, photos: [], damage: [], charges: [], charges_status: 'None', staff_name: '' };
        const s = await X.session().catch(() => null); H.staff_name = (s && s.user && (s.user.user_metadata && s.user.user_metadata.name)) || '';
      }
      if (!H) { el.innerHTML = X.head('Check not found', '') + '<div class="card"><a href="#/p-hirechecks">← Delivery & returns</a></div>'; return; }
    } catch (e) { el.innerHTML = X.head('Hire check', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    await form(el, H);
  };

  /* SEND AS A LINK – the driver or yard does the delivery / return check on their phone with no login (handover/ page).
     Completing it there does everything completing it here does: starts or ends the hire, books the off-hire inspection,
     moves the unit to where it was returned, and puts a to-do on the list. */
  X.hireCheckLink = async function (o) {
    const tok = () => crypto.randomUUID();
    let h = o.id ? (await api('hire_checks?select=id,ref,token,status,kind,unit&id=eq.' + o.id))[0] : (await api('hire_checks?select=id,ref,token,status,kind,unit&status=eq.Draft&kind=eq.' + encodeURIComponent(o.kind) + '&asset_id=eq.' + o.asset_id + '&order=id.desc&limit=1').catch(() => []))[0];
    if (h && h.status !== 'Draft') throw new Error('That check is already complete.');
    if (!h) { const s = await X.session().catch(() => null);
      h = (await post('hire_checks', { kind: o.kind, status: 'Draft', asset_id: o.asset_id, unit: o.unit || null, customer: o.customer || null, contract_id: o.contract_id || null, agreement_id: o.agreement_id || null, check_date: today(), items: {}, photos: [], damage: [], charges: [], charges_status: 'None', token: tok(), created_by: (s && s.user && s.user.email) || null }))[0]; }
    else if (!h.token) { h.token = tok(); await patch('hire_checks?id=eq.' + h.id, { token: h.token, agreement_id: o.agreement_id || undefined }); }
    else if (o.agreement_id) await patch('hire_checks?id=eq.' + h.id, { agreement_id: o.agreement_id }).catch(() => {});
    await patch('hire_checks?id=eq.' + h.id, { link_sent_at: new Date().toISOString() }).catch(() => {});
    return Object.assign(h, { url: new URL('handover/#' + h.token, location.href.split('#')[0]).href });
  };
  X.hireCheckLinkBox = async function (o) {
    let h; try { h = await X.hireCheckLink(o); } catch (e) { alert('Could not make the link: ' + e.message); return; }
    const off = o.kind === 'Off hire', msg = `${off ? 'Return check' : 'Delivery / collection check'} for ${o.unit}${o.customer ? ' (' + o.customer + ')' : ''}. Open this on your phone, take the photos${off ? ', say where it has been returned to' : ' and get the customer to sign'}: ${h.url}`;
    const ov = document.createElement('div'); ov.style.cssText = 'position:fixed;inset:0;background:rgba(8,41,86,.5);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = `<div style="background:#fff;border-radius:14px;max-width:520px;width:100%;padding:18px"><h3 style="margin:0 0 6px">${off ? 'Return check' : 'Delivery / collection check'} link – ${esc(o.unit)}</h3>
      <div class="small muted">Send it to the driver or the yard. No login needed – it works on any phone. Completing it ${off ? 'ends the hire, books the off-hire inspection and moves the unit to where it was returned' : 'marks the unit out and starts the hire'}.</div>
      <input readonly value="${esc(h.url)}" onclick="this.select()" style="width:100%;margin-top:10px"><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
      <button class="pri2" id="hl_cp">Copy message</button><a class="mini" style="text-decoration:none;padding:8px 12px" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp</a><a class="mini" style="text-decoration:none;padding:8px 12px" href="sms:?&body=${encodeURIComponent(msg)}">Text</a><a class="mini" style="text-decoration:none;padding:8px 12px" target="_blank" href="${esc(h.url)}">Open it here</a><button id="hl_x" style="margin-left:auto">Close</button></div></div>`;
    document.body.appendChild(ov);
    ov.querySelector('#hl_x').onclick = () => ov.remove(); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    ov.querySelector('#hl_cp').onclick = async (e) => { try { await navigator.clipboard.writeText(msg); e.target.textContent = 'Copied ✓'; } catch (er) { prompt('Copy this message', msg); } };
  };
  async function form(el, H) {
    if (X.tax && X.tax.load && !(X.tax.locs() || []).length) await X.tax.load().catch(() => {});
    const isOff = H.kind === 'Off hire', done = H.status === 'Complete', dis = done ? 'disabled' : '';
    let a = H.asset_id ? assetOf(H.asset_id) : null, cons = a ? await consFor(a) : [], prev = null;
    const pickContract = () => { if (!a) return; const c = H.contract_id ? cons.find((x) => x.id === H.contract_id) : isOff ? (liveOf(cons) || cons.find((x) => x.end_date)) : (liveOf(cons) || cons[0]);
      if (c) { H.contract_id = c.id; if (!H.customer) H.customer = c.customer; } };
    pickContract();
    const con = () => cons.find((c) => c.id === H.contract_id);
    // a signed hire agreement for this unit that hasn't gone out yet – completing this check marks it collected / delivered
    let WAIT = null;
    if (!isOff && a) { const ags = await api('hire_agreements?select=*&status=in.(Signed,Sent,On hire)&order=id.desc').catch(() => []), n = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      WAIT = (H.agreement_id && ags.find((g) => g.id === H.agreement_id)) || ags.find((g) => g.status !== 'On hire' && (g.units || []).some((u) => n(u.unit) === n(a.unit))) || null;
      if (WAIT) { H.agreement_id = WAIT.id; const c0 = con(); if (!H.id && (!c0 || c0.external_ref !== WAIT.ref)) { H.contract_id = null; H.customer = WAIT.customer; } else if (!H.customer) H.customer = WAIT.customer; } }   // an old hire on the same unit must not be picked
    const how = (H.items && H.items._how && H.items._how.v) || 'Collected';
    if (isOff && a) prev = (await api('hire_checks?select=*&kind=eq.On%20hire&asset_id=eq.' + a.id + '&order=check_date.desc,id.desc').catch(() => [])).find((p) => !H.contract_id || p.contract_id === H.contract_id) || null;
    const ph = (slot) => (H.photos || []).find((p) => p.slot === slot), pph = (slot) => prev && (prev.photos || []).find((p) => p.slot === slot);
    const title = (isOff ? 'Off-hire check' : 'Delivery check') + (H.ref ? ' ' + H.ref : '');
    el.innerHTML = `<div style="margin-bottom:4px"><a href="#/p-hirechecks" class="mini" style="text-decoration:none">← Delivery & returns</a>${a ? ` <a href="#/p-asset?u=${a.id}" class="mini" style="text-decoration:none">${esc(a.unit)} unit page</a>` : ''}</div>` +
      X.head(title, done ? '<span class="pill g">Complete</span> ' + (H.signed_at ? 'signed ' + new Date(H.signed_at).toLocaleString('en-GB') : '') : isOff ? 'Check the unit against how it went out, record damage and add any charges.' : 'Go round the unit with the driver or the customer, take the photos, then they sign on the phone.') +
      (WAIT && !done && WAIT.status !== 'On hire' ? `<div class="card" style="border:2px solid #16A34A;background:#F0FDF4"><b style="color:#15803D">Linked to hire agreement ${esc(WAIT.ref)} – ${esc(WAIT.customer)}</b><div class="small">When you complete this check, ${esc(a.unit)} is marked as gone out (collected or delivered) on that contract and the hire starts. Billing starts ${(() => { const b = WAIT.start_date || today(); return b > today() ? 'on the agreed date, <b>' + fd(b) + '</b>' : '<b>today</b>'; })()}.</div></div>` : '') +
      `<div class="card"><h3>1. Unit and hire</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <div><label>Unit</label><select id="hk_unit" ${dis}><option value="">Choose…</option>${A.filter((x) => x.active !== false).map((x) => `<option value="${x.id}" ${a && a.id === x.id ? 'selected' : ''}>${esc(x.unit)}${x.reg && x.reg !== x.unit ? ' · ' + esc(x.reg) : ''} – ${esc(x.status || '')}</option>`).join('')}</select></div>
        <div><label>Hire / contract</label><select id="hk_con" ${dis}><option value="">${WAIT && WAIT.status !== 'On hire' ? esc(WAIT.ref + ' – ' + WAIT.customer + ' (starts when this is complete)') : 'None'}</option>${cons.map((c) => `<option value="${c.id}" ${c.id === H.contract_id ? 'selected' : ''}>${esc(c.customer)} · ${fd(c.start_date)}${c.external_ref ? ' · ' + esc(c.external_ref) : ''}${c.active ? '' : ' (ended)'}</option>`).join('')}</select></div>
        <div><label>Customer</label><input id="hk_cust" value="${esc(H.customer || '')}" ${dis}></div>
        ${!isOff ? `<div><label>How it's going out</label><select id="hk_how" ${dis}><option ${how === 'Collected' ? 'selected' : ''}>Collected</option><option ${how === 'Delivered' ? 'selected' : ''}>Delivered</option></select></div>` : ''}
        <div><label>Date</label><input id="hk_date" type="date" value="${esc(H.check_date || today())}" ${dis}></div>
        <div style="grid-column:1/-1"><label>${isOff ? 'Collected from / returned to' : 'Delivered to / collected from'}</label><input id="hk_loc" value="${esc(H.location || '')}" placeholder="Site address, or our yard" ${dis}></div></div>
        ${isOff && prev ? `<div class="small" style="margin-top:6px">Delivery check for this hire: <a href="#/p-hirecheck?id=${prev.id}">${esc(prev.ref)}</a> on ${fd(prev.check_date)} – hubometer ${esc(prev.mileage ?? '–')}, fuel ${esc(prev.fuel || '–')}. Its photos show beside yours below.</div>` : isOff ? '<div class="small muted" style="margin-top:6px">No delivery check on file for this hire (older hires came from MCS), so there’s nothing to compare against.</div>' : ''}
        <div id="hk_warn"></div></div>
      <div class="card"><h3>2. Readings</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <div><label>Hubometer / mileage</label><input id="hk_mil" type="number" inputmode="numeric" value="${H.mileage ?? ''}" ${dis}></div>
        <div><label>Fuel level</label><select id="hk_fuel" ${dis}><option value="">–</option>${FUEL.map((f) => `<option ${f === H.fuel ? 'selected' : ''}>${f}</option>`).join('')}</select></div></div></div>
      <div class="card"><h3>3. Checklist</h3><div id="hk_items"></div></div>
      <div class="card"><h3>4. Photos</h3><div class="hint">Tap a box to take the photo. They’re shrunk before upload so the report stays small enough to email.${isOff && prev ? ' The small picture is how it went out.' : ''}</div>
        <div id="hk_ph" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:8px"></div></div>
      <div class="card"><h3>5. ${isOff ? 'Damage found' : 'Damage already on the unit'}</h3><div id="hk_dmg"></div>${done ? '' : '<button class="mini" id="hk_adddmg" style="margin-top:6px">+ Add damage</button>'}</div>
      ${isOff ? `<div class="card"><h3>6. Extra charges</h3><div class="hint">Fuel, cleaning, tyres, damage, missing kit… picked from the <a href="#/p-hirechecks" id="hk_pl">price list</a>. Ex VAT.</div><div id="hk_ch"></div>${done ? '' : '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><select id="hk_pick" style="width:auto"><option value="">+ Add a charge…</option>' + PRICES.map((p) => `<option value="${p.id}">${esc(p.item)}${p.rate != null ? ' – ' + g2(p.rate) + ' ' + esc(p.basis || '') : ' (' + esc(p.basis || 'price each time') + ')'}</option>`).join('') + '<option value="x">Something else…</option></select></div>'}</div>` : ''}
      <div class="card"><h3>${isOff ? '7' : '6'}. Sign off</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <div><label>Checked by (Compton)</label><input id="hk_staff" value="${esc(H.staff_name || '')}" ${dis}></div><div><label>Driver</label><input id="hk_drv" value="${esc(H.driver_name || '')}" ${dis}></div>
        <div><label>Customer representative</label><input id="hk_cname" value="${esc(H.customer_name || '')}" ${dis}></div>
        <div style="grid-column:1/-1"><label>Notes</label><textarea id="hk_notes" rows="2" ${dis}>${esc(H.notes || '')}</textarea></div></div>
        <div class="small" style="margin:10px 0 4px">${esc(DECL[H.kind])}</div>
        <div><label class="small"><b>Customer signature</b></label>${H.customer_signature ? `<div><img src="${H.customer_signature}" style="height:90px;border:1px solid #dfe4ea;border-radius:8px;background:#fff"></div>${done ? '' : '<button class="mini" id="hk_resign">Sign again</button>'}` : done ? '<div class="hint">Not signed.</div>' : '<canvas id="hk_sig" width="600" height="200" style="width:100%;max-width:420px;height:140px;border:1px dashed #9aa6b5;border-radius:8px;background:#fff;touch-action:none"></canvas><div><button class="mini" id="hk_clr">Clear</button> <span class="small muted">Sign with a finger</span></div>'}</div></div>
      ${isOff && !done && con() ? (() => { const c = con(), sug = c.final_bill_date || (c.offhire_notice_end && c.offhire_notice_end > (H.check_date || today()) ? c.offhire_notice_end : (H.check_date || today()));
        return `<div class="card" style="border:2px solid #F15C16;background:#FFF7ED"><h3 style="margin-top:0">Off hire – ${esc(c.customer)}${c.external_ref ? ' · ' + esc(c.external_ref) : ''}</h3><div class="form" style="grid-template-columns:220px 1fr;gap:10px;align-items:end"><div><label style="color:#C2410C;font-weight:800">Final billing date *</label><input type="date" id="hk_fb" value="${esc(H.final_bill || sug)}"></div><div style="grid-column:1/2"><label style="font-weight:800">Returned to *</label><select id="hk_rl"><option value="">Choose…</option>${(X.returnLocs ? X.returnLocs() : []).map((l) => `<option value="${l.id}" ${l.id === (H.ret_loc || c.return_location_id) ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div>
          <div class="small">${c.final_bill_date ? 'Agreed when the off-hire was logged: <b>' + fd(c.final_bill_date) + '</b>.' : c.offhire_notice_end ? 'Their notice ends <b>' + fd(c.offhire_notice_end) + '</b>.' : 'No off-hire notice was logged – check the notice terms before you complete this.'} Completing the check ends this contract on that date, books the off-hire inspection and puts the final invoice on the contract page.</div></div></div>`; })() : ''}
      ${isOff && !done ? `<div class="card"><h3>After the check the unit is</h3><select id="hk_after" style="width:auto">${['Available', 'Inspection', 'Workshop', 'VOR'].map((s) => `<option ${s === (H.unit_after || 'Available') ? 'selected' : ''}>${s}</option>`).join('')}</select> <span class="small muted">Workshop / VOR opens a works order${''} – marked rechargeable when there’s chargeable damage.</span></div>` : ''}
      <div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;position:sticky;bottom:0;z-index:3">${done ? '' : '<button class="pri2" id="hk_save">Save</button><button id="hk_link" title="Let the driver or yard do it on their phone">📲 Send as a link</button><button class="pri2" id="hk_done" style="background:#16A34A;border-color:#16A34A">Complete' + (isOff ? '' : ' – unit on hire') + '</button>'}
        <button id="hk_pdf">${isOff ? 'Off-hire report (PDF)' : 'Delivery note (PDF)'}</button>
        ${done && isOff && H.charges_status === 'To invoice' ? '<button class="mini" id="hk_inv">Mark charges invoiced</button><button class="mini" id="hk_waive">Waive charges</button>' : ''}
        ${done ? '<button class="mini" id="hk_reopen" style="margin-left:auto">Re-open</button>' : ''}<span id="hk_m" class="small muted"></span></div>`;
    const m = (t) => { $('hk_m').textContent = t; };

    // unit change → reload contracts for that unit
    if (!done) {
      $('hk_unit').onchange = async () => { read(); a = assetOf($('hk_unit').value); H.asset_id = a ? a.id : null; H.unit = a ? a.unit : ''; H.contract_id = null; H.customer = ''; cons = a ? await consFor(a) : []; pickContract(); form(el, H); };
      $('hk_con').onchange = () => { H.contract_id = +$('hk_con').value || null; const c = con(); if (c) { H.customer = c.customer; $('hk_cust').value = c.customer; } };
    }
    // compliance warning on the way out
    if (!isOff && a && X.compliance && X.compliance.expired) X.compliance.expired(a.id).then((L) => { if (L.length && $('hk_warn')) $('hk_warn').innerHTML = `<div class="hint" style="margin-top:8px;border-left:3px solid #DC2626;color:#B91C1C">⚠ ${esc(a.unit)} is out of date for ${L.map((c) => esc(c.kind) + ' (' + fd(c.next_due) + ')').join(', ')}. It shouldn’t go out on hire until that’s done.</div>`; });

    // checklist
    const drawItems = () => { $('hk_items').innerHTML = ITEMS.map((it, i) => { const v = (H.items || {})[it] || {}; return `<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid #eef1f5"><div style="flex:1;min-width:180px">${esc(it)}</div>
      ${['OK', 'Fault', 'N/A'].map((o) => `<button class="mini" data-it="${i}" data-v="${o}" ${dis} style="${v.v === o ? (o === 'OK' ? 'background:#16A34A;color:#fff;border-color:#16A34A' : o === 'Fault' ? 'background:#DC2626;color:#fff;border-color:#DC2626' : 'background:#64748B;color:#fff;border-color:#64748B') : ''}">${o}</button>`).join('')}
      ${v.v === 'Fault' ? `<input data-itn="${i}" value="${esc(v.note || '')}" placeholder="What’s wrong?" style="flex-basis:100%" ${dis}>` : ''}</div>`; }).join('') +
      (done ? '' : '<div style="margin-top:6px"><button class="mini" id="hk_allok">Mark the rest OK</button></div>');
      $('hk_items').querySelectorAll('[data-it]').forEach((b) => (b.onclick = () => { const k = ITEMS[+b.dataset.it]; H.items = H.items || {}; H.items[k] = Object.assign(H.items[k] || {}, { v: b.dataset.v }); drawItems(); }));
      $('hk_items').querySelectorAll('[data-itn]').forEach((x) => (x.oninput = () => { H.items[ITEMS[+x.dataset.itn]].note = x.value; }));
      if ($('hk_allok')) $('hk_allok').onclick = () => { H.items = H.items || {}; ITEMS.forEach((k) => { if (!H.items[k] || !H.items[k].v) H.items[k] = { v: 'OK' }; }); drawItems(); };
    };
    drawItems();

    // photos
    const ensureId = async () => { if (H.id) return true; read(); if (!H.asset_id) { m('Choose the unit first.'); return false; } return save(false); };
    const drawPhotos = () => {
      const extra = (H.photos || []).filter((p) => !SLOTS.some((s) => s[0] === p.slot));
      $('hk_ph').innerHTML = [...SLOTS.map(([k, l]) => [k, l, ph(k)]), ...extra.map((p) => [p.slot, p.label || 'Extra', p])].map(([k, l, p]) => { const pp = pph(k);
        return `<label style="display:block;border:1px solid #dfe4ea;border-radius:10px;padding:6px;background:#fff;cursor:${done ? 'default' : 'pointer'};position:relative">
          <div style="aspect-ratio:4/3;background:#f1f4f8;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center">${p ? `<img data-p="${esc(p.path)}" style="width:100%;height:100%;object-fit:cover">` : '<span style="font-size:30px;color:#9aa6b5">📷</span>'}</div>
          ${pp ? `<img data-p="${esc(pp.path)}" title="At delivery" style="position:absolute;right:10px;top:10px;width:38%;aspect-ratio:4/3;object-fit:cover;border:2px solid #fff;border-radius:5px;box-shadow:0 1px 4px rgba(0,0,0,.3)">` : ''}
          <div class="small" style="margin-top:4px"><b>${esc(l)}</b>${p ? ' ✓' : ''}</div>${done ? '' : `<input type="file" accept="image/*" capture="environment" data-slot="${esc(k)}" style="display:none">`}</label>`; }).join('') +
        (done ? '' : `<label style="display:flex;align-items:center;justify-content:center;border:1px dashed #9aa6b5;border-radius:10px;min-height:120px;cursor:pointer;color:#64748B">+ Extra photo<input type="file" accept="image/*" data-slot="extra" style="display:none" multiple></label>`);
      fillImgs($('hk_ph'));
      $('hk_ph').querySelectorAll('input[type=file]').forEach((inp) => (inp.onchange = async () => {
        const files = [...inp.files]; if (!files.length || !(await ensureId())) return;
        for (const f of files) { m('Uploading photo…'); try { const slot = inp.dataset.slot === 'extra' ? 'x' + Date.now() : inp.dataset.slot, path = await upPhoto(f, 'hirechecks/' + H.id, slot);
          H.photos = (H.photos || []).filter((p) => p.slot !== slot).concat([{ slot, path, label: inp.dataset.slot === 'extra' ? 'Extra' : (SLOTS.find((s) => s[0] === slot) || [])[1] }]);
          await patch('hire_checks?id=eq.' + H.id, { photos: H.photos, updated_at: new Date().toISOString() }); m('Photo saved ✓'); } catch (e) { m('Could not upload: ' + e.message); } }
        drawPhotos(); }));
    };
    drawPhotos();

    // damage
    const drawDmg = () => {
      $('hk_dmg').innerHTML = (H.damage || []).length ? (H.damage || []).map((d, i) => `<div style="display:grid;grid-template-columns:90px 1fr;gap:8px;padding:8px 0;border-top:1px solid #eef1f5">
        <label style="cursor:pointer;display:block;aspect-ratio:1;background:#f1f4f8;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center">${d.photo ? `<img data-p="${esc(d.photo)}" style="width:100%;height:100%;object-fit:cover">` : '📷'}${done ? '' : `<input type="file" accept="image/*" capture="environment" data-dp="${i}" style="display:none">`}</label>
        <div class="form" style="grid-template-columns:1fr 2fr;gap:6px"><input data-d="${i}" data-k="where" value="${esc(d.where || '')}" placeholder="Where (e.g. nearside rear)" ${dis}><input data-d="${i}" data-k="desc" value="${esc(d.desc || '')}" placeholder="What (dent, scrape, broken light…)" ${dis}>
          ${isOff ? `<label class="small" style="display:flex;gap:6px;align-items:center;grid-column:1/-1"><input type="checkbox" data-d="${i}" data-k="chargeable" ${d.chargeable ? 'checked' : ''} ${dis} style="width:auto"> Customer damage – chargeable${d.new_since === false ? ' <span class="muted">(was there at delivery)</span>' : ''}</label>` : ''}
          ${done ? '' : `<a href="#" class="small" data-rd="${i}" style="grid-column:1/-1">Remove</a>`}</div></div>`).join('') : '<div class="hint">None recorded.</div>';
      fillImgs($('hk_dmg'));
      $('hk_dmg').querySelectorAll('[data-d]').forEach((x) => (x.onchange = () => { const d = H.damage[+x.dataset.d]; d[x.dataset.k] = x.type === 'checkbox' ? x.checked : x.value; }));
      $('hk_dmg').querySelectorAll('[data-rd]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); H.damage.splice(+x.dataset.rd, 1); drawDmg(); }));
      $('hk_dmg').querySelectorAll('[data-dp]').forEach((inp) => (inp.onchange = async () => { const f = inp.files[0]; if (!f || !(await ensureId())) return; m('Uploading photo…');
        try { H.damage[+inp.dataset.dp].photo = await upPhoto(f, 'hirechecks/' + H.id, 'damage'); await patch('hire_checks?id=eq.' + H.id, { damage: H.damage }); m('Photo saved ✓'); } catch (e) { m('Could not upload: ' + e.message); } drawDmg(); }));
    };
    drawDmg();
    if ($('hk_adddmg')) $('hk_adddmg').onclick = () => { H.damage = H.damage || []; H.damage.push({ where: '', desc: '', chargeable: isOff }); drawDmg(); };
    if (isOff && prev && !H.id && !(H.damage || []).length && (prev.damage || []).length) { /* remind what was already there */
      $('hk_dmg').insertAdjacentHTML('afterbegin', `<div class="small" style="margin-bottom:6px">Already on the unit at delivery: ${(prev.damage || []).map((d) => esc([d.where, d.desc].filter(Boolean).join(' – '))).join('; ')}</div>`); }

    // charges
    const drawCh = () => { if (!$('hk_ch')) return; const L = H.charges || [];
      $('hk_ch').innerHTML = L.length ? `<table><thead><tr><th>Charge</th><th class="n">Qty</th><th class="n">Rate £</th><th class="n">Total</th><th></th></tr></thead><tbody>${L.map((c, i) => `<tr><td><input data-c="${i}" data-k="item" value="${esc(c.item || '')}" style="width:100%" ${dis}><div class="small muted">${esc(c.basis || '')}</div></td>
        <td class="n"><input data-c="${i}" data-k="qty" type="number" step="0.01" value="${c.qty ?? 1}" style="width:70px" ${dis}></td><td class="n"><input data-c="${i}" data-k="rate" type="number" step="0.01" value="${c.rate ?? ''}" style="width:90px" ${dis}></td><td class="n"><b>${g2((+c.qty || 0) * (+c.rate || 0))}</b></td><td>${done ? '' : `<a href="#" data-rc="${i}">✕</a>`}</td></tr>`).join('')}
        <tr><td colspan="3" class="n"><b>Total (ex VAT)</b></td><td class="n"><b>${g2(chargesTotal(H))}</b></td><td></td></tr></tbody></table>` : '<div class="hint">No extra charges.</div>';
      $('hk_ch').querySelectorAll('[data-c]').forEach((x) => (x.onchange = () => { const c = H.charges[+x.dataset.c], k = x.dataset.k; c[k] = k === 'item' ? x.value : x.value === '' ? null : +x.value; drawCh(); }));
      $('hk_ch').querySelectorAll('[data-rc]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); H.charges.splice(+x.dataset.rc, 1); drawCh(); })); };
    drawCh();
    if ($('hk_pick')) $('hk_pick').onchange = () => { const v = $('hk_pick').value; if (!v) return; const p = PRICES.find((x) => x.id === +v); H.charges = H.charges || [];
      H.charges.push(p ? { item: p.item, basis: p.basis, qty: 1, rate: p.rate } : { item: '', basis: '', qty: 1, rate: null }); $('hk_pick').value = ''; drawCh(); };
    if ($('hk_pl')) $('hk_pl').onclick = (e) => { e.preventDefault(); LTAB = 'prices'; location.hash = '#/p-hirechecks'; };

    // signature pad
    let sigDirty = false;
    const pad = () => { const c = $('hk_sig'); if (!c) return; const x = c.getContext('2d'); x.lineWidth = 3; x.lineCap = 'round'; x.strokeStyle = '#0B2A66'; let on = false;
      const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
      c.onpointerdown = (e) => { on = true; c.setPointerCapture(e.pointerId); const [px, py] = pt(e); x.beginPath(); x.moveTo(px, py); };
      c.onpointermove = (e) => { if (!on) return; const [px, py] = pt(e); x.lineTo(px, py); x.stroke(); sigDirty = true; };
      c.onpointerup = () => { on = false; };
      $('hk_clr').onclick = () => { x.clearRect(0, 0, c.width, c.height); sigDirty = false; }; };
    pad();
    if ($('hk_resign')) $('hk_resign').onclick = () => { H.customer_signature = null; form(el, H); };

    function read() {
      if (done) return; const v = (id) => ($(id) ? $(id).value.trim() : '');
      H.customer = v('hk_cust') || null; H.check_date = v('hk_date') || today(); H.location = v('hk_loc') || null; H.mileage = v('hk_mil') === '' ? null : +v('hk_mil'); H.fuel = v('hk_fuel') || null;
      H.staff_name = v('hk_staff') || null; H.driver_name = v('hk_drv') || null; H.customer_name = v('hk_cname') || null; H.notes = v('hk_notes') || null; if ($('hk_after')) H.unit_after = $('hk_after').value; if ($('hk_fb')) H.final_bill = $('hk_fb').value; if ($('hk_rl')) H.ret_loc = +$('hk_rl').value || null;
      if ($('hk_how')) { H.items = H.items || {}; H.items._how = { v: $('hk_how').value }; }
      if (sigDirty && $('hk_sig')) H.customer_signature = $('hk_sig').toDataURL('image/png');
      if ($('hk_con')) H.contract_id = +$('hk_con').value || null;
    }
    async function save(redraw = true, extra) {
      read(); if (!H.asset_id) { m('Choose the unit first.'); return false; }
      const body = Object.assign({ kind: H.kind, status: H.status, asset_id: H.asset_id, unit: H.unit || (a && a.unit), customer: H.customer, contract_id: H.contract_id, agreement_id: H.agreement_id || null, check_date: H.check_date, location: H.location, mileage: H.mileage, fuel: H.fuel,
        items: H.items || {}, photos: H.photos || [], damage: H.damage || [], charges: H.charges || [], notes: H.notes, driver_name: H.driver_name, customer_name: H.customer_name, customer_signature: H.customer_signature || null, staff_name: H.staff_name, unit_after: H.unit_after || null, updated_at: new Date().toISOString() }, extra || {});
      try { if (H.id) await patch('hire_checks?id=eq.' + H.id, body); else { body.created_by = await me(); const r = (await post('hire_checks', body))[0]; H.id = r.id; H.ref = r.ref; history.replaceState(null, '', '#/p-hirecheck?id=' + r.id); }
        Object.assign(H, extra || {}); m('Saved ✓'); if (redraw) form(el, H); return true; } catch (e) { m('Could not save: ' + e.message); return false; }
    }
    if ($('hk_save')) $('hk_save').onclick = () => save();
    if ($('hk_link')) $('hk_link').onclick = async () => { if (!(await save(false))) return; X.hireCheckLinkBox({ id: H.id, kind: H.kind, asset_id: H.asset_id, unit: H.unit || (a && a.unit), customer: H.customer, contract_id: H.contract_id, agreement_id: H.agreement_id }); };
    if ($('hk_done')) $('hk_done').onclick = async () => {
      read(); const miss = [];
      if (!H.asset_id) miss.push('the unit'); if (!SLOTS.slice(0, 4).every(([k]) => ph(k))) miss.push('the four photos all round'); if (!H.customer_signature && !isOff) miss.push('the customer’s signature');
      if (isOff && $('hk_rl') && !H.ret_loc) { m('Choose where it has been returned to.'); $('hk_rl').focus(); return; }
      if (miss.length && !confirm('Still missing: ' + miss.join(', ') + '. Complete it anyway?')) return;
      const charges = chargesTotal(H) > 0 || (H.charges || []).length;
      if (!(await save(false, { status: 'Complete', signed_at: new Date().toISOString(), charges_status: isOff && charges ? 'To invoice' : 'None' }))) return;
      try {
        if (!isOff) {
          const hw = (H.items && H.items._how && H.items._how.v) || 'Collected', outAt = H.signed_at || new Date().toISOString();
          if (WAIT && WAIT.status !== 'On hire' && X.agreements && X.agreements.startHire) {
            // billing starts on the agreed date – or today if it goes out later than that
            const b = WAIT.start_date && WAIT.start_date > outAt.slice(0, 10) ? WAIT.start_date : outAt.slice(0, 10);
            const ids = await X.agreements.startHire(WAIT, { billing: b, out: outAt, type: hw, notes: hw + ' – check ' + H.ref + (H.customer_name ? ', signed for by ' + H.customer_name : '') });
            const mine = (await api('contracts?select=id,unit&id=in.(' + ids.join(',') + ')').catch(() => [])).find((c) => String(c.unit).toUpperCase().replace(/[^A-Z0-9]/g, '') === String(a.unit).toUpperCase().replace(/[^A-Z0-9]/g, ''));
            if (mine) await patch('hire_checks?id=eq.' + H.id, { contract_id: mine.id }); H.started = { ref: WAIT.ref, b, hw };
          } else if (H.contract_id) {   // already on hire (or an MCS contract): just record when it went out, if we didn't have it
            await patch('contracts?id=eq.' + H.contract_id + '&handed_over_at=is.null', { handed_over_at: outAt, handover_type: hw }).catch(() => {});
          }
          if (a && a.status !== 'On hire') await setStatus(a, 'On hire', hw + ' – ' + H.ref + (H.customer ? ' – ' + H.customer : ''), H.ref);
        }
        else if (a) {
          const after = H.unit_after || 'Available', cd = (H.damage || []).filter((d) => d.chargeable);
          if (['Workshop', 'VOR'].includes(after)) { const ref = await api('rpc/next_works_order_ref', { method: 'POST', body: '{}' }), c = con();
            const r = await post('works_orders', { ref, asset_id: a.id, unit: a.unit, wo_type: cd.length ? 'Damage' : 'Return inspection', status: 'Created', priority: after === 'VOR' ? 'High' : 'Normal', title: (cd.length ? 'Damage on return – ' : 'Return from hire – ') + (H.customer || ''),
              description: [...(H.damage || []).map((d) => '• ' + [d.where, d.desc].filter(Boolean).join(' – ') + (d.chargeable ? ' (customer damage)' : '')), ...Object.entries(H.items || {}).filter(([, v]) => v.v === 'Fault').map(([k, v]) => '• ' + k + (v.note ? ': ' + v.note : ''))].join('\n') || null,
              opened_at: today(), customer: H.customer, contract_ref: c && c.external_ref, rechargeable: cd.length > 0, vor: after === 'VOR', notes: 'From off-hire check ' + H.ref, created_by: await me() });
            await patch('hire_checks?id=eq.' + H.id, { works_order_id: r[0].id }); H.works_order_id = r[0].id; }
          await setStatus(a, after, 'Off-hire check ' + H.ref + (H.customer ? ' – back from ' + H.customer : ''), H.ref);
          if (H.ret_loc && a.location_id !== H.ret_loc) { const ln = X.tax && X.tax.loc(H.ret_loc);   /* where it now is */
            await patch('assets?id=eq.' + a.id, { location_id: H.ret_loc, location: ln ? ln.name : null }).catch(() => {});
            await api('asset_moves', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ asset_id: a.id, from_location_id: a.location_id || null, to_location_id: H.ret_loc, moved_by: await me(), note: 'Returned from ' + (H.customer || 'hire') + ' – check ' + H.ref }) }).catch(() => {}); a.location_id = H.ret_loc; }
          const c = con();
          if (c && c.active) { const fb = H.final_bill || c.final_bill_date || H.check_date || today();
            await patch('contracts?id=eq.' + c.id, { active: false, end_date: fb, final_bill_date: fb, offhire_return_date: H.check_date || today(), offhire_status: 'Returned', return_check_id: H.id, rolling: false, return_location_id: H.ret_loc || c.return_location_id || null });
            const ag = c.external_ref ? (await api('hire_agreements?select=id,ref,status,our_contact_name&ref=eq.' + encodeURIComponent(c.external_ref)).catch(() => []))[0] : null;
            const open = await api('jobs?select=id&insp_type=eq.offhire&asset_id=eq.' + a.id + '&status=in.(assigned,in_progress)').catch(() => []);
            let jid = open[0] && open[0].id;
            if (!jid) { jid = crypto.randomUUID(); const qs = (X.tax && a.category_id && X.tax.qset && X.tax.qset(a.category_id)) || 'general';
              await post('jobs', { id: jid, ref: 'J' + Date.now().toString(36).toUpperCase(), vehicle_type: qs, reg: a.unit, location: a.location || null, notes: 'Off-hire inspection – back from ' + (H.customer || c.customer) + (c.external_ref ? ' (' + c.external_ref + ')' : '') + '. Compare with return check ' + H.ref + '.', due_date: today(), status: 'assigned', insp_type: 'offhire', asset_id: a.id, agreement_id: ag ? ag.id : null, contract_id: c.id, hire_check_id: H.id, source: 'off hire' }); }
            else await patch('jobs?id=eq.' + jid, { contract_id: c.id, hire_check_id: H.id }).catch(() => {});
            await post('crm_tasks', { customer: c.customer, title: a.unit + ' back – off-hire inspection, then the final invoice', notes: 'Billing to ' + fd(fb) + '. Return check ' + H.ref + (chargesTotal(H) ? ' has charges of £' + chargesTotal(H).toFixed(2) : '') + '. Raise the final invoice from the contract page.', due_date: today(), assigned_to: ag ? ag.our_contact_name : null, kind: 'To-do', priority: 'High', quote_ref: c.external_ref || null, created_by: 'off-hire' }).catch(() => {});
            if (ag && ag.status === 'On hire') { const still = await api('contracts?select=id&active=is.true&external_ref=eq.' + encodeURIComponent(ag.ref)).catch(() => [1]);
              if (!still.length) await patch('hire_agreements?id=eq.' + ag.id, { status: 'Ended', ended_at: new Date().toISOString() }).catch(() => {}); }
            H.offDone = { ref: c.external_ref, fb }; }
        }
        m('Complete ✓'); await form(el, H);
        if (H.offDone) { const box = document.createElement('div'); box.className = 'card'; box.style.cssText = 'border:2px solid #16A34A;background:#F0FDF4'; box.innerHTML = `<b style="color:#15803D;font-size:16px">✓ ${esc(a.unit)} off hire – billed to ${fd(H.offDone.fb)}</b><div class="small">The contract has ended, the off-hire inspection is booked and the final invoice is waiting on the contract page.</div>${H.offDone.ref ? `<a class="mini pri2" style="text-decoration:none;display:inline-block;margin-top:6px" href="#/p-contract?ref=${encodeURIComponent(H.offDone.ref)}">Open the contract ›</a>` : ''}`; el.prepend(box); }
        if (H.started) { const box = document.createElement('div'); box.className = 'card'; box.style.cssText = 'border:2px solid #16A34A;background:#F0FDF4'; box.innerHTML = `<b style="color:#15803D;font-size:16px">✓ ${esc(a.unit)} marked as ${esc(H.started.hw.toLowerCase())} on ${esc(H.started.ref)}</b><div class="small">The hire has started – billing from ${fd(H.started.b)}.</div><a class="mini pri2" style="text-decoration:none;display:inline-block;margin-top:6px" href="#/p-contract?ref=${encodeURIComponent(H.started.ref)}">Open the contract ›</a>`; el.prepend(box); }
      } catch (e) { m('Saved, but the unit status didn’t update: ' + e.message); }
    };
    if ($('hk_reopen')) $('hk_reopen').onclick = async () => { if (!confirm('Re-open this check to change it? The unit status stays as it is.')) return; await patch('hire_checks?id=eq.' + H.id, { status: 'Draft' }); H.status = 'Draft'; form(el, H); };
    if ($('hk_inv')) $('hk_inv').onclick = async () => { await patch('hire_checks?id=eq.' + H.id, { charges_status: 'Invoiced' }); H.charges_status = 'Invoiced'; form(el, H); };
    if ($('hk_waive')) $('hk_waive').onclick = async () => { if (!confirm('Waive these charges?')) return; await patch('hire_checks?id=eq.' + H.id, { charges_status: 'Waived' }); H.charges_status = 'Waived'; form(el, H); };
    $('hk_pdf').onclick = async () => { if (!done) { if (!(await save(false))) return; } report(H, a, con(), prev); };
  }

  // =====================================================================================================
  // THE REPORT – delivery note / off-hire report, compact A4, phone download
  // =====================================================================================================
  async function report(H, a, c, prev) {
    const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal to open the report.'); return; }
    w.document.write('<p style="font:16px Arial;padding:20px">Preparing the report…</p>');
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''), isOff = H.kind === 'Off hire';
    const pics = []; for (const p of H.photos || []) { const d = await smallData(p.path); const pp = isOff && prev && (prev.photos || []).find((x) => x.slot === p.slot); pics.push({ l: p.label || (SLOTS.find((s) => s[0] === p.slot) || [])[1] || 'Photo', d, dd: pp ? await smallData(pp.path, 360, 0.55) : '' }); }
    for (const d of H.damage || []) if (d.photo) pics.push({ l: 'Damage – ' + [d.where, d.desc].filter(Boolean).join(' – '), d: await smallData(d.photo) });
    const T = isOff ? 'Off-hire check and return report' : 'Delivery note and on-hire check';
    const head = (n, of) => `<div class="hd"><div><img src="${base}assets/compton-logo.png" style="height:40px"></div><div style="text-align:right"><div class="t">${T}</div><div class="s">${esc(H.ref || '')} · ${fd(H.check_date)} · page ${n} of ${of}</div></div></div>`;
    const foot = `<div class="ft">Tanker Rent UK Ltd, Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS · 01525 371 707 · info@comptontankers.com<br>Compton Tankers – specialists in Tanker Hire, Tanker Sales and HGV Parking</div>`;
    const rows = (L) => L.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([l, v]) => `<tr><td class="l">${l}</td><td>${esc(v)}</td></tr>`).join('');
    const items = Object.entries(H.items || {}).filter(([k, v]) => k !== '_how' && v && v.v);
    const pages = []; const per = isOff ? 4 : 6; for (let i = 0; i < pics.length; i += per) pages.push(pics.slice(i, i + per));
    const of = 1 + pages.length;
    const p1 = `<div class="sheet">${head(1, of)}<div class="bd">
      <div class="g2"><table class="kv"><tr><th colspan="2">Hire</th></tr>${rows([['Customer', H.customer], ['Contract', c ? [c.external_ref, 'from ' + fd(c.start_date)].filter(Boolean).join(' · ') : ''], [isOff ? 'Returned from' : 'Delivered to', H.location], ['Date', fd(H.check_date)]])}</table>
        <table class="kv"><tr><th colspan="2">Unit</th></tr>${rows([['Fleet no.', a && a.unit], ['Registration', a && a.reg !== a.unit ? a.reg : ''], ['Description', a && (a.description || [a.make, a.model].filter(Boolean).join(' '))], ['Hubometer / mileage', H.mileage != null ? H.mileage.toLocaleString('en-GB') + (isOff && prev && prev.mileage != null ? ' (out at ' + (+prev.mileage).toLocaleString('en-GB') + ')' : '') : ''], ['Fuel', H.fuel ? H.fuel + (isOff && prev && prev.fuel ? ' (out at ' + prev.fuel + ')' : '') : '']])}</table></div>
      <h4>Checklist</h4><table class="ck">${items.length ? items.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="${v.v === 'OK' ? 'ok' : v.v === 'Fault' ? 'f' : ''}">${esc(v.v)}${v.note ? ' – ' + esc(v.note) : ''}</td></tr>`).join('') : '<tr><td>Not recorded</td><td></td></tr>'}</table>
      <h4>${isOff ? 'Damage found' : 'Damage already on the unit'}</h4><table class="ck">${(H.damage || []).length ? H.damage.map((d) => `<tr><td>${esc(d.where || '')}</td><td>${esc(d.desc || '')}${isOff && d.chargeable ? ' <b>(chargeable)</b>' : ''}</td></tr>`).join('') : '<tr><td>None</td><td></td></tr>'}</table>
      ${isOff ? `<h4>Extra charges (ex VAT)</h4><table class="ck">${(H.charges || []).length ? H.charges.map((x) => `<tr><td>${esc(x.item)}${x.basis ? ' <span class="m">(' + esc(x.basis) + ')</span>' : ''}</td><td class="n">${+x.qty || 0} × ${g2(x.rate)}</td><td class="n"><b>${g2((+x.qty || 0) * (+x.rate || 0))}</b></td></tr>`).join('') + `<tr><td colspan="2" class="n"><b>Total</b></td><td class="n"><b>${g2(chargesTotal(H))}</b></td></tr>` : '<tr><td>None</td><td></td></tr>'}</table>` : ''}
      ${H.notes ? `<h4>Notes</h4><div class="nt">${esc(H.notes)}</div>` : ''}
      <div class="dc">${esc(DECL[H.kind])}</div>
      <div class="sg"><div><div class="sl">Checked by – Compton Tankers</div><div class="sv">${esc(H.staff_name || '')}</div></div><div><div class="sl">Driver</div><div class="sv">${esc(H.driver_name || '')}</div></div>
        <div><div class="sl">For the customer</div><div class="sv">${esc(H.customer_name || '')}</div>${H.customer_signature ? `<img src="${H.customer_signature}" style="height:52px">` : '<div style="height:52px;border-bottom:1px solid #9aa6b5"></div>'}<div class="m">${H.signed_at ? new Date(H.signed_at).toLocaleString('en-GB') : ''}</div></div></div>
    </div>${foot}</div>`;
    const pp = pages.map((L, i) => `<div class="sheet">${head(i + 2, of)}<div class="bd"><h4>Photos${isOff && prev ? ' – on return, with how it went out (' + esc(prev.ref) + ')' : ''}</h4><div class="ph ${isOff ? 'one' : ''}">${L.map((p) => `<div class="pc">${p.d ? `<img src="${p.d}">` : '<div class="np">No photo</div>'}${p.dd ? `<img class="dd" src="${p.dd}">` : ''}<div class="cap">${esc(p.l)}</div></div>`).join('')}</div></div>${foot}</div>`).join('');
    const CSS = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Poppins,Arial,sans-serif;color:#0B2A66;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      .sheet{width:794px;height:1123px;overflow:hidden;position:relative;break-after:page;background:#fff}.sheet:last-child{break-after:auto}
      @media screen{body{background:#e4e8ef}.sheet{margin:18px auto;box-shadow:0 4px 18px rgba(8,41,86,.18)}}@media print{.sheet{margin:0!important;box-shadow:none!important}}.cap .sheet{margin:0!important;box-shadow:none!important}
      .hd{display:flex;justify-content:space-between;align-items:center;padding:26px 40px 14px;border-bottom:4px solid #F15C16}.hd .t{font-size:19px;font-weight:700}.hd .s{font-size:11px;color:#64748B}
      .bd{padding:16px 40px 0}h4{font-size:13px;margin:14px 0 5px;color:#F15C16;text-transform:uppercase;letter-spacing:.04em}
      .g2{display:grid;grid-template-columns:1fr 1fr;gap:16px}table{width:100%;border-collapse:collapse;font-size:11px}.kv th{text-align:left;background:#0B2A66;color:#fff;padding:5px 8px;font-size:11px}.kv td{padding:4px 8px;border-bottom:1px solid #E6E9EE}.kv .l{color:#64748B;width:40%}
      .ck td{padding:3px 8px;border-bottom:1px solid #E6E9EE}.ck .ok{color:#15803D;font-weight:600}.ck .f{color:#B91C1C;font-weight:600}.n{text-align:right}.m{color:#64748B;font-size:10px}
      .nt{font-size:11px;white-space:pre-wrap}.dc{font-size:10px;color:#475569;margin-top:14px;padding:8px 10px;background:#F3F5F8;border-radius:6px}
      .sg{display:grid;grid-template-columns:1fr 1fr 1.3fr;gap:16px;margin-top:12px;font-size:11px}.sl{color:#64748B;font-size:10px}.sv{font-weight:600;min-height:16px}
      .ph{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ph.one{grid-template-columns:1fr}.pc{position:relative}.pc img{width:100%;height:270px;object-fit:cover;border-radius:6px;display:block}.ph.one .pc img{height:192px}
      .pc .dd{position:absolute;right:8px;top:8px;width:34%!important;height:auto!important;aspect-ratio:4/3;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}.np{height:270px;background:#F3F5F8;border-radius:6px}.pc .cap{font-size:10px;margin-top:3px}
      .ft{position:absolute;left:40px;right:40px;bottom:22px;font-size:9px;color:#64748B;border-top:1px solid #E6E9EE;padding-top:6px;text-align:center}`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=820"><title>${esc(T)} ${esc(H.ref || '')} – ${esc(H.unit || '')} – ${esc(H.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${p1}${pp}
      <script>${window.CT_PRINT_JS || 'function ctMob(){return false}function ctPhone(){}function ctPrint(){window.print()}'}
      (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){if(ctMob())setTimeout(ctPhone,300);});<\/script></body></html>`;
    w.document.open(); w.document.write(html); w.document.close();
  }

  // =====================================================================================================
  // OFF-HIRE and EXCHANGE – from the unit page
  // =====================================================================================================
  async function offHire(box, a, live, done) {
    box.innerHTML = `<div class="card"><h3>Off-hire ${esc(a.unit)} – ${esc(live.customer)}</h3><div class="form" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));align-items:end">
      <div><label>Off-hire date (last day charged)</label><input id="oh_d" type="date" value="${today()}"></div><div><label>Customer gave notice on</label><input id="oh_n" type="date"></div>
      <div style="grid-column:span 2"><label>Note</label><input id="oh_t" placeholder="e.g. collected by our driver, returned to yard"></div></div>
      ${live.notice_term || live.notice_days ? `<div class="small" style="margin-top:6px">Notice on this hire: <b>${esc(X.noticeText ? X.noticeText(live, 'label') : live.notice_days + ' days')}</b><span id="oh_ne"></span></div>` : ''}
      <div style="display:flex;gap:8px;margin-top:10px"><button class="pri2" id="oh_go">Off-hire and start the check</button><button id="oh_x">Cancel</button><span id="oh_m" class="small"></span></div></div>`;
    $('oh_x').onclick = () => (box.innerHTML = '');
    if ($('oh_ne') && X.noticeEnd) $('oh_n').onchange = () => { const e = X.noticeEnd(live.notice_term || (live.notice_days ? 'spot14' : ''), $('oh_n').value, live.rolling ? null : live.end_date); $('oh_ne').innerHTML = e ? ` – notice given then runs to <b>${fd(e)}</b>${e > ($('oh_d').value || today()) ? ' <span style="color:#B91C1C">(after the off-hire date – charge to ' + fd(e) + '?)</span>' : ''}` : ''; };
    $('oh_go').onclick = async () => {
      const d = $('oh_d').value || today(), n = $('oh_n').value;
      try {
        await patch('contracts?id=eq.' + live.id, { end_date: d, rolling: false, active: false, notes: [live.notes, 'Off-hired ' + fd(d) + (n ? ' (notice given ' + fd(n) + ')' : '') + ($('oh_t').value.trim() ? ' – ' + $('oh_t').value.trim() : '')].filter(Boolean).join(' · ') });
        await setStatus(a, 'Off-hired', 'Off-hired by ' + live.customer + ' ' + fd(d), live.external_ref || null);
        if (live.external_ref) { const ag = (await api('hire_agreements?select=id,ref,status&ref=eq.' + encodeURIComponent(live.external_ref)).catch(() => []))[0];
          if (ag && ag.status === 'On hire') { const still = await api('contracts?select=id&active=is.true&external_ref=eq.' + encodeURIComponent(live.external_ref)); if (!still.length) await patch('hire_agreements?id=eq.' + ag.id, { status: 'Ended', ended_at: new Date(d).toISOString() }); } }
        location.hash = '#/p-hirecheck?new=off&u=' + a.id + '&c=' + live.id;
      } catch (e) { $('oh_m').textContent = 'Could not off-hire: ' + e.message; }
    };
    void done;
  }

  async function exchange(box, a, live, done) {
    await loadAssets();
    const free = A.filter((x) => x.active !== false && x.id !== a.id && ['Available', 'Inspection', 'Off-hired'].includes(x.status));
    box.innerHTML = `<div class="card"><h3>Exchange ${esc(a.unit)} on ${esc(live.customer)}’s hire</h3><div class="hint">The same hire carries on with the new unit at the same rate. The unit coming back goes to the workshop.</div>
      <div class="form" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));align-items:end;margin-top:8px">
      <div><label>Replacement unit</label><select id="ex_u"><option value="">Choose…</option>${free.map((x) => `<option value="${x.id}">${esc(x.unit)}${x.reg && x.reg !== x.unit ? ' · ' + esc(x.reg) : ''} – ${esc(x.description || '')} (${esc(x.status)})</option>`).join('')}</select></div>
      <div><label>Exchange date</label><input id="ex_d" type="date" value="${today()}"></div>
      <div><label>Why</label><select id="ex_w"><option>Breakdown</option><option>Customer damage</option><option>Upgrade / customer request</option><option>Our request</option></select></div>
      <div><label>Days not charged (downtime)</label><input id="ex_f" type="number" min="0" value="0"></div>
      <div><label>${esc(a.unit)} goes to</label><select id="ex_s"><option>VOR</option><option>Workshop</option><option>Inspection</option></select></div>
      <div style="grid-column:1/-1"><label>What happened</label><input id="ex_t" placeholder="e.g. pump failed on site"></div></div>
      <div id="ex_warn"></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="pri2" id="ex_go">Exchange</button><button id="ex_x">Cancel</button><span id="ex_m" class="small"></span></div></div>`;
    $('ex_x').onclick = () => (box.innerHTML = '');
    $('ex_u').onchange = async () => { $('ex_warn').innerHTML = ''; const id = $('ex_u').value; if (!id || !X.compliance) return; const L = await X.compliance.expired(id); if (L.length) $('ex_warn').innerHTML = `<div class="hint" style="border-left:3px solid #DC2626;color:#B91C1C;margin-top:8px">⚠ ${esc(assetOf(id).unit)} is out of date for ${L.map((c) => esc(c.kind)).join(', ')}.</div>`; };
    $('ex_go').onclick = async () => {
      const nu = assetOf($('ex_u').value); if (!nu) { $('ex_m').textContent = 'Choose the replacement unit.'; return; }
      const d = $('ex_d').value || today(), why = $('ex_w').value, freeD = +$('ex_f').value || 0, to = $('ex_s').value, what = $('ex_t').value.trim(), dmg = why === 'Customer damage';
      try {
        await patch('contracts?id=eq.' + live.id, { end_date: d, active: false, rolling: false, notes: [live.notes, 'Exchanged for ' + nu.unit + ' on ' + fd(d) + ' – ' + why + (what ? ': ' + what : '')].filter(Boolean).join(' · ') });
        const [nc] = await post('contracts', { unit: nu.unit, asset_type: live.asset_type, customer: live.customer, start_date: d, end_date: live.rolling ? null : live.end_date, rolling: live.rolling, notice_term: live.notice_term || null, notice_days: live.notice_days, monthly_rate: live.monthly_rate,
          source: 'exchange', external_ref: live.external_ref, exchanged_from: live.id, free_days: freeD, notes: 'Exchange for ' + a.unit + ' (' + why + ')' + (freeD ? ' – ' + freeD + ' day' + (freeD === 1 ? '' : 's') + ' downtime not charged' : '') + (live.notes ? ' · ' + live.notes : ''), active: true });
        const ref = await api('rpc/next_works_order_ref', { method: 'POST', body: '{}' });
        await post('works_orders', { ref, asset_id: a.id, unit: a.unit, wo_type: dmg ? 'Damage' : 'Breakdown', status: 'Created', priority: 'High', title: why + ' – exchanged on ' + live.customer + '’s hire', description: what || null, opened_at: d,
          customer: live.customer, contract_ref: live.external_ref, rechargeable: dmg, vor: to === 'VOR', notes: 'Exchanged for ' + nu.unit, created_by: await me() });
        await setStatus(a, to, 'Exchanged out of ' + live.customer + '’s hire – ' + why, ref);
        await setStatus(nu, 'On hire', 'Exchange unit for ' + a.unit + ' on ' + live.customer + '’s hire', live.external_ref || ref);
        if (live.external_ref) { const ag = (await api('hire_agreements?select=id,units,notes&ref=eq.' + encodeURIComponent(live.external_ref)).catch(() => []))[0];
          if (ag) { const units = (ag.units || []).map((u) => (norm(u.unit) === norm(a.unit) ? Object.assign({}, u, { unit: nu.unit, reg: nu.reg || '', description: nu.description || u.description, exchanged_from: a.unit }) : u));
            await patch('hire_agreements?id=eq.' + ag.id, { units, notes: [ag.notes, a.unit + ' exchanged for ' + nu.unit + ' ' + fd(d)].filter(Boolean).join(' · ') }); } }
        box.innerHTML = `<div class="card"><h3>Exchanged ✓</h3><div>${esc(nu.unit)} is now on ${esc(live.customer)}’s hire from ${fd(d)} at ${gbp(+live.monthly_rate || 0)} a month${freeD ? ', with ' + freeD + ' day' + (freeD === 1 ? '' : 's') + ' not charged' : ''}. ${esc(a.unit)} is ${esc(to)} with workshop job ${esc(ref)}${dmg ? ' (rechargeable)' : ''}.</div>
          <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="mini pri2" style="text-decoration:none" href="#/p-hirecheck?new=on&u=${nu.id}&c=${nc.id}">Delivery check for ${esc(nu.unit)}</a><a class="mini" style="text-decoration:none" href="#/p-hirecheck?new=off&u=${a.id}&c=${live.id}">Return check for ${esc(a.unit)}</a><button class="mini" id="ex_r">Refresh this page</button></div></div>`;
        $('ex_r').onclick = done;
      } catch (e) { $('ex_m').textContent = 'Could not exchange: ' + e.message; }
    };
  }

  // ---- hooks used by the unit page (asset.js) ----
  X.hireCheck = {
    buttons(span, box, a, live, done) {
      span.innerHTML = live ? `<button class="mini" id="hc_b_on">Delivery check</button><button class="mini" id="hc_b_off" style="border-color:#B45309;color:#92400E">Off-hire</button><button class="mini" id="hc_b_ex">Exchange unit</button>`
        : a.status === 'Off-hired' ? `<a class="mini pri2" style="text-decoration:none" href="#/p-hirecheck?new=off&u=${a.id}">Off-hire check</a>` : `<a class="mini" style="text-decoration:none" href="#/p-hirecheck?new=on&u=${a.id}">Delivery check</a>`;
      if (live) { $('hc_b_on').onclick = () => (location.hash = '#/p-hirecheck?new=on&u=' + a.id + '&c=' + live.id); $('hc_b_off').onclick = () => (live.external_ref ? (location.hash = '#/p-contract?ref=' + encodeURIComponent(live.external_ref)) : offHire(box, a, live, done)); $('hc_b_ex').onclick = () => exchange(box, a, live, done); }
    },
    async tab(p, a) {
      const H = await api('hire_checks?select=id,ref,kind,status,customer,check_date,charges,charges_status,damage&asset_id=eq.' + a.id + '&order=check_date.desc,id.desc').catch(() => []);
      p.innerHTML = `<div class="card" style="margin:0"><h3>Delivery and off-hire checks</h3><div class="box2"><table><thead><tr><th>Check</th><th>Type</th><th>Date</th><th>Customer</th><th>Damage</th><th class="n">Charges</th><th>Status</th></tr></thead><tbody>
        ${H.map((h) => `<tr><td><a href="#/p-hirecheck?id=${h.id}"><b>${esc(h.ref)}</b></a></td><td>${kindPill(h.kind)}</td><td>${fd(h.check_date)}</td><td>${esc(h.customer || '')}</td><td class="small">${(h.damage || []).map((d) => esc([d.where, d.desc].filter(Boolean).join(' – '))).join('; ')}</td><td class="n">${(h.charges || []).length ? g2(chargesTotal(h)) : ''}</td><td>${h.status === 'Complete' ? '<span class="pill g">Complete</span>' : '<span class="pill a">Draft</span>'}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No checks yet – they start with the next delivery or return.</td></tr>'}</tbody></table></div></div>`;
    }
  };
})();
