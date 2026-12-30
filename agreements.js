/* HIRE AGREEMENTS – raised from an accepted quote (or from scratch), booked against real units,
   branded agreement PDF, signed, then "Start hire" creates the live contracts and "End hire" closes them.
   Follows the MCS contract sections (equipment, hire period, rentals, charges, options, special terms) but with the
   full product description of every unit, both parties' signatures and a handover record. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const addMonths = (s, m) => { if (!s || !m) return null; const d = new Date(s); d.setMonth(d.getMonth() + +m); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); };
  const fd = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const YARD = 'Compton Tankers, Compton’s Yard, Grovebury Road, Leighton Buzzard, Bedfordshire LU7 4TS';
  const CHARGES = [['Missed collection / return', '£600'], ['External cleaning', 'Cost + 20%'], ['Internal cleaning', 'Cost + 20%'], ['Per tyre damaged or beyond allowed wear', '£450'],
    ['Call-out / breakdown (hirer fault)', 'Cost + 20%'], ['Late payment interest', '8% above Bank of England base rate'], ['Document / admin fee', '£0']];
  const OPTIONS = [['Maintenance package (details specified separately)', 'Included'], ['Telematics / tracker', 'Included'], ['Purchase option at end of initial term (separate agreement)', 'N/A']];
  const ST = { Draft: '#B45309', Sent: '#164698', Signed: '#7C3AED', 'On hire': '#16A34A', Ended: '#64748B', Cancelled: '#94A3B8' };
  let A = [], BK = [], CUR = null, EL = null, FILTER = 'open';
  const FR = () => X.fleetReg;
  // a signature pad: draw with finger or mouse → PNG data URL (trimmed, small)
  X.sigPad = (box) => {
    box.innerHTML = '<canvas width="560" height="160" style="width:100%;max-width:560px;height:140px;border:1px dashed #94A3B8;border-radius:6px;background:#fff;touch-action:none;display:block"></canvas><button type="button" class="mini" style="margin-top:4px">Clear</button>';
    const c = box.querySelector('canvas'), g = c.getContext('2d'); let down = false, drawn = false, last = null;
    g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0B2A66';
    const pt = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = (e) => { down = true; last = pt(e); c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => { if (!down) return; const p = pt(e); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); last = p; drawn = true; };
    c.onpointerup = c.onpointercancel = () => { down = false; };
    box.querySelector('button').onclick = () => { g.clearRect(0, 0, c.width, c.height); drawn = false; };
    return { drawn: () => drawn, get: () => { if (!drawn) return null; const d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const t = document.createElement('canvas'); t.width = x1 - x0 + 8; t.height = y1 - y0 + 8; t.getContext('2d').drawImage(c, x0 - 4, y0 - 4, t.width, t.height, 0, 0, t.width, t.height); return t.toDataURL('image/png'); } };
  };
  async function mySig() { try { const s = await X.session(); const r = await api('staff?select=name,position,signature,mobile,contact_email&user_id=eq.' + s.user.id); return r[0] || {}; } catch (e) { return {}; } }
  X.mySig = mySig;


  async function load() { if (FR()) await FR().load(); [A, BK] = await Promise.all([all('hire_agreements', 'id.desc'), api('hire_bookings?select=*&status=neq.Cancelled')]); }
  const depW = (a) => (a.deposit_weeks != null ? +a.deposit_weeks : (+a.deposit ? -1 : 0));   // -1 = an older agreement with a typed amount
  const weekly = (a) => (a.units || []).reduce((t, u) => t + (+u.weekly_rate || 0), 0);

  // the unit snapshot printed on the agreement (taken from the fleet register, editable on the agreement)
  function unitSnap(unit, rate) {
    const u = FR() && FR().units().find((x) => FR().norm(x.unit) === FR().norm(unit)); if (!u) return { unit, description: '', weekly_rate: rate ?? '' };
    const d = FR().fullDesc(u), c = FR().cat(u.category_id);
    return { unit: u.unit, reg: d.reg, category: c.name || '', code: c.code || '', description: d.title, spec: d.lines.join(' · '), year: u.year || '', condition: u.condition || '', chassis_no: u.chassis_no || '', tank_serial: u.tank_serial || '',
      replacement_value: u.replacement_value ?? '', weekly_rate: rate ?? FR().stdRate(u) ?? '', long_description: u.long_description || c.long_description || '', photo_url: u.photo_url || c.photo_url || '', guide_token: u.guide_token || null, spec_sections: (u.spec_sections && u.spec_sections.length ? u.spec_sections : c.spec_sections) || null };
  }

  // ---- create from an accepted quote: agreement + a booking for each unit ----
  async function fromQuote(q, start) {
    if (FR()) await FR().load();
    const hire = (q.lines || []).filter((l) => l.type === 'hire'), units = [];
    hire.forEach((l) => { const named = l.units || []; for (let i = 0; i < (+l.qty || 1); i++) units.push(named[i] ? unitSnap(named[i], +l.rate || '') : { unit: '', category: l.desc, description: l.desc, spec: l.notes || '', weekly_rate: +l.rate || '' }); });
    const ch = (q.lines || []).filter((l) => l.type === 'charge'), find = (w) => ch.filter((l) => (l.desc || '').toLowerCase().includes(w)).reduce((t, l) => t + (+l.qty || 1) * (+l.rate || 0), 0);
    const term = Math.max(0, ...hire.map((l) => +l.term || 0)) || null;
    const body = { quote_id: q.id, pipeline_id: q.pipeline_id, customer: q.customer, customer_address: q.customer_address || null, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone,
      start_date: start || today(), min_term_months: term, initial_term_end: addMonths(start || today(), term), delivery_location: q.site || null, collection_location: YARD, units, hire_type: 'Monthly PCM', payment_terms: 'End of month + 30 days', countries: 'United Kingdom', rolls: true,
      delivery_charge: find('deliver'), collection_charge: find('collect'), additional_charges: CHARGES.map(([item, charge]) => ({ item, charge })), options: OPTIONS.map(([item, charge]) => ({ item, charge })),
      special_terms: [], notes: 'From quote ' + q.ref + ' v' + q.version };
    const [a] = await api('hire_agreements', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
    await syncBookings(a); return a;
  }
  // keep one booking per named unit in step with the agreement
  async function syncBookings(a) {
    const mine = await api('hire_bookings?select=*&status=neq.Cancelled&agreement_id=eq.' + a.id);
    const named = (a.units || []).map((u) => (u.unit || '').trim()).filter(Boolean), st = a.status === 'On hire' ? 'On hire' : 'Booked';
    const dead = ['Ended', 'Cancelled'].includes(a.status);
    for (const b of mine) if (dead || !named.includes(b.unit)) await api('hire_bookings?id=eq.' + b.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(a.status === 'Ended' ? { end_date: b.end_date || today(), updated_at: new Date().toISOString() } : { status: 'Cancelled', updated_at: new Date().toISOString() }) });
    if (dead) return;
    for (const un of named) { const b = mine.find((x) => x.unit === un), body = { unit: un, customer: a.customer, start_date: a.start_date || today(), end_date: a.rolls === false ? a.initial_term_end : null, status: st, agreement_id: a.id, quote_id: a.quote_id, pipeline_id: a.pipeline_id, notes: a.ref, updated_at: new Date().toISOString() };
      await api(b ? 'hire_bookings?id=eq.' + b.id : 'hire_bookings', { method: b ? 'PATCH' : 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) }); }
  }
  X.agreements = { fromQuote };

  X.routes['p-agreements'] = async function (el) {
    EL = el; el.innerHTML = X.head('Hire agreements', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Hire agreements', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const prm = new URLSearchParams(location.hash.split('?')[1] || '');
    CUR = prm.get('a') ? JSON.parse(JSON.stringify(A.find((x) => x.id === +prm.get('a')) || null)) : null;
    CUR ? editor() : list();
  };
  // fill any blank unit details on an unsigned agreement from the fleet register as it is now (nothing typed on the agreement is overwritten)
  function topUp(a) {
    (a.units || []).forEach((u) => { if (!u.unit) return; const s = unitSnap(u.unit, u.weekly_rate === '' ? null : u.weekly_rate);
      if (s.photo_url && s.photo_url !== u.photo_url) u.photo_url = s.photo_url; if (s.guide_token) u.guide_token = s.guide_token;   // the picture belongs to the unit (its cut-out): always the latest until signed
      Object.keys(s).forEach((k) => { const v = u[k]; if ((v == null || v === '' || (Array.isArray(v) && !v.length)) && s[k] != null && s[k] !== '') u[k] = s[k]; }); });
  }

  function list() {
    const n = (s) => A.filter((a) => a.status === s), rows = A.filter((a) => FILTER === 'all' || (FILTER === 'open' ? !['Ended', 'Cancelled'].includes(a.status) : a.status === FILTER));
    EL.innerHTML = X.head('Hire agreements', 'Raised from accepted quotes. Book the units, send for signature, then start the hire – that creates the live contracts.') +
      X.tiles([{ l: 'Draft', v: n('Draft').length, s: 'to finish and send' }, { l: 'Awaiting signature', v: n('Sent').length, s: n('Sent').filter((a) => a.sent_at && (Date.now() - new Date(a.sent_at)) > 5 * 864e5).length + ' sent over 5 days ago' },
        { l: 'Signed – ready to go out', v: n('Signed').length, s: n('Signed').reduce((t, a) => t + (a.units || []).length, 0) + ' units' },
        { l: 'On hire', v: n('On hire').length, s: gbp(n('On hire').reduce((t, a) => t + weekly(a), 0) * 52 / 12) + '/month' }]) +
      `<div class="card"><div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><button class="pri2" id="ha_new">+ New hire agreement</button><span class="small muted">Usually you’ll raise these from an accepted quote.</span>
        <span style="margin-left:auto" class="small">Show <select id="ha_f">${[['open', 'Open'], ['Draft', 'Draft'], ['Sent', 'Awaiting signature'], ['Signed', 'Signed'], ['On hire', 'On hire'], ['Ended', 'Ended'], ['all', 'All']].map(([k, t]) => `<option value="${k}" ${k === FILTER ? 'selected' : ''}>${t}</option>`).join('')}</select></span></div>
      <table><thead><tr><th>Agreement</th><th>Customer</th><th>Units</th><th class="n">£/week</th><th class="n">£/month</th><th>Start</th><th>Initial term to</th><th>Status</th></tr></thead><tbody>
      ${rows.map((a) => `<tr style="cursor:pointer" data-open="${a.id}"><td><b>${esc(a.ref)}</b></td><td>${esc(a.customer)}</td><td class="small">${esc((a.units || []).map((u) => u.unit || 'TBC').join(', '))}</td><td class="n">${gbp(weekly(a))}</td><td class="n">${gbp(weekly(a) * 52 / 12)}</td>
        <td>${a.start_date ? new Date(a.start_date).toLocaleDateString('en-GB') : ''}</td><td>${a.initial_term_end ? new Date(a.initial_term_end).toLocaleDateString('en-GB') : ''}</td><td><b style="color:${ST[a.status]}">${esc(a.status)}</b></td></tr>`).join('') || '<tr><td colspan="8" class="muted">No hire agreements yet.</td></tr>'}</tbody></table></div>`;
    $('ha_f').onchange = (e) => { FILTER = e.target.value; list(); };
    $('ha_new').onclick = () => { CUR = { id: null, status: 'Draft', customer: '', units: [{ unit: '', weekly_rate: '' }], hire_type: 'Monthly PCM', start_date: today(), collection_location: YARD, payment_terms: 'End of month + 30 days', countries: 'United Kingdom',
      additional_charges: CHARGES.map(([item, charge]) => ({ item, charge })), options: OPTIONS.map(([item, charge]) => ({ item, charge })), special_terms: [], deposit: 0, delivery_charge: 0, collection_charge: 0 }; editor(); };
    EL.querySelectorAll('[data-open]').forEach((r) => (r.onclick = () => { const a = A.find((x) => x.id === +r.dataset.open); if (['Signed', 'On hire', 'Ended'].includes(a.status)) { location.hash = '#/p-contract?ref=' + encodeURIComponent(a.ref); return; } CUR = JSON.parse(JSON.stringify(a)); editor(); }));
  }

  function editor() {
    if (CUR && !CUR.signed_at && ['Draft', 'Sent', undefined, null].includes(CUR.status)) topUp(CUR);
    const a = CUR, locked = ['On hire', 'Ended', 'Cancelled'].includes(a.status), dis = locked ? 'disabled' : '';
    const inp = (k, t = 'text', ph = '') => `<input id="ag_${k}" type="${t}" value="${esc(a[k] ?? '')}" placeholder="${ph}" ${dis}>`;
    const units = FR() ? FR().units() : [];
    EL.innerHTML = X.head(a.ref ? 'Hire agreement ' + a.ref : 'New hire agreement', 'Status: <b style="color:' + ST[a.status] + '">' + esc(a.status) + '</b>' + (a.status === 'Sent' && a.sign_token ? (a.viewed_at ? ' · opened by the customer ' + new Date(a.viewed_at).toLocaleString('en-GB') : ' · e-signature link sent, not opened yet') : '') + (a.signed_at ? ' · signed by ' + esc(a.signed_name || '') + ' on ' + new Date(a.signed_at).toLocaleDateString('en-GB') : '') + (a.notes ? ' · ' + esc(a.notes) : '')) +
      `<div style="margin-bottom:10px"><button id="ag_back">← All hire agreements</button></div>
      <div class="grid2"><div class="card"><h3>1. Hirer</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label>Hirer (company)${inp('customer')}</label><label>Company no.${inp('company_no')}</label>
        <label style="grid-column:span 2">Registered / invoice address<textarea id="ag_customer_address" rows="3" ${dis}>${esc(a.customer_address || '')}</textarea></label>
        <label>Contact${inp('contact_name')}</label><label>Phone${inp('contact_phone')}</label><label>Contact email${inp('contact_email', 'email')}</label><label>Invoices to (email)${inp('invoice_email', 'email')}</label></div></div>
      <div class="card"><h3>2. Hire period</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label>Hire type<select id="ag_hire_type" ${dis}>${['Monthly PCM', 'Spot Hire', 'Weekly', 'Fixed term'].map((t) => `<option ${t === a.hire_type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>Start date${inp('start_date', 'date')}</label><label>Minimum term (months)${inp('min_term_months', 'number')}</label><label>Initial term ends<input id="ag_end" disabled value="${a.initial_term_end ? fd(a.initial_term_end) : '–'}"></label>
        <label>After the initial term<select id="ag_rolls" ${dis}><option value="1" ${a.rolls !== false ? 'selected' : ''}>Rolls on until notice is given</option><option value="0" ${a.rolls === false ? 'selected' : ''}>Ends – unit comes back</option></select></label>
        <label>Return notice<select id="ag_notice_term" ${dis}>${Object.entries(X.NOTICE || {}).map(([k, n]) => `<option value="${k}" ${k === (a.notice_term || (X.noticeFor ? X.noticeFor(a.hire_type) : '')) ? 'selected' : ''}>${esc(n.label)}</option>`).join('')}</select></label>
        <label style="grid-column:span 2">Delivery to${inp('delivery_location', 'text', 'Customer site, or collect from our yard')}</label><label style="grid-column:span 2">Collection / return location${inp('collection_location')}</label></div></div></div>
      <div class="card"><h3>3. Equipment</h3><div class="small muted" style="margin-bottom:6px">Pick each unit from the fleet register – its full description, serials and replacement value fill in from there (edit the unit in the Fleet register to change them for good). Each named unit is booked on the availability planner.</div>
        <datalist id="ag_ul">${units.map((u) => `<option value="${esc(u.unit)}">${esc(FR().cat(u.category_id).name || '')} – ${esc(FR().status(u))}</option>`).join('')}</datalist><div id="ag_units"></div>
        ${locked ? '' : '<button class="mini" id="ag_addu" style="margin-top:6px">+ Add a unit</button>'}</div>
      <div class="grid2"><div class="card"><h3>4. Rentals</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label>Deposit / security<select id="ag_deposit_weeks" ${dis}>${[[0, 'None'], [2, '2 weeks’ hire'], [4, '4 weeks’ hire']].concat(depW(a) === -1 ? [[-1, 'As typed – ' + gbp(a.deposit)]] : []).map(([w, l]) => `<option value="${w}" ${w === depW(a) ? 'selected' : ''}>${l}</option>`).join('')}</select><span id="ag_dep_amt" class="small" style="display:block;margin-top:3px"></span></label><label>Payment terms${inp('payment_terms')}</label><label>Delivery charge £${inp('delivery_charge', 'number')}</label><label>Collection charge £${inp('collection_charge', 'number')}</label></div><div id="ag_tot" style="margin-top:10px"></div></div>
      <div class="card"><h3>7. Special terms</h3><div class="form" style="display:grid;gap:8px"><label>Equipment may only be used in${inp('countries')}</label><div id="ag_special"></div>${locked ? '' : '<button class="mini" id="ag_adds">+ Add a special term</button>'}</div></div></div>
      <div class="grid2"><div class="card"><h3>5. Additional charges</h3><div id="ag_charges"></div>${locked ? '' : '<button class="mini" id="ag_addc">+ Add a charge</button>'}</div><div class="card"><h3>6. Maintenance and add-ons</h3><div id="ag_options"></div>${locked ? '' : '<button class="mini" id="ag_addo">+ Add an option</button>'}</div></div>
      <div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${locked ? '' : '<button class="pri2" id="ag_save">Save</button>'}

        <button id="ag_pdf">${a.signed_at ? 'Unsigned copy (PDF)' : 'Agreement PDF'}</button>
        ${a.id && ['Draft', 'Sent'].includes(a.status) ? '<button class="pri2" id="ag_esign">Send for e-signature</button><button id="ag_sign" style="border-color:#7C3AED;color:#6D28D9">Signed on paper</button>' : ''}
        ${a.signed_at && a.signature ? '<button class="pri2" id="ag_signed">Signed copy (PDF)</button>' : ''}
        ${a.id && a.ref && a.status !== 'Draft' && a.status !== 'Cancelled' ? `<a class="mini pri2" style="text-decoration:none" href="#/p-contract?ref=${encodeURIComponent(a.ref)}">Contract page ›</a>` : ''}
        ${a.id && +a.deposit > 0 && a.status !== 'Cancelled' ? '<button id="ag_depinv">Deposit invoice</button><span id="ag_depst" class="small muted"></span>' : ''}
        ${a.id && ['Signed', 'Sent', 'Draft'].includes(a.status) ? '<button id="ag_start" style="border-color:#16A34A;color:#15803D">Collected / delivered – start hire ›</button>' : ''}
        ${a.status === 'On hire' ? `<a class="mini" style="text-decoration:none;border-color:#DC2626;color:#B91C1C" href="#/p-contract?ref=${encodeURIComponent(a.ref)}">Off-hire – on the contract page ›</a>` : ''}
        ${a.id && ['Draft', 'Sent', 'Signed'].includes(a.status) ? '<button id="ag_cancel" style="margin-left:auto">Cancel agreement</button>' : ''}
        ${a.quote_id ? `<a class="small" href="#/p-quotes?q=${a.quote_id}">Open the quote</a>` : ''}<a class="small" href="#/p-availability">Availability planner</a><span id="ag_msg" class="small muted"></span></div>${a.id ? '<div class="card" id="ag_chk"></div>' : ''}`;
    if (a.id) checkins(a);
    drawUnits(locked); drawList('ag_charges', 'additional_charges', locked); drawList('ag_options', 'options', locked); drawList('ag_special', 'special_terms', locked); tot(); wire(locked);
  }
  // ---- 3-monthly customer inspections: the customer fills in a short check + photos from a link ----
  async function checkins(a) {
    const box = $('ag_chk'); if (!box) return; const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''), link = (c) => base + 'checkin/#' + c.token;
    const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : ''), today = new Date().toISOString().slice(0, 10);
    let C = []; try { C = await api('hire_checkins?select=*&agreement_id=eq.' + a.id + '&order=due_date.asc'); } catch (e) { box.innerHTML = '<div class="hint">Could not load the inspections: ' + esc(e.message) + '</div>'; return; }
    const pill = (c) => { const late = ['Due', 'Sent'].includes(c.status) && c.due_date < today, col = c.status === 'Reviewed' ? '#15803D' : c.status === 'Submitted' ? '#1D4ED8' : late ? '#B91C1C' : c.status === 'Sent' ? '#B45309' : '#475569';
      return `<span style="color:${col};font-weight:600">${late ? 'Overdue' : esc(c.status)}</span>`; };
    const flagged = (c) => Object.entries((c.data && c.data.answers) || {}).filter(([, v]) => v === 'attention').length;
    box.innerHTML = `<h3>3-monthly inspections</h3><div class="hint">${esc(a.customer || 'The customer')} completes a short check with photos from a link every 3 months (agreement: Maintenance and add-ons). The first is due 3 months after the hire starts; each one returned sets up the next. ${(a.units || []).filter((u) => u.guide_token).map((u) => `<a href="${base}maintenance/#${u.guide_token}" target="_blank">${esc(u.unit)} maintenance guide</a>`).join(' · ') || `<a href="${base}maintenance/" target="_blank">Maintenance guidelines</a>`}</div>
      ${C.length ? `<table style="margin-top:8px"><thead><tr><th>Due</th><th>Unit</th><th>Status</th><th>Returned</th><th></th></tr></thead><tbody>${C.map((c) => `<tr><td>${fd(c.due_date)}</td><td><b>${esc(c.unit)}</b></td><td>${pill(c)}${c.sent_at ? ' <span class="small muted">sent ' + fd(c.sent_at) + '</span>' : ''}</td><td class="small">${c.submitted_at ? fd(c.submitted_at) + ' by ' + esc(c.submitted_name || '') + (flagged(c) ? ' <b style="color:#B91C1C">· ' + flagged(c) + ' need attention</b>' : '') : ''}</td>
        <td style="white-space:nowrap">${['Due', 'Sent'].includes(c.status) ? `<button class="mini pri2" data-cs="${c.id}">✉ Send link</button> <button class="mini" data-cc="${c.id}">Copy link</button>` : `<button class="mini pri2" data-cv="${c.id}">View</button>`}</td></tr>`).join('')}</tbody></table>`
        : `<div class="small muted" style="margin-top:8px">${a.status === 'On hire' ? 'None yet.' : 'They are set up automatically when you press Start hire.'}</div>`}
      ${a.status === 'On hire' || C.length ? '<button class="mini" id="cki_add" style="margin-top:8px">+ Ask for one now</button>' : ''}<span id="cki_msg" class="small muted"></span>`;
    const byId = (id) => C.find((c) => c.id === +id), msg = (t) => { const m = $('cki_msg'); if (m) m.textContent = ' ' + t; };
    box.querySelectorAll('[data-cc]').forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(link(byId(b.dataset.cc))); msg('Link copied ✓'); } catch (e) { prompt('Copy this link:', link(byId(b.dataset.cc))); } }));
    box.querySelectorAll('[data-cs]').forEach((b) => (b.onclick = async () => { const c = byId(b.dataset.cs), to = a.contact_email || a.invoice_email || '', ME = await mySig().catch(() => ({}));
      const body = `Dear ${String(a.contact_name || '').split(' ')[0] || 'Sir / Madam'},\n\nYour 3-monthly inspection of ${c.unit} on hire from Compton Tankers (hire agreement ${a.ref}) is due${c.due_date ? ' on ' + fd(c.due_date) : ''}.\n\nPlease complete it on your phone using the link below – it takes about 10 minutes: a few photos of the equipment and some quick checks.\n\n${link(c)}\n\nPlease complete it within 7 days. Your maintenance guide for ${c.unit} – daily checks, due dates and a button to report a defect – is here: ${base}maintenance/${((a.units || []).find((u) => u.unit === c.unit) || {}).guide_token ? '#' + (a.units || []).find((u) => u.unit === c.unit).guide_token : ''}\n\nMany thanks,\n${ME.name || 'Compton Tankers'}${ME.position ? '\n' + ME.position : ''}\nCompton Tankers · 01525 371 707 (option 2)`;
      location.href = 'mailto:' + encodeURIComponent(to) + '?subject=' + encodeURIComponent(c.unit + ' – 3-monthly inspection due (' + a.ref + ')') + '&body=' + encodeURIComponent(body);
      await api('hire_checkins?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Sent', sent_at: new Date().toISOString(), sent_to: to || null, updated_at: new Date().toISOString() }) }).catch(() => {});
      setTimeout(() => checkins(a), 800); }));
    if ($('cki_add')) $('cki_add').onclick = async () => { const units = (a.units || []).map((u) => u.unit).filter(Boolean); if (!units.length) return; const FR = X.fleetReg;
      try { for (const u of units) { const fu = FR && FR.units().find((x) => FR.norm(x.unit) === FR.norm(u)); await api('hire_checkins', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ agreement_id: a.id, asset_id: fu ? fu.id : null, unit: u, customer: a.customer, due_date: today }) }); } checkins(a); } catch (e) { msg('Could not add: ' + e.message); } };
    box.querySelectorAll('[data-cv]').forEach((b) => (b.onclick = () => viewCheckin(a, byId(b.dataset.cv))));
  }
  async function viewCheckin(a, c) {
    const d = c.data || {}, P = [['fd', 'Front – driver side'], ['fp', 'Front – passenger side'], ['rd', 'Rear – driver side'], ['rp', 'Rear – passenger side'], ['ty', 'Tyres'], ['eq', 'Tank, pump and equipment'], ['hb', 'Hubometer'], ['dm', 'Damage / defect']];
    const Q = [['tyres', 'Tyres'], ['lights', 'Lights, reflectors and markers'], ['brakes', 'Brakes, air and electrical lines'], ['body', 'Bodywork and chassis'], ['tank', 'Tank, valves, hatches and seals'], ['hoses', 'Hoses and couplings'], ['pump', 'Pump / vacuum system'], ['clean', 'Cleanliness']];
    const paths = P.map(([k]) => (d.photos || {})[k]).filter(Boolean); let urls = {};
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths }) });
      (await r.json()).forEach((x) => { if (x.signedURL) urls[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) {}
    const lbl = { ok: '<span style="color:#15803D;font-weight:600">Good</span>', attention: '<span style="color:#B91C1C;font-weight:700">Needs attention</span>', na: '<span class="muted">N/A</span>' }, fd = (x) => (x ? new Date(x).toLocaleDateString('en-GB') : '–');
    const bg = document.createElement('div'); bg.className = 'dlg-bg';
    bg.innerHTML = `<div class="dlg" style="width:min(96vw,900px);max-height:92vh;overflow:auto"><h3>${esc(c.unit)} – 3-monthly inspection</h3><div class="small muted">${esc(a.customer || '')} · ${esc(a.ref || '')} · due ${fd(c.due_date)} · returned ${fd(c.submitted_at)} by <b>${esc(c.submitted_name || '')}</b>${c.submitted_position ? ' (' + esc(c.submitted_position) + ')' : ''}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;margin-top:10px">${P.filter(([k]) => (d.photos || {})[k]).map(([k, l]) => { const u = urls[d.photos[k]]; return `<a href="${esc(u || '#')}" target="_blank" style="text-decoration:none;color:inherit"><img src="${esc(u || '')}" alt="" style="width:100%;height:130px;object-fit:cover;border-radius:8px;background:#EEF0F3"><div class="small">${esc(l)}</div></a>`; }).join('')}</div>
      <table style="margin-top:10px"><tbody>${Q.map(([k, l]) => `<tr><td>${esc(l)}</td><td>${lbl[(d.answers || {})[k]] || '–'}${(d.notes || {})[k] ? '<div class="small">' + esc(d.notes[k]) + '</div>' : ''}</td></tr>`).join('')}
        <tr><td>Hubometer / odometer</td><td>${esc(d.hub || '–')}</td></tr><tr><td>Last safety inspection</td><td>${fd(d.last_inspection)}</td></tr><tr><td>Last pump / equipment service</td><td>${fd(d.last_service)}</td></tr><tr><td>Maintained by</td><td>${esc(d.maintainer || '–')}</td></tr><tr><td>Comments</td><td>${esc(d.comments || '–')}</td></tr></tbody></table>
      <label class="small" style="display:block;margin-top:10px">Our review notes<textarea id="cv_n" rows="2" style="width:100%">${esc(c.review_notes || '')}</textarea></label>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px"><button id="cv_x">Close</button>${c.status === 'Submitted' ? '<button class="pri2" id="cv_ok">Mark as reviewed</button>' : `<span class="small muted" style="align-self:center">Reviewed ${fd(c.reviewed_at)} by ${esc(c.reviewed_by || '')}</span><button id="cv_sv">Save notes</button>`}</div></div>`;
    document.body.appendChild(bg); bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
    bg.querySelector('#cv_x').onclick = () => bg.remove();
    const upd = async (extra) => { const ME = await mySig().catch(() => ({})); await api('hire_checkins?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(Object.assign({ review_notes: bg.querySelector('#cv_n').value.trim() || null, updated_at: new Date().toISOString() }, extra ? { status: 'Reviewed', reviewed_at: new Date().toISOString(), reviewed_by: ME.name || null } : {})) }); bg.remove(); checkins(a); };
    if (bg.querySelector('#cv_ok')) bg.querySelector('#cv_ok').onclick = () => upd(true).catch((e) => alert(e.message));
    if (bg.querySelector('#cv_sv')) bg.querySelector('#cv_sv').onclick = () => upd(false).catch((e) => alert(e.message));
  }
  function drawUnits(locked) {
    const a = CUR, dis = locked ? 'disabled' : '';
    $('ag_units').innerHTML = `<table><thead><tr><th style="width:120px">Fleet no.</th><th>Full description and key specification</th><th>Year / condition</th><th>Serials</th><th class="n"><span title="The amount the hirer must insure the equipment for – printed on the agreement">Insurance (replacement) value £</span></th><th class="n">£/week</th><th></th></tr></thead><tbody>
      ${(a.units || []).map((u, i) => { const clash = u.unit && X.availability && (() => { const fu = FR().units().find((x) => FR().norm(x.unit) === FR().norm(u.unit)); if (!fu) return 'Not on the fleet register';
          const s = X.availability.spans(fu).find((s) => !(s.b && s.b.agreement_id === a.id) && s.from <= (a.rolls === false && a.initial_term_end ? a.initial_term_end : '9999-12-31') && (s.to || '9999-12-31') >= (a.start_date || today()) && s.kind !== 'sale');
          return s ? (s.kind === 'shop' ? fu.status : 'Already ' + (s.kind === 'hire' ? 'on hire' : 'booked') + ' to ' + s.label + ' from ' + new Date(s.from).toLocaleDateString('en-GB')) : ''; })();
        return `<tr><td><input data-u="${i}" data-k="unit" list="ag_ul" value="${esc(u.unit || '')}" style="width:110px" ${dis}>${clash ? `<div class="small" style="color:#B91C1C">${esc(clash)}</div>` : ''}</td>
        <td><input data-u="${i}" data-k="description" value="${esc(u.description || '')}" placeholder="Full description" style="width:100%" ${dis}><input data-u="${i}" data-k="spec" value="${esc(u.spec || '')}" placeholder="Compartments, volume, axles, pump…" class="small" style="width:100%;margin-top:3px" ${dis}></td>
        <td><input data-u="${i}" data-k="year" value="${esc(u.year ?? '')}" placeholder="Year" style="width:60px" ${dis}> <input data-u="${i}" data-k="condition" value="${esc(u.condition || '')}" placeholder="Condition" style="width:100px" ${dis}></td>
        <td><input data-u="${i}" data-k="chassis_no" value="${esc(u.chassis_no || '')}" placeholder="Chassis / VIN" class="small" style="width:150px" ${dis}><br><input data-u="${i}" data-k="tank_serial" value="${esc(u.tank_serial || '')}" placeholder="Tank serial" class="small" style="width:150px;margin-top:3px" ${dis}></td>
        <td class="n"><input data-u="${i}" data-k="replacement_value" type="number" value="${esc(u.replacement_value ?? '')}" style="width:100px" ${dis}></td><td class="n"><input data-u="${i}" data-k="weekly_rate" type="number" step="0.01" value="${esc(u.weekly_rate ?? '')}" style="width:90px" ${dis}></td>
        <td>${locked ? '' : `<a href="#" data-rmu="${i}">✕</a>`}</td></tr>`; }).join('')}</tbody></table>`;
    $('ag_units').querySelectorAll('[data-u]').forEach((x) => (x.onchange = () => { const i = +x.dataset.u, k = x.dataset.k;
      if (k === 'unit') { const old = a.units[i], snap = unitSnap(x.value.trim(), old.weekly_rate || null);
        a.units[i] = snap.description ? Object.assign(snap, { weekly_rate: old.weekly_rate || snap.weekly_rate }) : Object.assign({}, old, { unit: x.value.trim() }); drawUnits(locked); }
      else a.units[i][k] = ['replacement_value', 'weekly_rate'].includes(k) ? (x.value === '' ? '' : +x.value) : x.value; tot(); }));
    if (X.compliance && X.compliance.expired) (a.units || []).forEach((u, i) => { if (!u.unit) return; X.compliance.expired(u.unit).then((L) => { const inp = $('ag_units') && $('ag_units').querySelector('[data-u="' + i + '"][data-k="unit"]');
      if (L.length && inp) inp.insertAdjacentHTML('afterend', '<div class="small" style="color:#B91C1C">⚠ Out of date: ' + L.map((c) => esc(c.kind)).join(', ') + '</div>'); }); });
    $('ag_units').querySelectorAll('[data-rmu]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); a.units.splice(+x.dataset.rmu, 1); drawUnits(locked); tot(); }));
  }
  function drawList(box, key, locked) {
    const L = CUR[key] = CUR[key] || [], dis = locked ? 'disabled' : '';
    $(box).innerHTML = L.length ? `<table><tbody>${L.map((r, i) => `<tr><td><input data-li="${i}" data-k="item" value="${esc(r.item || '')}" style="width:100%" ${dis}></td><td style="width:170px"><input data-li="${i}" data-k="charge" value="${esc(r.charge || '')}" placeholder="${key === 'special_terms' ? 'Detail' : 'Charge (ex VAT)'}" style="width:100%" ${dis}></td><td style="width:20px">${locked ? '' : `<a href="#" data-rml="${i}">✕</a>`}</td></tr>`).join('')}</tbody></table>` : '<div class="small muted">None.</div>';
    $(box).querySelectorAll('[data-li]').forEach((x) => (x.oninput = () => { L[+x.dataset.li][x.dataset.k] = x.value; }));
    $(box).querySelectorAll('[data-rml]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); L.splice(+x.dataset.rml, 1); drawList(box, key, locked); }));
  }
  function depShow() { const e = $('ag_dep_amt'), sel = $('ag_deposit_weeks'); if (!e || !sel) return; const w = +sel.value;
    if (w > 0) { CUR.deposit_weeks = w; CUR.deposit = Math.round(w * weekly(CUR) * 100) / 100; e.innerHTML = `<b>${gbp(CUR.deposit)}</b> <span class="muted">= ${w} × ${gbp(weekly(CUR))} a week</span>`; }
    else if (w === 0) { CUR.deposit_weeks = 0; CUR.deposit = 0; e.textContent = 'No deposit'; } }
  function tot() { depShow(); const w = weekly(CUR); if ($('ag_tot')) $('ag_tot').innerHTML = `<div style="display:flex;gap:24px;font-size:14px"><div><span class="small muted">Contract weekly rate</span><br><b>${gbp(w)}</b></div><div><span class="small muted">Contract monthly rate</span><br><b>${gbp(w * 52 / 12)}</b></div><div class="small muted" style="align-self:end">ex VAT · monthly = weekly × 52 ÷ 12</div></div>`; }
  function read() {
    const a = CUR, v = (k) => ($('ag_' + k) ? $('ag_' + k).value.trim() : undefined);
    ['customer', 'company_no', 'customer_address', 'contact_name', 'contact_phone', 'contact_email', 'invoice_email', 'hire_type', 'start_date', 'delivery_location', 'collection_location', 'payment_terms', 'countries'].forEach((k) => { if (v(k) !== undefined) a[k] = v(k) || null; });
    ['min_term_months', 'notice_days', 'delivery_charge', 'collection_charge'].forEach((k) => { if (v(k) !== undefined) a[k] = v(k) === '' ? null : +v(k); });
    if ($('ag_rolls')) a.rolls = $('ag_rolls').value === '1';
    if ($('ag_deposit_weeks')) { const w = +$('ag_deposit_weeks').value; if (w >= 0) { a.deposit_weeks = w; a.deposit = Math.round(w * weekly(a) * 100) / 100; } }
    if ($('ag_notice_term')) { a.notice_term = $('ag_notice_term').value || null; a.notice_days = a.notice_term && X.NOTICE[a.notice_term] ? X.NOTICE[a.notice_term].days || null : null; }
    a.initial_term_end = addMonths(a.start_date, a.min_term_months);
  }
  const msg = (t) => { const m = $('ag_msg'); if (m) m.textContent = t; };

  async function save(extra) {
    const a = CUR; if (!a.customer) { msg('Add the hirer first.'); return false; }
    if (!a.our_contact_name && !a.signed_at) { const ME = await mySig(); if (ME.name) { a.our_contact_name = ME.name; a.our_contact_phone = ME.mobile || null; a.our_contact_email = ME.contact_email || null; } }
    const body = Object.assign({ customer: a.customer, company_no: a.company_no, customer_address: a.customer_address, contact_name: a.contact_name, contact_email: a.contact_email, contact_phone: a.contact_phone, invoice_email: a.invoice_email,
      hire_type: a.hire_type, start_date: a.start_date, min_term_months: a.min_term_months, initial_term_end: a.initial_term_end, delivery_location: a.delivery_location, collection_location: a.collection_location, notice_days: a.notice_days, notice_term: a.notice_term || null,
      units: a.units, deposit: a.deposit || 0, deposit_weeks: a.deposit_weeks ?? null, delivery_charge: a.delivery_charge || 0, collection_charge: a.collection_charge || 0, payment_terms: a.payment_terms, additional_charges: a.additional_charges, options: a.options, special_terms: a.special_terms,
      countries: a.countries, our_contact_name: a.our_contact_name || null, our_contact_phone: a.our_contact_phone || null, our_contact_email: a.our_contact_email || null, status: a.status, quote_id: a.quote_id || null, pipeline_id: a.pipeline_id || null, rolls: a.rolls !== false, notes: a.notes || null }, extra || {});
    try { let id = a.id;
      if (id) await api('hire_agreements?id=eq.' + id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
      else { const [r] = await api('hire_agreements', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); id = r.id; }
      await load(); CUR = hydrate(A.find((x) => x.id === id)); await syncBookings(CUR); await load(); CUR = hydrate(A.find((x) => x.id === id)); editor(); return true;
    } catch (e) { msg('Could not save: ' + e.message); return false; }
  }
  const hydrate = (r) => JSON.parse(JSON.stringify(r));

  function wire(locked) {
    const a = CUR;
    $('ag_back').onclick = () => { if (location.hash.includes('?')) location.hash = '#/p-agreements'; else { CUR = null; list(); } };
    if ($('ag_hire_type') && $('ag_notice_term') && X.noticeFor) $('ag_hire_type').addEventListener('change', () => { $('ag_notice_term').value = X.noticeFor($('ag_hire_type').value); });
    ['ag_start_date', 'ag_min_term_months'].forEach((id) => { if ($(id)) $(id).onchange = () => { read(); $('ag_end').value = a.initial_term_end ? fd(a.initial_term_end) : '–'; drawUnits(locked); }; });
    if (!locked) {
      $('ag_addu').onclick = () => { a.units.push({ unit: '', weekly_rate: '' }); drawUnits(locked); };
      $('ag_addc').onclick = () => { a.additional_charges.push({ item: '', charge: '' }); drawList('ag_charges', 'additional_charges', locked); };
      $('ag_addo').onclick = () => { a.options.push({ item: '', charge: '' }); drawList('ag_options', 'options', locked); };
      $('ag_adds').onclick = () => { a.special_terms.push({ item: '', charge: '' }); drawList('ag_special', 'special_terms', locked); };
      $('ag_save').onclick = async () => { read(); if (await save()) msg('Saved – units booked on the availability planner.'); };
    }
    if ($('ag_deposit_weeks')) $('ag_deposit_weeks').onchange = () => depShow();

    $('ag_pdf').onclick = async () => {
      if (!locked && !a.signed_at) { read();
        // a PDF goes to the customer, so give it its signing link (like the quotes) and Compton's countersignature if one is saved
        const extra = {}; if (!CUR.sign_token) extra.sign_token = CUR.sign_token = crypto.randomUUID();
        if (!CUR.co_signed_at) { const ME = await mySig(); if (ME.signature) Object.assign(extra, { co_signed_name: ME.name || null, co_signed_position: ME.position || null, co_signature: ME.signature, co_signed_at: new Date().toISOString() }); }
        Object.assign(CUR, extra); if (!(await save(extra))) return; }
      pdf(CUR); };
    if ($('ag_signed')) $('ag_signed').onclick = () => pdf(CUR, true);
    if ($('ag_depinv')) {   // the deposit invoice goes through Xero (Invoices page); found again by its reference
      const dref = CUR.ref + ' deposit', show = (rows) => { const v = rows.filter((i) => !['VOIDED', 'DELETED'].includes(i.status));
        $('ag_depst').innerHTML = v.length ? v.map((i) => 'Invoice <b>' + esc(i.number || 'draft') + '</b> ' + X.gbp(i.total) + ' – ' + esc(i.status || '') + (i.online_url ? ' · <a href="' + esc(i.online_url) + '" target="_blank">online invoice</a>' : '')).join(' · ') : ''; if (v.length) $('ag_depinv').textContent = 'Another deposit invoice'; };
      api('invoices?select=number,total,status,online_url&reference=eq.' + encodeURIComponent(dref)).then(show).catch(() => {});
      $('ag_depinv').onclick = async () => { if (!X.invoices) { alert('The invoices module is still loading – try again in a moment.'); return; } const xs = await X.invoices.status(); const SET = X.invoices.settings() || {}, u = (CUR.units || []).map((x) => x.unit + (x.description ? ' (' + x.description + ')' : '')).join(', ');
        const dline = { desc: 'Deposit / security – ' + (+CUR.deposit_weeks > 0 ? CUR.deposit_weeks + ' weeks’ hire ' : '') + 'for ' + u + ' under hire agreement ' + CUR.ref + (CUR.start_date ? ', hire starting ' + new Date(CUR.start_date).toLocaleDateString('en-GB') : '') + '.', qty: 1, rate: +CUR.deposit, tax: 'NONE' };   // security deposit: no VAT
        if (!xs || !xs.connected) {   // Xero not linked yet: a pro forma deposit request to send with the agreement (the VAT invoice is raised in Xero when paid)
          const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal to open the deposit request.'); return; }
          const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''), d0 = new Date().toISOString().slice(0, 10), due = CUR.start_date && CUR.start_date > d0 ? CUR.start_date : new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
          w.document.write(X.invoiceDoc({ kind: 'proforma', number: CUR.ref + '-DEP', customer: CUR.customer, customer_address: CUR.customer_address, contact_email: CUR.invoice_email || CUR.contact_email, reference: CUR.ref, issue_date: d0, due_date: due, lines: [dline], vat_rate: 20 }, { base, print: true })); w.document.close(); return; }
        X.invoices.builder({ kind: 'deposit', title: 'Deposit invoice – ' + esc(CUR.ref), customer: CUR.customer, address: CUR.customer_address, email: CUR.invoice_email || CUR.contact_email, reference: dref, due_days: SET.deposit_due_days ?? 7, account_key: 'deposit_account',
          note: 'Deposit / security for hire agreement <b>' + esc(CUR.ref) + '</b>' + (+CUR.deposit_weeks > 0 ? ' – ' + CUR.deposit_weeks + ' weeks’ hire' : '') + '. Send it with the agreement; the hire starts once it is paid.',
          lines: [Object.assign({}, dline, { account: SET.deposit_account || '' })],
          after: async () => { show(await api('invoices?select=number,total,status,online_url&reference=eq.' + encodeURIComponent(dref)).catch(() => [])); } }); };
    }
    if ($('ag_esign')) $('ag_esign').onclick = async () => {
      read(); if (!(CUR.units || []).length) { msg('Add the equipment first.'); return; }
      // whoever sends it signs for Tanker Rent UK Ltd – with the signature they drew once (asked for here the first time)
      let ME = await mySig();
      if (!CUR.co_signed_at && (!ME.signature || !ME.position)) {
        $('ag_msg').innerHTML = `<div class="box2" style="padding:10px;margin-top:6px"><b>Sign for Compton Tankers</b> – you sign every agreement you send. Draw your signature once; it is kept for next time (change it on My dashboard).
          <label style="display:block;margin-top:6px">Your position<input id="cs_pos" value="${esc(ME.position || '')}" placeholder="e.g. Head of Industrial and Waste"></label><div id="cs_pad" style="margin-top:6px"></div>
          <button class="pri2" id="cs_go" style="margin-top:6px">Save my signature and send</button> <span id="cs_m" class="small"></span></div>`;
        const pad = X.sigPad($('cs_pad')); if (ME.signature) $('cs_pad').insertAdjacentHTML('afterbegin', '<div class="small muted">Your saved signature is kept unless you draw a new one.</div>');
        $('cs_go').onclick = async () => { const pos = $('cs_pos').value.trim(), sg = pad.get() || ME.signature; if (!pos || !sg) { $('cs_m').textContent = 'Add your position and draw your signature.'; return; }
          try { await api('rpc/set_my_signature', { method: 'POST', body: JSON.stringify({ p_signature: pad.get(), p_position: pos }) }); $('ag_esign').click(); } catch (e) { $('cs_m').textContent = 'Could not save: ' + e.message; } };
        return;
      }
      if (!CUR.sign_token) CUR.sign_token = crypto.randomUUID();
      const to = CUR.sent_to || CUR.contact_email || '';
      const co = CUR.co_signed_at ? {} : { co_signed_name: ME.name || null, co_signed_position: ME.position || null, co_signature: ME.signature || null, co_signed_at: new Date().toISOString() };
      Object.assign(CUR, co);
      if (!(await save(Object.assign({ sign_token: CUR.sign_token, status: 'Sent', sent_at: CUR.sent_at || new Date().toISOString(), sent_to: to || null, doc_style: CUR.doc_style || 'house' }, co)))) return;
      const link = signUrl(CUR), subj = 'Hire agreement ' + CUR.ref + ' – ' + CUR.customer + ' – please sign', body = `Hello${CUR.contact_name ? ' ' + CUR.contact_name.split(' ')[0] : ''},\n\nPlease find your hire agreement ${CUR.ref} for ${(CUR.units || []).map((u) => u.unit || u.description).join(', ')}. You can read it and sign it online here:\n\n${link}\n\nIt takes a couple of minutes on a phone or computer. Any questions, call us on 01525 371 707.\n\nKind regards,\nCompton Tankers`;
      $('ag_msg').innerHTML = `<div class="box2" style="padding:10px;margin-top:6px"><b>E-signature link for ${esc(CUR.customer)}</b> – send it to whoever signs for them. It works until they sign.
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input id="es_link" readonly value="${esc(link)}" style="flex:1;min-width:280px" onclick="this.select()"><button class="mini" id="es_copy">Copy link</button>
        <button class="mini" id="es_mailpdf" style="background:#F15C16;color:#fff;border-color:#F15C16">✉ Email with PDF attached</button><a class="mini" style="text-decoration:none" href="mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}">Email link only</a><a class="mini" style="text-decoration:none" target="_blank" href="${esc(link)}">Preview what they see</a></div></div>`;
      $('es_mailpdf').onclick = () => pdf(CUR, false, { to, subject: subj, body: body.replace('Please find your hire agreement', 'Please find attached your hire agreement') });
      $('es_copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('es_copy').textContent = 'Copied ✓'; } catch (e) { $('es_link').select(); } };
    };
    if ($('ag_sign')) $('ag_sign').onclick = () => {
      $('ag_msg').innerHTML = `<span class="form" style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:end"><label>Signed by<input id="sg_n" value="${esc(a.contact_name || '')}"></label><label>Position<input id="sg_p"></label><label>PO no.<input id="sg_po"></label><label>Date<input id="sg_d" type="date" value="${today()}"></label><button class="pri2" id="sg_go">Record signature</button></span>`;
      $('sg_go').onclick = async () => { read(); if (await save({ status: 'Signed', signed_name: $('sg_n').value.trim() || null, signed_position: $('sg_p').value.trim() || null, signed_po: $('sg_po').value.trim() || null, signed_at: new Date($('sg_d').value || today()).toISOString() })) msg('Signed – start the hire when the units go out.'); }; };
    if ($('ag_start')) $('ag_start').onclick = () => { read(); if (a.units.some((u) => !(u.unit || '').trim())) { msg('Every line needs a fleet number before the hire can start.'); return; } location.hash = '#/p-contract?ref=' + encodeURIComponent(a.ref) + '&handover=1'; };
    if ($('ag_endh')) $('ag_endh').onclick = async () => {
      const d = prompt('Off-hire date (units back)', today()); if (d === null) return; const off = d || today();
      try { await api('contracts?external_ref=eq.' + encodeURIComponent(a.ref) + '&active=is.true', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ active: false, end_date: off }) });
        for (const b of BK.filter((b) => b.agreement_id === a.id)) await api('hire_bookings?id=eq.' + b.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ end_date: new Date(new Date(off).getTime() - 864e5).toISOString().slice(0, 10), updated_at: new Date().toISOString() }) });
        await api('hire_agreements?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Ended', ended_at: new Date(off).toISOString() }) });
        if (X.compliance) for (const u of a.units || []) { const fu = FR() && FR().units().find((x) => FR().norm(x.unit) === FR().norm(u.unit)); if (fu && fu.id && fu.status === 'On hire') await X.compliance.setStatus(fu, 'Off-hired', 'Hire agreement ' + a.ref + ' ended – back from ' + a.customer, a.ref).catch(() => {}); }
        await load(); CUR = hydrate(A.find((x) => x.id === a.id)); editor(); $('ag_msg').innerHTML = 'Hire ended – contracts closed and the units are Off-hired. <a href="#/p-hirechecks">Do the off-hire checks</a>.';
      } catch (e) { msg('Could not end the hire: ' + e.message); } };
    if ($('ag_cancel')) $('ag_cancel').onclick = async () => { if (!confirm('Cancel this hire agreement and release its bookings?')) return; CUR.status = 'Cancelled'; await save({ status: 'Cancelled' }); };
  }

  // ---- the agreement document (agreement-doc.js) in a print window → save as PDF ----
  async function pdf(a, signedCopy, mail) {
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, ''), w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal to open the agreement.'); return; }
    if (!a.our_contact_name && !a.signed_at) { try { const ME = await mySig(); if (ME.name) { a.our_contact_name = ME.name; a.our_contact_phone = ME.mobile || null; a.our_contact_email = ME.contact_email || null; if (a.id) api('hire_agreements?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ our_contact_name: a.our_contact_name, our_contact_phone: a.our_contact_phone, our_contact_email: a.our_contact_email }) }).catch(() => {}); } } catch (e) {} }   // the sender is the customer's contact
    const doc = signedCopy && a.signed_snapshot ? Object.assign({}, a.signed_snapshot, { signature: a.signature, signed_at: a.signed_at, signed_name: a.signed_name, signed_position: a.signed_position, signed_po: a.signed_po, ref: a.ref, our_contact_name: a.our_contact_name, our_contact_phone: a.our_contact_phone, our_contact_email: a.our_contact_email, co_signed_name: a.co_signed_name, co_signed_position: a.co_signed_position, co_signed_at: a.co_signed_at, co_signature: a.co_signature }) : a;
    w.document.write(X.agreementDoc(doc, { base, style: a.doc_style || 'house', mail: mail || null })); w.document.close();
  }
  X.agreements.pdf = (a, signed) => pdf(a, signed);
  /* HAND OVER = start the hire. The kit going out (collected or delivered, date and time) is kept apart from the date billing
     starts – they can collect early and billing still starts on the agreed day. Creates the live contracts (billing from
     the billing date), puts the units On hire, marks the deal Won and the agreement On hire. */
  X.agreements.startHire = async function (a, o) {
    const billing = o.billing || a.start_date || today(), out = o.out || new Date().toISOString(), FRr = X.fleetReg;
    if (!FRr.units().length) await FRr.load();
    const named = (a.units || []).filter((u) => (u.unit || '').trim()); if (!named.length || named.length < (a.units || []).length) throw new Error('Every line needs a fleet number first.');
    const existing = await api('contracts?select=id,unit&external_ref=eq.' + encodeURIComponent(a.ref) + '&active=is.true').catch(() => []);
    const termEnd = a.min_term_months ? (() => { const d = new Date(billing + 'T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + +a.min_term_months); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); })() : a.initial_term_end;
    const ids = existing.map((c) => c.id);
    for (const u of named) { if (existing.some((c) => FRr.norm(c.unit) === FRr.norm(u.unit))) continue;
      const fu = FRr.units().find((x) => FRr.norm(x.unit) === FRr.norm(u.unit));
      const [c] = await api('contracts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ unit: u.unit, asset_type: u.category || (fu ? FRr.cat(fu.category_id).name : null), customer: a.customer,
        start_date: billing, end_date: a.rolls === false ? termEnd : null, rolling: a.rolls !== false, notice_days: a.notice_days || null, notice_term: a.notice_term || null, monthly_rate: Math.round((+u.weekly_rate || 0) * 52 / 12 * 100) / 100,
        source: 'hire agreement', external_ref: a.ref, billing: ['Weekly', 'Spot Hire'].includes(a.hire_type) ? 'Weekly' : 'Monthly', handed_over_at: out, handover_type: o.type || null,
        notes: (a.min_term_months ? 'Minimum term ' + a.min_term_months + ' months to ' + termEnd + '. ' : '') + 'Hire agreement ' + a.ref, active: true }) });
      ids.push(c.id);
      if (fu && fu.id && X.compliance && fu.status !== 'On hire') await X.compliance.setStatus(fu, 'On hire', (o.type || 'Out') + ' – hire agreement ' + a.ref + ' – ' + a.customer, a.ref).catch(() => {}); }
    if (a.pipeline_id) await api('pipeline?id=eq.' + a.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Won', probability: 100, contract_id: ids[0] || null, start_date: billing, next_action: null, next_action_date: null }) }).catch(() => {});
    await api('hire_bookings?agreement_id=eq.' + a.id + '&status=neq.Cancelled', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'On hire' }) }).catch(() => {});
    const ss = await X.session().catch(() => null), me = (X.me && X.me.name) || (ss && ss.user && ss.user.email) || null;
    await api('hire_agreements?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'On hire', start_date: billing, initial_term_end: termEnd || a.initial_term_end, started_at: new Date(billing + 'T00:00:00Z').toISOString(),
      handover_at: out, handover_type: o.type || null, handover_notes: o.notes || null, handover_by: me, notes: ((a.notes || '') + ' · contracts ' + ids.join(', ')).replace(/^ · /, '') }) });
    return ids;
  };
  const signUrl = (a) => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'sign/#' + a.sign_token;
})();
