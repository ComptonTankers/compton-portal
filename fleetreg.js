/* FLEET REGISTER – every unit and every category in one place, with add / edit / remove (archive).
   Quotes pick categories, standard rates and available units from here. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const STATUS = ['Available', 'Reserved', 'Booked', 'On hire', 'Off-hired', 'Inspection', 'Workshop', 'VOR', 'For sale', 'On order'];
  const REMOVE = ['Sold', 'Scrapped / disposed', 'Moved off fleet', 'Entered in error'];
  const norm = (s) => String(s || '').toUpperCase().replace(/\s+/g, '');
  let CATS = [], UNITS = [], CON = [], AGD = [], PAG = [], BK = [], STK = [], INSP = [], TAB = 'units', F = { div: '', cat: '', sub: '', loc: '', status: '', q: '', removed: false, noag: false, ready: '' }, EDIT = null;
  const DIVS = ['Waste & industrial', 'Energy', 'Other assets'], DCOL = { 'Waste & industrial': '#E4611D', Energy: '#164698', 'Other assets': '#64748B' };

  async function load() {
    [CATS, UNITS, CON] = await Promise.all([all('asset_categories', 'sort.asc,name.asc'), all('assets', 'unit.asc'), api('contracts?select=id,unit,customer,monthly_rate,start_date,end_date,rolling,notice_days,external_ref,billing,active,source&active=is.true')]);
    if (X.tax) await X.tax.load(true);
    // hire agreements on file: copied documents (hire_docs) and agreements issued from the portal
    try { [AGD, PAG] = await Promise.all([api('hire_docs?kind=eq.agreement&select=unit,contract_id,start_date,details'), api('hire_agreements?select=units,status,ended_at')]); } catch (e) { AGD = AGD || []; PAG = PAG || []; }
    try { BK = await api('hire_bookings?select=*&status=neq.Cancelled&order=start_date.asc'); } catch (e) { BK = []; }
    // inspections live on stock records (Stock & inspections); link them to fleet units by fleet number or registration
    try { [STK, INSP] = await Promise.all([api('stock?select=id,reg,status,fa_id'), api('jobs?select=id,stock_id,status,submitted_at,reviewed_at,photos:data->photos,cutouts:data->cutouts&status=in.(submitted,reviewed)&order=submitted_at.desc')]); } catch (e) { STK = []; INSP = []; }
  }
  const cat = (id) => CATS.find((c) => c.id === id) || {};
  const con = (u) => CON.find((c) => norm(c.unit) === norm(u.unit));
  const sub = (id) => (X.tax && X.tax.sub(id)) || {};
  const locName = (u) => { const l = X.tax && X.tax.loc(u.location_id); return l ? l.name : u.location || ''; };
  const stdRate = (u) => (u.weekly_rate != null ? +u.weekly_rate : sub(u.subgroup_id).default_weekly_rate != null ? +sub(u.subgroup_id).default_weekly_rate : cat(u.category_id).default_weekly_rate != null ? +cat(u.category_id).default_weekly_rate : null);
  const today = () => new Date().toISOString().slice(0, 10);
  const bookings = (u) => BK.filter((b) => norm(b.unit) === norm(u.unit) && (!b.end_date || b.end_date >= today()));
  const onHireBk = (u) => bookings(u).find((b) => b.status === 'On hire');
  const nextBk = (u) => bookings(u).find((b) => b.status === 'Booked');
  const status = (u) => (u.active === false ? 'Removed' : con(u) || onHireBk(u) ? 'On hire' : nextBk(u) && nextBk(u).start_date <= today() ? 'Booked' : u.status === 'On hire' ? 'Available' : u.status);   // live contracts decide "On hire"
  const days = (a, b) => Math.abs((new Date(a) - new Date(b)) / 864e5);
  const docUnits = (d) => [d.unit, ...String((d.details && d.details.units) || '').split(',')].filter(Boolean).map(norm);
  const auUnit = (x) => norm(typeof x === 'string' ? x : x.unit || x.reg || x.fleet || '');
  const hasAg = (c) => AGD.some((d) => d.contract_id === c.id || (d.start_date && c.start_date && docUnits(d).includes(norm(c.unit)) && days(d.start_date, c.start_date) <= 45))
    || PAG.some((a) => /signed|on hire|live|active/i.test(a.status || '') && !a.ended_at && (Array.isArray(a.units) ? a.units : []).some((x) => auUnit(x) === norm(c.unit)));
  const noAg = (u) => { const c = con(u); return !!(c && u.active !== false && !hasAg(c)); };
  const STAR = '<span title="Live hire with no hire agreement on file" style="color:#DC2626;font-weight:700;margin-left:3px">★</span>';
  const division = (u) => u.division || cat(u.category_id).division || 'Other assets';
  const forHire = (u) => cat(u.category_id).for_hire !== false;
  const serials = (u) => [['VIN', u.chassis_no], ['Tank', u.tank_serial], ['S/N', u.serial_no]].filter(([, x]) => x);
  const regKey = (r) => norm(String(r || '').split(/\s+[-–]\s+/)[0]);
  const inspFor = (u) => { const keys = [norm(u.unit), u.reg ? norm(u.reg) : null, u.fa_ref ? norm(u.fa_ref) : null].filter(Boolean);
    const st = STK.filter((x) => keys.includes(regKey(x.reg))).map((x) => x.id); return INSP.find((j) => st.includes(j.stock_id)) || null; };
  // what a hire quote / hire agreement needs from the unit's own record: photo, spec boxes, description. 'type' = only the general wording for that type of unit
  const ready = (u) => { const ij = inspFor(u), secs = Array.isArray(u.spec_sections) && u.spec_sections.some((x) => x && (x.items || []).length);
    const photo = u.photo_url ? 'ok' : ij && photoCount(ij) ? 'insp' : 'no', spec = secs ? 'ok' : 'no', desc = u.long_description ? 'ok' : (sub(u.subgroup_id).long_description || cat(u.category_id).long_description) ? 'type' : 'no';
    return { photo, spec, desc, ok: photo === 'ok' && spec === 'ok' && desc === 'ok' }; };
  const RCOL = { ok: '#15803D', insp: '#D97706', type: '#D97706', no: '#DC2626' };
  const RTIP = { photo: { ok: 'Photo on the unit record', insp: 'Inspection photos exist – click Edit and pick one to put on the record', no: 'No photo' },
    spec: { ok: 'Specification boxes filled in', no: 'No specification boxes' }, desc: { ok: 'Unit description written', type: 'Only the general description for this type of unit', no: 'No description' } };
  const readyChips = (u) => { const r = ready(u); return `<span style="white-space:nowrap">${[['photo', 'Photo'], ['spec', 'Spec'], ['desc', 'Desc']].map(([k, t]) => `<span title="${RTIP[k][r[k]]}" style="display:inline-block;font-size:11px;font-weight:600;padding:1px 6px;border-radius:9px;margin:0 2px 2px 0;color:#fff;background:${RCOL[r[k]]}">${r[k] === 'ok' ? '✓' : r[k] === 'no' ? '✗' : '!'} ${t}</span>`).join('')}</span>`; };
  const photoCount = (j) => (Array.isArray(j.photos) ? j.photos.filter((x) => x && x.path).length : 0) + (Array.isArray(j.cutouts) ? j.cutouts.length : 0);
  // the full product description used on quotes and hire agreements
  const fullDesc = (u) => { const c = cat(u.category_id); return { title: u.description || c.name || u.unit, lines: [[u.make, u.model].filter(Boolean).join(' '), u.capacity, u.spec, c.spec].filter(Boolean),
    long: u.long_description || sub(u.subgroup_id).long_description || c.long_description || '', year: u.year, condition: u.condition, chassis: u.chassis_no, tank: u.tank_serial, reg: u.reg && u.reg !== u.unit ? u.reg : '', value: u.replacement_value, catDesc: c.description }; };
  X.fleetReg = { sub, locName, inspFor, photoCount, DIVS, division, forHire, serials, load, cats: () => CATS, units: () => UNITS.filter((u) => u.active !== false), status, stdRate, cat, con, bookings, nextBk, onHireBk, allBookings: () => BK, contracts: () => CON, fullDesc, norm };

  X.routes['p-register'] = async function (el) {
    el.innerHTML = X.head('Fleet', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Fleet', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
    const ed = +new URLSearchParams(location.hash.split('?')[1] || '').get('edit');   // "Edit unit details" from a unit's page
    if (ed) { const u = UNITS.find((x) => x.id === ed), b = el.querySelector('[data-ed="' + ed + '"]'); if (u && b) b.click(); }
  };

  function draw(el) {
    const live = UNITS.filter((u) => u.active !== false), n = (s) => live.filter((u) => status(u) === s).length;
    const divTile = (d) => { const us = live.filter((u) => division(u) === d), hire = us.filter((u) => forHire(u)), on = hire.filter((u) => status(u) === 'On hire').length;
      return { l: '<span style="color:' + DCOL[d] + '">●</span> ' + d, v: us.length + ' units', s: hire.length ? on + ' on hire · ' + Math.round(on / hire.length * 100) + '% utilised · ' + hire.filter((u) => status(u) === 'Available').length + ' available' : 'not hire fleet' }; };
    el.innerHTML = X.head('Fleet', 'Every unit and category. “On hire” comes from live contracts; quotes use the standard rates and available units from here.') + (X.fleetTabs ? X.fleetTabs('p-register') : '') +
      X.tiles([...DIVS.map(divTile), { l: '<span style="color:#DC2626">★</span> Missing agreement', v: live.filter(noAg).length, s: 'live hires with no hire agreement on file' }, { l: 'Workshop / reserved', v: n('Workshop') + n('Reserved'), s: n('For sale') + ' for sale · ' + n('On order') + ' on order' }]) +
      `<div class="card"><div style="display:flex;gap:8px;margin-bottom:10px">${[['units', 'Units'], ['yards', 'Yards & locations'], ['serials', 'Serial numbers'], ['cats', 'Groups & subgroups']].map(([k, t]) => `<button class="${TAB === k ? 'pri2' : ''}" data-tab="${k}">${t}</button>`).join('')}</div><div id="fr_body"></div></div>`;
    el.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { TAB = b.dataset.tab; EDIT = null; draw(el); }));
    (TAB === 'units' ? units : TAB === 'yards' ? yards : TAB === 'serials' ? serialGrid : cats)($('fr_body'), el);
  }

  // ---------------- serial numbers: one grid to type them all in ----------------
  let SMISS = true;
  async function serialGrid(box, el) {
    const FL = await api('asset_serial_flags?resolved_at=is.null&select=*&order=created_at.desc').catch(() => []);
    const FN = { chassis_no: 'VIN', tank_serial: 'Tank serial', serial_no: 'Other serial' };
    const live = UNITS.filter((u) => u.active !== false).sort((a, b) => String(a.unit).localeCompare(String(b.unit), undefined, { numeric: true }));
    const has = (u) => u.chassis_no && u.tank_serial;
    const rows = live.filter((u) => !SMISS || !u.chassis_no);
    const cnt = (k) => live.filter((u) => u[k]).length;
    box.innerHTML = `${FL.length ? `<div class="box2" style="padding:10px;margin-bottom:10px;border-left:4px solid #e8731c"><b>Inspections that disagree with the register</b><div class="hint">The asset keeps its number until you choose.</div><table class="t"><tbody>${FL.map((f) => { const u = UNITS.find((x) => x.id === f.asset_id) || {}; return `<tr><td><b>${esc(u.unit || '')}</b></td><td>${FN[f.field] || f.field}</td><td>Register: <b>${esc(f.asset_value || '')}</b></td><td>Inspection: <b>${esc(f.inspection_value || '')}</b></td><td><button class="mini" data-fl="${f.id}" data-use="1">Use inspection's</button> <button class="mini" data-fl="${f.id}">Keep register's</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><span class="small">VIN ${cnt('chassis_no')} of ${live.length} · tank serial ${cnt('tank_serial')} · other serial ${cnt('serial_no')}</span>
      <label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" id="sn_m" ${SMISS ? 'checked' : ''}> Only units missing a VIN</label><span class="small muted">Saves as you leave each box. Inspections fill blanks in automatically.</span><span id="sn_say" class="small" style="margin-left:auto"></span></div>
      <table class="t"><thead><tr><th>Unit</th><th>Reg</th><th>Group</th><th>VIN / chassis no.</th><th>Tank / barrel serial</th><th>Other serial (pump, plant)</th></tr></thead><tbody>${rows.map((u) => `<tr><td><b>${esc(u.unit || '')}</b></td><td>${esc(u.reg && u.reg !== u.unit ? u.reg : '')}</td><td class="small">${esc(cat(u.category_id).name || '')}</td>${['chassis_no', 'tank_serial', 'serial_no'].map((k) => `<td><input data-sn="${u.id}" data-k="${k}" value="${esc(u[k] || '')}" style="width:100%;min-width:150px;font-family:monospace;text-transform:uppercase"></td>`).join('')}</tr>`).join('') || '<tr><td colspan="6" class="muted">Every unit has a VIN.</td></tr>'}</tbody></table>`;
    $('sn_m').onchange = (e) => { SMISS = e.target.checked; serialGrid(box, el); };
    box.querySelectorAll('[data-sn]').forEach((i) => (i.onchange = async () => {
      const u = UNITS.find((x) => String(x.id) === i.dataset.sn), k = i.dataset.k, v = i.value.trim().toUpperCase() || null; i.value = v || '';
      const dup = v && UNITS.find((o) => o.id !== u.id && [o.chassis_no, o.tank_serial, o.serial_no].some((x) => x && x.toUpperCase() === v));
      if (dup && !confirmDup(dup, v)) { i.value = u[k] || ''; return; }
      try { await api('assets?id=eq.' + u.id, { method: 'PATCH', body: JSON.stringify({ [k]: v, updated_at: new Date().toISOString() }) }); u[k] = v; $('sn_say').textContent = 'Saved ' + u.unit; i.style.background = '#e8f5ee'; }
      catch (e) { $('sn_say').textContent = 'Could not save: ' + e.message; i.style.background = '#fde8e8'; }
    }));
    box.querySelectorAll('[data-fl]').forEach((b) => (b.onclick = async () => {
      const f = FL.find((x) => String(x.id) === b.dataset.fl), u = UNITS.find((x) => x.id === f.asset_id);
      if (b.dataset.use) { await api('assets?id=eq.' + f.asset_id, { method: 'PATCH', body: JSON.stringify({ [f.field]: f.inspection_value }) }); if (u) u[f.field] = f.inspection_value; }
      await api('asset_serial_flags?id=eq.' + f.id, { method: 'PATCH', body: JSON.stringify({ resolved_at: new Date().toISOString() }) }); serialGrid(box, el);
    }));
  }
  function confirmDup(dup, v) { const s = $('sn_say'); s.textContent = v + ' is already on ' + dup.unit + ' – not saved. Check the number.'; return false; }

  // ---------------- where units are: yard chips, the location cell, moving units ----------------
  const SEL = new Set();
  const YCOL = ['#164698', '#F15C16', '#0F766E', '#7C3AED', '#B45309', '#BE185D', '#0369A1', '#4D7C0F'];
  const yColor = (id) => { const L = (X.tax ? X.tax.locs() : []); const i = L.findIndex((l) => l.id === id); return i < 0 ? '#94A3B8' : YCOL[i % YCOL.length]; };
  function yardChips() {
    const live = UNITS.filter((u) => u.active !== false), L = (X.tax ? X.tax.locs() : []).filter((l) => l.active !== false);
    const n = (id) => live.filter((u) => (id === 'none' ? !u.location_id : u.location_id === id)).length;
    const chip = (key, name, cnt, col) => `<button data-yf="${key}" style="border:2px solid ${col};background:${String(F.loc) === String(key) ? col : '#fff'};color:${String(F.loc) === String(key) ? '#fff' : col};border-radius:22px;padding:5px 12px;font-weight:600;font-size:12.5px;cursor:pointer">${esc(name)} <span style="opacity:.8">${cnt}</span></button>`;
    return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px">${L.map((l) => chip(l.id, l.short || l.name, n(l.id), yColor(l.id))).join('')}${n('none') ? chip('none', 'No location', n('none'), '#94A3B8') : ''}</div>`;
  }
  function locCell(u) {
    const l = X.tax && X.tax.loc(u.location_id);
    return l ? `<span style="display:inline-block;border-left:4px solid ${yColor(l.id)};padding-left:6px;font-weight:600">${esc(l.short || l.name)}</span>${u.location && u.location !== l.name && u.location !== l.short ? `<div class="small muted">${esc(u.location)}</div>` : ''}`
      : `<span class="small" style="color:#B45309">${esc(u.location || 'Not set')}</span>`;
  }
  function moveBar(box, el, rows) {
    const b = $('fr_move'); if (!b) return; const ids = [...SEL].filter((id) => UNITS.some((u) => u.id === id));
    if (!ids.length) { b.innerHTML = ''; return; }
    const L = (X.tax ? X.tax.locs() : []).filter((l) => l.active !== false);
    b.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;background:#FFF5EE;border:2px solid #F15C16;border-radius:10px;padding:10px 12px;margin-bottom:10px">
      <b style="align-self:center">Move ${ids.length} unit${ids.length > 1 ? 's' : ''}</b>
      <label class="small">to<select id="mv_to">${L.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}<option value="new">+ New yard…</option></select></label>
      <label class="small" id="mv_newl" style="display:none">New yard name<input id="mv_new" placeholder="e.g. Milton Keynes yard"></label>
      <label class="small">moved on<input type="date" id="mv_on" value="${new Date().toISOString().slice(0, 10)}"></label>
      <label class="small">note (optional)<input id="mv_note" placeholder="e.g. moved by Collett"></label>
      <button class="pri2" id="mv_go">Move</button><button id="mv_clr">Clear ticks</button><span id="mv_say" class="small"></span></div>`;
    $('mv_to').onchange = () => { $('mv_newl').style.display = $('mv_to').value === 'new' ? '' : 'none'; if ($('mv_to').value === 'new') $('mv_new').focus(); };
    $('mv_clr').onclick = () => { SEL.clear(); units(box, el); };
    $('mv_go').onclick = async () => {
      let to = $('mv_to').value; $('mv_go').disabled = true;
      try {
        if (to === 'new') { const name = $('mv_new').value.trim(); if (!name) { $('mv_say').textContent = 'Give the new yard a name.'; $('mv_go').disabled = false; return; }
          const [l] = await api('locations', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, short: name, kind: 'Our yard', active: true }) }); await X.tax.load(true); to = l.id; }
        to = +to; const who = await me(), on = $('mv_on').value || null, note = $('mv_note').value.trim() || null, l = X.tax.loc(to);
        const go = ids.map((id) => UNITS.find((u) => u.id === id)).filter((u) => u && u.location_id !== to);
        if (go.length) {
          await api('assets?id=in.(' + go.map((u) => u.id).join(',') + ')', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ location_id: to, location: l ? l.name : null, updated_at: new Date().toISOString() }) });
          await api('asset_moves', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(go.map((u) => ({ asset_id: u.id, from_location_id: u.location_id || null, to_location_id: to, moved_on: on, moved_by: who, note }))) }).catch(() => {});
          go.forEach((u) => { u.location_id = to; u.location = l ? l.name : null; });
        }
        SEL.clear(); units(box, el); const m = $('fr_move'); if (m) m.innerHTML = `<div class="small" style="color:#15803D;margin-bottom:8px">✓ Moved ${go.length} unit${go.length === 1 ? '' : 's'} to ${esc(l ? l.name : '')}.</div>`;
      } catch (e) { $('mv_say').textContent = 'Could not move: ' + e.message; $('mv_go').disabled = false; }
    };
  }
  const me = async () => { try { const ss = await X.session(); return (ss.user && ss.user.email || '').split('@')[0]; } catch (e) { return ''; } };

  // ---------------- yards & locations ----------------
  const KINDS = ['Our yard', 'Partner yard / workshop', 'Customer site', 'Port / terminal', 'Other site'];
  async function yards(box, el) {
    await X.tax.load(true); const L = X.tax.locs(), live = UNITS.filter((u) => u.active !== false);
    const MV = await api('asset_moves?select=*&order=created_at.desc&limit=40').catch(() => []);
    const ln = (id) => { const l = X.tax.loc(id); return l ? l.short || l.name : '–'; };
    box.innerHTML = `<div class="small muted" style="margin-bottom:8px">Every place kit is kept. Add a new yard here, then move units to it from the Units tab (tick them → Move). Changes show everywhere straight away.</div>
      <table><thead><tr><th></th><th>Name</th><th>Short name</th><th>Type</th><th>Address</th><th class="n">Units here</th><th>In use</th><th></th></tr></thead><tbody>
      ${L.map((l) => `<tr><td><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${yColor(l.id)}"></span></td>
        <td><input data-y="${l.id}" data-k="name" value="${esc(l.name || '')}" style="min-width:170px"></td><td><input data-y="${l.id}" data-k="short" value="${esc(l.short || '')}" style="width:110px"></td>
        <td><select data-y="${l.id}" data-k="kind">${[...new Set([...KINDS, l.kind || ''])].filter(Boolean).map((k) => `<option ${k === l.kind ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></td>
        <td><input data-y="${l.id}" data-k="address" value="${esc(l.address || '')}" style="min-width:240px"></td>
        <td class="n"><a href="#" data-yshow="${l.id}"><b>${live.filter((u) => u.location_id === l.id).length}</b></a></td>
        <td><input type="checkbox" data-y="${l.id}" data-k="active" ${l.active !== false ? 'checked' : ''}></td><td class="small" id="ys_${l.id}"></td></tr>`).join('')}
      <tr><td></td><td><input id="ny_name" placeholder="New yard name" style="min-width:170px"></td><td><input id="ny_short" placeholder="Short" style="width:110px"></td><td><select id="ny_kind">${KINDS.map((k) => `<option>${k}</option>`).join('')}</select></td>
        <td><input id="ny_addr" placeholder="Address and postcode" style="min-width:240px"></td><td></td><td></td><td><button class="pri2 mini" id="ny_add">+ Add yard</button></td></tr></tbody></table>
      <div id="ny_say" class="small" style="margin-top:6px"></div>
      <h3 style="margin:18px 0 6px">Recent moves</h3>${MV.length ? `<table><thead><tr><th>Date</th><th>Unit</th><th>From</th><th>To</th><th>By</th><th>Note</th></tr></thead><tbody>${MV.map((m) => { const u = UNITS.find((x) => x.id === m.asset_id) || {}; return `<tr><td>${m.moved_on ? new Date(m.moved_on + 'T12:00:00').toLocaleDateString('en-GB') : ''}</td><td><b>${esc(u.unit || '')}</b></td><td>${esc(ln(m.from_location_id))}</td><td>${esc(ln(m.to_location_id))}</td><td>${esc(m.moved_by || '')}</td><td class="small">${esc(m.note || '')}</td></tr>`; }).join('')}</tbody></table>` : '<div class="small muted">No moves recorded yet.</div>'}`;
    box.querySelectorAll('[data-y]').forEach((i) => (i.onchange = async () => {
      const v = i.type === 'checkbox' ? i.checked : i.value.trim() || null, say = $('ys_' + i.dataset.y);
      try { await api('locations?id=eq.' + i.dataset.y, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [i.dataset.k]: v }) }); await X.tax.load(true); say.textContent = 'Saved ✓'; say.style.color = '#15803D'; }
      catch (e) { say.textContent = 'Not saved'; say.style.color = '#B91C1C'; }
    }));
    box.querySelectorAll('[data-yshow]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); F.loc = a.dataset.yshow; TAB = 'units'; draw(el); }));
    $('ny_add').onclick = async () => {
      const name = $('ny_name').value.trim(); if (!name) { $('ny_say').textContent = 'Give the yard a name.'; return; }
      if (L.some((l) => (l.name || '').toLowerCase() === name.toLowerCase())) { $('ny_say').textContent = name + ' is already on the list.'; return; }
      try { await api('locations', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name, short: $('ny_short').value.trim() || name, kind: $('ny_kind').value, address: $('ny_addr').value.trim() || null, active: true }) }); yards(box, el); }
      catch (e) { $('ny_say').textContent = 'Could not add: ' + e.message; }
    };
  }

  // ---------------- hire record: who has it now, the paperwork, and everyone who had it before ----------------
  const fdt = (d) => (d ? new Date(String(d).length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const dur = (a, b) => { if (!a) return ''; const m = Math.round((new Date(b || today()) - new Date(a)) / (30.44 * 864e5)); return m < 1 ? 'under a month' : m < 24 ? m + ' month' + (m > 1 ? 's' : '') : (m / 12).toFixed(1).replace(/\.0$/, '') + ' years'; };
  async function hireRecord(u) {
    if (!u) return; document.querySelectorAll('.fr-hdw,.fr-hbg').forEach((x) => x.remove());
    const bg = document.createElement('div'); bg.className = 'fr-hbg'; bg.style.cssText = 'position:fixed;inset:0;background:rgba(8,41,86,.25);z-index:89';
    const dw = document.createElement('div'); dw.className = 'fr-hdw'; dw.style.cssText = 'position:fixed;top:0;right:0;bottom:0;width:min(760px,100vw);background:#fff;box-shadow:-8px 0 30px rgba(8,41,86,.2);z-index:90;overflow:auto;padding:18px 22px';
    document.body.append(bg, dw); const close = () => { bg.remove(); dw.remove(); }; bg.onclick = close;
    dw.innerHTML = '<div class="empty">Loading the hire record…</div>';
    const key = norm(u.unit), mine = (x) => norm(x) === key;
    const [CT, AG, BKa, MV] = await Promise.all([api('contracts?select=*&order=start_date.desc').catch(() => []), api('hire_agreements?select=id,ref,status,customer,contact_name,contact_phone,contact_email,start_date,initial_term_end,min_term_months,units,signed_at,started_at,ended_at,delivery_location,hire_type&order=created_at.desc').catch(() => []),
      api('hire_bookings?select=*&order=start_date.desc').catch(() => []), api('asset_moves?asset_id=eq.' + u.id + '&select=*&order=created_at.desc').catch(() => [])]);
    const DOCS = await api('hire_docs?select=id,kind,customer,unit,title,path,contract_id,start_date,term_months,weekly_rate,agreement_ref,valid_to,created_at&order=customer.asc').catch(() => []);
    const cons = CT.filter((c) => mine(c.unit)), cur = cons.find((c) => c.active), past = cons.filter((c) => !c.active);
    const ags = AG.filter((a) => (Array.isArray(a.units) ? a.units : []).some((x) => mine(typeof x === 'string' ? x : x.unit || x.reg || x.fleet || ''))), curAg = ags.find((a) => /signed|on hire|live|active/i.test(a.status || '') && !a.ended_at) || (cur ? ags.find((a) => a.ref === cur.external_ref) : null);
    const bks = BKa.filter((b) => mine(b.unit)), next = bks.filter((b) => b.status === 'Booked' && (!b.end_date || b.end_date >= today())).sort((a, b) => String(a.start_date).localeCompare(String(b.start_date)));
    const wk = (c) => (c && c.monthly_rate != null ? gbp(c.monthly_rate * 12 / 52) + ' a week · ' + gbp(c.monthly_rate) + ' a month' : '');
    const kv = (k, v) => (v ? `<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-bottom:1px solid #EEF2F6;font-size:13.5px"><span class="muted">${k}</span><b style="text-align:right">${v}</b></div>` : '');
    const agLink = (a) => `<a href="#/p-agreements?a=${a.id}">${esc(a.ref || 'Agreement')}</a>`;
    // one timeline, newest first: contracts, agreements, bookings, moves between yards
    const T = [];
    cons.forEach((c) => T.push({ d: c.start_date, end: c.end_date, t: 'hire', who: c.customer, what: (c.active ? 'On hire' : 'Hire') + (c.external_ref ? ' · contract ' + esc(c.external_ref) : '') + (c.source ? ' <span class="muted">(' + esc(String(c.source).toUpperCase()) + ')</span>' : ''), extra: wk(c), live: c.active }));
    ags.filter((a) => !cons.some((c) => c.external_ref && c.external_ref === a.ref)).forEach((a) => T.push({ d: a.started_at || a.start_date || a.signed_at, end: a.ended_at, t: 'agreement', who: a.customer, what: 'Hire agreement ' + agLink(a) + ' · ' + esc(a.status || ''), live: !a.ended_at && /signed|on hire|live|active/i.test(a.status || '') }));
    bks.forEach((b) => T.push({ d: b.start_date, end: b.end_date, t: 'booking', who: b.customer, what: 'Booking · ' + esc(b.status || ''), live: false }));
    MV.forEach((m) => { const a = X.tax && X.tax.loc(m.from_location_id), b = X.tax && X.tax.loc(m.to_location_id); T.push({ d: m.moved_on || m.created_at, t: 'move', who: '', what: 'Moved ' + esc(a ? a.short || a.name : '?') + ' → ' + esc(b ? b.short || b.name : '?') + (m.note ? ' · ' + esc(m.note) : '') }); });
    T.sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
    const hirers = [...new Set(cons.concat([]).map((c) => c.customer).filter(Boolean))];
    const COL = { hire: '#164698', agreement: '#0F766E', booking: '#7C3AED', move: '#94A3B8' };
    // documents: this unit's hire agreements, plus the current customer's master agreement, insurance and account forms
    const ckey = (c) => String(c || '').toLowerCase().replace(/\b(ltd|limited|uk|plc|group|holdings|services|the|&)\b|[^a-z0-9 ]/g, ' ').trim().split(/\s+/)[0] || '';
    const uDocs = DOCS.filter((d) => d.unit && mine(d.unit)).sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
    const custs = [...new Set([cur && cur.customer, ...uDocs.map((d) => d.customer)].filter(Boolean))];
    const cDocs = DOCS.filter((d) => d.kind !== 'agreement' && !uDocs.includes(d) && cur && ckey(d.customer) && ckey(d.customer) === ckey(cur.customer));
    const KN = { agreement: 'Hire agreement', master: 'Master agreement', insurance: 'Insurance', account: 'Account form' };
    const docRow = (d) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #EEF2F6;font-size:13px"><span><a href="#" data-doc="${d.id}">📄 ${esc(d.agreement_ref || d.title || 'Document')}</a>${cur && d.contract_id === cur.id ? ' <b style="color:#164698">current</b>' : ''} <span class="muted">· ${KN[d.kind] || d.kind}${d.customer ? ' · ' + esc(d.customer) : ''}</span></span><span class="small muted" style="white-space:nowrap">${d.start_date ? 'from ' + fdt(d.start_date) : ''}${d.weekly_rate ? ' · ' + gbp(d.weekly_rate) + '/wk' : ''}${d.valid_to ? ' · to ' + fdt(d.valid_to) : ''}</span></div>`;
    const docsHtml = `<h3 style="margin:18px 0 6px;display:flex;align-items:center;gap:10px">Documents <label class="small" style="font-weight:400;cursor:pointer;color:#164698">+ Add document<input type="file" id="hr_up" accept=".pdf,image/*" style="display:none"></label><select id="hr_uk" class="small" style="font-weight:400;width:auto;max-width:170px">${Object.entries(KN).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><span id="hr_um" class="small muted" style="font-weight:400"></span></h3>${uDocs.length || cDocs.length ? '' : '<div class="small muted">No documents yet.</div>'}${uDocs.map(docRow).join('')}${cDocs.length ? `<div class="small muted" style="margin:8px 0 2px">${esc(cur.customer)} – customer documents</div>` + cDocs.map(docRow).join('') : ''}`;
    dw.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:start;gap:10px"><div><div class="small muted">Hire record</div><h2 style="margin:2px 0;color:#082956">${esc(u.unit)}${u.reg && u.reg !== u.unit ? ' <span class="small muted">' + esc(u.reg) + '</span>' : ''}</h2>
        <div class="small">${esc([u.make, u.model].filter(Boolean).join(' '))}${cat(u.category_id).name ? ' · ' + esc(cat(u.category_id).name) : ''}${u.subgroup_id ? ' › ' + esc(sub(u.subgroup_id).name || '') : ''} · ${esc(locName(u) || 'location not set')}</div></div><button id="hr_x">Close</button></div>
      <div style="margin-top:14px;border:2px solid ${cur ? '#164698' : '#16A34A'};border-radius:10px;padding:12px 14px"><div style="font-weight:700;color:${cur ? '#164698' : '#16A34A'};margin-bottom:6px">${cur ? 'On hire now' : status(u) === 'Booked' ? 'Booked' : 'Not on hire'}</div>
        ${cur && noAg(u) ? '<div style="color:#B91C1C;font-weight:600;margin-bottom:6px">★ No hire agreement on file for this hire</div>' : ''}${cur ? kv('Customer', esc(cur.customer)) + kv('On hire since', fdt(cur.start_date) + ' <span class="muted">(' + dur(cur.start_date) + ')</span>') + kv('End date', cur.end_date ? fdt(cur.end_date) + (cur.end_date < today() ? ' <span style="color:#B91C1C">– passed</span>' : ' <span class="muted">(' + dur(today(), cur.end_date) + ' to go)</span>') : cur.rolling ? 'Rolling' + (cur.notice_days ? ' · ' + cur.notice_days + ' days’ notice' : '') : 'Not set')
          + kv('Rate', wk(cur)) + kv('Contract', esc(cur.external_ref || '') + (cur.source ? ' <span class="muted">from ' + esc(String(cur.source).toUpperCase()) + '</span>' : '')) + kv('Renewal', esc([cur.renewal_status, cur.renewal_notes].filter(Boolean).join(' – '))) + kv('Notes', esc(cur.notes || ''))
          + (curAg ? kv('Hire agreement', agLink(curAg) + ' · ' + esc(curAg.status || '') + (curAg.signed_at ? ' · signed ' + fdt(curAg.signed_at) : '')) + kv('Contact', esc([curAg.contact_name, curAg.contact_phone, curAg.contact_email].filter(Boolean).join(' · '))) + kv('Site', esc(curAg.delivery_location || '')) 
          : uDocs.find((d) => d.kind === 'agreement' && d.contract_id === cur.id) ? kv('Hire agreement', (() => { const d = uDocs.find((x) => x.kind === 'agreement' && x.contract_id === cur.id); return '<a href="#" data-doc="' + d.id + '">' + esc(d.agreement_ref || d.title || 'Open') + '</a>'; })())
          : kv('Hire agreement', '<span class="muted">none issued from the portal – this hire came from ' + esc(String(cur.source || 'MCS').toUpperCase()) + '</span>'))
          : `<div class="small muted">${status(u) === 'Removed' ? 'Removed from the fleet.' : 'Available' + (locName(u) ? ' at ' + esc(locName(u)) : '') + '.'}</div>`}
        ${next.length ? `<div style="margin-top:8px"><b class="small">Next booking${next.length > 1 ? 's' : ''}</b>${next.map((b) => `<div class="small">${fdt(b.start_date)}${b.end_date ? ' – ' + fdt(b.end_date) : ''} · <b>${esc(b.customer || '')}</b>${b.agreement_id ? ' · <a href="#/p-agreements?a=' + b.agreement_id + '">agreement</a>' : ''}</div>`).join('')}</div>` : ''}</div>
      ${docsHtml}
      <h3 style="margin:18px 0 6px">History</h3>
      <div class="small muted" style="margin-bottom:8px">${hirers.length ? 'Hired by ' + hirers.length + ' customer' + (hirers.length > 1 ? 's' : '') + ': ' + hirers.map(esc).join(', ') + '.' : 'No hires recorded yet.'} ${past.length ? '' : 'Earlier hires from before the portal are only in MCS – they show here once brought across.'}</div>
      ${T.length ? `<div style="border-left:3px solid #E3E7EE;margin-left:6px;padding-left:14px">${T.map((e) => `<div style="position:relative;margin-bottom:12px"><span style="position:absolute;left:-21px;top:4px;width:11px;height:11px;border-radius:50%;background:${e.live ? COL[e.t] : '#fff'};border:2px solid ${COL[e.t]}"></span>
        <div style="font-size:12.5px;color:#64748B">${fdt(e.d) || 'date not recorded'}${e.end || e.t === 'hire' || e.t === 'agreement' ? ' – ' + (e.end ? fdt(e.end) : e.live ? 'now' : '?') : ''}${e.t === 'hire' && e.d ? ' · ' + dur(e.d, e.end || (e.live ? null : e.end)) : ''}</div>
        <div style="font-size:14px">${e.who ? '<b>' + esc(e.who) + '</b> · ' : ''}${e.what}</div>${e.extra ? `<div class="small muted">${e.extra}</div>` : ''}</div>`).join('')}</div>` : '<div class="small muted">Nothing recorded yet.</div>'}`;
    $('hr_x').onclick = close;
    $('hr_up').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const kind = $('hr_uk').value, m = $('hr_um'); m.textContent = 'Uploading…';
      try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, safe = (x) => String(x || '').replace(/[^A-Za-z0-9._-]+/g, '_');
        const path = 'hiredocs/' + safe(cur ? cur.customer : 'No customer') + '/' + safe(u.unit) + '/' + Date.now() + '-' + safe(f.name);
        const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': f.type || 'application/pdf' }, body: f });
        if (!r.ok) throw new Error('upload failed (' + r.status + ')');
        await api('hire_docs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ kind, customer: cur ? cur.customer : null, unit: kind === 'agreement' || !cur ? u.unit : null, asset_id: u.id, contract_id: kind === 'agreement' && cur ? cur.id : null, title: f.name, path, size_kb: Math.round(f.size / 1024), start_date: kind === 'agreement' && cur ? cur.start_date : null }) });
        if (kind === 'agreement' && cur) AGD.push({ unit: u.unit, contract_id: cur.id, start_date: cur.start_date });
        hireRecord(u); } catch (er) { m.textContent = 'Could not upload: ' + er.message; } };
    dw.querySelectorAll('[data-doc]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const d = DOCS.find((x) => String(x.id) === a.dataset.doc); const w = window.open('', '_blank');
      try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const j = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: [d.path] }) }).then((r) => r.json());
        const url = j && j[0] && j[0].signedURL ? cfg.url + '/storage/v1' + j[0].signedURL : null; if (url && w) w.location = url; else if (w) w.close(); } catch (er) { if (w) w.close(); } }));
    dw.querySelectorAll('a[href^="#/"]').forEach((a) => a.addEventListener('click', close));
  }

  // ---------------- units ----------------
  function units(box, el) {
    const q = F.q.toLowerCase();
    const rows = UNITS.filter((u) => (F.removed ? u.active === false : u.active !== false) && (!F.div || division(u) === F.div) && (!F.cat || String(u.category_id) === F.cat) && (!F.sub || String(u.subgroup_id) === F.sub) && (!F.loc || (F.loc === 'none' ? !u.location_id : String(u.location_id) === F.loc)) && (!F.status || status(u) === F.status) && (!F.noag || noAg(u)) && (!F.ready || (forHire(u) && (F.ready === 'ok' ? ready(u).ok : !ready(u).ok)))
      && (!q || [u.unit, u.reg, u.make, u.model, locName(u), (con(u) || {}).customer, cat(u.category_id).name, sub(u.subgroup_id).name, sub(u.subgroup_id).code, u.serial_no, u.chassis_no, u.tank_serial].join(' ').toLowerCase().includes(q) || [u.serial_no, u.chassis_no, u.tank_serial].some((x) => x && norm(x).includes(norm(q)))));
    box.innerHTML = `<div class="form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:10px">
        <label>Division <select id="fr_d"><option value="">All</option>${DIVS.map((d) => `<option ${d === F.div ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label>Group <select id="fr_c"><option value="">All</option>${CATS.filter((c) => !F.div || (c.division || 'Other assets') === F.div).map((c) => `<option value="${c.id}" ${String(c.id) === F.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        ${F.cat && X.tax && X.tax.subsOf(+F.cat).length ? `<label>Subgroup <select id="fr_sg"><option value="">All</option>${X.tax.subsOf(+F.cat).map((x) => `<option value="${x.id}" ${String(x.id) === F.sub ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>` : ''}
        <label>Location <select id="fr_l"><option value="">All</option>${(X.tax ? X.tax.locs() : []).map((l) => `<option value="${l.id}" ${String(l.id) === F.loc ? 'selected' : ''}>${esc(l.short || l.name)}</option>`).join('')}</select></label>
        <label>Status <select id="fr_s"><option value="">All</option>${['Available', 'Booked', ...STATUS.slice(1)].map((s) => `<option ${s === F.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>Search <input id="fr_q" value="${esc(F.q)}" placeholder="Unit, reg, serial no., customer…"></label>
        <label class="small" style="align-self:center"><input type="checkbox" id="fr_r" ${F.removed ? 'checked' : ''}> Show removed units</label>
        <label class="small" style="align-self:center;color:#B91C1C"><input type="checkbox" id="fr_na" ${F.noag ? 'checked' : ''}> <span style="color:#DC2626">★</span> Missing agreement (${UNITS.filter(noAg).length})</label>
        <label>Ready to quote <select id="fr_rd"><option value="">All</option><option value="no" ${F.ready === 'no' ? 'selected' : ''}>Missing photo / spec / description</option><option value="ok" ${F.ready === 'ok' ? 'selected' : ''}>Complete</option></select></label>
        <button class="pri2" id="fr_add" style="margin-left:auto">+ Add unit</button></div><div id="fr_form"></div>
      ${(() => { const H = UNITS.filter((u) => u.active !== false && forHire(u)), R = H.map(ready), n = (k, v) => R.filter((r) => r[k] !== v).length;
        return `<div class="box2" style="padding:8px 12px;margin-bottom:10px;font-size:13px"><b>Ready to quote and put on a hire agreement:</b> <b style="color:${R.filter((r) => r.ok).length === H.length ? '#15803D' : '#DC2626'}">${R.filter((r) => r.ok).length} of ${H.length}</b> hire units have their own photo, spec and description.
          <span class="muted">Missing: photo ${n('photo', 'ok')} · spec ${n('spec', 'ok')} · description ${n('desc', 'ok')}.</span> <a href="#" id="fr_rdgo">Show the ones to do</a>
          <div class="small muted" style="margin-top:3px">${readyChips({ photo_url: 1, spec_sections: [{ items: [1] }], long_description: 1 }).replace(/title="[^"]*"/g, '')} = done · <span style="color:#D97706;font-weight:600">!</span> = only inspection photos, or only the general wording for that type · <span style="color:#DC2626;font-weight:600">✗</span> = missing. Click <b>Edit</b> on a unit to fill it in.</div></div>`; })()}
      ${yardChips()}
      <div id="fr_move"></div>
      <div class="small muted" style="margin-bottom:6px">${rows.length} units · tick units to move them to another yard</div>
      <table><thead><tr><th style="width:26px"><input type="checkbox" id="fr_all" title="Tick all shown"></th><th>Unit</th><th>Location</th><th>Division / group / subgroup</th><th>Serial numbers</th><th>Status</th><th>Customer</th><th class="n">On-hire £/wk</th><th class="n">Standard £/wk</th><th>Ready to quote</th><th></th></tr></thead><tbody>
      ${rows.map((u) => { const c = con(u), st = status(u);
        const ij = inspFor(u);
        return `<tr><td><input type="checkbox" data-mv="${u.id}" ${SEL.has(u.id) ? 'checked' : ''}></td><td><a href="#/p-asset?u=${u.id}" title="Open the unit's page"><b>${esc(u.unit)}</b></a>${u.reg && u.reg !== u.unit ? `<div class="small muted">${esc(u.reg)}</div>` : ''}${ij ? `<div class="small"><a href="#/p-stock" style="color:#15803D" title="Inspection on Stock & inspections">✓ Inspected ${new Date(ij.reviewed_at || ij.submitted_at).toLocaleDateString('en-GB')} · ${photoCount(ij)} photos</a></div>` : ''}${u.make || u.model ? `<div class="small muted">${esc([u.make, u.model, u.year].filter(Boolean).join(' '))}</div>` : ''}</td>
          <td>${locCell(u)}</td>
          <td><span class="small" style="color:${DCOL[division(u)]};font-weight:600">${esc(division(u))}</span><br>${esc(cat(u.category_id).name || '–')}${u.subgroup_id ? `<div class="small muted">› ${esc(sub(u.subgroup_id).name || '')}</div>` : (X.tax && X.tax.subsOf(u.category_id).length ? '<div class="small" style="color:#B45309">subgroup not set</div>' : '')}</td>
          <td class="small">${serials(u).map(([k, x]) => `<div><span class="muted">${k}</span> ${esc(x)}</div>`).join('') || '<span class="muted">none recorded</span>'}</td><td><a href="#" data-hist="${u.id}" title="Hire record – who has it, dates, history" style="text-decoration:none;color:${st === 'On hire' ? '#164698' : st === 'Available' ? '#16A34A' : st === 'Removed' ? '#94A3B8' : st === 'Booked' ? '#7C3AED' : '#B45309'};font-weight:600;${st === 'On hire' || st === 'Booked' ? 'border-bottom:1px dashed currentColor' : ''}">${esc(st)}</a>${noAg(u) ? STAR : ''}${u.removed_reason ? `<div class="small muted">${esc(u.removed_reason)} ${u.removed_at ? new Date(u.removed_at).toLocaleDateString('en-GB') : ''}</div>` : ''}</td>
          <td>${c ? `<a href="#" data-hist="${u.id}" style="color:inherit">${esc(c.customer)}</a>` : ''}</td><td class="n">${c ? gbp(c.monthly_rate * 12 / 52) : ''}</td><td class="n">${stdRate(u) != null ? gbp(stdRate(u)) : '<span class="muted">–</span>'}</td>
          <td>${forHire(u) ? readyChips(u) : '<span class="small muted">not for hire</span>'}</td><td><a href="#" data-ed="${u.id}">Edit</a></td></tr>`; }).join('') || '<tr><td colspan="11" class="muted">No units match.</td></tr>'}</tbody></table>`;
    box.querySelectorAll('[data-hist]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); hireRecord(UNITS.find((x) => String(x.id) === a.dataset.hist)); }));
    $('fr_d').onchange = (e) => { F.div = e.target.value; if (F.cat && cat(+F.cat).division !== F.div && F.div) F.cat = ''; units(box, el); };
    $('fr_c').onchange = (e) => { F.cat = e.target.value; F.sub = ''; units(box, el); };
    if ($('fr_sg')) $('fr_sg').onchange = (e) => { F.sub = e.target.value; units(box, el); };
    $('fr_l').onchange = (e) => { F.loc = e.target.value; units(box, el); };
    $('fr_s').onchange = (e) => { F.status = e.target.value; units(box, el); };
    $('fr_q').oninput = (e) => { F.q = e.target.value; const pos = e.target.selectionStart; units(box, el); const i = $('fr_q'); i.focus(); i.setSelectionRange(pos, pos); };
    $('fr_r').onchange = (e) => { F.removed = e.target.checked; units(box, el); };
    $('fr_na').onchange = (e) => { F.noag = e.target.checked; units(box, el); };
    $('fr_rd').onchange = (e) => { F.ready = e.target.value; units(box, el); };
    $('fr_rdgo').onclick = (e) => { e.preventDefault(); F.ready = 'no'; units(box, el); };
    $('fr_add').onclick = () => unitForm(null, box, el);
    box.querySelectorAll('[data-yf]').forEach((c) => (c.onclick = () => { F.loc = F.loc === c.dataset.yf ? '' : c.dataset.yf; units(box, el); }));
    const bar = () => moveBar(box, el, rows);
    box.querySelectorAll('[data-mv]').forEach((c) => (c.onchange = () => { c.checked ? SEL.add(+c.dataset.mv) : SEL.delete(+c.dataset.mv); bar(); }));
    $('fr_all').onchange = (e) => { rows.forEach((u) => (e.target.checked ? SEL.add(u.id) : SEL.delete(u.id))); box.querySelectorAll('[data-mv]').forEach((c) => (c.checked = e.target.checked)); bar(); };
    bar();
    box.querySelectorAll('[data-ed]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); unitForm(UNITS.find((u) => u.id === +a.dataset.ed), box, el); }));
  }

  function unitForm(u, box, el) {
    const v = u || { status: 'Available', category_id: F.cat ? +F.cat : (CATS[0] || {}).id, subgroup_id: F.sub ? +F.sub : null, location_id: ((X.tax.locs()[0]) || {}).id }, f = (k) => esc(v[k] ?? ''), removed = u && u.active === false;
    $('fr_form').innerHTML = `<div class="box2" style="padding:12px;margin-bottom:12px"><h3 style="margin-top:0">${u ? 'Edit ' + esc(u.unit) : 'Add a unit'}</h3>
      <div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
      <label>Unit / fleet no.<input id="fu_unit" value="${f('unit')}"></label><label>Registration<input id="fu_reg" value="${f('reg')}"></label>
      <label>Group › subgroup${X.tax.pickHtml('fu_cat', v.category_id, v.subgroup_id, { blank: false })}</label>
      <label>Status<select id="fu_status">${STATUS.map((s) => `<option ${s === v.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Make<input id="fu_make" value="${f('make')}"></label><label>Model<input id="fu_model" value="${f('model')}"></label>
      <label>Year<input id="fu_year" type="number" value="${f('year')}"></label><label>Capacity<input id="fu_capacity" value="${f('capacity')}" placeholder="e.g. 38,000 L, 5 compartments"></label>
      <label>Location (where it is kept)${X.tax.locHtml('fu_loc', v.location_id)}</label><label>Standard £/wk (blank = subgroup / group rate)<input id="fu_rate" type="number" step="0.01" value="${f('weekly_rate')}"></label>
      <label style="grid-column:span 2">Full description (shown on quotes and hire agreements)<input id="fu_description" value="${f('description')}" placeholder="e.g. 18t Whale gully tanker, 9,000 L sludge / 4,000 L water"></label>
      <label style="grid-column:span 2">Key specification<input id="fu_spec" value="${f('spec')}" placeholder="Compartments, volume, axles, pump, ADR…"></label>
      <label style="grid-column:1/-1">Long description – shown in full on hire agreements and quotes<textarea id="fu_long_description" rows="4" placeholder="e.g. 26T Kilowhale jetvac on a Volvo FE320 6x2 day cab. 4500L waste and 7250L clean water. Samson 1450cfm liquid ring and Orca 500R 220L/m at 138 bar…">${f('long_description')}</textarea><span class="small muted">Leave blank to use the category's long description.</span></label>
      <label>Condition<select id="fu_condition">${['', 'New', 'Excellent used', 'Good used', 'Fair used'].map((c) => `<option ${c === (v.condition || '') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label>Division<select id="fu_division"><option value="">From category${v.category_id ? ' (' + esc(cat(v.category_id).division || '') + ')' : ''}</option>${DIVS.map((d) => `<option ${d === v.division ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label>Chassis / VIN<input id="fu_chassis_no" value="${f('chassis_no')}"></label><label>Tank / barrel serial no.<input id="fu_tank_serial" value="${f('tank_serial')}"></label>
      <label>Other serial no. (pump, plant, equipment)<input id="fu_serial_no" value="${f('serial_no')}"></label>
      <label>Full replacement value £<input id="fu_replacement_value" type="number" step="1" value="${f('replacement_value')}"></label>
      <label style="grid-column:span 4">Internal notes<input id="fu_notes" value="${f('notes')}"></label>${sheetFields('fu', v, true)}${u && inspFor(u) ? `<div style="grid-column:1/-1"><b>Photos from the inspection</b> <span class="small muted">– click one to use it as the product photo on quotes and hire agreements</span><div id="fu_ip" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">Loading…</div></div>` : ''}</div>
      ${u && con(u) ? `<div class="small muted" style="margin-top:6px">On hire to ${esc(con(u).customer)} – status shows “On hire” while the contract is live.</div>` : ''}
      <div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="pri2" id="fu_save">Save</button><button id="fu_x">Cancel</button>
      ${u ? (removed ? '<button id="fu_restore">Put back on the fleet</button>' : `<span style="margin-left:auto" class="small">Remove from fleet: <select id="fu_why">${REMOVE.map((r) => `<option>${r}</option>`).join('')}</select> <input id="fu_when" type="date" value="${new Date().toISOString().slice(0, 10)}"> <button id="fu_rm" style="border-color:#DC2626;color:#B91C1C">Remove</button></span>`) : ''}
      <span id="fu_msg" class="small muted"></span></div></div>`;
    $('fu_x').onclick = () => ($('fr_form').innerHTML = '');
    const done = async () => { await load(); draw(el); };
    wirePhoto('fu', 'unit-' + norm((v && v.unit) || 'new'));
    if (u && inspFor(u) && $('fu_ip')) (async () => { const j = inspFor(u), cfg = window.SUPABASE_CONFIG, ss = await X.session();
      const items = [...(j.cutouts || []).map((c) => ({ path: c.path, label: 'Cut-out ' + c.n })), ...(j.photos || []).filter((p) => p && p.path).map((p) => ({ path: p.path, label: p.label || '' }))].slice(0, 14);
      const box = $('fu_ip'); box.innerHTML = '';
      for (const it of items) { try { const r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + it.path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } }); if (!r.ok) continue;
        const b = await r.blob(), url = URL.createObjectURL(b), f = document.createElement('figure'); f.style.cssText = 'margin:0;width:120px;cursor:pointer;text-align:center';
        f.innerHTML = `<img src="${url}" style="width:120px;height:84px;object-fit:cover;border-radius:6px;border:2px solid transparent"><figcaption class="small muted">${esc(it.label)}</figcaption>`;
        f.onclick = async () => { f.querySelector('img').style.borderColor = '#F15C16'; $('fu_pv').textContent = 'Copying…'; try { const file = new File([b], (it.path.split('/').pop() || 'photo.jpg'), { type: b.type || 'image/jpeg' }); const pu = await uploadPhoto(file, 'unit-' + norm(u.unit)); $('fu_photo_url').value = pu; $('fu_pv').innerHTML = `<img src="${pu}" style="max-width:160px;border-radius:6px"> <span class="small" style="color:#15803D">Set – press Save</span>`; } catch (e) { $('fu_pv').textContent = e.message; } };
        box.appendChild(f); } catch (e) {} }
      if (!box.children.length) box.textContent = 'No photos could be loaded.'; })();
    $('fu_save').onclick = async () => {
      const g = (k) => $('fu_' + k).value.trim(), body = { unit: g('unit'), reg: g('reg') || null, ...X.tax.parse($('fu_cat').value), location_id: $('fu_loc').value ? +$('fu_loc').value : null, status: g('status'), make: g('make') || null, model: g('model') || null, year: g('year') ? +g('year') : null,
        capacity: g('capacity') || null, weekly_rate: g('rate') === '' ? null : +g('rate'), notes: g('notes') || null, description: g('description') || null, spec: g('spec') || null, condition: g('condition') || null, chassis_no: g('chassis_no') || null, tank_serial: g('tank_serial') || null, serial_no: g('serial_no') || null, division: g('division') || null, replacement_value: g('replacement_value') === '' ? null : +g('replacement_value'), long_description: $('fu_long_description').value.trim() || null, spec_sections: (() => { const x = parseSpec($('fu_sheet').value); return x.length ? x : null; })(), photo_url: $('fu_photo_url').value || null, updated_at: new Date().toISOString() };
      if (!body.unit) { $('fu_msg').textContent = 'Give the unit a fleet number.'; return; }
      if (!body.category_id) { $('fu_msg').textContent = 'Choose a group.'; return; }
      if (!u && UNITS.some((x) => norm(x.unit) === norm(body.unit))) { $('fu_msg').textContent = body.unit + ' is already on the register.'; return; }
      const dup = [['chassis_no', 'chassis / VIN'], ['tank_serial', 'tank serial'], ['serial_no', 'serial no.']].map(([k, t]) => { const x = body[k] && UNITS.find((o) => o.id !== (u && u.id) && [o.chassis_no, o.tank_serial, o.serial_no].some((y) => y && norm(y) === norm(body[k]))); return x ? 'The ' + t + ' ' + body[k] + ' is already recorded on ' + x.unit : ''; }).filter(Boolean);
      if (dup.length && !confirm(dup.join('\n') + '\n\nSave anyway?')) return;
      if (body.location_id) { const l = X.tax.loc(body.location_id); body.location = l ? l.name : body.location; }
      try { await api(u ? 'assets?id=eq.' + u.id : 'assets', { method: u ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
        if (u && u.status !== body.status) await api('asset_events', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ asset_id: u.id, unit: body.unit, status: body.status, reason: 'Changed on the fleet register', by_user: await me() }) }).catch(() => {});   /* dated status history */
        if (u && (u.location_id || null) !== body.location_id) await api('asset_moves', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ asset_id: u.id, from_location_id: u.location_id || null, to_location_id: body.location_id, moved_by: await me() }) }).catch(() => {});
        await done(); }
      catch (e) { $('fu_msg').textContent = 'Could not save: ' + e.message; } };
    if ($('fu_rm')) $('fu_rm').onclick = async () => { if (con(u) && !confirm(u.unit + ' is on hire to ' + con(u).customer + '. Remove it from the fleet anyway?')) return;
      await api('assets?id=eq.' + u.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: false, removed_reason: $('fu_why').value, removed_at: $('fu_when').value || null, updated_at: new Date().toISOString() }) });
      // sold or scrapped: record it on the fixed asset register too
      const why = $('fu_why').value, when = $('fu_when').value || new Date().toISOString().slice(0, 10);
      if (X.dispose && X.fa && /Sold|Scrapped/.test(why)) { try { await X.fa.load(); const fa = X.fa.get().assets.find((a) => a.active && !a.disposed_date && norm(a.ref) === norm(u.fa_ref || u.unit));
        if (fa) { await done(); X.dispose.open(fa, done, { date: when, method: why === 'Sold' ? 'Sold' : 'Scrapped' }); return; } } catch (e) {} }
      await done(); };
    if ($('fu_restore')) $('fu_restore').onclick = async () => { await api('assets?id=eq.' + u.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: true, removed_reason: null, removed_at: null, updated_at: new Date().toISOString() }) }); await done(); };
    $('fu_unit').focus();
  }

  // ---------------- categories ----------------
  function cats(box, el) {
    const live = UNITS.filter((u) => u.active !== false), T = X.tax;
    const cnt = (us) => `<td class="n">${us.length || '<span class="muted">0</span>'}</td><td class="n">${us.filter((u) => status(u) === 'On hire').length || ''}</td><td class="n">${us.filter((u) => status(u) === 'Available').length || ''}</td>`;
    box.innerHTML = `<div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap"><button class="pri2" id="fc_add">+ Add group</button><span class="small muted" style="align-self:center">Division › group › subgroup, as in MCS. Empty groups and subgroups are kept ready for new kit. The standard rate is what quotes start from: a subgroup rate overrides its group's.</span></div><div id="fc_form"></div>
      <table><thead><tr><th>Group / subgroup</th><th>Code</th><th>Hire fleet</th><th class="n">Units</th><th class="n">On hire</th><th class="n">Available</th><th class="n">Standard £/wk</th><th class="n">Min term (months)</th><th></th></tr></thead><tbody>
      ${DIVS.map((d) => `<tr><td colspan="9" style="background:#F1F5F9;font-weight:700;color:${DCOL[d]}">${d} <span class="small muted" style="font-weight:400">· ${live.filter((u) => division(u) === d).length} units</span></td></tr>` + CATS.filter((c) => (c.division || 'Other assets') === d).map((c) => { const us = live.filter((u) => u.category_id === c.id), ss = T.subs().filter((s) => s.category_id === c.id), none = us.filter((u) => !u.subgroup_id);
        return `<tr${c.active === false ? ' class="muted"' : ''}><td><b>${esc(c.name)}</b>${c.active === false ? ' <span class="small">(hidden)</span>' : ''}</td><td class="small"><b>${esc(c.code || '')}</b></td><td>${c.for_hire === false ? '<span class="muted">No</span>' : 'Yes'}</td>${cnt(us)}
          <td class="n"><input type="number" step="1" data-rate="${c.id}" value="${c.default_weekly_rate ?? ''}" style="width:90px" placeholder="set"></td><td class="n">${c.min_term_months ?? ''}</td><td style="white-space:nowrap"><a href="#" data-ce="${c.id}">Edit</a> · <a href="#" data-addsub="${c.id}">+ subgroup</a></td></tr>` +
          ss.map((s) => { const su = us.filter((u) => u.subgroup_id === s.id);
            return `<tr${s.active === false ? ' class="muted"' : ''}><td style="padding-left:26px">› <input data-sg="${s.id}" data-k="name" value="${esc(s.name)}" style="width:260px"></td><td><input data-sg="${s.id}" data-k="code" value="${esc(s.code || '')}" style="width:110px"></td><td></td>${cnt(su)}
              <td class="n"><input type="number" step="1" data-sg="${s.id}" data-k="default_weekly_rate" value="${s.default_weekly_rate ?? ''}" style="width:90px" placeholder="group rate"></td><td></td><td>${su.length ? '' : `<a href="#" data-delsub="${s.id}" class="small" style="color:#B91C1C">delete</a>`}</td></tr>`; }).join('') +
          (ss.length && none.length ? `<tr><td style="padding-left:26px" class="small" colspan="9"><span style="color:#B45309">${none.length} unit${none.length > 1 ? 's' : ''} with no subgroup:</span> ${none.map((u) => esc(u.unit)).join(', ')}</td></tr>` : '') +
          `<tr id="as_${c.id}" style="display:none"><td style="padding-left:26px">› <input id="as_n_${c.id}" placeholder="New subgroup name" style="width:260px"></td><td><input id="as_c_${c.id}" placeholder="Code" style="width:110px"></td><td colspan="4"></td><td class="n"><input id="as_r_${c.id}" type="number" placeholder="£/wk" style="width:90px"></td><td colspan="2"><button class="mini pri2" data-savesub="${c.id}">Add</button></td></tr>`; }).join('')).join('')}</tbody></table><span id="fc_msg" class="small"></span>`;
    $('fc_add').onclick = () => catForm(null, el);
    const done = async () => { await load(); draw(el); };
    const err = (e) => { $('fc_msg').style.color = '#b3261e'; $('fc_msg').textContent = 'Could not save: ' + e.message; };
    box.querySelectorAll('[data-ce]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); catForm(CATS.find((c) => c.id === +a.dataset.ce), el); }));
    box.querySelectorAll('[data-rate]').forEach((i) => (i.onchange = async () => { await api('asset_categories?id=eq.' + i.dataset.rate, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ default_weekly_rate: i.value === '' ? null : +i.value, updated_at: new Date().toISOString() }) }); const c = CATS.find((x) => x.id === +i.dataset.rate); c.default_weekly_rate = i.value === '' ? null : +i.value; i.style.background = '#ECFDF3'; }));
    box.querySelectorAll('[data-sg]').forEach((i) => (i.onchange = async () => { const k = i.dataset.k, v = i.type === 'number' ? (i.value === '' ? null : +i.value) : i.value.trim() || null;
      if (k === 'name' && !v) { i.value = (T.sub(+i.dataset.sg) || {}).name || ''; return; }
      try { await api('asset_subgroups?id=eq.' + i.dataset.sg, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ [k]: k === 'code' && v ? v.toUpperCase() : v }) }); const s = T.sub(+i.dataset.sg); if (s) s[k] = v; i.style.background = '#ECFDF3'; } catch (e) { err(e); } }));
    box.querySelectorAll('[data-addsub]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); $('as_' + a.dataset.addsub).style.display = ''; $('as_n_' + a.dataset.addsub).focus(); }));
    box.querySelectorAll('[data-savesub]').forEach((b) => (b.onclick = async () => { const id = b.dataset.savesub, name = $('as_n_' + id).value.trim(); if (!name) return;
      try { await api('asset_subgroups', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ category_id: +id, name, code: $('as_c_' + id).value.trim().toUpperCase() || null, default_weekly_rate: $('as_r_' + id).value === '' ? null : +$('as_r_' + id).value, sort: 100 + T.subsOf(+id).length * 10 }) }); await done(); } catch (e) { err(e); } }));
    box.querySelectorAll('[data-delsub]').forEach((a) => (a.onclick = async (e) => { e.preventDefault(); const s = T.sub(+a.dataset.delsub); if (!confirm('Delete the subgroup ' + s.name + '?')) return;
      try { await api('asset_subgroups?id=eq.' + s.id, { method: 'DELETE' }); await done(); } catch (er) { err(er); } }));
  }
  // ---- product sheet: spec boxes written as "Title" lines followed by "- item" lines, plus a photo ----
  const specText = (S) => (S || []).map((x) => x.title + '\n' + (x.items || []).map((i) => '- ' + i).join('\n')).join('\n\n');
  const parseSpec = (t) => { const out = []; String(t || '').split('\n').forEach((l) => { const v = l.trim(); if (!v) return; const m = /^[-•*]\s*(.+)$/.exec(v);
    if (m) { if (!out.length) out.push({ title: 'Key specification', items: [] }); out[out.length - 1].items.push(m[1]); } else out.push({ title: v.replace(/:$/, ''), items: [] }); }); return out.filter((x) => x.items.length); };
  async function uploadPhoto(file, prefix) {
    const ss = await X.session(), cfg = window.SUPABASE_CONFIG, path = prefix + '-' + Date.now() + '.' + ((file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg');
    const r = await fetch(cfg.url + '/storage/v1/object/product/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true' }, body: file });
    if (!r.ok) throw new Error('Upload failed (' + r.status + ')'); return cfg.url + '/storage/v1/object/public/product/' + path;
  }
  const sheetFields = (pre, v, forUnit) => `<div style="grid-column:1/-1;border-top:1px solid #E3E7EE;margin-top:6px;padding-top:8px"><b>Product sheet</b> <span class="small muted">– shown on quotes, hire agreements and the customer's signing page${forUnit ? '. Leave blank to use the category\'s' : ''}</span></div>
      ${forUnit ? '' : `<label>Code (MCS asset type)<input id="${pre}_code" value="${esc(v.code || '')}" placeholder="e.g. CTR26"></label><label style="grid-column:span 2">Headline<input id="${pre}_headline" value="${esc(v.headline || '')}" placeholder="e.g. 26T jetvac combination unit"></label>`}
      <label style="grid-column:span ${forUnit ? 3 : 2}">Specification boxes<textarea id="${pre}_sheet" rows="7" placeholder="Tank\n- 4,500 L waste\n- 7,250 L clean water\nVacuum and jetting\n- Samson 1450 cfm liquid ring\n- Orca 500R 220 L/min at 138 bar">${esc(specText(v.spec_sections))}</textarea><span class="small muted">A line on its own is a box title; lines starting with - are the points in it.</span></label>
      <label>Photo<input type="file" id="${pre}_photo" accept="image/*"><span id="${pre}_pv" style="display:block;margin-top:4px">${v.photo_url ? `<img src="${esc(v.photo_url)}" style="max-width:160px;border-radius:6px">` : '<span class="small muted">none yet</span>'}</span><input type="hidden" id="${pre}_photo_url" value="${esc(v.photo_url || '')}"></label>`;
  const wirePhoto = (pre, prefix) => { const i = $(pre + '_photo'); if (!i) return; i.onchange = async () => { const f = i.files[0]; if (!f) return; $(pre + '_pv').textContent = 'Uploading…';
    try { const u = await uploadPhoto(f, prefix); $(pre + '_photo_url').value = u; $(pre + '_pv').innerHTML = `<img src="${u}" style="max-width:160px;border-radius:6px">`; } catch (e) { $(pre + '_pv').textContent = e.message; } }; };
  function catForm(c, el) {
    const v = c || {}, f = (k) => esc(v[k] ?? ''), used = c ? UNITS.filter((u) => u.category_id === c.id).length : 0;
    $('fc_form').innerHTML = `<div class="box2" style="padding:12px;margin-bottom:12px"><h3 style="margin-top:0">${c ? 'Edit ' + esc(c.name) : 'Add a group'}</h3><div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
      <label style="grid-column:span 2">Name<input id="fk_name" value="${f('name')}" placeholder="e.g. Waste – artic (aux engine)"></label><label>Sector<input id="fk_sector" value="${f('sector')}" placeholder="Petroleum, Waste…"></label>
      <label>Division<select id="fk_division">${DIVS.map((d) => `<option ${d === (v.division || 'Other assets') ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
      <label>Part of the hire fleet?<select id="fk_hire"><option value="1">Yes – counts in utilisation and quotes</option><option value="0" ${v.for_hire === false ? 'selected' : ''}>No – e.g. vans, workshop kit</option></select></label>
      <label>Standard £/wk<input id="fk_rate" type="number" step="0.01" value="${f('default_weekly_rate')}"></label><label>Min term (months)<input id="fk_min" type="number" value="${f('min_term_months')}"></label>
      <label style="grid-column:span 3">Spec (shown on quotes)<input id="fk_spec" value="${f('spec')}" placeholder="e.g. 38,000 L aluminium, 5 compartments, API couplings"></label>
      <label style="grid-column:1/-1">Long description – the standard wording for this type on hire agreements and quotes<textarea id="fk_long_description" rows="4">${f('long_description')}</textarea></label>${sheetFields('fk', v, false)}</div>
      <div style="margin-top:10px;display:flex;gap:8px;align-items:center"><button class="pri2" id="fk_save">Save</button><button id="fk_x">Cancel</button>
      ${c ? (used ? `<span class="small muted" style="margin-left:auto">${used} units use this group – move them first to delete it, or hide it:</span><button id="fk_hide">${c.active === false ? 'Show again' : 'Hide'}</button>` : '<button id="fk_del" style="margin-left:auto;border-color:#DC2626;color:#B91C1C">Delete group</button>') : ''}<span id="fk_msg" class="small muted"></span></div></div>`;
    const done = async () => { await load(); draw(el); };
    $('fk_x').onclick = () => ($('fc_form').innerHTML = '');
    wirePhoto('fk', 'cat-' + ((c && c.id) || 'new'));
    $('fk_save').onclick = async () => { const g = (k) => $('fk_' + k).value.trim(), body = { long_description: $('fk_long_description').value.trim() || null, code: g('code') || null, headline: g('headline') || null, spec_sections: parseSpec($('fk_sheet').value), photo_url: $('fk_photo_url').value || null, name: g('name'), sector: g('sector') || null, division: g('division'), for_hire: g('hire') === '1', default_weekly_rate: g('rate') === '' ? null : +g('rate'), min_term_months: g('min') ? +g('min') : null, spec: g('spec') || null, updated_at: new Date().toISOString() };
      if (!body.name) { $('fk_msg').textContent = 'Give it a name.'; return; }
      try { await api(c ? 'asset_categories?id=eq.' + c.id : 'asset_categories', { method: c ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); await done(); } catch (e) { $('fk_msg').textContent = 'Could not save: ' + e.message; } };
    if ($('fk_del')) $('fk_del').onclick = async () => { if (!confirm('Delete the group ' + c.name + '?')) return; await api('asset_categories?id=eq.' + c.id, { method: 'DELETE' }); await done(); };
    if ($('fk_hide')) $('fk_hide').onclick = async () => { await api('asset_categories?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: c.active === false }) }); await done(); };
  }
})();
