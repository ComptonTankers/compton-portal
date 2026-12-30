/* Sales stock: vehicles held for sale, inspection links sent to the yard, and the submitted inspections. */
(function () {
  const X = window.CT; if (!X) return;
  const { api, all, gbp, esc, T, C } = X;
  const $ = (id) => document.getElementById(id);
  const TYPES = [['artic_petroleum', 'Artic – petroleum tanker'], ['artic_bitumen', 'Artic – bitumen tanker'], ['artic_water', 'Artic – clean water tanker'], ['artic_waste', 'Artic – waste tanker'], ['tractor_unit', 'Tractor unit'], ['rigid_fuel', 'Rigid – fuel tanker'], ['rigid_waste', 'Rigid – waste tanker'], ['rigid_combi', 'Rigid – combination tanker (jetvac)'], ['rigid_adr_waste', 'Rigid – ADR waste tanker'], ['artic_adr_waste', 'Artic – ADR waste tanker'], ['rigid_recycler', 'Rigid – recycler (jetvac)'], ['general', 'General – plant & specials']];
  const TLAB = Object.fromEntries(TYPES);
  /* the group (and subgroup) is the vehicle type; the group decides which questions are asked */
  const ITYPES = [['new', 'New machine (arrival)'], ['sales', 'Sales stock'], ['prehire', 'Pre-hire'], ['offhire', 'Off-hire'], ['periodic', 'Periodic safety inspection'], ['damage', 'Damage']];
  const ITL = Object.fromEntries(ITYPES), itPill = (j) => (j && j.insp_type ? `<span class="pill ${j.insp_type === 'new' ? 'g' : 'b'}" style="margin-left:4px">${esc(ITL[j.insp_type] || j.insp_type)}</span>` : '');
  const grpLab = (s) => (X.tax && s.category_id && X.tax.label(s.category_id, s.subgroup_id)) || TLAB[s.vehicle_type] || s.vehicle_type || '';
  const STAT = { awaiting_inspection: ['Awaiting inspection', 'a'], inspected: ['Inspected', 'b'], for_sale: ['For sale', 'g'], reserved: ['Reserved', 'a'], sold: ['Sold', 'r'], moved_to_hire: ['Moved to hire fleet', 'b'], written_off: ['Scrapped / written off', 'r'] };
  const JS = { assigned: ['Link sent', 'a'], in_progress: ['In progress', 'b'], submitted: ['Submitted', 'g'], reviewed: ['Reviewed', 'g'], cancelled: ['Cancelled', 'r'] };
  let ST = [], JOBS = {};
  const base = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  const link = (jobId) => base() + 'inspect/#c=' + jobId;
  const msg = (s, jobId) => `Vehicle inspection for ${s.reg} (${grpLab(s) || 'vehicle'}). Open this link on your phone and follow the steps: ${link(jobId)}`;

  async function load() {
    if (X.tax) await X.tax.load();
    ST = await all('stock', 'created_at.desc');
    const jobs = await all('jobs', 'created_at.desc');
    JOBS = {}; jobs.forEach((j) => { if (j.stock_id && !JOBS[j.stock_id]) JOBS[j.stock_id] = j; });   // newest job per vehicle
    FJ = jobs.filter((j) => !j.stock_id && j.status !== 'cancelled');   // fleet unit inspections: off-hire, pre-hire, damage, periodic
    FA = await api('assets?select=id,unit,reg,category_id,location&active=is.true&order=unit.asc').catch(() => []);
  }

  let FJ = [], FA = [];
  async function page(el) {
    await loadTpls();
    el.innerHTML = X.head('Sales stock', 'Loading…');
    await load();
    const mo = /[?&]open=(\d+)/.exec(location.hash), md = /[?&]dup=(\d+)/.exec(location.hash);
    draw(el, mo ? +mo[1] : null);
    const mf = /[?&]fj=([0-9a-f-]{36})/.exec(location.hash); if (mf) fleetView(mf[1]);
    if (md) duplicate(ST.find((x) => x.id === +md[1]), el);
    if (mo) setTimeout(() => { const v = $('s_view'); if (v) v.scrollIntoView({ behavior: 'smooth' }); }, 400);
  }

  function draw(el, open) {
    const held = ST.filter((s) => !['sold', 'moved_to_hire', 'written_off'].includes(s.status));
    const cost = held.reduce((t, s) => t + (+s.cost || 0), 0), ask = held.reduce((t, s) => t + (+s.asking_price || 0), 0);
    const await_ = ST.filter((s) => s.status === 'awaiting_inspection').length, ready = ST.filter((s) => s.status === 'for_sale').length;
    const toReview = ST.filter((s) => JOBS[s.id] && JOBS[s.id].status === 'submitted').length;
    const rows = ST.map((s) => {
      const j = JOBS[s.id], st = STAT[s.status] || [s.status, 'b'], js = j ? JS[j.status] : null;
      return `<tr data-id="${s.id}"><td><b>${esc(s.reg)}</b><div class="small muted">${esc(s.stock_ref || '')}</div></td><td class="tcell" data-tc="${s.id}">${esc(grpLab(s))}${s.category_id ? '' : ' <span class="small" style="color:#B45309">group not set</span>'} <a href="#" class="small" data-chtype="${s.id}">change</a></td>
        <td><select data-st="${s.id}">${Object.entries(STAT).map(([k, v]) => `<option value="${k}" ${k === s.status ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></td>
        <td class="n"><input class="num" data-f="cost" data-id="${s.id}" value="${s.cost == null ? '' : Number(s.cost).toLocaleString('en-GB')}" placeholder="0"></td>
        <td class="n"><input class="num" data-f="asking_price" data-id="${s.id}" value="${s.asking_price == null ? '' : Number(s.asking_price).toLocaleString('en-GB')}" placeholder="0"></td>
        <td>${js ? `<span class="pill ${js[1]}">${js[0]}</span>${itPill(j)}` : '<span class="muted small">no job</span>'}</td>
        <td style="white-space:nowrap">${j && ['assigned', 'in_progress'].includes(j.status) ? `<button class="mini" data-copy="${j.id}" data-s="${s.id}">Copy link</button> <a class="mini" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg(s, j.id))}">WhatsApp</a> <a class="mini" style="text-decoration:none;display:inline-block" href="sms:?&body=${encodeURIComponent(msg(s, j.id))}">Text</a>` : ''}
          ${j && ['submitted', 'reviewed'].includes(j.status) ? `<button class="mini pri2" data-view="${s.id}">View inspection</button>` : ''}
          ${!j || ['submitted', 'reviewed', 'cancelled'].includes(j.status) ? `<button class="mini" data-newjob="${s.id}">${j ? 'New inspection' : 'Create link'}</button>` : ''}
          ${j ? `<button class="mini" data-deljob="${s.id}" title="Remove this inspection request">${['assigned', 'in_progress'].includes(j.status) ? 'Cancel request' : 'Delete inspection'}</button>` : ''}
          <button class="mini" data-dup="${s.id}" title="Make a copy of this vehicle – same details, inspection answers and photos – for another one the same">Duplicate</button>
          <button class="mini" data-delveh="${s.id}" title="Remove this vehicle from sales stock" style="color:#b3261e">✕</button></td></tr>`;
    }).join('');
    el.innerHTML = X.head('Inspections', 'Fleet unit inspections, and vehicles held for sale with their inspections') +
      X.tiles([{ l: 'Vehicles in sales stock', v: held.length, s: ST.length - held.length + ' sold or moved to hire' },
        { l: 'Stock value at cost', v: gbp(cost), c: 'o' }, { l: 'Asking price total', v: gbp(ask), s: ask && cost ? 'margin ' + gbp(ask - cost) : '', c: 'g' },
        { l: 'Awaiting inspection', v: await_ }, { l: 'Inspections to review', v: toReview, c: toReview ? 'r' : '', s: ready + ' marked for sale' }]) +
      `<div class="card"><h3>Add a vehicle</h3><div class="hint">Creates the stock record and a link you can text or WhatsApp to someone in the yard. They open it on their phone, take the photos and answer the questions, and it comes straight back here.</div>
      <div class="form"><div><label>Registration / trailer ID</label><input id="s_reg" style="text-transform:uppercase"></div>
      <div><label>Group › subgroup <span class="small muted">(sets the questions)</span></label>${X.tax ? X.tax.pickHtml('s_grp', null, null) : ''}</div>
      <div><label>Stock ref (optional)</label><input id="s_ref"></div><div><label>Where is it?</label><input id="s_loc" placeholder="Yard / site"></div>
      <div><label>Cost £</label><input id="s_cost" type="number" step="0.01"></div><div><label>Asking price £</label><input id="s_ask" type="number" step="0.01"></div>
      <div><label>New or used</label><select id="s_cond"><option value="Used">Used</option><option value="New">New</option><option value="">Let the inspector choose</option></select></div>
      <div><label>Inspection type</label><select id="s_it">${ITYPES.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <div><label>Available for</label><select id="s_av"><option value="sale">For sale</option><option value="hire">For hire</option><option value="both">For sale and hire</option></select></div>
      <div><label>Notes for the person in the yard</label><input id="s_notes"></div><button id="s_add" type="button">Add &amp; create link</button></div><div class="err" id="s_err"></div><div id="s_out"></div></div>` +
      `<div class="card"><h3>Stock</h3><div class="hint">Change status from the dropdown. Cost and asking price save when you leave the box. “Moved to hire fleet” takes it out of sales stock.</div>
      ${ST.length ? `<div class="box2"><table><thead><tr><th>Vehicle</th><th>Type</th><th>Status</th><th class="n">Cost £</th><th class="n">Asking £</th><th>Inspection</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">No vehicles yet. Add the first one above.</div>'}</div><div id="s_view"></div>`;
    wire(el); fleetCard(el);
    if (open) view(open);
  }

  function wire(el) {
    X.enhance([...el.querySelectorAll('table')].find((t) => t.querySelector('th') && t.querySelector('th').textContent === 'Vehicle'), { filters: ['Type', 'Status'], group: 'Status' });
    const err = (t) => { const e = $('s_err'); if (e) e.textContent = t || ''; };
    $('s_add').onclick = async () => {
      const reg = $('s_reg').value.trim().toUpperCase(); if (!reg) { err('Enter the registration or trailer ID.'); return; }
      const grp = X.tax.parse($('s_grp').value), vt = grp.category_id ? X.tax.qset(grp.category_id) : '';
      if (!grp.category_id) { err('Choose the group (and subgroup if you know it).'); return; } if (!vt) { err('That group has no inspection questions linked yet – tell Claude which questions it should use.'); return; }
      try {
        err('');
        const [s] = await api('stock', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ reg, advert: { avail: $('s_av').value, cond: $('s_cond').value || null }, vehicle_type: vt, category_id: grp.category_id, subgroup_id: grp.subgroup_id, stock_ref: $('s_ref').value.trim() || null, location: $('s_loc').value.trim() || null, cost: +$('s_cost').value || null, asking_price: +$('s_ask').value || null, notes: $('s_notes').value.trim() || null }) });
        const j = await newJob(s, $('s_notes').value.trim(), $('s_it').value);
        await load(); draw(el); showLink(s, j);
      } catch (e) { err('Could not save: ' + e.message); }
    };
    el.querySelectorAll('[data-st]').forEach((sel) => sel.addEventListener('change', async () => { try { await api('stock?id=eq.' + sel.dataset.st, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: sel.value, sold_at: sel.value === 'sold' ? new Date().toISOString().slice(0, 10) : null }) }); await load(); draw(el); } catch (e) { alert('Could not save: ' + e.message); } }));
    el.querySelectorAll('input.num').forEach((inp) => inp.addEventListener('change', async () => { const raw = inp.value.replace(/[£,\s]/g, ''); const v = raw === '' ? null : Number(raw); if (raw !== '' && !isFinite(v)) return; try { await api('stock?id=eq.' + inp.dataset.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [inp.dataset.f]: v }) }); await load(); draw(el); } catch (e) { alert('Could not save: ' + e.message); } }));
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => { const s = ST.find((x) => x.id == b.dataset.s); try { await navigator.clipboard.writeText(msg(s, b.dataset.copy)); b.textContent = 'Copied ✓'; } catch (e) { prompt('Copy this message', msg(s, b.dataset.copy)); } }));
    el.querySelectorAll('[data-deljob]').forEach((b) => b.addEventListener('click', async () => { const s = ST.find((x) => x.id == b.dataset.deljob), j = JOBS[s.id]; if (!j) return;
      const open = ['assigned', 'in_progress'].includes(j.status);
      if (!confirm(open ? 'Cancel the inspection request for ' + s.reg + '? The link will stop working and the request is removed.' : 'Permanently delete the submitted inspection for ' + s.reg + ' (answers and report)? This cannot be undone.')) return;
      try { await api('jobs?id=eq.' + j.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); if (s.status === 'awaiting_inspection' && open) { } const v = $('s_view'); if (v) v.innerHTML = ''; await load(); draw(el); } catch (e) { alert('Could not remove: ' + e.message); } }));
    /* change the vehicle type (stock record and its inspection jobs); blank questions that no longer apply are dropped */
    el.querySelectorAll('[data-chtype]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); const s = ST.find((x) => x.id == a.dataset.chtype); if (!s) return; const td = a.closest('td');
      td.innerHTML = `${X.tax.pickHtml('ct_sel', s.category_id, s.subgroup_id)} <button class="mini pri2" id="ct_ok">Save</button> <button class="mini" id="ct_no">Cancel</button>`;
      td.querySelector('#ct_no').onclick = () => draw(el);
      td.querySelector('#ct_ok').onclick = async () => { const g = X.tax.parse(td.querySelector('#ct_sel').value); if (!g.category_id) { draw(el); return; }
        const nt = X.tax.qset(g.category_id); if (!nt) { alert('That group has no inspection questions linked yet.'); return; }
        if (g.category_id === s.category_id && g.subgroup_id === s.subgroup_id && nt === s.vehicle_type) { draw(el); return; }
        if (nt !== s.vehicle_type && !confirm('Move ' + s.reg + ' to "' + X.tax.label(g.category_id, g.subgroup_id) + '"?\n\nThis group uses the ' + X.tax.qsetName(g.category_id) + ' questions. Answers already given are kept. Blank questions that do not apply are removed, and the new questions are added.')) return;
        try { await api('stock?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ vehicle_type: nt, category_id: g.category_id, subgroup_id: g.subgroup_id }) });
          if (nt === s.vehicle_type) { await load(); draw(el); return; }
          const jobs = await api('jobs?stock_id=eq.' + s.id + '&select=id,data');
          for (const jb of jobs || []) { const body = { vehicle_type: nt }; const d = jb.data || {}; if (Array.isArray(d.rows)) { const keep = d.rows.filter((r) => { const f = SD.find((x) => x[1].toLowerCase() === String(r[1]).toLowerCase()); return !f || applies(f, nt) || okVal(String(r[2] == null ? '' : r[2]).trim()); }); body.data = Object.assign({}, d, { rows: keep }); } await api('jobs?id=eq.' + jb.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); }
          await load(); draw(el); } catch (er) { alert('Could not change the type: ' + er.message); } }; }));
    el.querySelectorAll('[data-dup]').forEach((b) => b.addEventListener('click', () => duplicate(ST.find((x) => x.id == b.dataset.dup), el)));
    el.querySelectorAll('[data-delveh]').forEach((b) => b.addEventListener('click', async () => { const s = ST.find((x) => x.id == b.dataset.delveh); if (!s) return;
      if (!confirm('Remove ' + s.reg + ' from sales stock, including its inspection requests and reports? This cannot be undone.')) return;
      try { await api('jobs?stock_id=eq.' + s.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await api('stock?id=eq.' + s.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); await load(); draw(el); } catch (e) { alert('Could not remove: ' + e.message); } }));
    el.querySelectorAll('[data-newjob]').forEach((b) => b.addEventListener('click', () => { const s = ST.find((x) => x.id == b.dataset.newjob);
      const w = document.createElement('span'); w.style.whiteSpace = 'nowrap';   // pick the inspection type, then create the link
      w.innerHTML = `<select style="width:auto;font-size:12px">${ITYPES.map(([k, l]) => `<option value="${k}" ${k === (JOBS[s.id] ? 'sales' : (s.advert && s.advert.cond === 'New' ? 'new' : 'sales')) ? 'selected' : ''}>${l}</option>`).join('')}</select> <button class="mini pri2">Create link</button>`;
      b.replaceWith(w);
      w.querySelector('button').onclick = async () => { try { const j = await newJob(s, s.notes || '', w.querySelector('select').value); await load(); draw(el); showLink(s, j); } catch (e) { alert('Could not create: ' + e.message); } }; }));
    el.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => view(b.dataset.view)));
  }

  async function newJob(s, notes, type) {
    const id = crypto.randomUUID();
    const [j] = await api('jobs', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ id, ref: 'J' + Date.now().toString(36).toUpperCase(), vehicle_type: s.vehicle_type, reg: s.reg, stock_ref: s.stock_ref, location: s.location, notes: notes || null, stock_id: s.id, status: 'assigned', insp_type: type || (!JOBS[s.id] && s.advert && s.advert.cond === 'New' ? 'new' : 'sales'), data: (s.advert && s.advert.cond) ? { preset: { condition: s.advert.cond } } : null }) });
    return j;
  }
  function showLink(s, j) {
    const out = $('s_out'); if (!out) return; const m = msg(s, j.id);
    out.innerHTML = `<h3 style="margin-top:14px">Link for ${esc(s.reg)}</h3><div class="hint">Send this to whoever is in the yard.</div><input readonly value="${esc(link(j.id))}" onclick="this.select()">
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button class="mini" id="s_cp">Copy message</button><a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m)}">WhatsApp</a><a class="mini" style="text-decoration:none" href="sms:?&body=${encodeURIComponent(m)}">Text message</a></div>`;
    $('s_cp').onclick = async () => { try { await navigator.clipboard.writeText(m); $('s_cp').textContent = 'Copied ✓'; } catch (e) { prompt('Copy this message', m); } };
    out.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function fileUrl(path) {
    const s = JSON.parse(localStorage.getItem('compton-dash-session') || 'null'); if (!s) return null;
    const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + s.access_token } });
    if (!r.ok) return null; return URL.createObjectURL(await r.blob());
  }
  /* ---- duplicate a vehicle: copies the stock record, the inspection answers and the photos (as new files), so a batch of identical units
     can be listed from one inspection. The unit-specific answers (reg, VIN, serials, mileage) are cleared to fill in. ---- */
  const UNIQUE = /registration|\breg\b|trailer id|\bvin\b|chassis|serial|fleet n|mileage|odometer|km reading|hours|plate no|tank no|mot expiry|test date|tacho/i;
  async function copyFiles(d, prefix, say) {
    const cfg = window.SUPABASE_CONFIG, ss = await X.session(), list = [];
    const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (typeof o.path === 'string' && o.path) list.push(o); Object.values(o).forEach(walk); } };
    walk(d); let n = 0;
    for (const o of list) { say && say('Copying photos ' + (++n) + ' of ' + list.length + '…');
      const dest = prefix + '/copy-' + n + '-' + o.path.split('/').pop();
      try { const r = await fetch(cfg.url + '/storage/v1/object/copy', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ bucketId: 'inspections', sourceKey: o.path, destinationKey: dest }) });
        if (r.ok) o.path = dest; } catch (e) { /* keep pointing at the original photo */ } }
    return list.length;
  }
  function duplicate(s, el) {
    if (!s || !X.dispose) return; const j = JOBS[s.id], d0 = (j && j.data) || {};
    const uniq = (d0.rows || []).filter((r) => UNIQUE.test(String(r[1] || ''))).map((r) => r[1]);
    const bg = X.dispose.dialog('Duplicate ' + esc(s.reg), `<div class="note">Makes a new stock record with the same type, prices, group and location${j ? ', a copy of the inspection answers and copies of all ' + (((d0.photos || []).filter((p) => p.path).length) + ((d0.cutouts || []).length)) + ' photos' : ''}. Then change whatever is different on the new one.</div>
      <label>Registration / trailer ID of the new one *</label><input id="du_reg" style="text-transform:uppercase"><label>Stock ref</label><input id="du_ref" value="">
      <label>Cost £</label><input id="du_cost" type="number" step="0.01" value="${s.cost ?? ''}"><label>Asking price £</label><input id="du_ask" type="number" step="0.01" value="${s.asking_price ?? ''}">
      ${j ? `<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="du_ph" checked style="width:auto"> Copy the photos</label><label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="du_cl" checked style="width:auto;margin-top:3px"><span>Clear the answers that are different on every unit${uniq.length ? ': <span class="small">' + uniq.map(esc).join(', ') + '</span>' : ''}</span></label>` : '<div class="note">This one has no inspection yet – only the stock details are copied.</div>'}
      <div id="du_msg" class="small muted"></div>`, 'Duplicate', async () => {
      const reg = bg.querySelector('#du_reg').value.trim().toUpperCase(); if (!reg) throw new Error('Enter the registration or ID of the new one');
      if (ST.some((x) => String(x.reg).split(/\s+[-–]\s+/)[0].toUpperCase() === reg && !['sold', 'written_off'].includes(x.status))) throw new Error(reg + ' is already in stock');
      const say = (t) => { bg.querySelector('#du_msg').textContent = t; };
      const keep = ['vehicle_type', 'location', 'location_id', 'category_id', 'subgroup_id', 'source', 'advert', 'notes', 'expected_sale'];
      const body = Object.fromEntries(keep.filter((k) => k in s).map((k) => [k, s[k]]));
      Object.assign(body, { reg, stock_ref: bg.querySelector('#du_ref').value.trim() || null, cost: bg.querySelector('#du_cost').value === '' ? null : +bg.querySelector('#du_cost').value, asking_price: bg.querySelector('#du_ask').value === '' ? null : +bg.querySelector('#du_ask').value,
        status: j && ['submitted', 'reviewed'].includes(j.status) ? 'inspected' : 'awaiting_inspection', fa_id: null, enquiries: 0, notes: [s.notes, 'Copied from ' + s.reg].filter(Boolean).join(' · ') });
      if (body.source === 'ex_fleet') body.source = 'purchased';
      say('Creating the stock record…');
      const [ns] = await api('stock', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
      if (j) {
        const d = JSON.parse(JSON.stringify(d0)), id = crypto.randomUUID();
        if (bg.querySelector('#du_cl').checked && Array.isArray(d.rows)) d.rows = d.rows.map((r) => (UNIQUE.test(String(r[1] || '')) ? [r[0], r[1], /registration|trailer id|\breg\b/i.test(r[1]) ? reg : ''].concat(r.slice(3)) : r));
        if (bg.querySelector('#du_ph').checked) await copyFiles(d, id, say); else { d.photos = []; d.cutouts = []; d.defects = []; }
        d.copied_from = { stock_id: s.id, reg: s.reg, job_id: j.id };
        say('Saving the inspection copy…');
        await api('jobs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id, ref: 'J' + Date.now().toString(36).toUpperCase(), vehicle_type: j.vehicle_type, reg, stock_ref: ns.stock_ref, location: j.location, notes: 'Copy of the inspection of ' + s.reg + ' – check and change what is different', stock_id: ns.id, status: ['submitted', 'reviewed'].includes(j.status) ? 'submitted' : j.status, submitted_at: j.submitted_at || new Date().toISOString(), data: d }) });
      }
      await load(); draw(el, j ? ns.id : null);
    });
    setTimeout(() => bg.querySelector('#du_reg').focus(), 50);
  }

  /* NEW MACHINE → a unit: choose hire fleet or sales stock and fixed asset register or stock; the inspection's answers
     become the unit's spec, and the photos picked here (plus its cut-outs) become the pictures on its quotes and agreements */
  async function setupUnit(box, s, j, d) {
    const nm = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), unitNo = String(s.stock_ref || s.reg || '').split(/\s+[-–]\s+/)[0].trim().toUpperCase();
    const assets = await api('assets?select=id,unit,reg,status,allocation,accounting,category_id,subgroup_id').catch(() => []);
    const ex = assets.find((x) => nm(x.unit) === nm(unitNo) || (x.reg && nm(x.reg) === nm(unitNo)));
    const fas = await api('fa_assets?select=id,ref').catch(() => []), fa = fas.find((f) => nm(f.ref) === nm(unitNo) || (ex && nm(f.ref) === nm(ex.unit)));
    const ph = (d.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || '')), cuts = (d.cutouts || []).filter((c) => c && c.path);
    const urls = {}; try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: [...cuts, ...ph].map((x) => x.path) }) }); (await r.json()).forEach((x) => { if (x.signedURL) urls[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) {}
    const WALK = /front|rear|side|square/i, avail = (s.advert && s.advert.avail) || 'sale', defAlloc = ex && ex.allocation ? ex.allocation : avail === 'sale' ? 'sales' : 'hire';
    const host = document.createElement('div'); host.className = 'card'; host.style.cssText = 'margin-top:12px;border:2px solid #16A34A';
    host.innerHTML = `<h3 style="margin-top:0">Set up ${esc(unitNo)} from its new machine inspection</h3>
      <div class="hint">${ex ? `<b>${esc(ex.unit)}</b> is already on the fleet register – this fills in its spec and quote pictures.` : `This adds <b>${esc(unitNo)}</b> to the fleet register.`} Nothing is sent to anyone.</div>
      <div class="form" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px">
        <label>Fleet number<input id="su_u" value="${esc(ex ? ex.unit : unitNo)}" ${ex ? 'readonly' : ''}></label>
        <label>Goes into<select id="su_al"><option value="hire" ${defAlloc === 'hire' ? 'selected' : ''}>Hire fleet</option><option value="sales" ${defAlloc === 'sales' ? 'selected' : ''}>Sales stock</option></select></label>
        <label>Accounting<select id="su_ac"><option value="fa">Fixed asset register (depreciates 8.33% a year)</option><option value="stock">Held as stock – not on the register</option></select></label></div>
      <div class="small" id="su_fa" style="margin-top:4px"></div>
      <label class="small" id="su_mvw" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="su_mv" style="width:auto" ${s.status === 'moved_to_hire' ? 'checked disabled' : ''}> Mark this sales stock record “Moved to hire fleet”</label>
      <div style="margin-top:10px"><b class="small">Pictures for its quotes and agreements</b> <span class="small muted">– tick the ones customers should see</span>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:6px;margin-top:6px">${[...cuts.map((c, i) => ({ path: c.path, label: 'Cut-out ' + (i + 1), cut: true, on: i === 0 })), ...ph.map((x) => ({ path: x.path, label: x.label || x.key, cut: false, on: WALK.test(x.key || x.label || '') }))].map((x, i) => `<label style="display:block;border:1px solid #E3E7EE;border-radius:8px;padding:4px;cursor:pointer"><img src="${esc(urls[x.path] || '')}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:${x.cut ? 'contain' : 'cover'};border-radius:6px;background:#F7F9FC"><span class="small" style="display:flex;gap:4px;align-items:center"><input type="checkbox" data-sp="${i}" data-path="${esc(x.path)}" data-cut="${x.cut ? 1 : 0}" data-label="${esc(x.label || '')}" ${x.on ? 'checked' : ''} style="width:auto">${esc(x.label || '')}</span></label>`).join('')}</div></div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:10px"><button class="pri2" id="su_go">Set up the unit</button><button id="su_x">Cancel</button><span id="su_m" class="small muted"></span></div>`;
    box.querySelector('#s_card').after(host); host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const faNote = () => { const al = host.querySelector('#su_al').value, ac = host.querySelector('#su_ac'); host.querySelector('#su_mvw').style.display = al === 'hire' ? 'flex' : 'none'; const mv = host.querySelector('#su_mv'); if (!mv.disabled && !mv.dataset.touched) mv.checked = al === 'hire'; if (!ac.dataset.touched) ac.value = al === 'hire' ? 'fa' : 'stock';
      host.querySelector('#su_fa').innerHTML = ac.value === 'fa' ? (fa ? `<span style="color:#15803D">✓ On the fixed asset register as ${esc(fa.ref)}.</span>` : `<span style="color:#B45309">Not on the fixed asset register yet – add it on <a href="#/p-fa">Fixed assets</a> with its cost${s.cost ? ' (' + gbp(+s.cost) + ' on the stock record)' : ''} and purchase date, so its book value and depreciation show.</span>`) : '<span class="muted">Held as stock: no depreciation; its cost and asking price stay on the sales stock record.</span>'; };
    host.querySelector('#su_al').onchange = faNote; host.querySelector('#su_ac').onchange = (e) => { e.target.dataset.touched = 1; faNote(); }; faNote();
    host.querySelector('#su_x').onclick = () => host.remove(); host.querySelector('#su_mv').onchange = (e) => { e.target.dataset.touched = 1; };
    host.querySelector('#su_go').onclick = async () => { const m = host.querySelector('#su_m'), btn = host.querySelector('#su_go'); btn.disabled = true; m.textContent = 'Setting up…';
      try {
        const al = host.querySelector('#su_al').value, ac = host.querySelector('#su_ac').value, unit = host.querySelector('#su_u').value.trim().toUpperCase();
        const rows = (d.rows || []).filter((r) => r && r[0] !== 'Job');
        const v = (re) => { const r = rows.find((x) => re.test(String(x[1] || ''))); return r ? String(r[2] || '').trim() : ''; };
        let a = ex;
        if (!a) { [a] = await api('assets', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ unit, reg: /^[A-Z]{2}\d{2}\s?[A-Z]{3}$/.test(unit) ? unit : null, category_id: s.category_id || null, subgroup_id: s.subgroup_id || null, status: 'Available', allocation: al, accounting: ac, active: true, condition: 'New', long_description: s.long_description || null, fa_ref: fa ? fa.ref : null }) }); }
        else await api('assets?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ allocation: al, accounting: ac, category_id: a.category_id || s.category_id || null, subgroup_id: a.subgroup_id || s.subgroup_id || null }) });
        const pics = [...host.querySelectorAll('[data-sp]:checked')].map((x) => ({ path: x.dataset.path, label: x.dataset.label, cut: x.dataset.cut === '1' || undefined, from: 'new machine inspection ' + (j.ref || '') }));
        pics.sort((x, y) => (y.cut ? 1 : 0) - (x.cut ? 1 : 0));
        const [e0] = await api('spec_library?select=*&asset_id=eq.' + a.id).catch(() => []);
        const body = { name: unit + (v(/^make$/i) ? ' – ' + [v(/^make$/i), v(/^model$/i)].filter(Boolean).join(' ') : ''), category_id: a.category_id || s.category_id || null, subgroup_id: a.subgroup_id || s.subgroup_id || null, vehicle_type: s.vehicle_type || null, description: s.long_description || (e0 && e0.description) || null, spec: rows, photos: [...pics, ...(((e0 && e0.photos) || []).filter((x) => !pics.some((p) => p.path === x.path)))], asset_id: a.id, updated_at: new Date().toISOString() };
        let e = e0; if (e0) await api('spec_library?id=eq.' + e0.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
        else [e] = await api('spec_library', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(Object.assign({ typical: false, files: [], notes: null }, body)) });
        if (X.specLib && X.specLib.syncUnit) await X.specLib.syncUnit(Object.assign({}, e || {}, body)).catch(() => {});   // make, model, year, VIN, capacity, key spec and the main picture onto the unit
        if (al === 'hire' && s.status !== 'moved_to_hire' && host.querySelector('#su_mv').checked) await api('stock?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'moved_to_hire' }) }).catch(() => {});
        m.innerHTML = `<span style="color:#15803D">✓ ${esc(unit)} is set up${al === 'hire' ? ' in the hire fleet' : ' as sales stock'}, with ${pics.length} quote picture${pics.length === 1 ? '' : 's'}.</span> <a href="#/p-asset?u=${a.id}" class="small">Open ${esc(unit)} ›</a>`;
      } catch (er) { m.textContent = 'Could not set it up: ' + er.message; btn.disabled = false; } };
  }


  /* ---------- fleet unit inspections – booked by hand, or automatically: agreement signed → pre-hire, off hire → off-hire,
     customer 3-monthly flags something or a customer reports a defect → damage ---------- */
  const SRC = { 'agreement signed': 'Auto – agreement signed', 'off hire': 'Auto – off hire', 'customer 3-monthly': 'Auto – customer 3-monthly', 'defect report': 'Auto – defect reported' };
  const fmsg = (j) => `${ITL[j.insp_type] || 'Inspection'} for ${j.reg}. Open this link on your phone and follow the steps: ${link(j.id)}`;
  function fleetCard(el) {
    const open = FJ.filter((j) => ['assigned', 'in_progress'].includes(j.status)), toRev = FJ.filter((j) => j.status === 'submitted');
    const rows = FJ.slice(0, 40).map((j) => { const js = JS[j.status] || [j.status, 'b'], late = j.due_date && j.due_date < new Date().toISOString().slice(0, 10) && ['assigned', 'in_progress'].includes(j.status);
      return `<tr><td>${j.asset_id ? `<a href="#/p-asset?u=${j.asset_id}"><b>${esc(j.reg)}</b></a>` : `<b>${esc(j.reg)}</b>`}<div class="small muted">${esc(j.ref || '')}</div></td>
        <td>${itPill(j) || '<span class="muted small">–</span>'}</td><td class="small">${esc(SRC[j.source] || (j.source ? j.source : 'Booked by hand'))}<div class="muted">${esc(j.notes || '')}</div></td>
        <td class="small" style="${late ? 'color:#b3261e;font-weight:700' : ''}">${j.due_date ? new Date(j.due_date).toLocaleDateString('en-GB') : ''}</td><td><span class="pill ${js[1]}">${js[0]}</span></td>
        <td style="white-space:nowrap">${['assigned', 'in_progress'].includes(j.status) ? `<button class="mini" data-fcopy="${j.id}">Copy link</button> <a class="mini" style="text-decoration:none;display:inline-block" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(fmsg(j))}">WhatsApp</a> <button class="mini" data-fcan="${j.id}">Cancel</button>` : ''}
          ${['submitted', 'reviewed'].includes(j.status) ? `<button class="mini pri2" data-fview="${j.id}">View inspection</button>` : ''}</td></tr>`; }).join('');
    const c = document.createElement('div'); c.className = 'card'; c.id = 'fj_card';
    c.innerHTML = `<h3>Fleet unit inspections <span class="small muted" style="font-weight:400">– ${open.length} to do${toRev.length ? ` · <b style="color:#b3261e">${toRev.length} to review</b>` : ''}</span></h3>
      <div class="hint">Booked for you automatically: a <b>pre-hire</b> when a hire agreement is signed, an <b>off-hire</b> when it ends, and a <b>damage</b> inspection when a customer’s 3-monthly flags something or they report a defect. Each one also puts a to-do on your list. Book any other one here.</div>
      <div class="form" style="margin-top:8px"><div><label>Fleet unit</label><select id="fj_u"><option value="">Choose…</option>${FA.map((a) => `<option value="${a.id}">${esc(a.unit)}${a.reg && a.reg !== a.unit ? ' · ' + esc(a.reg) : ''}</option>`).join('')}</select></div>
        <div><label>Inspection type</label><select id="fj_t">${ITYPES.filter(([k]) => k !== 'sales').map(([k, l]) => `<option value="${k}" ${k === 'periodic' ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div><label>Due</label><input id="fj_d" type="date" value="${new Date().toISOString().slice(0, 10)}"></div><div><label>Notes for the inspector</label><input id="fj_n"></div>
        <button id="fj_add" type="button">Book &amp; create link</button></div><div class="err" id="fj_err"></div><div id="fj_out"></div>
      ${FJ.length ? `<div class="box2" style="margin-top:10px"><table><thead><tr><th>Unit</th><th>Type</th><th>Why</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<div class="empty">No fleet unit inspections yet.</div>'}
      <div id="fj_view"></div>`;
    const anchor = el.querySelector('.card'); (anchor || el).insertAdjacentElement(anchor ? 'beforebegin' : 'beforeend', c);
    c.querySelector('#fj_add').onclick = async () => { const a = FA.find((x) => x.id == c.querySelector('#fj_u').value), e = c.querySelector('#fj_err'); if (!a) { e.textContent = 'Choose the unit.'; return; }
      try { e.textContent = ''; const id = crypto.randomUUID(), ty = c.querySelector('#fj_t').value;
        const [j] = await api('jobs', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ id, ref: 'J' + Date.now().toString(36).toUpperCase(), vehicle_type: (a.category_id && X.tax && X.tax.qset(a.category_id)) || 'general', reg: a.unit, location: a.location || null, notes: c.querySelector('#fj_n').value.trim() || null, due_date: c.querySelector('#fj_d').value || null, status: 'assigned', insp_type: ty, asset_id: a.id, source: null }) });
        FJ.unshift(j); c.remove(); fleetCard(el); const o = $('fj_out'), m = fmsg(j);
        o.innerHTML = `<div class="hint" style="margin-top:8px">Link for ${esc(a.unit)}:</div><input readonly value="${esc(link(j.id))}" onclick="this.select()"><div style="margin-top:6px;display:flex;gap:8px"><button class="mini" id="fj_cp">Copy message</button><a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m)}">WhatsApp</a></div>`;
        $('fj_cp').onclick = async () => { try { await navigator.clipboard.writeText(m); $('fj_cp').textContent = 'Copied ✓'; } catch (er) { prompt('Copy this message', m); } };
      } catch (er) { e.textContent = 'Could not book it: ' + er.message; } };
    c.querySelectorAll('[data-fcopy]').forEach((b) => b.onclick = async () => { const j = FJ.find((x) => x.id === b.dataset.fcopy); try { await navigator.clipboard.writeText(fmsg(j)); b.textContent = 'Copied ✓'; } catch (e) { prompt('Copy this message', fmsg(j)); } });
    c.querySelectorAll('[data-fcan]').forEach((b) => b.onclick = async () => { if (!confirm('Cancel this inspection request?')) return; try { await api('jobs?id=eq.' + b.dataset.fcan, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled' }) }); FJ = FJ.filter((x) => x.id !== b.dataset.fcan); c.remove(); fleetCard(el); } catch (e) { alert(e.message); } });
    c.querySelectorAll('[data-fview]').forEach((b) => b.onclick = () => fleetView(b.dataset.fview));
  }
  async function fleetView(id) {
    const j = FJ.find((x) => x.id === id) || (await api('jobs?select=*&id=eq.' + id).catch(() => []))[0], box = $('fj_view'); if (!j || !box) return;
    const d = j.data || {}, ph = (d.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped'), df = (d.defects || []).filter((x) => x && (x.text || x.note || x.desc || x.label || x.path));
    const rows = (d.rows || []).filter((r) => r && r[0] !== 'Job'); let sec = '';
    box.innerHTML = `<div class="card" style="margin-top:12px;border:2px solid #082956"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline">
        <div><h3 style="margin:0">${esc(ITL[j.insp_type] || 'Inspection')} – ${esc(j.reg)}</h3><div class="hint">${esc(j.ref || '')}${j.submitted_at ? ' · submitted ' + new Date(j.submitted_at).toLocaleDateString('en-GB') : ''}${j.notes ? ' · ' + esc(j.notes) : ''}</div></div>
        <div style="display:flex;gap:8px">${j.asset_id ? `<a href="#/p-asset?u=${j.asset_id}" class="mini" style="text-decoration:none">Open ${esc(j.reg)} ›</a>` : ''}${j.status !== 'reviewed' ? '<button class="mini pri2" id="fv_ok">Mark as reviewed</button>' : '<span class="pill g">Reviewed</span>'}<button class="mini" id="fv_x">Close</button></div></div>
      ${df.length ? `<div style="margin-top:8px;background:#FEF2F2;border-radius:8px;padding:8px 10px"><b style="color:#b3261e">${df.length} defect${df.length > 1 ? 's' : ''}</b><ul style="margin:4px 0 0 18px">${df.map((x) => `<li>${esc(x.text || x.note || x.desc || x.label || 'Photo')}</li>`).join('')}</ul></div>` : '<div class="small" style="margin-top:8px;color:#15803D">No defects recorded.</div>'}
      <div id="fv_ph" class="phg" style="margin-top:10px">${ph.length ? '<div class="small muted">Loading photos…</div>' : '<div class="small muted">No photos.</div>'}</div>
      ${rows.length ? `<details style="margin-top:10px"><summary class="small" style="cursor:pointer;font-weight:700">Answers (${rows.length})</summary><div class="box2"><table>${rows.map(([g, l, v]) => { const h = g !== sec ? `<tr><th colspan="2">${esc(g)}</th></tr>` : ''; sec = g; return h + `<tr><td class="small">${esc(l)}</td><td class="small">${esc(v)}</td></tr>`; }).join('')}</table></div></details>` : ''}</div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('fv_x').onclick = () => { box.innerHTML = ''; };
    const ok = $('fv_ok'); if (ok) ok.onclick = async () => { try { await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'reviewed', reviewed_at: new Date().toISOString() }) }); j.status = 'reviewed'; ok.outerHTML = '<span class="pill g">Reviewed</span>'; } catch (e) { alert(e.message); } };
    if (ph.length) { const urls = {}; await Promise.all([...ph, ...df.filter((x) => x.path)].map(async (x) => { urls[x.path] = await fileUrl(x.path).catch(() => null); }));
      $('fv_ph').innerHTML = [...df.filter((x) => x.path).map((x) => ({ path: x.path, label: 'Defect – ' + (x.text || x.note || x.desc || '') })), ...ph].map((x) => `<figure>${urls[x.path] ? `<a href="${esc(urls[x.path])}" target="_blank"><img src="${esc(urls[x.path])}" alt=""></a>` : '<div class="phs">–</div>'}<figcaption class="small">${esc(x.label || x.key || '')}</figcaption></figure>`).join(''); }
  }

  async function view(stockId) {
    await loadTpls();
    const s = ST.find((x) => x.id == stockId), j = JOBS[stockId]; const box = $('s_view'); if (!j || !box) return;
    const d = j.data || {}; const rows = d.rows || [];
    let sec = '';
    box.innerHTML = `<div class="card" id="s_card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><div><h3>Inspection – ${esc(s.reg)}</h3><div class="hint">${esc(grpLab(s))} · submitted ${j.submitted_at ? new Date(j.submitted_at).toLocaleString('en-GB') : ''}${j.inspector_id ? '' : ''}</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${j.status !== 'reviewed' ? '<button class="mini pri2" id="s_ok">Approve – mark for sale</button>' : '<span class="pill g">Reviewed</span>'}<button class="mini" id="s_close">Close</button></div></div>
      <div class="row"><div><h3 style="font-size:17px">Details <span class="small muted" style="font-weight:400"><b style="color:#d11a1a">*</b> = appears in the asset pack</span></h3><div class="box2"><table>${augment(rows, s.vehicle_type).map(([g, l, v]) => { const h = g !== sec ? `<tr><th colspan="2">${esc(g)}</th></tr>` : ''; sec = g; return h + `<tr><td class="muted">${esc(l)}${PACKRE.test(l) ? ' ' + STAR : ''}</td><td>${v === '' || v == null ? '<span style="color:#b3261e">not recorded</span>' : esc(v)}</td></tr>`; }).join('') || '<tr><td>No details recorded.</td></tr>'}</table></div></div>
      <div><h3 style="font-size:17px">Photos</h3><div id="s_ph" class="phg"></div></div></div></div>`;
    $('s_close').onclick = () => { box.innerHTML = ''; };
    /* ---- the inspection type, and for a new machine: set the unit up from it ---- */
    (() => { const hd = box.querySelector('div[style*="display:flex;gap:8px"]'); if (!hd) return;
      const sel = document.createElement('select'); sel.style.cssText = 'width:auto;font-size:13px'; sel.title = 'Inspection type';
      sel.innerHTML = '<option value="">Type not set</option>' + ITYPES.map(([k, l]) => `<option value="${k}" ${k === j.insp_type ? 'selected' : ''}>${l}</option>`).join('');
      sel.onchange = async () => { try { await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ insp_type: sel.value || null }) }); j.insp_type = sel.value || null; view(stockId); } catch (e) { alert(e.message); } };
      hd.insertBefore(sel, hd.firstChild);
      if (j.insp_type === 'new') { const su = document.createElement('button'); su.className = 'mini pri2'; su.textContent = 'Set up the unit'; su.title = 'Make it a hire fleet unit or sales stock, with its spec and quote pictures from this inspection'; su.onclick = () => setupUnit(box, s, j, d); hd.insertBefore(su, hd.firstChild); }
    })();
    /* ---- sales description: the 'About this unit' text on quotes ---- */
    (async () => { const sc = $('s_card'); if (!sc) return;
      sc.insertAdjacentHTML('beforeend', `<div style="margin-top:14px;border-top:1px solid #e3e7ee;padding-top:12px"><h3 style="font-size:17px;margin:0 0 4px">Sales description</h3>
        <div class="hint">The “About this unit” text on every quote for this unit. Leave it empty and quotes use a description drafted from the inspection.</div>
        <textarea id="sd_tx" rows="4" style="width:100%;margin-top:6px;padding:8px;font:14px inherit" placeholder="Loading…"></textarea>
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="mini" id="sd_dr">Fill in the drafted description</button><button class="mini pri2" id="sd_sv">Save description</button><span id="sd_m" class="small muted"></span></div></div>`);
      const tx = $('sd_tx'), m = $('sd_m'); let cur = '';
      try { const [r] = await api('stock?id=eq.' + s.id + '&select=long_description'); cur = (r && r.long_description) || ''; } catch (e) { /* show empty */ }
      tx.value = cur; tx.placeholder = 'e.g. 2019 Lakeland 6 compartment petroleum tanker trailer with an aluminium tank…';
      const draft = () => (X.draftUnitDesc ? X.draftUnitDesc(d.rows || [], ((d.rows || []).find((x) => x[0] === 'Job' && /inspection date/i.test(x[1])) || [])[2] || '', TLAB[s.vehicle_type] || '') : '');
      $('sd_dr').onclick = () => { if (tx.value.trim() && !confirm('Replace the text in the box with the drafted description?')) return; tx.value = draft(); m.textContent = 'Drafted – edit it, then save.'; };
      $('sd_sv').onclick = async () => { try { const v = tx.value.trim() || null; await api('stock?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ long_description: v }) }); s.long_description = v; m.innerHTML = '<span style="color:#1b7f4b">Saved ✓</span>'; } catch (e) { m.innerHTML = '<span style="color:#b3261e">Could not save: ' + esc(e.message) + '</span>'; } };
    })();
    /* ---- sales photos: cut out, studio backdrop, logo watermark (originals untouched) ---- */
    const WALK = ['front_driver', 'front_pass', 'rear_pass', 'rear_driver', 'side_driver', 'side_pass', 'square_rear', 'square_front'];
    const hdr0 = box.querySelector('div[style*="display:flex;gap:8px"]');
    const sb = document.createElement('button'); sb.className = 'mini'; sb.textContent = 'Sales photos'; hdr0.insertBefore(sb, hdr0.firstChild);
    const ab = document.createElement('button'); ab.className = 'mini'; ab.textContent = 'Advert pack'; hdr0.insertBefore(ab, hdr0.firstChild);
    ab.onclick = () => advertPack(box, s, j, d);
    const pk = document.createElement('button'); pk.className = 'mini'; pk.textContent = 'Create asset pack'; hdr0.insertBefore(pk, hdr0.firstChild); pk.onclick = () => window.open('pack/#s=' + s.id, '_blank');
    sb.id = 's_salesbtn'; sb.onclick = () => salesPhotos(box, s.reg, j, d, async () => { await view(stockId); const b = $('s_salesbtn'); if (b) b.click(); });
    /* ---- office editing: change values, add rows, add notes ---- */
    const hdr = box.querySelector('div[style*="display:flex;gap:8px"]');
    const eb = document.createElement('button'); eb.className = 'mini'; eb.id = 's_edit'; eb.textContent = 'Edit report'; hdr.insertBefore(eb, hdr.firstChild);
    const tableBox = box.querySelector('.box2');
    const note = d.office_notes || '';
    const noteHtml = () => (d.office_notes ? `<div class="card" style="margin-top:8px;background:#fff8ec;box-shadow:none"><b>Office notes</b><div style="white-space:pre-wrap">${esc(d.office_notes)}</div></div>` : '');
    tableBox.insertAdjacentHTML('afterend', '<div id="s_notes">' + noteHtml() + '</div>');
    eb.onclick = () => {
      let R = augment(rows, s.vehicle_type); let N = note;
      const draw = () => {
        let sc = '';
        tableBox.innerHTML = '<table>' + R.map((r, i) => { const h = r[0] !== sc ? `<tr><th colspan="3">${esc(r[0])}</th></tr>` : ''; sc = r[0]; return h + `<tr><td class="muted">${esc(r[1])}</td><td><input data-i="${i}" value="${esc(r[2])}" style="width:100%;padding:5px 7px;font-size:13px">${isDateLbl(r[1]) ? `<select data-dq="${i}" style="margin-top:3px;padding:3px;font-size:12px"><option value="">Quick answer…</option><option>Available on request</option><option>No record</option></select>` : ''}</td><td><button class="mini" data-del="${i}" title="Remove this line">✕</button></td></tr>`; }).join('') + '</table>' +
          `<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><input id="s_nl" placeholder="New line, e.g. Tank test due" style="padding:5px 7px;flex:1;min-width:160px"><input id="s_nv" placeholder="Value" style="padding:5px 7px;flex:1;min-width:120px"><button class="mini" id="s_addl">Add line</button></div>
           <div style="margin-top:8px"><b>Office notes</b><textarea id="s_nt" style="width:100%;min-height:70px;padding:6px;font-size:13px" placeholder="Anything extra to add to this report">${esc(N)}</textarea></div>
           <div class="hint" style="margin-top:4px">Tip: for dates, type the date or the word Expired / Not available.</div>
           <div style="margin-top:8px;display:flex;gap:8px"><button class="mini pri2" id="s_save">Save changes</button><button class="mini" id="s_cancel">Cancel</button></div>`;
        tableBox.querySelectorAll('input[data-i]').forEach((inp) => { inp.oninput = () => { R[+inp.dataset.i][2] = inp.value; }; });
        tableBox.querySelectorAll('[data-dq]').forEach((sl) => { sl.onchange = () => { if (!sl.value) return; R[+sl.dataset.dq][2] = sl.value; N = $('s_nt').value; draw(); }; });
        tableBox.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => { R.splice(+b.dataset.del, 1); N = $('s_nt').value; draw(); }; });
        $('s_nt').oninput = (e) => { N = e.target.value; };
        $('s_addl').onclick = () => { const l = $('s_nl').value.trim(); if (!l) return; N = $('s_nt').value; let g = 'Added by office'; R.push([g, l, $('s_nv').value]); draw(); };
        $('s_cancel').onclick = () => view(stockId);
        $('s_save').onclick = async (e) => { e.target.disabled = true; try {
          const nd = Object.assign({}, d, { rows: R, office_notes: $('s_nt').value.trim(), edited_at: new Date().toISOString() });
          await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data: nd }) });
          j.data = nd; view(stockId); } catch (er) { alert('Could not save: ' + er.message); e.target.disabled = false; } };
      };
      draw();
    };
    { const rowEl = box.querySelector('#s_card .row'); if (rowEl) { rowEl.style.display = 'block'; const cols = [...rowEl.children]; const phCol = cols.find((c) => c.querySelector('#s_ph')), dCol = cols.find((c) => c !== phCol); if (phCol && dCol) { rowEl.insertBefore(phCol, dCol); dCol.style.marginTop = '18px'; } } eb.style.display = 'none'; eb.onclick(); specPanel(rowEl, j, d); }
    const need = missingSD(rows, s.vehicle_type); const okb = $('s_ok');
    if (okb && need.length) { okb.disabled = true; okb.style.opacity = '.5'; okb.title = 'Complete all the required details first'; box.querySelector('.card').insertAdjacentHTML('afterbegin', `<div style="background:#fff3cd;border:1px solid #f0d58a;border-radius:6px;padding:8px 10px;margin-bottom:8px;font-size:13px"><b>Please ensure all details are completed</b> before approving for sale.</div>`); }
    const ok = $('s_ok'); if (ok) ok.onclick = async () => { try { await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'reviewed', reviewed_at: new Date().toISOString() }) }); await api('stock?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'for_sale' }) }); await load(); draw(document.getElementById('main')); } catch (e) { alert(e.message); } };
    box.scrollIntoView({ behavior: 'smooth' });
    const ph = $('s_ph'); const sess = () => JSON.parse(localStorage.getItem('compton-dash-session') || 'null');
    const items = [...(d.photos || []).map((p, i) => ({ arr: 'photos', i, p })).filter((o) => o.p.path), ...(d.defects || []).map((p, i) => ({ arr: 'defects', i, p })).filter((o) => o.p.path)].map((o) => ({ ...o, path: o.p.path, cap: o.arr === 'photos' ? (o.p.enhanced ? '✨ ' : '') + o.p.label : 'Defect ' + (o.i + 1) + (o.p.note ? ' – ' + o.p.note : '') }));
    const skipped = (d.photos || []).map((p, i) => ({ p, i })).filter((o) => o.p.status === 'skipped');
    const saveD = async () => { d.edited_at = new Date().toISOString(); await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data: d }) }); j.data = d; };
    const up = async (file) => {
      const im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = URL.createObjectURL(file); });
      const sc = Math.min(1, 2000 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .9)); const path = 'office/' + j.id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.jpg';
      const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + sess().access_token, 'Content-Type': 'image/jpeg' }, body: blob });
      if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path;
    };
    const pick = (multi) => new Promise((res) => { const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.multiple = !!multi; f.onchange = () => res([...f.files]); f.click(); });
    ph.insertAdjacentHTML('beforebegin', `<div id="s_addbar" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;align-items:center"><input id="s_pl" placeholder="Label, e.g. Tank plate" style="padding:5px 7px;flex:1;min-width:140px"><button class="mini" id="s_addph">+ Add photos</button><span id="s_phm" class="small muted"></span></div>`);
    $('s_addph').onclick = async () => { const fs = await pick(true); if (!fs.length) return; const lab = $('s_pl').value.trim(); d.photos = d.photos || [];
      try { for (let k = 0; k < fs.length; k++) { $('s_phm').textContent = `Uploading ${k + 1} of ${fs.length}…`; const path = await up(fs[k]); d.photos.push({ key: 'office', label: lab || 'Added by office', path, status: 'ok', by: 'office' }); } await saveD(); view(stockId); } catch (er) { $('s_phm').innerHTML = '<span style="color:#b3261e">' + esc(er.message) + '</span>'; } };
    ph.innerHTML = items.map((o, i) => `<figure id="ph${i}"><div class="phs">Loading…</div><figcaption>${esc(o.cap)}<br><a href="#" data-rp="${i}">Replace</a> · <a href="#" data-rl="${i}">Rename</a> · <a href="#" data-rm="${i}">Remove</a></figcaption></figure>`).join('') + (skipped.length ? `<div class="small muted" style="grid-column:1/-1">Skipped: ${skipped.map((o) => esc(o.p.label + ' (' + (o.p.reason || 'skipped') + ')') + ` <a href="#" data-sk="${o.i}">Add photo</a>`).join('; ')}</div>` : '') + (d.video && d.video.path ? `<div style="grid-column:1/-1"><b>Walkaround video</b><div id="s_vid" class="small muted">Loading…</div></div>` : '');
    const run = async (fn) => { try { await fn(); await saveD(); view(stockId); } catch (er) { alert('Could not save: ' + er.message); } };
    ph.querySelectorAll('[data-rp]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const o = items[+a.dataset.rp]; const [f] = await pick(false); if (f) run(async () => { d[o.arr][o.i].path = await up(f); d[o.arr][o.i].status = 'ok'; }); });
    ph.querySelectorAll('[data-rl]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const o = items[+a.dataset.rl]; const v = prompt('Label for this photo', o.arr === 'photos' ? o.p.label : (o.p.note || '')); if (v !== null) run(async () => { d[o.arr][o.i][o.arr === 'photos' ? 'label' : 'note'] = v; }); });
    ph.querySelectorAll('[data-rm]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const o = items[+a.dataset.rm]; if (confirm('Remove this photo from the report?')) run(async () => { d[o.arr].splice(o.i, 1); }); });
    ph.querySelectorAll('[data-sk]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const i = +a.dataset.sk; const [f] = await pick(false); if (f) run(async () => { d.photos[i].path = await up(f); d.photos[i].status = 'ok'; }); });
    archivePanel(box, j, d, async () => { await view(stockId); });
    items.forEach(async (it, i) => { const u = await fileUrl(it.path); const f = $('ph' + i); if (f) f.firstChild.outerHTML = u ? `<a href="${u}" target="_blank"><img src="${u}" alt=""></a>` : '<div class="phs">Not available</div>'; });
    if (d.video && d.video.path) { const u = await fileUrl(d.video.path); const v = $('s_vid'); if (v) v.innerHTML = u ? `<video src="${u}" controls style="width:100%;max-height:360px;border-radius:8px"></video>` : 'Not available'; }
  }

  /* Realistic yard backdrop: cloudy sky, grey cladded building, pale concrete forecourt. */
  function drawBackdrop(x, W, H, style) {
    if (style === 'white') { x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); return; }
    if (style === 'navy') { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a5db0'); g.addColorStop(1, '#0f2f6b'); x.fillStyle = g; x.fillRect(0, 0, W, H); return; }
    if (style === 'studio') { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f7f8fb'); g.addColorStop(.62, '#e6eaf1'); g.addColorStop(1, '#cfd6e2'); x.fillStyle = g; x.fillRect(0, 0, W, H); return; }
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const bTop = H * .20, bBot = H * .47;
    /* sky */
    let g = x.createLinearGradient(0, 0, 0, bTop + 20); g.addColorStop(0, '#9fb0c4'); g.addColorStop(1, '#dfe5ec'); x.fillStyle = g; x.fillRect(0, 0, W, bTop + 20);
    for (let i = 0; i < 26; i++) { const cx = rnd() * W, cy = rnd() * bTop * .9, r = 90 + rnd() * 200; const c = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.addColorStop(0, 'rgba(255,255,255,.42)'); c.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = c; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
    for (let i = 0; i < 12; i++) { const cx = rnd() * W, cy = rnd() * bTop * .8, r = 100 + rnd() * 180; const c = x.createRadialGradient(cx, cy, 0, cx, cy, r); c.addColorStop(0, 'rgba(110,125,145,.22)'); c.addColorStop(1, 'rgba(110,125,145,0)'); x.fillStyle = c; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
    /* building */
    g = x.createLinearGradient(0, bTop, 0, bBot); g.addColorStop(0, '#9da3ab'); g.addColorStop(1, '#868c95'); x.fillStyle = g; x.fillRect(0, bTop, W, bBot - bTop);
    x.fillStyle = '#a9aeb6'; x.fillRect(0, bTop, W, 5); x.fillStyle = 'rgba(0,0,0,.08)'; x.fillRect(0, bTop + 5, W, 6);
    for (let px = 0; px < W; px += 38) { x.fillStyle = (px / 38) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.06)'; x.fillRect(px, bTop + 11, 3, bBot - bTop - 11); }
    x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, bBot - 6, W, 6);
    /* concrete forecourt */
    g = x.createLinearGradient(0, bBot, 0, H); g.addColorStop(0, '#bcbcb7'); g.addColorStop(.35, '#cbcbc6'); g.addColorStop(1, '#d9d9d4'); x.fillStyle = g; x.fillRect(0, bBot, W, H - bBot);
    /* soft mottling + grain */
    for (let i = 0; i < 90; i++) { const cx = rnd() * W, cy = bBot + rnd() * (H - bBot), r = 40 + rnd() * 140; const c = x.createRadialGradient(cx, cy, 0, cx, cy, r); const d = rnd() > .5; c.addColorStop(0, d ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.04)'); c.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = c; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
    const t = document.createElement('canvas'); t.width = t.height = 160; const tx = t.getContext('2d'), id = tx.createImageData(160, 160); for (let i = 0; i < id.data.length; i += 4) { const v = 110 + rnd() * 110; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 22; } tx.putImageData(id, 0, 0);
    x.save(); x.beginPath(); x.rect(0, bBot, W, H - bBot); x.clip(); x.fillStyle = x.createPattern(t, 'repeat'); x.fillRect(0, bBot, W, H - bBot); x.restore();
    /* expansion joints in perspective */
    x.strokeStyle = 'rgba(70,70,65,.10)'; x.lineWidth = 2;
    for (let k = -4; k <= 5; k++) { x.beginPath(); x.moveTo(W / 2 + k * 150, bBot); x.lineTo(W / 2 + k * 520, H); x.stroke(); }
    for (let k = 1; k < 5; k++) { const y = bBot + (H - bBot) * (k * k) / 28; x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
    /* vignette */
    g = x.createRadialGradient(W / 2, H * .55, H * .35, W / 2, H * .55, W * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.16)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }

  const WALKK = ['front_driver', 'front_pass', 'rear_pass', 'rear_driver', 'side_driver', 'side_pass', 'square_rear', 'square_front'];
  const PROMPT = (reg) => `Edit this photo of a commercial tanker vehicle for a sales listing.
Keep the vehicle EXACTLY as it is: do not change its shape, colour, livery, markings, number plates, dents, wear or any detail, and do not crop any part of it.
Replace ONLY the background and ground with a clean, realistic UK commercial yard: a modern industrial building behind, clean concrete hardstanding, soft overcast daylight, natural sky. Match the lighting and add a natural soft shadow under the vehicle so it sits realistically on the ground.
Keep the same camera angle and framing. Photorealistic, professional dealer-quality finish. No extra vehicles or people, and no other text.
` + '\n' + WMTXT;
  const WMTXT = `WATERMARK: I have attached the Compton Tankers logo as a second image. Place it small (about 15% of the image width) in the bottom-right corner with a modest margin, slightly translucent (about 85% opacity). The logo has white lettering, so put it on a subtle dark navy rounded translucent panel so it stays readable. Do not alter the logo's colours, shape or spelling, and keep it clear of the vehicle.`;
  const PROMPT_LOGO = () => `Add the Compton Tankers logo to this photo as a watermark. Change nothing else: keep the photo exactly as it is, with the same framing, colours and lighting, and do not crop, retouch or redraw anything. Any certificate, plate or label in the photo must stay sharp and fully readable, so place the logo over a plain area and never over writing or numbers.
` + WMTXT;
  function dl(blob, name) { const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = name; document.body.appendChild(l); l.click(); l.remove(); }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('not a readable picture')); i.src = src; });
  /* every converted picture is saved at one size, 1448 × 1086 (4:3), so they can be copied straight out of the inspection file */
  const FW = 1448, FH = 1086;
  const PF = {
    // yard photo: fill the frame (the AI centres the vehicle with yard round it, so only spare yard is trimmed)
    yard(im) { const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d'), sc = Math.max(FW / im.width, FH / im.height), w = im.width * sc, h = im.height * sc;
      x.fillStyle = '#fff'; x.fillRect(0, 0, FW, FH); x.imageSmoothingQuality = 'high'; x.drawImage(im, (FW - w) / 2, (FH - h) / 2, w, h); return c; },
    // cut-out: the vehicle trimmed to its edges and centred on white (or kept transparent) with an even margin – nothing else
    cut(im, clear) { const t = document.createElement('canvas'), k = Math.min(1, 600 / Math.max(im.width, im.height)); t.width = Math.round(im.width * k); t.height = Math.round(im.height * k); const tx = t.getContext('2d'); tx.drawImage(im, 0, 0, t.width, t.height);
      const dd = tx.getImageData(0, 0, t.width, t.height).data; let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
      for (let y = 0; y < t.height; y++) for (let xx = 0; xx < t.width; xx++) { const i = (y * t.width + xx) * 4; if (dd[i + 3] > 24 && (dd[i] < 238 || dd[i + 1] < 238 || dd[i + 2] < 238)) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = t.width - 1; y1 = t.height - 1; }
      const sx = x0 / k, sy = y0 / k, sw = (x1 - x0 + 1) / k, sh = (y1 - y0 + 1) / k, sc = Math.min(FW * .88 / sw, FH * .84 / sh);
      const c = document.createElement('canvas'); c.width = FW; c.height = FH; const x = c.getContext('2d'); if (!clear) { x.fillStyle = '#fff'; x.fillRect(0, 0, FW, FH); }
      x.imageSmoothingQuality = 'high'; x.drawImage(im, sx, sy, sw, sh, (FW - sw * sc) / 2, (FH - sh * sc) / 2, sw * sc, sh * sc); return c; },
    // the white Compton logo, bottom-left (house style)
    async logo(c) { try { const lg = await loadImg('assets/compton-logo-white.png'), lw = c.width * .2, lh = lw * lg.height / lg.width, m = c.width * .025; const x = c.getContext('2d'); x.save(); x.globalAlpha = .9; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = c.width * .008; x.shadowOffsetY = c.width * .0015; x.drawImage(lg, m, c.height - lh - m, lw, lh); x.restore(); } catch (e) { /* no logo */ } return c; },
    // FOR SALE / FOR HIRE, top-left – from "Available for"
    badge(c, av) { const L = AVL[av] || AVL.sale, x = c.getContext('2d'), fs = Math.round(c.width * .022), px = fs * .85, h = fs * 1.9, m = c.width * .018; let cx = m; x.font = '700 ' + fs + 'px Poppins, Arial, sans-serif'; x.textBaseline = 'middle';
      L.forEach(([t, col]) => { const w = x.measureText(t).width + px * 2; x.fillStyle = col; x.fillRect(cx, m, w, h); x.fillStyle = '#fff'; x.fillText(t, cx + px, m + h / 2 + fs * .05); cx += w + fs * .3; }); return c; },
    blob: (c, png) => new Promise((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', .92)),
    img: (b) => loadImg(URL.createObjectURL(b)),
    async put(blob, folder, ext) { const path = folder + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.' + (ext || 'jpg'), ss = await X.session();
      const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': ext === 'png' ? 'image/png' : 'image/jpeg' }, body: blob }); if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path; },
  };
  X.photoFit = PF;
  // a converted yard photo for the inspection file: 1448×1086, logo, and the sale / hire label; the same picture without the label is kept so the label can change
  async function saveYard(blob, jobId, av) { const c = await PF.logo(PF.yard(await PF.img(blob))); const base = await PF.put(await PF.blob(c), 'enhanced/' + jobId);
    const path = await PF.put(await PF.blob(PF.badge(c, av)), 'enhanced/' + jobId); return { path, base }; }
  async function uploadPic(file, jobId, wm) {
    const im = await loadImg(URL.createObjectURL(file)); const sc = Math.min(1, 2000 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    if (wm === 'house') { try { const lg = await loadImg('assets/compton-logo-white.png'); const lw = c.width * .2, lh = lw * lg.height / lg.width, m = c.width * .025;   // house style: white logo bottom-left over a soft shade
        x.save(); x.globalAlpha = .9; x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = c.width * .008; x.shadowOffsetY = c.width * .0015;   // just the logo, no panel behind it
        x.drawImage(lg, m, c.height - lh - m, lw, lh); x.restore(); } catch (e) { } }
    else if (wm) { try { const lg = await loadImg('assets/compton-logo.png'); const lw = c.width * .18, lh = lw * lg.height / lg.width; x.save(); x.globalAlpha = .65; x.drawImage(lg, c.width - lw - c.width * .02, c.height - lh - c.width * .02, lw, lh); x.restore(); } catch (e) { } }
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', .92)); const path = 'enhanced/' + jobId + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 6) + '.jpg'; const sess = JSON.parse(localStorage.getItem('compton-dash-session') || 'null');
    const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + sess.access_token, 'Content-Type': 'image/jpeg' }, body: blob });
    if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path;
  }
  async function unzip(files) {
    if (!files.some((f) => /\.zip$/i.test(f.name))) return files;
    if (!window.JSZip) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('could not load the zip tool')); document.head.appendChild(sc); });
    const out = []; for (const f of files) { if (!/\.zip$/i.test(f.name)) { out.push(f); continue; } const z = await window.JSZip.loadAsync(f); const names = Object.keys(z.files).filter((n) => !z.files[n].dir && /\.(jpe?g|png|webp)$/i.test(n) && !/(^|\/)(__MACOSX|\.)/.test(n)).sort(); for (const n of names) { const b = await z.files[n].async('blob'); out.push(new File([b], n.split('/').pop(), { type: /png$/i.test(n) ? 'image/png' : /webp$/i.test(n) ? 'image/webp' : 'image/jpeg' })); } }
    return out;
  }
  /* "For sale" / "For hire" label on the lead advert picture (added when downloading or publishing, never to the stored originals) */
  const AVL = { sale: [['FOR SALE', '#E4611D']], hire: [['FOR HIRE', '#164698']], both: [['FOR SALE', '#E4611D'], ['FOR HIRE', '#164698']] };
  const avOf = (ad) => (ad && AVL[ad.avail] ? ad.avail : 'sale');
  const chips = (av) => '<span style="position:absolute;left:5px;top:5px;display:flex;gap:3px;z-index:2">' + AVL[av].map(([t, c]) => `<span style="background:${c};color:#fff;font:700 8px Poppins,Arial,sans-serif;padding:2px 5px;letter-spacing:.3px">${t}</span>`).join('') + '</span>';
  async function badgePic(blob, av) {
    const im = await loadImg(URL.createObjectURL(blob)); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
    const fs = Math.round(c.width * .022), px = fs * .85, h = fs * 1.9, m = c.width * .018; let cx = m; x.font = '700 ' + fs + 'px Poppins, Arial, sans-serif'; x.textBaseline = 'middle';
    AVL[av].forEach(([t, col]) => { const w = x.measureText(t).width + px * 2; x.fillStyle = col; x.fillRect(cx, m, w, h); x.fillStyle = '#fff'; x.fillText(t, cx + px, m + h / 2 + fs * .05); cx += w + fs * .3; });
    return new Promise((r) => c.toBlob(r, 'image/jpeg', .92));
  }
  async function loadZip() { if (!window.JSZip) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('could not load the zip tool')); document.head.appendChild(sc); }); return window.JSZip; }
  const saveJob = async (j, d) => { d.edited_at = new Date().toISOString(); await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data: d }) }); j.data = d; };
  /* swap an enhanced picture into a report slot; the old picture goes to the archive */
  function putEnhanced(d, idx, path, base, av) { const p = d.photos[idx]; d.archive = d.archive || []; d.archive.push({ key: p.key, label: p.label, path: p.path, enhanced: !!p.enhanced, at: new Date().toISOString() }); p.path = path; p.enhanced = true; p.status = 'ok';
    if (base) { p.base = base; p.badge = av; } else { delete p.base; delete p.badge; } }
  // "Available for" changed: redraw the FOR SALE / FOR HIRE label on every converted photo (from the copy without a label)
  async function rebadge(j, d, av, ad) { const moved = {};
    for (const p of (d.photos || []).filter((x) => x.base && x.badge !== av)) { const c = PF.badge(await (async () => { const u = await fileUrl(p.base); const im = await loadImg(u); const c0 = document.createElement('canvas'); c0.width = im.width; c0.height = im.height; c0.getContext('2d').drawImage(im, 0, 0); return c0; })(), av);
      const np = await PF.put(await PF.blob(c), 'enhanced/' + j.id); moved[p.path] = np; p.path = np; p.badge = av; }
    if (Object.keys(moved).length) { await saveJob(j, d); if (ad) { ad.order = ad.order.map((x) => moved[x] || x); ad.off = ad.off.map((x) => moved[x] || x); } }
    return Object.keys(moved).length; }



  /* ---------- manufacturer spec: upload it (or paste it) so Claude can answer the questions from it ---------- */
  async function pdfText(file) {
    if (!window.pdfjsLib) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'; sc.onload = res; sc.onerror = () => rej(new Error('could not load the PDF reader')); document.head.appendChild(sc); });
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise; let out = '';
    for (let i = 1; i <= pdf.numPages; i++) { const pg = await pdf.getPage(i); const tc = await pg.getTextContent(); out += '\n--- page ' + i + ' ---\n' + tc.items.map((x) => x.str).join(' '); }
    return out.trim();
  }
  function specPanel(rowEl, j, d) {
    d.specs = d.specs || [];
    rowEl.insertAdjacentHTML('beforebegin', '<div class="card" id="s_spec" style="margin:10px 0;background:#f6f8fc;box-shadow:none"></div>');
    const host = document.getElementById('s_spec'); const sess = () => JSON.parse(localStorage.getItem('compton-dash-session') || 'null');
    const draw = () => {
      const txt = d.spec_text || '';
      host.innerHTML = `<h3 style="margin:0 0 4px;font-size:16px">Manufacturer spec</h3><div class="hint">Add the spec / quote for this vehicle (PDF or pictures), or paste the text. Then press <b>Fill details from spec</b>: the matching questions are answered from it and you tick which answers to keep. Anything it can't find stays “not recorded”.</div>
        <div style="margin:8px 0">${d.specs.length ? d.specs.map((f, i) => `<div class="small" style="padding:3px 0">📄 <a href="#" data-open="${i}">${esc(f.name)}</a> · <a href="#" data-rm="${i}">Remove</a></div>`).join('') : '<div class="small muted">No spec added yet.</div>'}</div>
        <div id="sp_drop" style="border:2px dashed #9db0d3;border-radius:8px;padding:14px;text-align:center;background:#fff;margin-bottom:8px"><b>Drag and drop the spec here</b> (PDF or pictures)</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="mini" id="sp_add">or choose files</button> <button class="mini pri2" id="sp_fill"${d.specs.length || txt ? '' : ' disabled'}>Fill details from spec</button><span id="sp_msg" class="small muted">${txt ? 'Spec text saved (' + txt.length.toLocaleString() + ' characters).' : ''}</span></div>
        <div id="sp_rev"></div><details style="margin-top:8px"${txt && !d.specs.length ? ' open' : ''}><summary class="small">Or paste the spec text</summary><textarea id="sp_txt" style="width:100%;min-height:90px;margin-top:6px;padding:6px;font-size:12px" placeholder="Paste the specification here">${esc(txt)}</textarea><button class="mini" id="sp_savetxt" style="margin-top:4px">Save pasted text</button></details>`;
      const msg = (t, bad) => { const m = host.querySelector('#sp_msg'); m.style.color = bad ? '#b3261e' : ''; m.textContent = t; };
      host.querySelectorAll('[data-open]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const u = await fileUrl(d.specs[+a.dataset.open].path); if (u) window.open(u, '_blank'); });
      host.querySelectorAll('[data-rm]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); if (!confirm('Remove this spec file?')) return; d.specs.splice(+a.dataset.rm, 1); await saveJob(j, d); draw(); });
      host.querySelector('#sp_savetxt').onclick = async () => { d.spec_text = host.querySelector('#sp_txt').value.trim().slice(0, 90000); await saveJob(j, d); draw(); };
      const addFiles = async (list) => {
        try { let added = 0, scanned = 0; for (const file of [...list]) { if (!/pdf|image\//i.test(file.type) && !/\.(pdf|jpe?g|png|webp|heic)$/i.test(file.name)) continue; msg('Uploading ' + file.name + '…'); const path = 'specs/' + j.id + '/' + Date.now() + '-' + file.name.replace(/[^A-Za-z0-9._-]+/g, '_');
            const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + sess().access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
            if (!r.ok) throw new Error('upload failed (' + r.status + ')'); d.specs.push({ path, name: file.name, added: new Date().toISOString() }); added++;
            if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) { msg('Reading ' + file.name + '…'); const t = await pdfText(file).catch(() => ''); if (t.length > 40) d.spec_text = ((d.spec_text || '') + '\n\n=== ' + file.name + ' ===\n' + t).trim().slice(0, 90000); else scanned++; } else scanned++; }
          if (!added) { msg('Drop a PDF or pictures.', true); return; }
          await saveJob(j, d); draw(); host.querySelector('#sp_msg').textContent = added + ' file(s) added.' + (scanned ? ' ' + scanned + ' had no readable text (pictures / scans) – Claude will read those from the files.' : '');
        } catch (er) { msg((er && er.message) || 'failed', true); } };
      host.querySelector('#sp_add').onclick = () => { const f = document.createElement('input'); f.type = 'file'; f.multiple = true; f.accept = '.pdf,application/pdf,image/*'; f.onchange = () => { if (f.files.length) addFiles(f.files); }; f.click(); };

      host.querySelector('#sp_fill').onclick = async () => {
        const stk = ST.find((x) => x.id == j.stock_id) || {}; const type = stk.vehicle_type || j.vehicle_type; const rev = host.querySelector('#sp_rev');
        const R0 = augment(d.rows || [], type); const flds = sdFor(type).filter((f) => f[2] !== 'sizes').map((f) => ({ label: f[1], options: Array.isArray(f[2]) ? f[2] : null, unit: typeof f[2] === 'string' && /^(kg|mm|litres|miles)$/.test(f[2]) ? f[2] : null, current: rowVal(R0, f[1]) })).map((f) => Object.assign(f, { current: okVal(f.current) ? f.current : '' }));
        rev.innerHTML = '<div class="small muted" style="margin:8px 0">Reading the spec… this takes up to a minute.</div>';
        try {
          const r = await fetch(window.SUPABASE_CONFIG.url + '/functions/v1/spec-fill', { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + sess().access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ job_id: j.id, fields: flds }) });
          const o = await r.json().catch(() => ({}));
          if (o.error === 'not_configured') { rev.innerHTML = '<div style="background:#fff3cd;border:1px solid #f0d58a;border-radius:6px;padding:8px 10px;font-size:13px"><b>One-off setup needed.</b> The spec reader needs the OpenAI API key. In Supabase open <b>Edge Functions → Secrets</b>, add a secret called <b>OPENAI_API_KEY</b> (the same key the photo tool uses), then press the button again.</div>'; return; }
          if (!r.ok || o.error) { rev.innerHTML = '<div style="color:#b3261e;font-size:13px;margin:8px 0">' + esc(o.message || 'Could not read the spec (' + r.status + ').') + '</div>'; return; }
          const vals = (o.values || []).map((v) => { const f = flds.find((x) => x.label.toLowerCase() === String(v.label).toLowerCase()); return f ? { label: f.label, value: String(v.value).trim(), note: v.note || '', cur: f.current } : null; }).filter(Boolean).filter((v) => v.value.toLowerCase() !== v.cur.toLowerCase());
          const have = new Set((d.rows || []).map((x) => (String(x[1]) + '|' + String(x[2])).toLowerCase()));
          const ext = (o.extras || []).filter((x) => !have.has((x.item + '|' + x.value).toLowerCase()));
          if (!vals.length && !ext.length) { rev.innerHTML = '<div class="small" style="margin:8px 0">' + esc(o.summary || '') + ' Nothing new found in the spec for the questions on this vehicle type.</div>'; return; }
          rev.innerHTML = `<div style="margin:8px 0"><b>Found in the spec</b> <span class="small muted">– tick what to use. Ones that differ from what is already recorded are unticked.</span>${o.summary ? `<div class="small" style="margin:4px 0">${esc(o.summary)}</div>` : ''}
            <table style="width:100%;font-size:12.5px">${vals.map((v, i) => `<tr><td style="width:24px"><input type="checkbox" data-pv="${i}" ${v.cur ? '' : 'checked'}></td><td class="muted" style="width:32%">${esc(v.label)}</td><td><b>${esc(v.value)}</b>${v.cur ? `<div style="color:#b3261e">currently: ${esc(v.cur)}</div>` : ''}${v.note ? `<div class="muted">${esc(v.note)}</div>` : ''}</td></tr>`).join('')}</table>
            ${ext.length ? `<div style="margin-top:10px"><b>Also in the spec</b> <span class="small muted">– details no question asks for. Ticked ones are kept with this vehicle under “From the spec”.</span>
              <table style="width:100%;font-size:12.5px">${ext.map((v, i) => `<tr><td style="width:24px"><input type="checkbox" data-px="${i}" checked></td><td class="muted" style="width:32%">${esc(v.item)}${v.section && v.section !== 'Other' ? ' <span style="font-size:11px">(' + esc(v.section) + ')</span>' : ''}</td><td>${esc(v.value)}</td></tr>`).join('')}</table></div>` : ''}
            <div style="margin-top:6px"><button class="mini pri2" id="sp_apply">Use ticked answers</button> <span id="sp_am" class="small muted"></span></div></div>`;
          rev.querySelector('#sp_apply').onclick = async () => { const pick = [...rev.querySelectorAll('[data-pv]')].filter((c) => c.checked).map((c) => vals[+c.dataset.pv]); const pickX = [...rev.querySelectorAll('[data-px]')].filter((c) => c.checked).map((c) => ext[+c.dataset.px]); if (!pick.length && !pickX.length) return; try {
            const R = augment(d.rows || [], type); pick.forEach((v) => { const row = R.find((x) => String(x[1]).toLowerCase() === v.label.toLowerCase()); if (row) row[2] = v.value; });
            pickX.forEach((v) => { const row = R.find((x) => x[0] === 'From the spec' && String(x[1]).toLowerCase() === v.item.toLowerCase()); if (row) row[2] = v.value; else R.push(['From the spec', v.item, v.value]); });
            d.rows = R; d.spec_filled_at = new Date().toISOString(); await saveJob(j, d); await view(j.stock_id); } catch (er) { rev.querySelector('#sp_am').textContent = (er && er.message) || 'could not save'; } };
        } catch (er) { rev.innerHTML = '<div style="color:#b3261e;font-size:13px;margin:8px 0">' + esc((er && er.message) || 'Could not reach the spec reader.') + '</div>'; }
      };
      const dz = host.querySelector('#sp_drop'); ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.style.background = '#e3ecfb'; })); ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.style.background = '#fff'; }));
      dz.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
    };
    draw();
  }

  /* ---------- pack cut-outs (asset packs only – never published) ---------- */
  const CUTPROMPT = `Cut out this commercial tanker vehicle for use in a brochure.
Keep the vehicle EXACTLY as it is: do not change its shape, colour, livery, markings, number plates, dents, wear or any detail, and do not crop any part of it.
Remove the entire background and ground. Place the vehicle on a PURE WHITE background (#FFFFFF), with clean, precise edges and no halo, no shadow, no reflection, no floor and nothing else in the picture. No watermark or logo.
Keep the same camera angle. Leave a small even white margin around the whole vehicle.`;
  const CUT_SLOTS = [{ n: 1, use: 'Cover page', key: 'rear_pass', alt: 'rear_driver' }, { n: 2, use: 'Specification page', key: 'rear_driver', alt: 'front_driver' }, { n: 3, use: 'Last page', key: 'front_pass', alt: 'front_driver' }];
  async function uploadCut(file, jobId, n) {
    const ext = /png$/i.test(file.type) ? 'png' : 'jpg';   // a transparent PNG stays transparent; every cut-out is 1448×1086, centred, nothing added
    const blob = await PF.blob(PF.cut(await loadImg(URL.createObjectURL(file)), ext === 'png'), ext === 'png');
    const path = 'enhanced/' + jobId + '/cut-' + n + '-' + Date.now() + '.' + ext; const sess = JSON.parse(localStorage.getItem('compton-dash-session') || 'null');
    const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + sess.access_token, 'Content-Type': ext === 'png' ? 'image/png' : 'image/jpeg' }, body: blob });
    if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path;
  }
  async function cutoutPanel(host, reg, j, d, refresh) {
    d.photos = d.photos || []; d.cutouts = d.cutouts || [];
    host.insertAdjacentHTML('beforeend', `<div style="margin-top:16px;padding-top:12px;border-top:1px solid #e3e7ee"><h3 style="margin:0 0 4px">Asset-pack cut-outs (ChatGPT)</h3>
      <div class="hint">3 cut-out pictures on a plain white background, used <b>only</b> in the asset pack (cover, specification page and last page). They are never added to the advert, the website or the public links. If a slot is empty the pack uses a framed photo instead.</div><div id="cu_ai"></div>
      <div style="margin:8px 0"><button class="mini" id="cu_cp">Copy cut-out prompt</button> <span class="small muted">Attach the picture shown for each slot to ChatGPT and paste this prompt. No logo needed.</span>
        <textarea readonly rows="5" id="cu_pr" style="width:100%;margin-top:6px;font-size:12px">${esc(CUTPROMPT)}</textarea></div><div style="margin:8px 0"><button class="mini" id="cu_all">Download all source photos</button> <span class="small muted">(named cutout-1, -2, -3)</span></div><div id="cu_slots" class="phg"></div>
      <div id="cu_drop" style="margin-top:10px;border:2px dashed #9db0d3;border-radius:8px;padding:14px;text-align:center;background:#f6f8fc"><b>Drag and drop the finished cut-outs here</b> (pictures or a zip), or <a href="#" id="cu_pick">choose files</a><div class="small muted">Matched by the number in the file name (cutout-1, cutout-2, cutout-3), otherwise in order into the empty slots.</div></div><div id="cu_msg" class="small muted" style="margin-top:6px"></div></div>`);
    const q = (i) => host.querySelector(i);
    q('#cu_cp').onclick = async () => { try { await navigator.clipboard.writeText(CUTPROMPT); q('#cu_cp').textContent = 'Copied ✓'; } catch (e) { q('#cu_pr').select(); } };
    const pick = (k, alt) => d.photos.find((p) => p.key === k && p.path) || d.photos.find((p) => p.key === alt && p.path) || d.photos.find((p) => WALKK.includes(p.key) && p.path);
    for (const sl of CUT_SLOTS) {
      const have = d.cutouts.find((c) => c.n === sl.n); const src = pick(sl.key, sl.alt); const u = have ? await fileUrl(have.path) : null;
      q('#cu_slots').insertAdjacentHTML('beforeend', `<figure><div style="background:#fff;border:1px solid #e3e7ee">${u ? `<img src="${u}" alt="">` : '<div class="phs">empty</div>'}</div><figcaption><b>Cut-out ${sl.n}</b> – ${sl.use} ${have ? '<span class="pill g">added</span>' : '<span class="pill a">needed</span>'}<br>${src ? `<a href="#" data-src="${sl.n}">Download source (${esc(src.label || src.key)})</a><br>` : ''}<a href="#" data-up="${sl.n}">${have ? 'Replace cut-out' : 'Upload cut-out'}</a>${have ? ` · <a href="#" data-rm="${sl.n}">Remove</a>` : ''}</figcaption></figure>`);
      sl.src = src;
    }
    q('#cu_slots').querySelectorAll('[data-src]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const sl = CUT_SLOTS.find((x) => x.n === +a.dataset.src); const uu = sl.src && await fileUrl(sl.src.path); if (uu) dl(await (await fetch(uu)).blob(), reg + '-cutout-' + sl.n + '-source.jpg'); });
    q('#cu_slots').querySelectorAll('[data-up]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const n = +a.dataset.up; const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*,.zip,application/zip'; f.onchange = async () => { if (!f.files[0]) return; try { q('#cu_msg').textContent = 'Uploading…'; let one = f.files[0]; if (/\.zip$/i.test(one.name)) { const u = await unzip([one]); if (!u.length) throw new Error('No pictures in that zip'); one = u[0]; } const path = await uploadCut(one, j.id, n); d.cutouts = d.cutouts.filter((c) => c.n !== n).concat([{ n, path }]); await saveJob(j, d); await refresh(); } catch (er) { q('#cu_msg').innerHTML = '<span style="color:#b3261e">' + esc(er.message || 'failed') + '</span>'; } }; f.click(); });

    const msgC = (t, bad) => { q('#cu_msg').innerHTML = bad ? '<span style="color:#b3261e">' + esc(t) + '</span>' : esc(t); };
    q('#cu_all').onclick = async () => { for (const sl of CUT_SLOTS) { const uu = sl.src && await fileUrl(sl.src.path); if (uu) { dl(await (await fetch(uu)).blob(), reg + '-cutout-' + sl.n + '-source.jpg'); await new Promise((r) => setTimeout(r, 600)); } } };
    const addCuts = async (list) => { try { msgC('Reading files…'); let files = await unzip([...list]); files = files.filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp)$/i.test(f.name)); if (!files.length) { msgC('No pictures found in what you dropped.', true); return; }
        const free = [1, 2, 3]; const map = []; const rest = [];
        files.forEach((f) => { const mm = f.name.match(/cut-?out[-_ ]?(\d)/i) || f.name.match(/(?:^|[^0-9])([1-3])(?:[^0-9]|$)/); const n = mm ? +mm[1] : 0; const k = free.indexOf(n); if (n && k >= 0) { map.push([f, n]); free.splice(k, 1); } else rest.push(f); });
        rest.forEach((f) => { if (!free.length) return; map.push([f, free.shift()]); });
        if (!map.length) { msgC('No free slot for these.', true); return; }
        for (let k = 0; k < map.length; k++) { msgC('Uploading ' + (k + 1) + ' of ' + map.length + '…'); const path = await uploadCut(map[k][0], j.id, map[k][1]); d.cutouts = d.cutouts.filter((c) => c.n !== map[k][1]).concat([{ n: map[k][1], path }]); }
        await saveJob(j, d); await refresh(); } catch (er) { msgC((er && er.message) || 'upload failed', true); } };
    const dz = q('#cu_drop'); ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.style.background = '#e3ecfb'; })); ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.style.background = '#f6f8fc'; }));
    dz.addEventListener('drop', (e) => { if (e.dataTransfer && e.dataTransfer.files.length) addCuts(e.dataTransfer.files); });
    q('#cu_pick').onclick = (e) => { e.preventDefault(); const f = document.createElement('input'); f.type = 'file'; f.multiple = true; f.accept = 'image/*,.zip,application/zip'; f.onchange = () => { if (f.files.length) addCuts(f.files); }; f.click(); };
    q('#cu_slots').querySelectorAll('[data-rm]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); d.cutouts = d.cutouts.filter((c) => c.n !== +a.dataset.rm); await saveJob(j, d); await refresh(); });
    cutAI(q, reg, j, d, refresh);
  }
  /* the cut-outs made by OpenAI from the inspection's own photos – the front and rear three-quarter shots the quotes use on the cover and the back page.
     Runs in the background (badge in the corner); you check each one before it is saved. */
  function cutAI(q, reg, j, d, refresh) {
    const box = q('#cu_ai'); if (!box) return; const BGK = 'cuts-' + j.id, cfg = window.SUPABASE_CONFIG;
    const orig = (p) => (p.enhanced ? ((d.archive || []).filter((a) => a.key === p.key && !a.enhanced).pop() || {}).path : p.path);   // never the picture that already has the logo and label on it
    const srcOf = (sl) => sl.src ? orig(sl.src) : null, has = (n) => (d.cutouts || []).some((c) => c.n === n);
    box.innerHTML = `<div style="margin:10px 0;padding:10px 12px;border:2px solid #F15C16;border-radius:8px;background:#FFF7F2"><b>Make the cut-outs with OpenAI</b> <span class="small muted">– the quotes use cut-out 1 (rear, the cover) and cut-out 3 (front, the back page). About a minute each; you can carry on using the portal, and you check each one before it is saved.</span>
      <div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">${CUT_SLOTS.map((sl) => `<label class="small" style="font-weight:600"><input type="checkbox" data-ca="${sl.n}" ${sl.n !== 2 && !has(sl.n) ? 'checked' : ''} ${srcOf(sl) ? '' : 'disabled'}> Cut-out ${sl.n} – ${sl.use}${sl.src ? ' <span class="muted" style="font-weight:400">from ' + esc(sl.src.label || sl.src.key) + '</span>' : ' <span class="muted">(no photo)</span>'}${has(sl.n) ? ' <span class="muted" style="font-weight:400">· replaces the one there</span>' : ''}</label>`).join('')}</div>
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="mini pri2" id="ca_go">Make the cut-outs</button><span id="ca_m" class="small"></span></div><div id="ca_rev"></div></div>`;
    const m = q('#ca_m'), btn = q('#ca_go');
    const review = async (res) => { const rv = q('#ca_rev'); if (!rv || !document.contains(rv)) return; if (!res.length) { rv.innerHTML = ''; return; }
      const before = await Promise.all(res.map((r) => fileUrl(r.src)));
      rv.innerHTML = res.map((r, k) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;padding:8px;background:#fff;border:1px solid #e3e7ee;border-radius:8px"><figure style="margin:0"><img src="${before[k] || ''}" style="width:100%;border-radius:6px"><figcaption class="small muted">Cut-out ${r.n} – original</figcaption></figure>
        <figure style="margin:0">${r.b64 ? `<div style="background:#fff;border:1px solid #e3e7ee;border-radius:6px"><img src="data:image/png;base64,${r.b64}" style="width:100%"></div><label class="small" style="font-weight:600"><input type="checkbox" data-cu="${k}" checked> use this</label>` : `<div class="phs" style="color:#b3261e">${esc(r.err || 'not made')}</div>`}</figure></div>`).join('') +
        `<div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="mini pri2" id="ca_keep">Save the ticked cut-outs</button><button class="mini" id="ca_drop">Discard</button><span id="ca_km" class="small"></span></div>`;
      q('#ca_drop').onclick = () => { rv.innerHTML = ''; X.bg && X.bg.clear(BGK); };
      q('#ca_keep').onclick = async () => { const keep = [...rv.querySelectorAll('[data-cu]:checked')].map((c) => res[+c.dataset.cu]); const km = q('#ca_km');
        try { for (let k = 0; k < keep.length; k++) { km.textContent = `Saving ${k + 1} of ${keep.length}…`; const bin = atob(keep[k].b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
            const path = await uploadCut(new File([u8], 'cutout-' + keep[k].n + '.jpg', { type: 'image/jpeg' }), j.id, keep[k].n); d.cutouts = (d.cutouts || []).filter((c) => c.n !== keep[k].n).concat([{ n: keep[k].n, path }]); }
          if (keep.length) await saveJob(j, d); X.bg && X.bg.clear(BGK); await refresh(); } catch (er) { km.innerHTML = '<span style="color:#b3261e">' + esc(er.message || 'could not save') + '</span>'; } }; };
    btn.onclick = async () => { const pick = [...box.querySelectorAll('[data-ca]:checked')].map((c) => CUT_SLOTS.find((x) => x.n === +c.dataset.ca)).filter((sl) => srcOf(sl));
      if (!pick.length) { m.textContent = 'Tick at least one cut-out.'; return; }
      if (X.bg && !X.bg.start(BGK, { label: 'Making cut-outs – ' + reg, link: '#/p-stock?open=' + j.stock_id, open: '#s_salesbtn', total: pick.length })) { m.textContent = 'Already making the cut-outs for this unit.'; return; }
      btn.disabled = true; const res = [];
      for (let k = 0; k < pick.length; k++) { const sl = pick[k], src = srcOf(sl); if (X.bg) X.bg.step(BGK, k, 'cut-out ' + sl.n + ' (' + sl.use.toLowerCase() + ')'); m.textContent = `Making cut-out ${sl.n} (${k + 1} of ${pick.length}) – you can carry on using the portal meanwhile`;
        try { const ss = await X.session(); const r = await fetch(cfg.url + '/functions/v1/photo-edit', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ job_id: j.id, path: src, mode: 'cut', note: d.photo_note || '' }) });
          const o = await r.json().catch(() => ({})); if (!o.image) throw new Error(o.message || 'not made'); res.push({ n: sl.n, src, b64: o.image }); } catch (er) { res.push({ n: sl.n, src, err: er.message }); } }
      const ok = res.filter((r) => r.b64).length; if (X.bg) X.bg.finish(BGK, res, `${ok} of ${res.length} cut-outs ready – click to check and save`, !ok);
      if (document.contains(btn)) { btn.disabled = false; m.textContent = 'Done – check them below.'; review(res); } };
    // made earlier while you were on another page, or still going
    if (X.bg && X.bg.get(BGK)) { const show = (x) => { if (!document.contains(btn)) return; if (x.status === 'running') { btn.disabled = true; m.textContent = `Making cut-outs in the background: ${x.done + 1} of ${x.total}`; } else { btn.disabled = false; m.textContent = 'Done – check them below.'; review(x.results); } };
      X.bg.watch(BGK, show, btn); show(X.bg.get(BGK)); }
  }

  /* ---------- sales details: the fields the asset pack (and Truck Locator) need ---------- */
  const TANKT = ['artic_petroleum', 'artic_bitumen', 'artic_water', 'artic_waste', 'rigid_fuel', 'rigid_waste', 'rigid_combi', 'rigid_adr_waste', 'artic_adr_waste', 'rigid_recycler'], ADRT = ['artic_petroleum', 'artic_bitumen', 'rigid_fuel', 'rigid_adr_waste', 'artic_adr_waste'];
  const FUEL = ['artic_petroleum', 'rigid_fuel'], ARTIC = ['artic_petroleum', 'artic_bitumen', 'artic_water', 'artic_waste', 'artic_adr_waste'], RIGIDW = ['rigid_waste', 'rigid_combi', 'rigid_adr_waste', 'rigid_recycler'], WASTEV = ['artic_waste', 'rigid_waste', 'rigid_combi', 'rigid_adr_waste', 'artic_adr_waste', 'rigid_recycler'], DRIVEN = ['rigid_fuel', 'rigid_waste', 'rigid_combi', 'tractor_unit', 'rigid_adr_waste', 'rigid_recycler', 'general'];
  const SD = [
    ['Vehicle', 'Make', 'text', 1], ['Vehicle', 'Model', 'text', 1], ['Vehicle', 'Year of registration', 'num', 1], ['Vehicle', 'Chassis number (VIN)', 'text', 1], ['Vehicle', 'Body type', 'text', 0], ['Vehicle', 'Mileage', 'miles', 0, DRIVEN], ['Vehicle', 'Condition', ['New', 'Used – excellent', 'Used – good', 'Used – fair', 'Used – poor'], 1],
    ['Weights & dimensions', 'Axle layout', 'text', 0], ['Weights & dimensions', 'Unladen weight', 'kg', 1], ['Weights & dimensions', 'Plated weight (GVW / GTW)', 'kg', 0], ['Weights & dimensions', 'Length', 'mm', 1], ['Weights & dimensions', 'Width', 'mm', 1], ['Weights & dimensions', 'Height', 'mm', 1],
    ['Chassis & driveline', 'Suspension', ['Air', 'Steel / leaf', 'Steel front / air rear', 'Other'], 1], ['Chassis & driveline', 'Axle manufacturer', 'text', 1], ['Chassis & driveline', 'Brake type', 'text', 1], ['Chassis & driveline', 'Landing legs (make / type)', 'text', 0, ARTIC],
    ['Tyres', 'Tyre make(s)', 'text', 1], ['Tyres', 'Tyre size', 'text', 0],
    ['Tank & equipment', 'Number of compartments', 'num', 'tank', TANKT], ['Tank & equipment', 'Compartment sizes (front to rear)', 'sizes', 'tank', TANKT], ['Tank & equipment', 'Total plated capacity', 'litres', 0, TANKT], ['Tank & equipment', 'Tank material', ['Aluminium', 'Stainless steel', 'Mild / carbon steel', 'GRP', 'Other'], 'tank', TANKT], ['Tank & equipment', 'Tank insulation', ['Insulated', 'Not insulated'], 0, ['artic_petroleum', 'artic_bitumen', 'rigid_fuel']], ['Tank & equipment', 'Tank test pressure', 'text', 0, ADRT], ['Tank & equipment', 'ADR class / tank code', 'text', 0, ADRT],
    ['Tank & equipment', 'Compartment use (front to rear)', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Tank construction', 'text', 0, ['artic_waste', 'rigid_combi']], ['Tank & equipment', 'Tipping tank?', ['Yes', 'No'], 0, RIGIDW], ['Tank & equipment', 'Rear door', ['Hydraulic', 'Manual / bolted', 'None', 'Other'], 0, WASTEV], ['Tank & equipment', 'Vacuum pump airflow', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Jetting pressure / flow', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Main hose reel (length / hose)', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Secondary hose reel (length / hose)', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Loading boom (make / reach)', 'text', 0, ['rigid_combi']], ['Tank & equipment', 'Outlet valve / connection', 'text', 0, WASTEV], ['Tank & equipment', 'PTO / pump drive', 'text', 0, RIGIDW], ['Tank & equipment', 'Additional equipment', 'text', 0, TANKT],
    ['Tank & equipment', 'Pump make and model', 'text', 0, ['artic_petroleum', 'artic_bitumen', 'artic_water', 'artic_waste', 'rigid_fuel']], ['Tank & equipment', 'Vac pump make and model', 'text', 0, RIGIDW], ['Tank & equipment', 'Jetting pump make and model', 'text', 0, RIGIDW], ['Tank & equipment', 'API couplers', 'text', 0, FUEL], ['Tank & equipment', 'Vapour recovery', ['Yes', 'No'], 0, FUEL], ['Tank & equipment', 'Control box (make / type)', 'text', 0, ARTIC],
    ['Dates & certificates', 'MOT expiry date', 'date', 1], ['Dates & certificates', 'ADR expiry date', 'date', 'adr', ADRT], ['Dates & certificates', 'Safe loading pass expiry date', 'date', 'adr', ADRT], ['Dates & certificates', 'VTG plating expiry date', 'date', 0], ['Dates & certificates', 'Tank test due date', 'date', 'adr', TANKT]];
  const PACKRE = /^(compartment use|tank construction|tipping|rear door|vacuum pump airflow|jetting pressure|main hose reel|secondary hose reel|loading boom|outlet valve|pto|make|model|year|chassis number|condition|mileage|body type|number of compartments|compartment sizes|total plated capacity|tank material|tank insulation|tank test pressure|adr class|axle layout|suspension|axle manufacturer|axle make|brake|tyre make|tyre size|landing legs|pump make|vac pump make|jetting pump make|api coupler|vapour recovery|control box|length|width|height|unladen weight|plated weight|mot expiry|adr expiry|safe loading pass expiry|vtg plating expiry|tank test due)/i;
  const STAR = '<b style="color:#d11a1a" title="Appears in the asset pack">*</b>';
  const applies = (f, type) => !f[4] || f[4].includes(type);
  /* question sets edited on the Inspection questions page replace the built-in list for that vehicle type */
  let TPLS = null;
  async function loadTpls() { try { const r = await api('inspection_templates?select=vehicle_type,label,def'); TPLS = Object.fromEntries((r || []).map((t) => [t.vehicle_type, t])); } catch (e) { TPLS = TPLS || {}; } return TPLS; }
  const RATING = ['1 – poor', '2 – below average', '3 – average', '4 – good', '5 – excellent'];
  const tplSD = (def) => { const out = []; (def.fields || []).forEach((f) => { const req = f.sale ? 1 : 0;
      if (f.special === 'compartments') { out.push([f.group, 'Number of compartments', 'num', req], [f.group, 'Compartment sizes (front to rear)', 'sizes', req]); return; } if (f.special) return;
      const spec = f.type === 'yesno' ? ['Yes', 'No'] : f.type === 'rating' ? RATING : f.type === 'select' ? (f.options || []) : f.type === 'date' ? 'date' : f.type === 'number' ? (/^(kg|mm|litres|miles)$/.test(f.unit || '') ? f.unit : 'num') : 'text';
      out.push([f.group, f.label, spec, req]); }); return out; };
  /* extra details a manufacturer's spec usually gives (and an inspector often can't find on site) – asked of the spec reader for every tanker, added after the vehicle type's own questions */
  const SPECX = [
    ['Weights & dimensions', 'Unladen weight', 'kg', 0], ['Weights & dimensions', 'Plated weight (GVW / GTW)', 'kg', 0], ['Weights & dimensions', 'Length', 'mm', 0], ['Weights & dimensions', 'Width', 'mm', 0], ['Weights & dimensions', 'Height', 'mm', 0],
    ['Tank & equipment', 'Tank material', ['Aluminium', 'Stainless steel', 'Mild / carbon steel', 'GRP', 'Other'], 0, TANKT], ['Tank & equipment', 'Material grade / specification', 'text', 0, TANKT],
    ['Tank & equipment', 'Shell thickness', 'text', 0, TANKT], ['Tank & equipment', 'End / dished end thickness', 'text', 0, TANKT], ['Tank & equipment', 'Tank diameter / cross-section', 'text', 0, TANKT],
    ['Tank & equipment', 'Manways (number / size / type)', 'text', 0, TANKT], ['Tank & equipment', 'Baffles / surge plates', 'text', 0, TANKT], ['Tank & equipment', 'Rear door', ['Hydraulic', 'Manual / bolted', 'None', 'Other'], 0, WASTEV],
    ['Tank & equipment', 'Valves and pipework', 'text', 0, TANKT], ['Tank & equipment', 'Hose tubes / hose carriers', 'text', 0, TANKT], ['Tank & equipment', 'Walkway / ladder / handrails', 'text', 0, TANKT], ['Tank & equipment', 'Lighting and beacons', 'text', 0, TANKT],
    ['Tank & equipment', 'Additional equipment', 'text', 0, TANKT], ['Tank & equipment', 'Paint / finish', 'text', 0, TANKT],
    ['Dates & certificates', 'Design code / build standard', 'text', 0, TANKT], ['Dates & certificates', 'Certificates supplied (type)', 'text', 0, TANKT], ['Dates & certificates', 'Certificate / approval number', 'text', 0, TANKT],
    ['Dates & certificates', 'Tank test pressure', 'text', 0, TANKT], ['Dates & certificates', 'Last tank test date', 'date', 0, TANKT], ['Dates & certificates', 'Tank test due date', 'date', 0, TANKT], ['Dates & certificates', 'Warranty', 'text', 0, TANKT],
    // bitumen: heating, insulation and discharge – what a bitumen customer asks first
    ['Heating & discharge', 'Heating system', ['Steam coils', 'Diesel burner (flue tubes)', 'Thermal oil', 'Burner and thermal oil', 'Electric', 'Gas burner', 'None'], 0, ['artic_bitumen']], ['Heating & discharge', 'Burner make and model', 'text', 0, ['artic_bitumen']],
    ['Heating & discharge', 'Maximum product temperature', '°C', 0, ['artic_bitumen']], ['Heating & discharge', 'Temperature gauges / control', 'text', 0, ['artic_bitumen']],
    ['Heating & discharge', 'Discharge method', ['Heated pump', 'Pump', 'Air pressure', 'Gravity'], 0, ['artic_bitumen']], ['Heating & discharge', 'Discharge valve / outlet size', 'text', 0, ['artic_bitumen']],
    ['Heating & discharge', 'Heated pipework and valves', ['Yes', 'No'], 0, ['artic_bitumen']], ['Heating & discharge', 'Heat loss (°C per day)', 'text', 0, ['artic_bitumen']],
    ['Tank & equipment', 'Insulation thickness', 'mm', 0, ['artic_bitumen']],
    // tractor units: the cab and the things a driver and a buyer ask about
    ['Vehicle', 'Colour', 'text', 0, ['tractor_unit']], ['Chassis & driveline', 'Engine capacity', 'text', 0, ['tractor_unit']], ['Chassis & driveline', 'Wheelbase', 'mm', 0, ['tractor_unit']], ['Chassis & driveline', 'Fifth wheel', ['Sliding', 'Fixed'], 0, ['tractor_unit']],
    ['Cab & comfort', 'Cab type', ['Day cab', 'Sleeper', 'High-roof sleeper', 'Other'], 0, ['tractor_unit']], ['Cab & comfort', 'Bunks', ['1', '2'], 0, ['tractor_unit']], ['Cab & comfort', 'Climate control / air con', ['Climate control', 'Air con', 'None'], 0, ['tractor_unit']],
    ['Cab & comfort', 'Fridge', 'text', 0, ['tractor_unit']], ['Cab & comfort', 'Radio / sat nav', 'text', 0, ['tractor_unit']], ['Cab & comfort', 'Sunroof / sunblind', 'text', 0, ['tractor_unit']], ['Cab & comfort', 'Cruise control', ['Yes', 'No'], 0, ['tractor_unit']],
    ['Cab & comfort', 'Safety systems', 'text', 0, ['tractor_unit']], ['Dates & certificates', 'Warranty', 'text', 0, ['tractor_unit']],
    // clean (drinking) water: approval, hygiene finish, outlet and cleaning
    ['Approval & discharge', 'Water approval', ['WRAS / Reg 31 approved', 'WRAS approved', 'Reg 31 approved', 'Not approved for drinking water'], 0, ['artic_water']], ['Tank & equipment', 'Internal finish', 'text', 0, ['artic_water']],
    ['Approval & discharge', 'Outlet valve / connection', 'text', 0, ['artic_water']], ['Approval & discharge', 'Vent / breather', 'text', 0, ['artic_water']], ['Approval & discharge', 'Sample valve', ['Yes', 'No'], 0, ['artic_water']],
    ['Approval & discharge', 'Cleaning (CIP / spray ball)', 'text', 0, ['artic_water']], ['Dates & certificates', 'Last cleaned / sanitised', 'date', 0, ['artic_water']]];
  const sdBase = (type) => (TPLS && TPLS[type] ? tplSD(TPLS[type].def) : SD.filter((f) => applies(f, type)));
  const sdFor = (type) => { const base = sdBase(type), have = new Set(base.map((f) => String(f[1]).toLowerCase()));
    // a question set that names "Rear door" without a "None" choice still needs one, or a spec saying "no rear door" can't be recorded
    base.forEach((f) => { if (/^rear door$/i.test(f[1]) && Array.isArray(f[2]) && !f[2].some((o) => /^none$/i.test(o))) f[2] = f[2].concat(['None']); });
    return base.concat(SPECX.filter((f) => applies(f, type) && !have.has(f[1].toLowerCase()) && (TANKT.includes(type) || f[0] === 'Weights & dimensions'))); };
  const isReq = (f, type) => applies(f, type) && ( f[3] === 1 || (f[3] === 'tank' && TANKT.includes(type)) || (f[3] === 'adr' && ADRT.includes(type)));
  const rowVal = (rows, label) => { const r = rows.find((x) => String(x[1]).toLowerCase() === label.toLowerCase()); return r ? String(r[2] == null ? '' : r[2]).trim() : ''; };
  const okVal = (v) => !/^(|not available|skipped|n\/a|none)$/i.test(v);
  /* the one list: every question that applies to this vehicle type, answered or not */
  const augment = (rows, type) => { const R = rows.map((r) => r.slice()); sdFor(type).forEach((f) => { if (R.some((x) => String(x[1]).toLowerCase() === f[1].toLowerCase())) return; let at = -1; R.forEach((x, i) => { if (x[0] === f[0]) at = i; }); const row = [f[0], f[1], '']; if (at >= 0) R.splice(at + 1, 0, row); else R.push(row); });
    /* keep each section together – questions added to the inspection later (e.g. compartments) land at the end and would otherwise start a second 'Tank & equipment' section */
    const order = []; R.forEach((x) => { if (!order.includes(x[0])) order.push(x[0]); }); return order.flatMap((g) => R.filter((x) => x[0] === g)); };
  const isDateLbl = (l) => /expiry date|due date/i.test(l);
  /* shared with the Hire range page: the questions for each vehicle type */
  X.specQs = { TYPES, async list(type) { if (!TPLS) await loadTpls(); return sdFor(type).map((f) => [f[0], f[1], f[2]]); }, upload: (file, folder) => uploadPic(file, folder, false) };
  const missingSD = (rows, type) => sdFor(type).filter((f) => isReq(f, type) && !okVal(rowVal(rows, f[1]))).map((f) => f[1]);

  async function salesPhotos(box, reg, j, d, refresh) {
    box.querySelector('#s_sales')?.remove(); box.querySelector('#s_adv')?.remove();
    d.photos = d.photos || [];
    /* every picture in the report: walkaround shots first (new background + logo), then the rest (logo only) */
    const withPath = d.photos.map((p, i) => ({ p, i })).filter((o) => o.p.path);
    const slots = [...withPath.filter((o) => WALKK.includes(o.p.key)).sort((a, b) => WALKK.indexOf(a.p.key) - WALKK.indexOf(b.p.key)).map((o) => ({ ...o, walk: true })), ...withPath.filter((o) => !WALKK.includes(o.p.key)).map((o) => ({ ...o, walk: false }))];
    const nW = slots.filter((o) => o.walk).length, nL = slots.length - nW;
    const fname = (n) => (reg + '-' + (n + 1) + '-' + (slots[n].p.label || slots[n].p.key)).replace(/[^A-Za-z0-9-]+/g, '_') + '.jpg';
    box.insertAdjacentHTML('beforeend', `<div class="card" id="s_sales"><h3 style="margin-top:0">Sales photos (ChatGPT)</h3>
      <div class="hint">Enhanced pictures <b>replace</b> the originals in this report. The originals are moved to an archive (shown under the photos) and can be restored or downloaded any time.</div>
      <div style="margin:10px 0;padding:12px;border:2px solid #F15C16;border-radius:10px;background:#FFF7F2"><b>Convert pictures automatically</b> <span id="ss_ai" class="small muted">checking the connection…</span>
        <div class="hint" style="margin-top:4px">Tick the pictures you want for sales (walkaround shots are ticked to start with) and press <b>Convert pictures</b>. Walkaround shots get the approved yard background and the logo; any other ticked picture gets the logo only. You check each one before it is saved, and every original is kept in the archive. Each background change costs roughly 5–15p.</div>
        <div style="margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="mini pri2" id="ss_cv">Convert pictures</button><a href="#" id="ss_rules" class="small">photo rules (every unit)</a><a href="#" id="ss_all" class="small">tick all</a> <a href="#" id="ss_none" class="small">untick all</a> <span id="ss_cvm" class="small"></span></div>
        <label class="small" style="display:block;margin-top:8px;font-weight:600">Extra rule for this unit only <span class="muted" style="font-weight:400">– e.g. “change the cab to white”. Saved with this unit, used on every conversion of it, never on other units.</span>
          <input id="ss_note" value="${esc(d.photo_note || '')}" placeholder="Leave empty for none" style="width:100%;margin-top:3px"></label>
        <div class="small muted" style="margin-top:6px">Every converted yard photo is saved at <b>1448 × 1086</b> with the logo and the <b>FOR SALE / FOR HIRE</b> label from the Advert pack’s “Available for” – change that and the labels are redrawn. Livery, company logos and number plates are always removed.</div></div>
      <div class="small muted" style="margin:10px 0 4px">Or do it by hand in ChatGPT:</div>
      <div style="margin:10px 0"><b>1.</b> <button class="mini" id="ss_dl">Download all ${slots.length} photos (zip)</button> <span class="small muted">(numbered 1–${slots.length} – keep the number in the name. The zip has two folders: <b>1-background-and-logo</b> (${nW}) and <b>2-logo-only</b> (${nL}).)</span></div>
      <div style="margin:10px 0"><b>2.</b> In ChatGPT attach a photo <b>and the logo</b> (<a href="assets/compton-logo-white.png" download="compton-logo.png">download logo</a>), then paste the prompt for its folder. <a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://chatgpt.com/">Open ChatGPT</a>
        <div style="margin-top:8px"><b>Prompt A – background and logo</b> (walkaround photos, 1–${nW}) <button class="mini" id="ss_cp">Copy prompt A</button>
        <textarea readonly id="ss_pr" rows="5" style="width:100%;margin-top:6px;font-size:12px">${esc(PROMPT(reg))}</textarea></div>
        ${nL ? `<div style="margin-top:8px"><b>Prompt B – logo only</b> (certificates, plates and detail shots, ${nW + 1}–${slots.length}) <button class="mini" id="ss_cp2">Copy prompt B</button>
        <textarea readonly id="ss_pr2" rows="4" style="width:100%;margin-top:6px;font-size:12px">${esc(PROMPT_LOGO())}</textarea></div>` : ''}</div>
      <div style="margin:10px 0"><b>3.</b> Add the finished pictures. Either put a picture in each slot below, or add them all at once (a zip works) and they are matched by the number in the file name, otherwise in order. <label class="small"><input type="checkbox" id="ss_wm"> add logo here too (leave off if ChatGPT added it)</label></div>
      <div id="ss_slots" class="phg"></div>
      <div style="margin:10px 0"><input type="file" id="ss_up" accept="image/*,.zip,application/zip" multiple> <span id="ss_msg" class="small muted"></span></div>
      <div id="ss_leg"></div></div>`);
    const q = (i) => box.querySelector(i), msg = q('#ss_msg'); q('#s_sales').scrollIntoView({ behavior: 'smooth' }); cutoutPanel(q('#s_sales'), reg, j, d, refresh);
    const wm = () => q('#ss_wm').checked, fail = (er) => { msg.innerHTML = '<span style="color:#b3261e">' + esc((er && er.message) || 'failed') + '</span>'; };
    const doneRefresh = async () => { await saveJob(j, d); await refresh(); };
    q('#ss_note').onchange = async () => { d.photo_note = q('#ss_note').value.trim() || null; try { await saveJob(j, d); q('#ss_cvm').textContent = 'Rule for this unit saved ✓'; } catch (er) { fail(er); } };
    q('#ss_cp').onclick = async () => { try { await navigator.clipboard.writeText(PROMPT(reg)); q('#ss_cp').textContent = 'Copied ✓'; } catch (e) { q('#ss_pr').select(); } };
    if (q('#ss_cp2')) q('#ss_cp2').onclick = async () => { try { await navigator.clipboard.writeText(PROMPT_LOGO()); q('#ss_cp2').textContent = 'Copied ✓'; } catch (e) { q('#ss_pr2').select(); } };
    q('#ss_dl').onclick = async () => { let Z = null; try { Z = new (await loadZip())(); } catch (e) { }
      try { for (let n = 0; n < slots.length; n++) { msg.textContent = `Preparing ${n + 1} of ${slots.length}…`; const u = await fileUrl(slots[n].p.path); if (!u) continue; const b = await (await fetch(u)).blob();
          if (Z) Z.file((slots[n].walk ? '1-background-and-logo/' : '2-logo-only/') + fname(n), b); else { dl(b, fname(n)); await new Promise((r) => setTimeout(r, 500)); } }
        if (Z) { msg.textContent = 'Zipping…'; dl(await Z.generateAsync({ type: 'blob' }), (reg + '-sales-photos').replace(/[^A-Za-z0-9-]+/g, '_') + '.zip'); }
        msg.textContent = `Downloaded ${slots.length} photos ✓`; } catch (er) { fail(er); } };
    const sl = q('#ss_slots');
    for (let n = 0; n < slots.length; n++) { const o = slots[n]; const u = await fileUrl(o.p.path);
      sl.insertAdjacentHTML('beforeend', `<figure>${u ? `<img src="${u}" alt="">` : '<div class="phs">n/a</div>'}<figcaption><label style="display:inline-flex;gap:4px;align-items:center;font-weight:600;color:#C2410C"><input type="checkbox" data-cv="${n}" ${o.walk && !o.p.enhanced ? 'checked' : ''}> convert</label><br><b>${n + 1}. ${esc(o.p.label || o.p.key)}</b> <span class="small muted">${o.walk ? 'prompt A' : 'prompt B'}</span> ${o.p.enhanced ? '<span class="pill g">enhanced</span>' : '<span class="pill a">original</span>'}<br><a href="#" data-slot="${o.i}">${o.p.enhanced ? 'Replace again' : 'Put enhanced picture here'}</a></figcaption></figure>`); }
    /* automatic conversion through the photo-edit function (OpenAI, fixed script) */
    const cfg = window.SUPABASE_CONFIG, fnCall = async (body) => { const ss = await X.session(); const r = await fetch(cfg.url + '/functions/v1/photo-edit', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return r.json().catch(() => ({ error: 'failed', message: 'error ' + r.status })); };
    fnCall({ check: true }).then((r) => { q('#ss_ai').innerHTML = r.ok ? '<span style="color:#15803D">✓ connected to OpenAI</span>' : '<span style="color:#b3261e">' + esc(r.message || 'not connected') + '</span>'; }).catch(() => { q('#ss_ai').textContent = 'could not check the connection'; });
    q('#ss_all').onclick = (e) => { e.preventDefault(); sl.querySelectorAll('[data-cv]').forEach((c) => { c.checked = true; }); };
    q('#ss_none').onclick = (e) => { e.preventDefault(); sl.querySelectorAll('[data-cv]').forEach((c) => { c.checked = false; }); };
    // convert one picture and return the result (nothing is saved until it is approved)
    const origOf = (o) => (o.p.enhanced ? ((d.archive || []).filter((a) => a.key === o.p.key && !a.enhanced).pop() || {}).path : o.p.path);
    const BGK = 'photos-' + j.id, BGL = '#/p-stock?open=' + j.stock_id;   // a conversion keeps going in the background while you use other pages
    const convertOne = async (o, note) => { const orig = origOf(o); if (!orig) throw new Error('original not found');
      if (!o.walk) { const u = await fileUrl(orig); if (!u) throw new Error('could not read the original'); return await (await fetch(u)).blob(); }
      const r = await fnCall({ job_id: j.id, path: orig, note: note != null ? note : (q('#ss_note') && q('#ss_note').value.trim()) || d.photo_note || '' }); if (!r.image) throw new Error(r.message || 'not converted');
      const bin = atob(r.image), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Blob([u8], { type: 'image/png' }); };
    let REV = [];
    const drawReview = async () => { let box2 = q('#ss_rev'); if (!box2) { q('#ss_cv').closest('div[style*="F15C16"]').insertAdjacentHTML('beforeend', '<div id="ss_rev" style="margin-top:12px"></div>'); box2 = q('#ss_rev'); }
      if (!REV.length) { box2.innerHTML = ''; return; }
      const items = await Promise.all(REV.map(async (it) => ({ it, ou: await fileUrl(origOf(it.o)), nu: it.blob ? URL.createObjectURL(it.blob) : '' })));
      box2.innerHTML = `<div style="font-weight:700;margin-bottom:6px">Check each picture before it is used – original on the left, converted on the right</div>` + items.map(({ it, ou, nu }, k) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:start;margin-bottom:10px;padding:8px;border:1px solid #e3e7ee;border-radius:8px;background:#fff">
          <figure style="margin:0">${ou ? `<img src="${ou}" style="width:100%;border-radius:6px">` : ''}<figcaption class="small muted">${esc(it.o.p.label || it.o.p.key)} – original</figcaption></figure>
          <figure style="margin:0">${nu ? `<img src="${nu}" style="width:100%;border-radius:6px">` : `<div class="phs" style="color:#b3261e">${esc(it.err || 'not converted')}</div>`}<figcaption class="small">${it.o.walk ? 'new background – saved at 1448 × 1086 with the logo and sale / hire label' : 'logo only – added when saved'}<br>
            ${nu ? `<label style="font-weight:600"><input type="checkbox" data-use="${k}" ${it.use !== false ? 'checked' : ''}> use this</label> · ` : ''}<a href="#" data-again="${k}">${nu ? 'try again' : 'retry'}</a></figcaption></figure></div>`).join('') +
        `<div style="display:flex;gap:8px;align-items:center"><button class="mini pri2" id="ss_keep">Save the ticked pictures</button><button class="mini" id="ss_drop">Discard all</button><span id="ss_km" class="small"></span></div>`;
      box2.querySelectorAll('[data-use]').forEach((c) => c.onchange = () => { REV[+c.dataset.use].use = c.checked; });
      box2.querySelectorAll('[data-again]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const it = REV[+a.dataset.again]; a.textContent = 'converting…'; try { it.blob = await convertOne(it.o); it.err = ''; it.use = true; } catch (er) { it.err = (er && er.message) || 'failed'; } drawReview(); });
      q('#ss_drop').onclick = () => { if (confirm('Discard these converted pictures? Nothing on the unit changes.')) { REV = []; X.bg && X.bg.clear(BGK); drawReview(); } };
      q('#ss_keep').onclick = async () => { const keep = REV.filter((it) => it.blob && it.use !== false), km = q('#ss_km'); if (!keep.length) { km.textContent = 'Nothing ticked.'; return; }
        const av = avOf((ST.find((x) => x.id == j.stock_id) || {}).advert);
        try { for (let k = 0; k < keep.length; k++) { km.textContent = `Saving ${k + 1} of ${keep.length}…`;
            if (keep[k].o.walk) { const r = await saveYard(keep[k].blob, j.id, av); putEnhanced(d, keep[k].o.i, r.path, r.base, av); }   // 1448×1086, logo and sale / hire label
            else { const path = await uploadPic(new File([keep[k].blob], 'photo.png', { type: keep[k].blob.type }), j.id, 'house'); putEnhanced(d, keep[k].o.i, path); } }
          await saveJob(j, d); REV = []; X.bg && X.bg.clear(BGK); await refresh(); } catch (er) { km.innerHTML = '<span style="color:#b3261e">' + esc((er && er.message) || 'could not save') + '</span>'; } };
    };
    q('#ss_rules').onclick = async (e) => { e.preventDefault(); let bx = q('#ss_rbox'); if (bx) { bx.remove(); return; }
      const [st] = await api('photo_settings?id=eq.1&select=rules').catch(() => [null]);
      q('#ss_cv').closest('div[style*="F15C16"]').insertAdjacentHTML('beforeend', `<div id="ss_rbox" style="margin-top:10px;padding:10px;background:#fff;border:1px solid #F3C3A6;border-radius:8px"><b>Photo rules</b>
        <div class="small muted">Extra instructions added to every conversion, on top of the fixed rules (keep the tanker exactly as it is, don't crop, approved yard background, natural shadow). One rule per line – be specific, e.g. “Keep the writing on the tank sharp and unchanged.” The next conversion uses them.</div>
        <textarea id="ss_rtx" rows="9" style="width:100%;margin-top:6px;font-size:12.5px">${esc((st && st.rules) || '')}</textarea>
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px"><button class="mini pri2" id="ss_rsv">Save rules</button><span id="ss_rsm" class="small"></span></div></div>`);
      q('#ss_rsv').onclick = async () => { try { await api('photo_settings?id=eq.1', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ rules: q('#ss_rtx').value.trim() || null }) }); q('#ss_rsm').textContent = 'Saved ✓ – used from the next conversion'; q('#ss_rsm').style.color = '#15803D'; }
        catch (er) { q('#ss_rsm').textContent = 'Could not save: ' + er.message; } };
    };
    q('#ss_cv').onclick = async () => {
      const pick = [...sl.querySelectorAll('[data-cv]:checked')].map((c) => slots[+c.dataset.cv]); const cm = q('#ss_cvm');
      if (!pick.length) { cm.textContent = 'Tick at least one picture first.'; return; }
      const nW = pick.filter((o) => o.walk).length;
      if (!confirm(`Convert ${pick.length} picture${pick.length === 1 ? '' : 's'}?\n\n${nW} walkaround shot${nW === 1 ? '' : 's'}: new background (about 30–60 seconds each)\n${pick.length - nW} other: logo only\n\nYou check every one before anything is saved.`)) return;
      const btn = q('#ss_cv'), note = (q('#ss_note') && q('#ss_note').value.trim()) || d.photo_note || '', out = [];
      if (X.bg && !X.bg.start(BGK, { label: 'Converting pictures – ' + reg, link: BGL, open: '#s_salesbtn', total: pick.length })) { cm.textContent = 'Already converting this unit’s pictures.'; return; }
      btn.disabled = true; REV = []; cm.textContent = 'Converting – you can carry on using the portal; a badge in the bottom corner shows progress and brings you back here.';
      for (let k = 0; k < pick.length; k++) { const o = pick[k], t = `${o.p.label || o.p.key}${o.walk ? ' – changing the background…' : ''}`; if (X.bg) X.bg.step(BGK, k, t); cm.textContent = `${k + 1} of ${pick.length}: ${t} – you can carry on using the portal meanwhile`;
        const it = { o, use: true }; try { it.blob = await convertOne(o, note); } catch (er) { it.err = (er && er.message) || 'failed'; } out.push(it); }
      const nOk = out.filter((it) => it.blob).length;
      if (X.bg) X.bg.finish(BGK, out, `${nOk} of ${out.length} ready – click to check and save`, !nOk);
      if (document.contains(btn)) { REV = out; btn.disabled = false; cm.textContent = 'Done – check them below.'; await drawReview(); q('#ss_rev').scrollIntoView({ behavior: 'smooth' }); }   // still on this page
    };
    // a conversion started earlier: still running (show its progress) or finished (show the pictures to check)
    if (X.bg && X.bg.get(BGK)) { const jb = X.bg.get(BGK), cm = q('#ss_cvm'), btn = q('#ss_cv');
      const show = async (x) => { if (!document.contains(btn)) return; if (x.status === 'running') { btn.disabled = true; cm.textContent = `Converting in the background: ${x.done + 1} of ${x.total} – ${x.text}`; }
        else { btn.disabled = false; cm.textContent = 'Done – check them below.'; REV = x.results.map((it) => Object.assign(it, { o: slots.find((s2) => s2.i === it.o.i) || it.o })); await drawReview(); const rv = q('#ss_rev'); if (rv) rv.scrollIntoView({ behavior: 'smooth' }); } };
      X.bg.watch(BGK, show, btn); show(jb); }
    sl.querySelectorAll('[data-slot]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.onchange = async () => { if (!f.files[0]) return; try { msg.textContent = 'Uploading…'; const path = await uploadPic(f.files[0], j.id, wm()); putEnhanced(d, +a.dataset.slot, path); await doneRefresh(); } catch (er) { fail(er); } }; f.click(); });
    q('#ss_up').onchange = async (e) => {
      let files = [...e.target.files]; if (!files.length) return;
      try { msg.textContent = 'Reading files…'; files = await unzip(files); if (!files.length) { msg.textContent = 'No pictures found.'; return; }
        const free = slots.slice(); const map = []; const rest = [];
        files.forEach((f) => { const m = f.name.match(/(?:^|[-_ ])(\d{1,2})(?:[-_ .]|$)/g); let hit = null; const mm = f.name.match(/-(\d{1,2})-/) || f.name.match(/(?:^|[^0-9])(\d{1,2})(?:[^0-9]|$)/); if (mm) { const k = +mm[1] - 1; if (k >= 0 && k < slots.length && free[k]) { hit = free[k]; free[k] = null; } } if (hit) map.push([f, hit]); else rest.push(f); });
        rest.forEach((f) => { const k = free.findIndex(Boolean); if (k >= 0) { map.push([f, free[k]]); free[k] = null; } });
        const lines = map.map(([f, o]) => f.name + '  →  ' + (slots.indexOf(o) + 1) + '. ' + (o.p.label || o.p.key)).join('\n');
        if (!map.length) { msg.textContent = 'No free slots to put them in.'; return; }
        if (!confirm('Replace these originals (originals are archived):\n\n' + lines + (files.length > map.length ? '\n\n' + (files.length - map.length) + ' extra file(s) will be skipped.' : ''))) { e.target.value = ''; msg.textContent = ''; return; }
        for (let k = 0; k < map.length; k++) { msg.textContent = `Uploading ${k + 1} of ${map.length}…`; const path = await uploadPic(map[k][0], j.id, wm()); putEnhanced(d, map[k][1].i, path); }
        await doneRefresh();
      } catch (er) { fail(er); }
    };
    /* pictures saved earlier before replacing existed */
    if ((d.sales || []).length) { const L = q('#ss_leg'); L.innerHTML = '<div class="hint"><b>Saved earlier, not yet placed:</b> choose which slot each belongs in.</div><div id="ss_lg" class="phg"></div>';
      for (let n = 0; n < d.sales.length; n++) { const it = d.sales[n]; const u = await fileUrl(it.path); q('#ss_lg').insertAdjacentHTML('beforeend', `<figure>${u ? `<img src="${u}" alt="">` : ''}<figcaption><select data-lg="${n}"><option value="">Place in…</option>${slots.map((o, k) => `<option value="${o.i}">${k + 1}. ${esc(o.p.label || o.p.key)}</option>`).join('')}</select> <a href="#" data-lgx="${n}">Discard</a></figcaption></figure>`); }
      L.querySelectorAll('[data-lg]').forEach((sel) => sel.onchange = async () => { if (sel.value === '') return; const n = +sel.dataset.lg; putEnhanced(d, +sel.value, d.sales[n].path); d.sales.splice(n, 1); await doneRefresh(); });
      L.querySelectorAll('[data-lgx]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); if (!confirm('Discard this saved picture?')) return; d.sales.splice(+a.dataset.lgx, 1); await doneRefresh(); }); }
  }

  /* archive of replaced originals, shown under the photos */
  async function archivePanel(box, j, d, refresh) {
    const A = d.archive || []; if (!A.length) return; box.querySelector('#s_arch')?.remove();
    (box.querySelector('#s_card') || box).insertAdjacentHTML('beforeend', `<div id="s_arch" style="margin-top:12px"><details><summary><b>Archived pictures (${A.length})</b> – originals replaced by enhanced ones</summary><div id="ar_g" class="phg" style="margin-top:10px"></div></details></div>`);
    const g = box.querySelector('#ar_g');
    for (let i = 0; i < A.length; i++) { const u = await fileUrl(A[i].path); g.insertAdjacentHTML('beforeend', `<figure>${u ? `<img src="${u}" alt="">` : '<div class="phs">n/a</div>'}<figcaption>${esc(A[i].label || A[i].key || '')}${A[i].enhanced ? ' (earlier enhanced)' : ' (original)'}<br>${u ? `<a href="${u}" download="${esc((j.reg || 'photo') + '-' + (A[i].key || i))}.jpg">Download</a> · ` : ''}<a href="#" data-rs="${i}">Restore</a></figcaption></figure>`); }
    g.querySelectorAll('[data-rs]').forEach((a) => a.onclick = async (e) => { e.preventDefault(); const i = +a.dataset.rs, it = A[i]; const k = d.photos.findIndex((p) => p.key === it.key); if (k < 0 || !confirm('Put this picture back in the report? The current one goes to the archive.')) return;
      const cur = d.photos[k]; A.splice(i, 1); A.push({ key: cur.key, label: cur.label, path: cur.path, enhanced: !!cur.enhanced, at: new Date().toISOString() }); cur.path = it.path; cur.enhanced = !!it.enhanced; delete cur.base; delete cur.badge; d.archive = A; await saveJob(j, d); await refresh(); });
  }

  async function advertPack(box, s, j, d) {
    box.querySelector('#s_sales')?.remove(); box.querySelector('#s_adv')?.remove();
    const defKeys = new Set((d.defects || []).filter((x) => x.path).map((x) => x.path));
    const all = [...(d.photos || []).filter((p) => p.path).map((p) => ({ path: p.path, name: p.label || p.key, enh: !!p.enhanced, def: false, w: WALKK.indexOf(p.key) })), ...(d.defects || []).filter((p) => p.path).map((p, i) => ({ path: p.path, name: 'Defect ' + (i + 1) + (p.note ? ' – ' + p.note : ''), enh: false, def: true, w: 99 }))];
    const ad = Object.assign({ order: [], off: [], desc: '', web: false }, s.advert || {}); const known = new Set(ad.order);
    if (!ad.order.length) all.sort((a, b) => (b.enh - a.enh) || ((a.w < 0 ? 50 : a.w) - (b.w < 0 ? 50 : b.w)));
    all.forEach((it) => { if (!known.has(it.path)) { ad.order.push(it.path); if (it.def) ad.off.push(it.path); } });
    ad.order = ad.order.filter((p) => all.some((x) => x.path === p));
    const by = (p) => all.find((x) => x.path === p) || {};
    /* advert text uses only real answers: no internal job details, blanks, "Not available", skipped readings or video notes */
    const HIDE = /^(registration \/ id|inspector|inspection date|location|walkaround video|inspector comments|reg match)$|tread/i;
    const rows = (d.rows || []).filter((r) => r[0] !== 'Job' && r[0] !== 'Walkaround video' && !HIDE.test(String(r[1])) && r[2] != null && okVal(String(r[2]).trim()) && !/^(available on request|not recorded)/i.test(String(r[2]).trim()));
    const autoDesc = () => { let g = '', t = `${grpLab(s) || 'Vehicle'} – ${s.reg}\n`; if (s.asking_price) t += `Asking price: £${Number(s.asking_price).toLocaleString('en-GB')} + VAT\n`; rows.forEach(([gr, l, v]) => { if (gr !== g) { t += `\n${gr}\n`; g = gr; } t += `${l}: ${v}\n`; }); if (d.office_notes) t += `\n${d.office_notes}\n`; t += '\nAvailable for inspection at our Leighton Buzzard yard. Part-exchange and finance enquiries welcome.'; return t.trim(); };
    if (!ad.desc) ad.desc = autoDesc();
    box.insertAdjacentHTML('beforeend', `<div class="card" id="s_adv"><h3 style="margin-top:0">Advert pack – ${esc(s.reg)}</h3>
      <div class="hint">Uses every picture in the report – enhanced ones first, then the rest (ADR certificate, plates, detail shots). Reorder with ◀ ▶ and exclude anything you do not want public. The first picture is the lead. Defect photos start excluded.</div>
      <div style="margin:8px 0"><b>Available for</b> <select id="ad_av"><option value="sale">For sale</option><option value="hire">For hire</option><option value="both">For sale and hire</option></select> <span class="small muted">Shows as a small label on the first picture when you download or publish.</span></div>
      <div id="ad_ph" class="phg" style="margin:10px 0"></div>
      <div><b>Advert text</b> <button class="mini" id="ad_re">Rebuild from inspection</button> <button class="mini" id="ad_cp">Copy text</button><textarea id="ad_tx" style="width:100%;min-height:190px;padding:6px;font-size:13px;margin-top:6px">${esc(ad.desc)}</textarea></div>
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="mini pri2" id="ad_dl">Download all photos (zip)</button><button class="mini pri2" id="ad_pub">Publish photos (public links)</button><button class="mini" id="ad_unp">Unpublish</button><button class="mini" id="ad_sv">Save</button><label class="small"><input type="checkbox" id="ad_web" ${ad.web ? 'checked' : ''}> Show on our website when it is connected</label><span id="ad_m" class="small muted"></span></div><div id="ad_pb" class="small" style="margin-top:8px"></div></div>`);
    const q = (i) => box.querySelector(i); q('#s_adv').scrollIntoView({ behavior: 'smooth' }); q('#ad_av').value = avOf(ad);
    /* the finished advert picture: as stored, with the sale/hire label on the lead */
    const finish = async (path, lead) => { const u = await fileUrl(path); if (!u) throw new Error('a picture could not be read'); let b = await (await fetch(u)).blob(); if (lead && !(d.photos || []).some((p) => p.path === path && p.badge)) b = await badgePic(b, avOf(ad)); return b; };
    async function draw() { const g = q('#ad_ph'); g.innerHTML = ''; let n = 0;
      for (let i = 0; i < ad.order.length; i++) { const p = ad.order[i], on = !ad.off.includes(p), it = by(p); if (on) n++; const u = await fileUrl(p);
        g.insertAdjacentHTML('beforeend', `<figure style="position:relative;${on ? '' : 'opacity:.4'}">${u ? `<img src="${u}" alt="">` : '<div class="phs">n/a</div>'}${on && n === 1 && !(d.photos || []).some((x) => x.path === p && x.badge) ? chips(avOf(ad)) : ''}<figcaption>${on ? '<b>#' + n + (n === 1 ? ' lead' : '') + '</b>' : 'excluded'} ${it.enh ? '✨' : ''} <a href="#" data-l="${i}">◀</a> <a href="#" data-r="${i}">▶</a> <a href="#" data-t="${i}">${on ? 'Exclude' : 'Include'}</a><br><span class="small muted">${esc(it.name || '')}</span></figcaption></figure>`); }
      g.querySelectorAll('[data-l]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const i = +a.dataset.l; if (i > 0) { [ad.order[i - 1], ad.order[i]] = [ad.order[i], ad.order[i - 1]]; draw(); } });
      g.querySelectorAll('[data-r]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const i = +a.dataset.r; if (i < ad.order.length - 1) { [ad.order[i + 1], ad.order[i]] = [ad.order[i], ad.order[i + 1]]; draw(); } });
      g.querySelectorAll('[data-t]').forEach((a) => a.onclick = (e) => { e.preventDefault(); const p = ad.order[+a.dataset.t]; ad.off = ad.off.includes(p) ? ad.off.filter((x) => x !== p) : ad.off.concat(p); draw(); }); }
    const save = async () => { ad.desc = q('#ad_tx').value; ad.web = q('#ad_web').checked; await api('stock?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ advert: ad }) }); s.advert = ad; };
    q('#ad_av').onchange = async () => { ad.avail = q('#ad_av').value; q('#ad_m').textContent = 'Redrawing the sale / hire labels…'; try { await rebadge(j, d, avOf(ad), ad); } catch (e) { q('#ad_m').textContent = 'Could not redraw the labels: ' + e.message; } draw(); try { await save(); q('#ad_m').textContent = 'Saved ✓'; } catch (e) { q('#ad_m').textContent = 'Could not save: ' + e.message; } };
    q('#ad_sv').onclick = async () => { try { await save(); q('#ad_m').textContent = 'Saved ✓'; } catch (e) { q('#ad_m').textContent = 'Could not save: ' + e.message; } };
    q('#ad_re').onclick = () => { if (confirm('Replace the text with a fresh one built from the inspection?')) q('#ad_tx').value = autoDesc(); };
    q('#ad_cp').onclick = async () => { try { await navigator.clipboard.writeText(q('#ad_tx').value); q('#ad_cp').textContent = 'Copied ✓'; } catch (e) { q('#ad_tx').select(); } };
    q('#ad_dl').onclick = async () => { const L = ad.order.filter((p) => !ad.off.includes(p)); if (!L.length) { q('#ad_m').textContent = 'No photos selected.'; return; } try { await save(); } catch (e) { }
      const nm = (i) => (s.reg + '-advert-' + String(i + 1).padStart(2, '0')).replace(/[^A-Za-z0-9-]+/g, '_') + '.jpg';
      let Z = null; try { Z = new (await loadZip())(); } catch (e) { }
      try {
        for (let i = 0; i < L.length; i++) { q('#ad_m').textContent = `Preparing ${i + 1} of ${L.length}…`; const b = await finish(L[i], i === 0); if (Z) Z.file(nm(i), b); else { dl(b, nm(i)); await new Promise((r) => setTimeout(r, 500)); } }
        if (Z) { q('#ad_m').textContent = 'Zipping…'; dl(await Z.generateAsync({ type: 'blob' }), (s.reg + '-advert-photos').replace(/[^A-Za-z0-9-]+/g, '_') + '.zip'); }
        q('#ad_m').textContent = `Downloaded ${L.length} photos ✓`;
      } catch (e) { q('#ad_m').innerHTML = '<span style="color:#b3261e">' + esc(e.message || 'download failed') + '</span>'; } };
    /* ---- public picture links for adverts / feeds ---- */
    const sess = () => JSON.parse(localStorage.getItem('compton-dash-session') || 'null'), SB = window.SUPABASE_CONFIG;
    const pubUrl = (path) => SB.url + '/storage/v1/object/public/adverts/' + path;
    const sh = (m, o) => ({ method: m, headers: Object.assign({ apikey: SB.anonKey, Authorization: 'Bearer ' + sess().access_token }, o || {}) });
    function showPub() { const P = (ad.pub && ad.pub.items) || []; q('#ad_pb').innerHTML = P.length ? `<b>Public links (${P.length}) – in advert order</b> <button class="mini" id="ad_cu">Copy all links</button><ol style="margin:6px 0 0 18px;word-break:break-all">${P.map((p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.url)}</a></li>`).join('')}</ol><div class="muted">These pictures are public to anyone with the link. Only pictures you included in the advert are published.</div>` : '<span class="muted">Not published yet. Publishing makes the included pictures available at web addresses that Truck Locator can read.</span>';
      const cu = q('#ad_cu'); if (cu) cu.onclick = async () => { try { await navigator.clipboard.writeText(P.map((p) => p.url).join('\n')); cu.textContent = 'Copied ✓'; } catch (e) { } }; }
    q('#ad_pub').onclick = async () => {
      const L = ad.order.filter((p) => !ad.off.includes(p)); if (!L.length) { q('#ad_m').textContent = 'No photos selected.'; return; }
      const old = (ad.pub && ad.pub.items) || [], folder = (ad.pub && ad.pub.folder) || (s.id + '-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 6));
      const next = [];
      try {
        for (let i = 0; i < L.length; i++) {
          q('#ad_m').textContent = `Publishing ${i + 1} of ${L.length}…`; const want = i === 0 ? avOf(ad) : ''; const ex = old.find((o) => o.src === L[i] && (o.badge || '') === want); if (ex) { next.push(ex); continue; }
          const blob = await finish(L[i], i === 0); const path = folder + '/' + Math.random().toString(36).slice(2, 12) + '.jpg';
          const r = await fetch(SB.url + '/storage/v1/object/adverts/' + path, Object.assign(sh('POST', { 'Content-Type': 'image/jpeg' }), { body: blob })); if (!r.ok) throw new Error('upload failed (' + r.status + ')');
          next.push({ src: L[i], path, url: pubUrl(path), badge: want });
        }
        for (const o of old) if (!next.some((n) => n.path === o.path)) await fetch(SB.url + '/storage/v1/object/adverts/' + o.path, sh('DELETE'));
        ad.pub = { folder, items: next, at: new Date().toISOString() }; await save(); q('#ad_m').textContent = 'Published ✓'; showPub();
      } catch (e) { q('#ad_m').innerHTML = '<span style="color:#b3261e">' + esc(e.message) + '</span>'; }
    };
    q('#ad_unp').onclick = async () => { const old = (ad.pub && ad.pub.items) || []; if (!old.length) return; if (!confirm('Take these pictures offline? Their public links will stop working.')) return;
      try { for (const o of old) await fetch(SB.url + '/storage/v1/object/adverts/' + o.path, sh('DELETE')); ad.pub = null; await save(); q('#ad_m').textContent = 'Unpublished'; showPub(); } catch (e) { q('#ad_m').textContent = e.message; } };
    showPub();
    draw();
  }

  const st = document.createElement('style');
  st.textContent = '.phg{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.phg figure{margin:0}.phg img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;display:block}.phs{aspect-ratio:4/3;background:#eef2f9;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#5B6675;font-size:12px}.phg figcaption{font-size:12px;margin-top:3px}input.num{width:96px;text-align:right;padding:5px 7px;font-size:13px}td select{padding:5px 6px;font-size:13px}';
  document.head.appendChild(st);
  X.routes.stock = page;
})();
