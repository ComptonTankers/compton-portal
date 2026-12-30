/* HIRE FLEET – STAGE 1
   • The asset page: one page per unit with its status, money (cost, book value, HP, earnings, costs, profit), utilisation,
     hire history, workshop jobs and costs, compliance, inspections, documents and a dated status log.
   • Workshop: works orders by type and status, their costs charged to the unit, supplier invoices to pay.
   • Compliance calendar: MOT, tank tests, ADR, tacho, service… due dates for every unit, with a job booked from the date. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const addMonths = (d, n) => { const x = new Date(d + 'T12:00:00'); const day = x.getDate(); x.setMonth(x.getMonth() + Math.floor(n)); if (x.getDate() < day) x.setDate(0); const rest = n % 1; if (rest) x.setDate(x.getDate() + Math.round(rest * 30.4)); return x.toISOString().slice(0, 10); };
  const fd = (d) => (d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
  const g2 = (v) => '£' + (+v || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const me = async () => { try { const s = await X.session(); return (s && s.user && s.user.email) || ''; } catch (e) { return ''; } };
  const post = (t, b) => api(t, { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) });
  const patch = (t, b) => api(t, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) });
  const del = (t) => api(t, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });

  // ---- the statuses a unit moves through ----
  const STATUSES = ['Available', 'Reserved', 'Booked', 'On hire', 'Off-hired', 'Inspection', 'Workshop', 'VOR', 'For sale', 'On order'];
  const SCOL = { Available: 'g', 'On hire': 'b', Reserved: 'a', Booked: 'a', 'Off-hired': 'a', Inspection: 'a', Workshop: 'r', VOR: 'r', 'For sale': '', 'On order': '' };
  const pill = (s) => `<span class="pill ${SCOL[s] ?? ''}">${esc(s || '–')}</span>`;
  /* a unit going back to work (Available / On hire / For sale) with a works order still open would keep showing VOR or
     workshop – offer to close them as completed */
  X.closeOpenWorks = async function (asset, status) {
    if (!asset || !['Available', 'On hire', 'For sale', 'Reserved'].includes(status)) return;
    const wos = await api('works_orders?select=id,ref,title,vor&status=not.in.(Complete,Completed,Closed,Cancelled)&or=(asset_id.eq.' + asset.id + ',unit.eq.' + encodeURIComponent(asset.unit) + ')').catch(() => []);
    if (!wos.length) return;
    if (!confirm(asset.unit + ' still has ' + (wos.length === 1 ? 'a works order' : wos.length + ' works orders') + ' open:\n\n' + wos.map((w) => '• ' + w.ref + ' – ' + (w.title || '') + (w.vor ? ' (VOR)' : '')).join('\n') + '\n\nClose ' + (wos.length === 1 ? 'it' : 'them') + ' as completed today? (Cancel keeps ' + (wos.length === 1 ? 'it' : 'them') + ' open – the unit will still show as in the workshop.)')) return;
    await api('works_orders?id=in.(' + wos.map((w) => w.id).join(',') + ')', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Complete', vor: false, completed_at: new Date().toISOString().slice(0, 10), updated_at: new Date().toISOString() }) });
  };
  async function setStatus(asset, status, reason, ref) {
    if (!asset || !status || asset.status === status) return;
    await X.closeOpenWorks(asset, status).catch(() => {});
    await patch('assets?id=eq.' + asset.id, { status, updated_at: new Date().toISOString() });
    await post('asset_events', { asset_id: asset.id, unit: asset.unit, status, reason: reason || null, ref: ref || null, by_user: await me() });
    asset.status = status;
  }

  // ---- compliance kinds and their usual intervals (months) ----
  const KINDS = [['MOT', 12], ['Tank test – intermediate (2.5 yr)', 30], ['Tank test – periodic (5 yr)', 60], ['ADR certificate', 12], ['Tachograph calibration', 24], ['Service / PMI', 3], ['LOLER', 6], ['Brake test', 3], ['Other', 12]];
  const kindInt = (k) => (KINDS.find((x) => x[0] === k) || [k, 12])[1];
  const WO_TYPES = ['Service', 'PMI / safety inspection', 'MOT', 'Tank test', 'ADR', 'Return inspection', 'Damage', 'Breakdown', 'Cleaning', 'Electrical test', 'On-site repair', 'Tyres', 'Respray', 'Other'];
  const WO_STATUS = ['Created', 'Approved', 'Awaiting parts', 'In progress', 'Complete', 'Closed'];
  const COST_CATS = ['Labour (own workshop)', 'Parts', 'Supplier repair', 'Tyres', 'MOT / test fee', 'Tank test', 'Cleaning', 'Transport', 'Damage repair', 'Other'];
  const dueCls = (d) => (!d ? '' : d < today() ? 'r' : d <= addDays(today(), 30) ? 'a' : 'g');
  const dueTxt = (d) => { if (!d) return 'No date'; const n = Math.round((new Date(d) - new Date(today())) / 864e5); return n < 0 ? `${-n} day${n === -1 ? '' : 's'} overdue` : n === 0 ? 'Due today' : `in ${n} day${n === 1 ? '' : 's'}`; };

  // ---- shared loading ----
  let A = [], COMP = [], WO = [], COSTS = [];
  async function loadCore() {
    [A, COMP, WO, COSTS] = await Promise.all([
      api('assets?select=*&order=unit.asc'),
      api('asset_compliance?select=*&active=is.true&order=next_due.asc.nullslast').catch(() => []),
      api('works_orders?select=*&order=id.desc').catch(() => []),
      api('asset_costs?select=*&order=cost_date.desc,id.desc').catch(() => [])]);
    if (X.tax) await X.tax.load().catch(() => {});
  }
  const assetOf = (id) => A.find((a) => a.id === +id);
  const unitLink = (a) => (a ? `<a href="#/p-asset?u=${a.id}"><b>${esc(a.unit)}</b></a>` : '');
  const assetOpts = (sel) => `<option value="">Choose a unit…</option>` + A.filter((a) => a.active !== false).map((a) => `<option value="${a.id}" ${+sel === a.id ? 'selected' : ''}>${esc(a.unit)}${a.reg && a.reg !== a.unit ? ' · ' + esc(a.reg) : ''} – ${esc(a.description || a.make || '')}</option>`).join('');
  const woCost = (w) => COSTS.filter((c) => c.works_order_id === w.id).reduce((t, c) => t + (+c.net || 0), 0);

  async function upload(file, folder) {
    const ss = await X.session(), cfg = window.SUPABASE_CONFIG, path = folder + '/' + Date.now() + '_' + file.name.replace(/[^\w.-]+/g, '_').slice(-80);
    const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path;
  }
  async function openFile(path) { const w = window.open('', '_blank');
    try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) throw new Error(); const u = URL.createObjectURL(await r.blob()); if (w) w.location.href = u; } catch (e) { if (w) w.close(); alert('Could not open the file.'); } }
  const tabsHtml = (tabs, cur) => `<div class="pv-tabs">${tabs.map(([id, l]) => `<button data-t="${id}" class="${id === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;

  // =====================================================================================================
  // THE ASSET PAGE
  // =====================================================================================================
  let ATAB = 'overview', AID = null;
  X.routes['p-asset'] = async function (el) {
    const id = +new URLSearchParams(location.hash.split('?')[1] || '').get('u');
    if (id !== AID) ATAB = 'overview'; AID = id;
    el.innerHTML = X.head('Unit', '') + '<div class="empty">Loading…</div>';
    try { await loadCore(); } catch (e) { el.innerHTML = X.head('Unit', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const a = assetOf(id); if (!a) { el.innerHTML = X.head('Unit not found', '') + '<div class="card"><a href="#/p-register">← Fleet register</a></div>'; return; }
    const k = norm(a.unit), regK = a.reg ? norm(a.reg) : null, match = (u) => norm(u) === k || (regK && norm(u) === regK);
    const [cons, util, docs, ev, bks] = await Promise.all([
      api('contracts?select=*&order=start_date.desc').then((r) => r.filter((c) => match(c.unit))).catch(() => []),
      api('hire_units?select=*&order=month.desc').then((r) => r.filter((u) => match(u.unit))).catch(() => []),
      api('hire_docs?select=*&order=created_at.desc').then((r) => r.filter((d) => d.asset_id === a.id || match(d.unit) || String((d.details && d.details.units) || '').split(',').some(match))).catch(() => []),
      api('asset_events?select=*&asset_id=eq.' + a.id + '&order=at.desc').catch(() => []),
      api('hire_bookings?select=*&order=start_date.desc').then((r) => r.filter((b) => match(b.unit))).catch(() => [])]);
    let fin = null; try { const d = await X.assetData(); fin = d.rows.find((r) => norm(r.unit) === k) || null; } catch (e) { fin = null; }
    const live = cons.find((c) => c.active && (c.rolling || !c.end_date || c.end_date >= today()) && (!c.start_date || c.start_date <= today()));
    const comp = COMP.filter((c) => c.asset_id === a.id), wos = WO.filter((w) => w.asset_id === a.id), costs = COSTS.filter((c) => c.asset_id === a.id);
    const costTot = costs.reduce((t, c) => t + (+c.net || 0), 0), earn = fin ? fin.life : util.reduce((t, u) => t + (+u.revenue || 0), 0);
    // utilisation over periods: on-hire days ÷ days in the months on record
    const uPer = (n) => { const L = util.slice(0, n); if (!L.length) return null; const on = L.reduce((t, u) => t + (+u.on_hire_days || 0), 0), dd = L.reduce((t, u) => t + new Date(+u.month.slice(0, 4), +u.month.slice(5, 7), 0).getDate(), 0); return { p: dd ? on / dd : 0, rev: L.reduce((t, u) => t + (+u.revenue || 0), 0), m: L.length }; };
    const u1 = uPer(1), u3 = uPer(3), u12 = uPer(12), pc = (x) => (x ? Math.round(x.p * 100) + '%' : '–');
    const sub = (X.tax && X.tax.sub && X.tax.sub(a.subgroup_id)) || {}, loc = (X.tax && X.tax.loc && X.tax.loc(a.location_id)) || {};
    const nextDue = comp.filter((c) => c.next_due).sort((x, y) => (x.next_due < y.next_due ? -1 : 1))[0], openWo = wos.filter((w) => !['Complete', 'Closed'].includes(w.status));
    const profit = fin && fin.profit != null ? fin.profit - costTot : null;
    el.innerHTML = `<div style="margin-bottom:4px"><a href="#/p-register" class="mini" style="text-decoration:none">← Fleet register</a></div>` +
      X.head(esc(a.unit) + ' ' + pill(a.status), [a.reg && a.reg !== a.unit ? a.reg : '', a.description || [a.make, a.model].filter(Boolean).join(' '), a.year, loc.name || a.location].filter(Boolean).map(esc).join(' · ')) +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><select id="as_st" style="width:auto">${STATUSES.map((s) => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select><button class="mini pri2" id="as_stgo">Change status</button>
        <button class="mini" id="as_wo">+ Workshop job</button><button class="mini" id="as_cost">+ Cost / invoice</button><button class="mini" id="as_comp">+ Compliance date</button><a class="mini" style="text-decoration:none" href="#/p-register?edit=${a.id}">Edit unit details</a><a class="mini pri2" style="text-decoration:none" href="#/p-specs?unit=${a.id}" title="Spec, photos, description, values, HP – everything about this unit">Spec, photos &amp; values</a><span id="as_hc" style="display:contents"></span></div>` +
      X.tiles([
        { l: 'Status', v: esc(a.status || '–'), s: live ? 'with ' + esc(live.customer) + (live.monthly_rate ? ' · ' + gbp(+live.monthly_rate) + ' a month' : '') : openWo.length ? openWo.length + ' workshop job' + (openWo.length > 1 ? 's' : '') + ' open' : '', c: SCOL[a.status] === 'r' ? 'r' : '' },
        { l: 'Purchase price', v: fin && fin.cost != null ? gbp(fin.cost) : '–', s: fin && fin.nbv != null ? 'book value ' + gbp(fin.nbv) : '' },
        { l: 'HP owed', v: fin && fin.hasHP ? gbp(fin.owed) : 'None', s: fin && fin.hasHP ? gbp(fin.pm) + ' a month · ' + esc(fin.lender) : 'owned outright' },
        { l: 'Total earnings', v: gbp(earn), s: fin && fin.hasLife ? 'since bought' : 'on record' },
        { l: 'Costs', v: gbp(costTot), s: costs.length + ' cost' + (costs.length === 1 ? '' : 's') + ' logged' },
        { l: 'Profit', v: profit != null ? gbp(profit) : '–', s: 'earnings − depreciation − HP interest − costs', c: profit != null ? (profit >= 0 ? 'g' : 'r') : '' },
        { l: 'Utilisation', v: pc(u3), s: `last 3 months · this month ${pc(u1)} · 12 months ${pc(u12)}` },
        { l: 'Next due', v: nextDue ? fd(nextDue.next_due) : '–', s: nextDue ? esc(nextDue.kind) + ' · ' + dueTxt(nextDue.next_due) : 'no dates set', c: nextDue ? dueCls(nextDue.next_due) : 'a' }]) +
      `<div id="as_box"></div><div id="as_tabs"></div>`;
    const tabs = [['overview', 'Overview'], ['hire', 'Hire history (' + cons.length + ')'], ['workshop', 'Workshop & costs (' + (wos.length + costs.length) + ')'], ['comp', 'Compliance (' + comp.length + ')'], ['docs', 'Documents (' + docs.length + ')'], ['log', 'Status log (' + ev.length + ')']];
    if (X.hireCheck) tabs.splice(2, 0, ['checks', 'Delivery & returns']);
    const re = () => X.routes['p-asset'](el);
    const draw = () => { $('as_tabs').innerHTML = tabsHtml(tabs, ATAB) + '<div class="pv-pane" id="as_pane"></div>'; $('as_tabs').querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { ATAB = b.dataset.t; draw(); })); T[ATAB]($('as_pane')); };
    const T = {
      overview: (p) => {
        const det = [['Fleet number', a.unit], ['Registration', a.reg], ['Description', a.description], ['Make / model', [a.make, a.model].filter(Boolean).join(' ')], ['Year', a.year], ['Capacity', a.capacity], ['VIN / chassis', a.chassis_no], ['Tank serial', a.tank_serial], ['Serial no.', a.serial_no], ['Category', sub.name || ''], ['Division', a.division], ['Location', loc.name || a.location], ['Standard rate', a.weekly_rate ? g2(a.weekly_rate) + ' a week' : ''], ['Condition', a.condition], ['Fixed asset ref', a.fa_ref]].filter((r) => r[1]);
        p.innerHTML = `<div id="as_vis"></div><div style="margin-top:12px"><div class="card" style="margin:0"><h3>Details</h3><table>${det.map(([l, v]) => `<tr><td class="muted" style="width:40%">${l}</td><td><b>${esc(v)}</b></td></tr>`).join('')}</table></div></div>`;
        if (X.unitVisual) X.unitVisual(p.querySelector('#as_vis'), a, { live, comp, cons, util, wos: openWo, sub, loc, costs });
      },
      hire: (p) => {
        p.innerHTML = `<div class="card" style="margin:0"><h3>Hires</h3><div class="box2"><table><thead><tr><th>Customer</th><th>From</th><th>To</th><th class="n">£ a month</th><th>Status</th></tr></thead><tbody>
          ${cons.map((c) => `<tr><td><b>${esc(c.customer)}</b>${c.external_ref ? ` <span class="small muted">${esc(c.external_ref)}</span>` : ''}</td><td>${fd(c.start_date)}</td><td>${c.rolling ? 'Rolling' : fd(c.end_date)}</td><td class="n">${gbp(+c.monthly_rate || 0)}</td><td>${c === live ? '<span class="pill b">On hire</span>' : c.active ? '<span class="pill">Ended</span>' : '<span class="pill">Closed</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No hires on record yet.</td></tr>'}</tbody></table></div></div>
          <div class="card" style="margin-top:12px"><h3>Utilisation and revenue by month</h3><div class="box2"><table><thead><tr><th>Month</th><th class="n">Days on hire</th><th class="n">Utilisation</th><th class="n">Revenue</th></tr></thead><tbody>
          ${util.map((u) => { const dd = new Date(+u.month.slice(0, 4), +u.month.slice(5, 7), 0).getDate(); return `<tr><td>${new Date(u.month + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</td><td class="n">${u.on_hire_days || 0}</td><td class="n">${Math.round((+u.on_hire_days || 0) / dd * 100)}%</td><td class="n">${gbp(+u.revenue || 0)}</td></tr>`; }).join('') || '<tr><td colspan="4" class="empty">No monthly figures yet – these fill in from MCS now, and from the portal once hires run here.</td></tr>'}</tbody></table></div></div>`;
      },
      workshop: (p) => {
        p.innerHTML = `<div class="card" style="margin:0"><h3>Workshop jobs</h3><div class="box2"><table><thead><tr><th>Job</th><th>Type</th><th>Opened</th><th>Status</th><th>Done by</th><th class="n">Cost</th></tr></thead><tbody>
          ${wos.map((w) => `<tr><td><a href="#/p-workshop?wo=${w.id}"><b>${esc(w.ref)}</b></a>${w.title ? `<div class="small">${esc(w.title)}</div>` : ''}</td><td>${esc(w.wo_type)}</td><td>${fd(w.opened_at)}</td><td>${['Complete', 'Closed'].includes(w.status) ? '<span class="pill g">' + esc(w.status) + '</span>' : '<span class="pill a">' + esc(w.status) + '</span>'}</td><td class="small">${esc(w.done_by || '')}</td><td class="n">${gbp(woCost(w))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No workshop jobs yet.</td></tr>'}</tbody></table></div></div>
          <div class="card" style="margin-top:12px"><h3>Costs</h3>${costTable(costs, false)}</div>`;
        wireCosts(p, re);
      },
      comp: (p) => { p.innerHTML = `<div class="card" style="margin:0"><h3>Compliance</h3>${compTable(comp, false)}</div>`; wireComp(p, re); },
      docs: (p) => {
        p.innerHTML = `<div class="card" style="margin:0"><h3>Add a document</h3><div class="form" style="grid-template-columns:1.2fr 1.8fr 1.6fr auto;align-items:end"><div><label>Type</label><select id="ad_k">${['V5 / registration', 'Tank test certificate', 'ADR certificate', 'MOT certificate', 'Plating certificate', 'Manufacturer spec', 'Purchase invoice', 'Warranty', 'Manual', 'Other'].map((x) => `<option>${x}</option>`).join('')}</select></div>
          <div><label>File</label><input id="ad_f" type="file"></div><div><label>Notes</label><input id="ad_n"></div><div><button class="mini pri2" id="ad_up">Upload</button></div></div><span id="ad_m" class="small"></span></div>
          <div class="card" style="margin-top:12px"><h3>Documents</h3><div class="box2"><table><thead><tr><th>Type</th><th>Document</th><th>Customer</th><th>Date</th></tr></thead><tbody>
          ${docs.map((d) => `<tr><td>${esc(d.kind === 'asset' ? (d.details && d.details.type) || 'Document' : d.kind)}</td><td>${d.path ? `<a href="#" data-op="${esc(d.path)}">📄 ${esc(d.title || 'Document')}</a>` : d.details && d.details.mcs_url ? `<a href="${esc(d.details.mcs_url)}" target="_blank" rel="noopener">${esc(d.title || 'MCS contract')} ↗</a>${d.details.signed_copy === false ? ' <span class="pill a">no signed copy</span>' : ''}` : esc(d.title || '')}${d.notes ? `<div class="small muted">${esc(d.notes)}</div>` : ''}</td><td>${esc(d.customer || '')}</td><td>${fd(d.start_date || d.created_at)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No documents yet.</td></tr>'}</tbody></table></div></div>`;
        p.querySelectorAll('[data-op]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); openFile(x.dataset.op); }));
        $('ad_up').onclick = async () => { const f = $('ad_f').files[0]; if (!f) { $('ad_m').textContent = 'Choose a file.'; return; } $('ad_m').textContent = 'Uploading…';
          try { const path = await upload(f, 'assets/' + a.id); await post('hire_docs', { kind: 'asset', unit: a.unit, asset_id: a.id, title: f.name, path, size_kb: Math.round(f.size / 1024), details: { type: $('ad_k').value }, notes: $('ad_n').value.trim() || null }); ATAB = 'docs'; re(); } catch (e) { $('ad_m').textContent = 'Could not upload: ' + e.message; } };
      },
      checks: (p) => { p.innerHTML = '<div class="empty">Loading…</div>'; X.hireCheck.tab(p, a); },
      log: (p) => { p.innerHTML = `<div class="card" style="margin:0"><h3>Status log</h3><div class="hint">Every change of status, dated – this is what utilisation is worked out from as hires move into the portal.</div><div class="box2"><table><thead><tr><th>When</th><th>Status</th><th>Why</th><th>By</th></tr></thead><tbody>
        ${ev.map((e) => `<tr><td>${new Date(e.at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td><td>${pill(e.status)}</td><td>${esc(e.reason || '')}${e.ref ? ' <span class="small muted">' + esc(e.ref) + '</span>' : ''}</td><td class="small">${esc(e.by_user || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No changes yet.</td></tr>'}</tbody></table></div></div>`; }
    };
    draw();
    $('as_stgo').onclick = async () => { const s = $('as_st').value; if (s === a.status) return; const why = prompt('Why is ' + a.unit + ' now "' + s + '"? (optional)') ?? null; if (why === null) return; await setStatus(a, s, why || 'Changed by hand'); re(); };
    if (X.hireCheck) X.hireCheck.buttons($('as_hc'), $('as_box'), a, live, re);
    $('as_wo').onclick = () => woForm($('as_box'), { asset_id: a.id }, re);
    $('as_cost').onclick = () => costForm($('as_box'), { asset_id: a.id }, re);
    $('as_comp').onclick = () => compForm($('as_box'), { asset_id: a.id }, re);
    if ($('as_fill')) $('as_fill').onclick = async () => {
      const b = $('as_fill'); b.disabled = true; b.textContent = 'Filling…';
      try { const r = await api('rpc/asset_fill_from_inspection', { method: 'POST', body: JSON.stringify({ p_asset: a.id }) });
        if (r && r.error) { b.textContent = r.error === 'no inspection linked to this unit' ? 'No inspection on file' : r.error; return; }
        const f = (r && r.filled) || []; if (!f.length) { b.textContent = 'Nothing new to fill'; return; }
        const nz = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), hd = nz(r.inspection_id);
        if (hd && !hd.startsWith(nz(a.unit)) && !(a.reg && hd.startsWith(nz(a.reg)))) alert('Filled: ' + f.join(', ') + '.\n\nCheck: the inspection is headed "' + r.inspection_id + '", not ' + a.unit + '.');
        re(); }
      catch (e) { b.disabled = false; b.textContent = 'Fill from inspection'; alert('Could not fill: ' + e.message); }
    };
  };

  // ---- costs: table and form (used on the asset page and in Workshop) ----
  function costTable(list, showUnit) {
    const tot = list.reduce((t, c) => t + (+c.net || 0), 0);
    return `<div class="box2"><table><thead><tr><th>Date</th>${showUnit ? '<th>Unit</th>' : ''}<th>What</th><th>Supplier / invoice</th><th>Job</th><th>To pay</th><th class="n">Net</th><th></th></tr></thead><tbody>
      ${list.map((c) => { const w = WO.find((x) => x.id === c.works_order_id); return `<tr><td>${fd(c.cost_date)}</td>${showUnit ? `<td>${unitLink(assetOf(c.asset_id)) || esc(c.unit || '')}</td>` : ''}<td><b>${esc(c.category)}</b>${c.description ? `<div class="small">${esc(c.description)}</div>` : ''}</td>
        <td class="small">${esc(c.supplier || '')}${c.invoice_no ? ' · ' + esc(c.invoice_no) : ''}${c.path ? ` <a href="#" data-cop="${esc(c.path)}">📄</a>` : ''}</td><td class="small">${w ? `<a href="#/p-workshop?wo=${w.id}">${esc(w.ref)}</a>` : ''}</td>
        <td>${c.pay_status === 'Internal' ? '<span class="small muted">Own work</span>' : c.pay_status === 'Paid' ? `<span class="pill g">Paid${c.paid_at ? ' ' + fd(c.paid_at) : ''}</span>` : `<select data-cps="${c.id}" style="width:auto;padding:2px 4px">${['To pay', 'Approved', 'Paid'].map((s) => `<option ${s === c.pay_status ? 'selected' : ''}>${s}</option>`).join('')}</select>${c.due_date ? `<div class="small ${c.due_date < today() ? '' : 'muted'}" style="${c.due_date < today() ? 'color:#b3261e' : ''}">due ${fd(c.due_date)}</div>` : ''}`}</td>
        <td class="n">${g2(c.net)}</td><td><a href="#" data-cdel="${c.id}" style="color:#b3261e" title="Delete">✕</a></td></tr>`; }).join('') || `<tr><td colspan="${showUnit ? 8 : 7}" class="empty">No costs yet.</td></tr>`}</tbody>
      ${list.length ? `<tfoot><tr><td colspan="${showUnit ? 6 : 5}"><b>Total</b></td><td class="n"><b>${g2(tot)}</b></td><td></td></tr></tfoot>` : ''}</table></div>`;
  }
  function wireCosts(p, re) {
    p.querySelectorAll('[data-cop]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); openFile(x.dataset.cop); }));
    p.querySelectorAll('[data-cps]').forEach((s) => (s.onchange = async () => { await patch('asset_costs?id=eq.' + s.dataset.cps, { pay_status: s.value, paid_at: s.value === 'Paid' ? today() : null }); re(); }));
    p.querySelectorAll('[data-cdel]').forEach((x) => (x.onclick = async (e) => { e.preventDefault(); if (!confirm('Delete this cost?')) return; await del('asset_costs?id=eq.' + x.dataset.cdel); re(); }));
  }
  function costForm(box, o, re) {
    box.innerHTML = `<div class="card" style="border:2px solid #164698"><div style="display:flex;justify-content:space-between"><h3 style="margin:0">Add a cost or supplier invoice</h3><button class="mini" id="cf_x">Close</button></div>
      <div class="form" style="grid-template-columns:repeat(4,1fr);margin-top:8px">
        <div><label>Unit</label><select id="cf_a">${assetOpts(o.asset_id)}</select></div><div><label>What</label><select id="cf_c">${COST_CATS.map((x) => `<option ${x === o.category ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label>Date</label><input id="cf_d" type="date" value="${today()}"></div><div><label>Net £ (ex VAT)</label><input id="cf_n" type="number" step="0.01"></div>
        <div><label>Supplier <span class="small muted">(blank = own workshop)</span></label><input id="cf_s"></div><div><label>Their invoice no.</label><input id="cf_i"></div><div><label>VAT £</label><input id="cf_v" type="number" step="0.01" placeholder="auto 20%"></div><div><label>Payment due</label><input id="cf_due" type="date"></div>
        <div style="grid-column:span 2"><label>Description</label><input id="cf_t" placeholder="e.g. 2 x drive tyres, nearside"></div><div><label>Workshop job</label><select id="cf_w"><option value="">–</option>${WO.filter((w) => !o.asset_id || w.asset_id === +o.asset_id).slice(0, 80).map((w) => `<option value="${w.id}" ${w.id === o.works_order_id ? 'selected' : ''}>${esc(w.ref)} ${esc(w.wo_type)}</option>`).join('')}</select></div><div><label>Invoice PDF</label><input id="cf_f" type="file"></div>
      </div><div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="pri2" id="cf_go">Save</button><span id="cf_m" class="small"></span></div></div>`;
    $('cf_x').onclick = () => { box.innerHTML = ''; }; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('cf_go').onclick = async () => { const aid = +$('cf_a').value, net = +$('cf_n').value, m = $('cf_m'); if (!aid) { m.textContent = 'Choose the unit.'; return; } if (!net) { m.textContent = 'Enter the cost.'; return; }
      try { const a = assetOf(aid), f = $('cf_f').files[0], path = f ? await upload(f, 'assets/' + aid + '/costs') : null, sup = $('cf_s').value.trim();
        await post('asset_costs', { asset_id: aid, unit: a.unit, works_order_id: +$('cf_w').value || o.works_order_id || null, cost_date: $('cf_d').value || today(), category: $('cf_c').value, supplier: sup || null, invoice_no: $('cf_i').value.trim() || null, description: $('cf_t').value.trim() || null,
          net, vat: $('cf_v').value === '' ? (sup ? Math.round(net * 20) / 100 : 0) : +$('cf_v').value, pay_status: sup ? 'To pay' : 'Internal', due_date: $('cf_due').value || null, path, created_by: await me() });
        box.innerHTML = ''; re(); } catch (e) { m.textContent = 'Could not save: ' + e.message; } };
  }

  // ---- compliance: table and form ----
  function compTable(list, showUnit) {
    return `<div class="box2"><table><thead><tr>${showUnit ? '<th>Unit</th>' : ''}<th>Item</th><th>Last done</th><th>Next due</th><th></th><th>Certificate</th><th></th></tr></thead><tbody>
      ${list.map((c) => `<tr>${showUnit ? `<td>${unitLink(assetOf(c.asset_id))}</td>` : ''}<td><b>${esc(c.kind)}</b>${c.interval_months ? ` <span class="small muted">every ${c.interval_months} months</span>` : ''}${c.notes ? `<div class="small muted">${esc(c.notes)}</div>` : ''}</td><td>${fd(c.last_done) || '–'}</td>
        <td><span class="pill ${dueCls(c.next_due)}">${fd(c.next_due) || 'not set'}</span><div class="small muted">${c.next_due ? dueTxt(c.next_due) : ''}</div></td>
        <td style="white-space:nowrap"><button class="mini" data-cdone="${c.id}">✓ Done</button> <button class="mini" data-cbook="${c.id}">Book job</button></td><td class="small">${c.cert_path ? `<a href="#" data-ccop="${esc(c.cert_path)}">📄 ${esc(c.cert_ref || 'certificate')}</a>` : esc(c.cert_ref || '')}</td><td><a href="#" data-cmdel="${c.id}" style="color:#b3261e" title="Remove">✕</a></td></tr>`).join('') || `<tr><td colspan="${showUnit ? 7 : 6}" class="empty">No compliance dates yet.</td></tr>`}</tbody></table></div>`;
  }
  async function markDone(c, date, cert) {
    const when = date || today(), next = c.interval_months ? addMonths(when, +c.interval_months) : null;
    await patch('asset_compliance?id=eq.' + c.id, Object.assign({ last_done: when, next_due: next, updated_at: new Date().toISOString() }, cert || {}));
  }
  function wireComp(p, re) {
    p.querySelectorAll('[data-ccop]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); openFile(x.dataset.ccop); }));
    p.querySelectorAll('[data-cdone]').forEach((b) => (b.onclick = async () => { const c = COMP.find((x) => x.id === +b.dataset.cdone); const d = prompt(`When was the ${c.kind} done? (YYYY-MM-DD)`, today()); if (!d) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) { alert('Use the format 2026-12-14.'); return; } await markDone(c, d); re(); }));
    p.querySelectorAll('[data-cbook]').forEach((b) => (b.onclick = () => { const c = COMP.find((x) => x.id === +b.dataset.cbook); const box = document.getElementById('as_box') || document.getElementById('ws_box') || document.getElementById('cc_box');
      woForm(box, { asset_id: c.asset_id, compliance_kind: c.kind, wo_type: /MOT/.test(c.kind) ? 'MOT' : /Tank/.test(c.kind) ? 'Tank test' : /ADR/.test(c.kind) ? 'ADR' : /PMI|Service/.test(c.kind) ? 'Service' : 'Other', title: c.kind, due_date: c.next_due }, re); }));
    p.querySelectorAll('[data-cmdel]').forEach((x) => (x.onclick = async (e) => { e.preventDefault(); if (!confirm('Stop tracking this item for the unit?')) return; await patch('asset_compliance?id=eq.' + x.dataset.cmdel, { active: false }); re(); }));
  }
  function compForm(box, o, re) {
    box.innerHTML = `<div class="card" style="border:2px solid #164698"><div style="display:flex;justify-content:space-between"><h3 style="margin:0">Add a compliance date</h3><button class="mini" id="kf_x">Close</button></div>
      <div class="form" style="grid-template-columns:repeat(4,1fr);margin-top:8px"><div><label>Unit</label><select id="kf_a">${assetOpts(o.asset_id)}</select></div><div><label>Item</label><select id="kf_k">${KINDS.map(([k]) => `<option>${k}</option>`).join('')}</select></div>
        <div><label>Every (months)</label><input id="kf_i" type="number" step="0.5" value="${KINDS[0][1]}"></div><div><label>Last done</label><input id="kf_l" type="date"></div>
        <div><label>Next due</label><input id="kf_n" type="date"></div><div><label>Certificate no.</label><input id="kf_r"></div><div><label>Certificate</label><input id="kf_f" type="file"></div><div><label>Notes</label><input id="kf_no"></div></div>
      <div class="small muted" style="margin-top:4px">Leave "Next due" empty and it is worked out from the last date and the interval.</div><div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="pri2" id="kf_go">Save</button><span id="kf_m" class="small"></span></div></div>`;
    $('kf_x').onclick = () => { box.innerHTML = ''; }; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('kf_k').onchange = () => { $('kf_i').value = kindInt($('kf_k').value); };
    $('kf_go').onclick = async () => { const aid = +$('kf_a').value, m = $('kf_m'); if (!aid) { m.textContent = 'Choose the unit.'; return; }
      const last = $('kf_l').value || null, iv = +$('kf_i').value || null, next = $('kf_n').value || (last && iv ? addMonths(last, iv) : null);
      if (!next) { m.textContent = 'Give the last date done or the next due date.'; return; }
      try { const f = $('kf_f').files[0], path = f ? await upload(f, 'assets/' + aid + '/certs') : null;
        await api('asset_compliance?on_conflict=asset_id,kind', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ asset_id: aid, kind: $('kf_k').value, interval_months: iv, last_done: last, next_due: next, cert_ref: $('kf_r').value.trim() || null, cert_path: path, notes: $('kf_no').value.trim() || null, active: true, updated_at: new Date().toISOString() }) });
        box.innerHTML = ''; re(); } catch (e) { m.textContent = 'Could not save: ' + e.message; } };
  }

  // ---- works orders: form ----
  function woForm(box, o, re) {
    const w = o.id ? WO.find((x) => x.id === o.id) : null, v = (k, d) => esc((w ? w[k] : o[k]) ?? d ?? '');
    box.innerHTML = `<div class="card" style="border:2px solid #164698"><div style="display:flex;justify-content:space-between"><h3 style="margin:0">${w ? 'Workshop job ' + esc(w.ref) : 'New workshop job'}${w ? ' <span class="pill ' + (['Complete', 'Closed'].includes(w.status) ? 'g' : w.vor ? 'r' : 'a') + '">' + esc(w.status) + (w.vor && !['Complete', 'Closed'].includes(w.status) ? ' · VOR' : '') + '</span>' : ''}</h3><button class="mini" id="wf_x" title="Hide this panel – nothing changes">✕ Hide</button></div>
      <div class="form" style="grid-template-columns:repeat(4,1fr);margin-top:8px">
        <div><label>Unit</label><select id="wf_a">${assetOpts(w ? w.asset_id : o.asset_id)}</select></div><div><label>Type</label><select id="wf_t">${WO_TYPES.map((x) => `<option ${x === (w ? w.wo_type : o.wo_type) ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label>Status</label><select id="wf_s">${WO_STATUS.map((x) => `<option ${x === (w ? w.status : 'Created') ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Priority</label><select id="wf_p">${['Normal', 'Urgent', 'Low'].map((x) => `<option ${x === (w ? w.priority : 'Normal') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div style="grid-column:span 2"><label>Job</label><input id="wf_ti" value="${v('title')}" placeholder="e.g. 6-weekly PMI, replace nearside marker light"></div><div><label>Done by</label><input id="wf_by" value="${v('done_by', 'Own workshop')}" list="wf_sup"><datalist id="wf_sup">${[...new Set(COSTS.map((c) => c.supplier).concat(WO.map((x) => x.done_by)).filter(Boolean))].map((s) => `<option>${esc(s)}</option>`).join('')}</datalist></div><div><label>Due by</label><input id="wf_d" type="date" value="${v('due_date')}"></div>
        <div style="grid-column:span 2"><label>What needs doing</label><textarea id="wf_de" rows="2" style="width:100%">${v('description')}</textarea></div><div style="grid-column:span 2"><label>Findings / work done</label><textarea id="wf_f" rows="2" style="width:100%">${v('findings')}</textarea></div>
        <div><label>Updates compliance item</label><select id="wf_k"><option value="">–</option>${KINDS.map(([k]) => `<option ${k === (w ? w.compliance_kind : o.compliance_kind) ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div><label>Off the road?</label><select id="wf_v"><option value="">No – can still go out</option><option value="1" ${(w ? w.vor : o.vor) ? 'selected' : ''}>Yes – VOR while open</option></select></div>
        <div><label>Recharge to customer</label><input id="wf_c" value="${v('customer')}" placeholder="customer, if they pay"></div><div><label>Contract / hire ref</label><input id="wf_cr" value="${v('contract_ref')}"></div>
      </div><div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="pri2" id="wf_go">${w ? 'Save' : 'Open the job'}</button>${w && !['Complete', 'Closed'].includes(w.status) ? '<button id="wf_done" style="background:#16A34A;color:#fff;border-color:#16A34A">✓ Job done – close it</button>' : ''}${w ? '<button class="mini" id="wf_cost">+ Add a cost to this job</button>' : ''}<span id="wf_m" class="small"></span></div></div>`;
    box.querySelector('#wf_x').onclick = () => { box.innerHTML = ''; }; box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (box.querySelector('#wf_done')) box.querySelector('#wf_done').onclick = () => { box.querySelector('#wf_s').value = 'Complete'; box.querySelector('#wf_v').value = ''; box.querySelector('#wf_go').click(); };
    if ($('wf_cost')) $('wf_cost').onclick = () => costForm(box, { asset_id: w.asset_id, works_order_id: w.id, category: w.done_by && !/own/i.test(w.done_by) ? 'Supplier repair' : 'Labour (own workshop)' }, re);
    $('wf_go').onclick = async () => { const aid = +$('wf_a').value, m = $('wf_m'); if (!aid) { m.textContent = 'Choose the unit.'; return; }
      const a = assetOf(aid), st = $('wf_s').value, done = ['Complete', 'Closed'].includes(st), vor = !!$('wf_v').value;
      const b = { asset_id: aid, unit: a.unit, wo_type: $('wf_t').value, status: st, priority: $('wf_p').value, title: $('wf_ti').value.trim() || null, done_by: $('wf_by').value.trim() || null, due_date: $('wf_d').value || null, description: $('wf_de').value.trim() || null, findings: $('wf_f').value.trim() || null,
        compliance_kind: $('wf_k').value || null, vor, customer: $('wf_c').value.trim() || null, contract_ref: $('wf_cr').value.trim() || null, rechargeable: !!$('wf_c').value.trim(), completed_at: done ? (w && w.completed_at) || today() : null, updated_at: new Date().toISOString() };
      try {
        let id = w && w.id, ref = w && w.ref;
        if (w) await patch('works_orders?id=eq.' + w.id, b);
        else { ref = await api('rpc/next_works_order_ref', { method: 'POST', body: '{}' }); const r = await post('works_orders', Object.assign(b, { ref, created_by: await me() })); id = r[0].id; }
        // the unit's status follows the job: off the road while open, back to available when it's done
        if (!done && vor && !['VOR', 'On hire'].includes(a.status)) await setStatus(a, 'VOR', 'Workshop job ' + ref + ' – ' + b.wo_type, ref);
        else if (!done && !vor && ['Available', 'Inspection', 'Off-hired'].includes(a.status)) await setStatus(a, 'Workshop', 'Workshop job ' + ref + ' – ' + b.wo_type, ref);
        if (done && (!w || !['Complete', 'Closed'].includes(w.status))) {
          if (b.compliance_kind) { let c = COMP.find((x) => x.asset_id === aid && x.kind === b.compliance_kind);
            if (!c) { await api('asset_compliance?on_conflict=asset_id,kind', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ asset_id: aid, kind: b.compliance_kind, interval_months: kindInt(b.compliance_kind), active: true }) }); c = { id: null, interval_months: kindInt(b.compliance_kind) }; const r = await api('asset_compliance?select=*&asset_id=eq.' + aid + '&kind=eq.' + encodeURIComponent(b.compliance_kind)); c = r[0]; }
            await markDone(c, b.completed_at); }
          const stillOpen = WO.some((x) => x.asset_id === aid && x.id !== id && !['Complete', 'Closed'].includes(x.status));
          if (!stillOpen && ['Workshop', 'VOR', 'Inspection'].includes(a.status) && confirm(`${ref} done. Mark ${a.unit} as Available?`)) await setStatus(a, 'Available', 'Workshop job ' + ref + ' complete', ref);
        }
        box.innerHTML = ''; re();
      } catch (e) { m.textContent = 'Could not save: ' + e.message; } };
  }

  // =====================================================================================================
  // WORKSHOP
  // =====================================================================================================
  let WTAB = 'open';
  X.routes['p-workshop'] = async function (el) {
    el.innerHTML = X.head('Workshop', '') + '<div class="empty">Loading…</div>';
    try { await loadCore(); } catch (e) { el.innerHTML = X.head('Workshop', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const re = () => X.routes['p-workshop'](el), t = today(), open = WO.filter((w) => !['Complete', 'Closed'].includes(w.status));
    const toPay = COSTS.filter((c) => ['To pay', 'Approved'].includes(c.pay_status)), m0 = t.slice(0, 7), monthCost = COSTS.filter((c) => String(c.cost_date).slice(0, 7) === m0).reduce((s, c) => s + (+c.net || 0), 0);
    const vor = A.filter((a) => ['VOR', 'Workshop'].includes(a.status)), dueSoon = COMP.filter((c) => c.next_due && c.next_due <= addDays(t, 30));
    el.innerHTML = X.head('Workshop', 'Jobs on the fleet, the costs charged to each unit and supplier invoices to pay') +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px"><button class="mini pri2" id="ws_new">+ New workshop job</button><button class="mini" id="ws_cost">+ Cost / supplier invoice</button><a class="mini" style="text-decoration:none" href="#/p-compliance">Compliance calendar →</a></div>` +
      X.tiles([{ l: 'Open jobs', v: open.length, s: open.filter((w) => w.priority === 'Urgent').length + ' urgent', c: open.length ? 'a' : '' }, { l: 'Units off the road', v: vor.length, s: vor.slice(0, 4).map((a) => esc(a.unit)).join(', ') || 'none', c: vor.length ? 'r' : '' },
        { l: 'Invoices to pay', v: g2(toPay.reduce((s, c) => s + (+c.net || 0) + (+c.vat || 0), 0)), s: toPay.length + ' invoice' + (toPay.length === 1 ? '' : 's') + ' inc VAT', c: toPay.some((c) => c.due_date && c.due_date < t) ? 'r' : '' },
        { l: 'Costs this month', v: gbp(monthCost), s: 'net, all units' }, { l: 'Compliance due', v: dueSoon.length, s: 'in the next 30 days', c: dueSoon.some((c) => c.next_due < t) ? 'r' : dueSoon.length ? 'a' : '' }]) +
      `<div id="ws_box"></div><div id="ws_tabs"></div>`;
    const tabs = [['open', 'Open jobs (' + open.length + ')'], ['all', 'All jobs (' + WO.length + ')'], ['pay', 'Invoices to pay (' + toPay.length + ')'], ['costs', 'All costs (' + COSTS.length + ')'], ['units', 'Cost by unit']];
    const woRows = (L) => `<div class="box2"><table><thead><tr><th>Job</th><th>Unit</th><th>Type</th><th>Status</th><th>Opened</th><th>Due</th><th>Done by</th><th class="n">Cost</th></tr></thead><tbody>
      ${L.map((w) => `<tr><td><a href="#" data-wo="${w.id}"><b>${esc(w.ref)}</b></a>${w.priority === 'Urgent' ? ' <span class="pill r">Urgent</span>' : ''}${w.vor ? ' <span class="pill r">VOR</span>' : ''}${w.title ? `<div class="small">${esc(w.title)}</div>` : ''}</td><td>${unitLink(assetOf(w.asset_id)) || esc(w.unit || '')}</td><td>${esc(w.wo_type)}</td>
        <td>${['Complete', 'Closed'].includes(w.status) ? '<span class="pill g">' + esc(w.status) + '</span>' : '<span class="pill a">' + esc(w.status) + '</span>'}</td><td>${fd(w.opened_at)}</td><td style="${w.due_date && w.due_date < t && !['Complete', 'Closed'].includes(w.status) ? 'color:#b3261e;font-weight:600' : ''}">${fd(w.due_date)}</td><td class="small">${esc(w.done_by || '')}</td><td class="n">${gbp(woCost(w))}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No jobs.</td></tr>'}</tbody></table></div>`;
    const T = {
      open: (p) => { p.innerHTML = `<div class="card" style="margin:0">${woRows(open)}</div>`; },
      all: (p) => { p.innerHTML = `<div class="card" style="margin:0">${woRows(WO)}</div>`; },
      pay: (p) => { p.innerHTML = `<div class="card" style="margin:0"><div class="hint">Supplier invoices logged against units. Mark them Approved, then Paid once paid – they move to Xero as bills when Xero is connected.</div>${costTable(toPay, true)}</div>`; wireCosts(p, re); },
      costs: (p) => { p.innerHTML = `<div class="card" style="margin:0">${costTable(COSTS, true)}</div>`; wireCosts(p, re); },
      units: (p) => { const by = new Map(); COSTS.forEach((c) => { const k = c.asset_id || c.unit; const r = by.get(k) || { a: assetOf(c.asset_id), unit: c.unit, n: 0, net: 0, m: 0 }; r.n++; r.net += +c.net || 0; if (String(c.cost_date) >= addDays(t, -365)) r.m += +c.net || 0; by.set(k, r); });
        p.innerHTML = `<div class="card" style="margin:0"><div class="box2"><table><thead><tr><th>Unit</th><th class="n">Costs</th><th class="n">Last 12 months</th><th class="n">All time</th></tr></thead><tbody>${[...by.values()].sort((x, y) => y.net - x.net).map((r) => `<tr><td>${unitLink(r.a) || esc(r.unit || '')}</td><td class="n">${r.n}</td><td class="n">${gbp(r.m)}</td><td class="n"><b>${gbp(r.net)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No costs yet.</td></tr>'}</tbody></table></div></div>`; }
    };
    const draw = () => { $('ws_tabs').innerHTML = tabsHtml(tabs, WTAB) + '<div class="pv-pane" id="ws_pane"></div>'; $('ws_tabs').querySelectorAll('[data-t]').forEach((b) => (b.onclick = () => { WTAB = b.dataset.t; draw(); })); T[WTAB]($('ws_pane'));
      $('ws_pane').querySelectorAll('[data-wo]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); woForm($('ws_box'), { id: +x.dataset.wo }, re); })); };
    draw();
    $('ws_new').onclick = () => woForm($('ws_box'), {}, re);
    $('ws_cost').onclick = () => costForm($('ws_box'), {}, re);
    const woId = +new URLSearchParams(location.hash.split('?')[1] || '').get('wo'); if (woId && WO.find((w) => w.id === woId)) woForm($('ws_box'), { id: woId }, re);
  };

  // =====================================================================================================
  // COMPLIANCE CALENDAR
  // =====================================================================================================
  let CM = today().slice(0, 7), CF = { kind: '', win: 90 };
  X.routes['p-compliance'] = async function (el) {
    el.innerHTML = X.head('Compliance calendar', '') + '<div class="empty">Loading…</div>';
    try { await loadCore(); } catch (e) { el.innerHTML = X.head('Compliance calendar', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const re = () => X.routes['p-compliance'](el), t = today(), L = COMP.filter((c) => assetOf(c.asset_id) && assetOf(c.asset_id).active !== false && (!CF.kind || c.kind === CF.kind));
    const over = L.filter((c) => c.next_due && c.next_due < t), d30 = L.filter((c) => c.next_due && c.next_due >= t && c.next_due <= addDays(t, 30)), d90 = L.filter((c) => c.next_due && c.next_due > addDays(t, 30) && c.next_due <= addDays(t, 90));
    const fleet = A.filter((a) => a.active !== false), missing = fleet.filter((a) => !COMP.some((c) => c.asset_id === a.id));
    // the month grid
    const [yy, mm] = CM.split('-').map(Number), first = new Date(yy, mm - 1, 1), startDow = (first.getDay() + 6) % 7, days = new Date(yy, mm, 0).getDate();
    let cells = ''; for (let i = 0; i < startDow; i++) cells += '<div></div>';
    for (let d = 1; d <= days; d++) { const ds = `${CM}-${String(d).padStart(2, '0')}`, items = L.filter((c) => c.next_due === ds);
      cells += `<div style="min-height:74px;border:1px solid #E5E9F0;border-radius:6px;padding:4px;background:${ds === t ? '#FFF7F2' : '#fff'}"><div class="small" style="font-weight:700;color:${ds === t ? '#E4611D' : '#64748B'}">${d}</div>${items.slice(0, 4).map((c) => { const a = assetOf(c.asset_id); return `<a href="#/p-asset?u=${a.id}" class="small" style="display:block;line-height:1.25;margin-top:2px;padding:1px 4px;border-radius:4px;text-decoration:none;background:${ds < t ? '#FBE5E3' : '#E4ECFA'};color:#082956" title="${esc(c.kind)}"><b>${esc(a.unit)}</b> ${esc(c.kind.replace(/ \(.*\)/, ''))}</a>`; }).join('')}${items.length > 4 ? `<div class="small muted">+${items.length - 4} more</div>` : ''}</div>`; }
    const list = (T2) => compTable(T2, true);
    el.innerHTML = X.head('Compliance calendar', 'MOT, tank tests, ADR, tachograph, service and inspection dates for every unit') +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px;align-items:center"><button class="mini pri2" id="cc_add">+ Add a date</button><button class="mini" id="cc_bulk">+ Same item for many units</button><select id="cc_k" style="width:auto"><option value="">All items</option>${KINDS.map(([k]) => `<option ${k === CF.kind ? 'selected' : ''}>${k}</option>`).join('')}</select><a class="mini" style="text-decoration:none" href="#/p-workshop">Workshop →</a></div>` +
      X.tiles([{ l: 'Overdue', v: over.length, s: over.slice(0, 3).map((c) => esc(assetOf(c.asset_id).unit) + ' ' + esc(c.kind.replace(/ \(.*\)/, ''))).join(', ') || 'none', c: over.length ? 'r' : 'g' }, { l: 'Due in 30 days', v: d30.length, s: '', c: d30.length ? 'a' : '' }, { l: 'Due in 31–90 days', v: d90.length, s: '' }, { l: 'Units with no dates', v: missing.length, s: missing.length ? 'add their MOT, tests and service dates' : 'every unit has dates', c: missing.length ? 'a' : 'g' }]) +
      `<div id="cc_box"></div>
      <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><button class="mini" id="cc_prev">←</button><h3 style="margin:0">${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3><button class="mini" id="cc_next">→</button></div>
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:8px">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="small muted" style="text-align:center;font-weight:700">${d}</div>`).join('')}${cells}</div></div>
      ${over.length ? `<div class="card" style="border-left:4px solid #b3261e"><h3>Overdue</h3>${list(over)}</div>` : ''}
      <div class="card"><h3>Due in the next 30 days</h3>${list(d30)}</div><div class="card"><h3>Due in 31–90 days</h3>${list(d90)}</div>
      ${missing.length ? `<div class="card"><h3>Units with no compliance dates yet</h3><div class="small">${missing.map((a) => `<a href="#/p-asset?u=${a.id}">${esc(a.unit)}</a>`).join(' · ')}</div></div>` : ''}`;
    wireComp(el, re);
    $('cc_k').onchange = () => { CF.kind = $('cc_k').value; re(); };
    $('cc_prev').onclick = () => { const d = new Date(yy, mm - 2, 1); CM = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); re(); };
    $('cc_next').onclick = () => { const d = new Date(yy, mm, 1); CM = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); re(); };
    $('cc_add').onclick = () => compForm($('cc_box'), {}, re);
    // one item for many units at once – e.g. every tanker's 5-year test with its own date
    $('cc_bulk').onclick = () => { const box = $('cc_box');
      box.innerHTML = `<div class="card" style="border:2px solid #164698"><div style="display:flex;justify-content:space-between"><h3 style="margin:0">One item for many units</h3><button class="mini" id="cb_x">Close</button></div>
        <div class="form" style="grid-template-columns:2fr 1fr;margin-top:8px"><div><label>Item</label><select id="cb_k">${KINDS.map(([k]) => `<option>${k}</option>`).join('')}</select></div><div><label>Every (months)</label><input id="cb_i" type="number" step="0.5" value="${KINDS[0][1]}"></div></div>
        <div class="small muted" style="margin:6px 0">Enter the next due date for each unit that has this item; leave the rest empty.</div>
        <div class="box2" style="max-height:420px;overflow:auto"><table><thead><tr><th>Unit</th><th>Description</th><th>Next due</th></tr></thead><tbody>${fleet.map((a) => `<tr><td><b>${esc(a.unit)}</b></td><td class="small">${esc(a.description || '')}</td><td><input type="date" data-bd="${a.id}"></td></tr>`).join('')}</tbody></table></div>
        <div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="pri2" id="cb_go">Save</button><span id="cb_m" class="small"></span></div></div>`;
      const fill = () => { const k = $('cb_k').value; box.querySelectorAll('[data-bd]').forEach((i) => { const c = COMP.find((x) => x.asset_id === +i.dataset.bd && x.kind === k); i.value = c && c.next_due ? c.next_due : ''; }); };
      $('cb_k').onchange = () => { $('cb_i').value = kindInt($('cb_k').value); fill(); }; fill();
      $('cb_x').onclick = () => { box.innerHTML = ''; };
      $('cb_go').onclick = async () => { const k = $('cb_k').value, iv = +$('cb_i').value || null, rows = [...box.querySelectorAll('[data-bd]')].filter((i) => i.value).map((i) => ({ asset_id: +i.dataset.bd, kind: k, interval_months: iv, next_due: i.value, active: true, updated_at: new Date().toISOString() }));
        if (!rows.length) { $('cb_m').textContent = 'No dates entered.'; return; }
        try { await api('asset_compliance?on_conflict=asset_id,kind', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows) }); box.innerHTML = ''; re(); } catch (e) { $('cb_m').textContent = 'Could not save: ' + e.message; } }; };
  };

  // for other pages: warn before a unit with an expired item goes out on hire
  X.compliance = { async expired(unitOrId) { try { const r = await api('asset_compliance?select=kind,next_due,asset_id,assets!inner(unit)&active=is.true&next_due=lt.' + today()); return r.filter((c) => c.asset_id === +unitOrId || norm(c.assets && c.assets.unit) === norm(unitOrId)); } catch (e) { return []; } }, setStatus, STATUSES };
})();
