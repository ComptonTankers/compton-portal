/* SHIPMENTS – the transport and export manager for sold units. One record per movement: who, where, how
   (RoRo / container / road / customer collects), the vessel and ports, every reference, the dates (receiving window,
   ETD / ETA and actuals), a progress tracker, the paperwork checklist with the files attached, and the costs. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc, gbp } = X;
  const $ = (id) => document.getElementById(id);

  const MODES = [['roro', 'RoRo – driven / towed on'], ['container', 'Container'], ['flatrack', 'Flat rack / break bulk'], ['road', 'Road delivery – no sea leg'], ['collect', 'Customer collects (ex works)']];
  const SEA = (m) => ['roro', 'container', 'flatrack'].includes(m);
  const ALLSTAGES = [['sold', 'Sold'], ['paid', 'Paid'], ['prep', 'Preparing'], ['booked', 'Booked'], ['collected', 'Collected'], ['port', 'At port'], ['shipped', 'Shipped'], ['arrived', 'Arrived'], ['delivered', 'Delivered']];
  const stagesFor = (m) => ALLSTAGES.filter(([k]) => (SEA(m) ? true : m === 'collect' ? ['sold', 'paid', 'prep', 'booked', 'collected'].includes(k) : !['port', 'shipped', 'arrived'].includes(k)))
    .map(([k, t]) => [k, m === 'collect' && k === 'collected' ? 'Collected by customer' : m === 'collect' && k === 'booked' ? 'Collection booked' : t]);
  const INCOTERMS = ['', 'EXW – ex works', 'FCA – free carrier', 'FOB – free on board', 'CFR – cost & freight', 'CIF – cost, insurance & freight', 'DAP – delivered at place', 'DDP – delivered duty paid'];
  // paperwork: [key, label, needed before this stage, which modes]
  const DOCS = [['invoice', 'Sales invoice', 'paid', 'all'], ['payment', 'Payment received (remittance)', 'collected', 'all'], ['v5c', 'V5C / registration document (or export V5C/4)', 'shipped', 'all'],
    ['certs', 'Tank / ADR certificates', 'collected', 'all'], ['handover', 'Handover photos & condition', 'collected', 'all'],
    ['booking', 'Shipping booking confirmation', 'port', 'sea'], ['mrn', 'Export declaration (MRN)', 'shipped', 'sea'], ['bl', 'Bill of lading', 'arrived', 'sea'],
    ['coo', 'Certificate of origin', 'arrived', 'sea'], ['insurance', 'Marine insurance certificate', 'shipped', 'sea'], ['pod', 'Proof of delivery (signed)', 'delivered', 'notcollect'], ['other', 'Other documents', '', 'all']];
  // which paperwork line a dropped file belongs to, from its name
  const GUESS = [['bl', /\bb\/?l\b|bill.?of.?lading|\bbol\b|lading/i], ['mrn', /\bmrn\b|export.?dec|\bead\b|customs|c88|\bsad\b/i], ['coo', /origin|\bcoo\b|\beur.?1\b/i], ['insurance', /insur/i], ['booking', /booking|confirmation|\bbkg\b/i],
    ['v5c', /v5c|logbook|log.?book|registration.?doc|v5c\/4/i], ['certs', /adr|tank.?test|certif|\bcert\b|calibrat|plating|vtg/i], ['pod', /\bpod\b|proof.?of.?del|delivery.?note|signed.?for/i], ['payment', /remit|payment|receipt|swift|transfer/i], ['invoice', /invoice|\binv\b/i], ['handover', /handover|photo|\.jpe?g$|\.png$|\.heic$/i]];
  const guess = (name, m) => { const ok = docsFor(m).map((d) => d[0]); const g = GUESS.find(([k, re]) => ok.includes(k) && re.test(name)); return g ? g[0] : 'other'; };
  const docsFor = (m) => DOCS.filter(([, , , w]) => w === 'all' || (w === 'sea' && SEA(m)) || (w === 'notcollect' && m !== 'collect'));
  const COSTS = ['Haulage to port', 'Port / terminal charges', 'Sea freight', 'Marine insurance', 'Customs / export clearance', 'Workshop prep', 'Delivery at destination', 'Other'];

  let SH = [], STK = [], QS = [], V = { view: 'board', show: 'open', q: '' }, OPEN = null, URLS = {};
  const today = () => new Date().toISOString().slice(0, 10);
  const fd = (d) => (d ? new Date(d + (d.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' }) : '');
  const days = (d) => (d ? Math.round((new Date(d + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5) : null);
  const idx = (s, k) => stagesFor(s.mode || 'roro').findIndex(([x]) => x === k);
  const at = (s, k) => idx(s, s.stage || 'sold') >= idx(s, k) && idx(s, k) >= 0;
  const stageName = (s) => (stagesFor(s.mode || 'roro').find(([k]) => k === s.stage) || [, 'Sold'])[1];
  // a shipment carries one or more units; each has its own transport job (haulier, ref, collection, container, status)
  const USTAT = [['waiting', 'Waiting'], ['booked', 'Transport booked'], ['collected', 'Collected'], ['port', 'At port'], ['shipped', 'Shipped'], ['delivered', 'Delivered']];
  const GONE = ['collected', 'port', 'shipped', 'delivered'];
  const unitsOf = (s) => (Array.isArray(s.units) ? s.units : []);
  const stk = (u) => (u && u.stock_id ? STK.find((x) => x.id === u.stock_id) : null);
  const uShort = (u) => { const k = stk(u); return u.unit_text || (k ? String(k.reg).split(/\s+[-–]\s+/)[0] : '') || 'Unit TBC'; };
  const uLong = (u) => { const k = stk(u); return u.unit_text || (k ? k.reg : '') || 'Unit to be confirmed'; };
  const unitName = (s) => { const U = unitsOf(s); return !U.length ? 'Units to be confirmed' : U.length === 1 ? uLong(U[0]) : U.length + ' units – ' + U.map(uShort).join(', '); };
  const goneN = (s) => unitsOf(s).filter((u) => GONE.includes(u.status)).length;
  const saleOf = (s) => { const v = unitsOf(s).map((u) => stk(u)).filter((k) => k && k.sale_price != null); return v.length ? v.reduce((a, k) => a + +k.sale_price, 0) : null; };
  const allPaid = (s) => { const K = unitsOf(s).map(stk).filter(Boolean); return K.length > 0 && K.every((k) => k.paid_at); };
  const me = async () => { try { const ss = await X.session(); return (ss.user && ss.user.email || '').split('@')[0]; } catch (e) { return ''; } };

  async function load() {
    [SH, STK, QS] = await Promise.all([api('shipments?select=*&order=created_at.desc'), api('stock?select=id,reg,status,buyer,sold_at,paid_at,sale_price,asking_price,location,location_id,quote_id,invoice_no&order=id.desc').catch(() => []),
      api("quotes?select=id,ref,version,status,division,customer,contact_name,contact_email,contact_phone,customer_address,site,lines,handover,quote_date&division=eq.sales&order=id.desc").catch(() => [])]);
    if (X.tax) await X.tax.load().catch(() => {});
  }

  // what needs a look: late, missing paperwork for the next step, window coming up and nothing booked
  function issues(s) {
    const out = [], st = s.stage || 'sold', m = s.mode || 'roro', done = (k) => s.docs && s.docs[k] && s.docs[k].done;
    if (s.closed) return out;
    if (SEA(m) && s.etd && days(s.etd) < 0 && !at(s, 'shipped')) out.push(['late', 'Should have sailed ' + fd(s.etd)]);
    if (SEA(m) && s.eta && days(s.eta) < 0 && !at(s, 'arrived')) out.push(['late', 'Due to arrive ' + fd(s.eta)]);
    if (s.receive_to && days(s.receive_to) < 0 && !at(s, m === 'collect' ? 'collected' : 'delivered')) out.push(['late', 'Receiving window closed ' + fd(s.receive_to)]);
    if (s.receive_from && days(s.receive_from) <= 14 && days(s.receive_from) >= 0 && !at(s, 'booked')) out.push(['warn', 'Window opens ' + fd(s.receive_from) + ' – not booked']);
    if (goneN(s) && !done('payment') && !allPaid(s)) out.push(['late', 'Left us without payment recorded']);
    const U = unitsOf(s); if (U.length > 1 && at(s, 'collected') && goneN(s) < U.length) out.push(['warn', (U.length - goneN(s)) + ' of ' + U.length + ' units not collected yet']);
    U.forEach((u) => { if (u.collect_date && days(u.collect_date) < 0 && !GONE.includes(u.status)) out.push(['late', uShort(u) + ': collection was due ' + fd(u.collect_date)]); });
    const st2 = stagesFor(m), nx = st2[idx(s, st) + 1];
    if (nx) { const need = docsFor(m).filter(([k, , before]) => idx(s, before) <= idx(s, nx[0]) && idx(s, before) >= 0 && !done(k)).map(([, l]) => l.split(' (')[0]);
      if (need.length) out.push(['warn', 'Before “' + nx[1] + '”: ' + need.join(', ')]); }
    return out;
  }
  const flag = (s) => { const i = issues(s); return i.some((x) => x[0] === 'late') ? 'late' : i.length ? 'warn' : ''; };

  const CSS = `.sh-board{display:flex;gap:10px;overflow-x:auto;padding-bottom:8px}.sh-col{min-width:210px;flex:1;background:#F1F5F9;border-radius:10px;padding:8px}.sh-col h4{margin:2px 4px 8px;font-size:12px;color:#082956;text-transform:uppercase;letter-spacing:.04em;display:flex;justify-content:space-between}
    .sh-card{background:#fff;border:1px solid #E3E7EE;border-left:4px solid #164698;border-radius:8px;padding:8px 10px;margin-bottom:8px;cursor:pointer;font-size:12.5px}.sh-card:hover{box-shadow:0 3px 12px rgba(8,41,86,.12)}.sh-card.late{border-left-color:#DC2626}.sh-card.warn{border-left-color:#F15C16}
    .sh-card .t{font-weight:700;color:#082956}.sh-card .m{color:#64748B;font-size:11.5px;margin-top:2px}.sh-card .f{margin-top:5px;font-size:11px;color:#B91C1C}
    .sh-prog{display:flex;gap:3px;margin:10px 0 4px}.sh-prog button{flex:1;border:0;border-radius:6px;padding:7px 2px;font-size:11px;font-weight:600;background:#E2E8F0;color:#475569;cursor:pointer;line-height:1.2}.sh-prog button.d{background:#164698;color:#fff}.sh-prog button.c{background:#F15C16;color:#fff}.sh-prog button small{display:block;font-weight:400;font-size:10px;opacity:.85}
    .sh-dw{position:fixed;top:0;right:0;bottom:0;width:min(1000px,100vw);background:#fff;box-shadow:-8px 0 30px rgba(8,41,86,.2);z-index:90;overflow:auto;padding:18px 22px}.sh-bg{position:fixed;inset:0;background:rgba(8,41,86,.25);z-index:89}
    .sh-sec{margin-top:16px}.sh-sec h4{margin:0 0 8px;color:#082956;border-bottom:2px solid #F15C16;display:inline-block}.sh-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 12px}.sh-g label{font-size:12px;color:#64748B;display:flex;flex-direction:column;gap:3px}.sh-g label.w2{grid-column:span 2}.sh-g label.w3{grid-column:1/-1}
    .sh-iss{margin:8px 0;padding:0;list-style:none}.sh-iss li{padding:5px 9px;border-radius:6px;margin-bottom:4px;font-size:12.5px}.sh-iss .late{background:#FEE2E2;color:#991B1B}.sh-iss .warn{background:#FFF1E6;color:#9A3412}
    .sh-doc td{padding:5px 6px;font-size:12.5px;border-bottom:1px solid #EEF2F6}.sh-doc .ok{color:#15803D;font-weight:700}.sh-mut{color:#94A3B8}
.sh-drop{border:2px dashed #CBD5E1;border-radius:10px;padding:14px;text-align:center;color:#64748B;font-size:12.5px;margin:4px 0 8px;transition:all .15s}.sh-drop.on{border-color:#F15C16;background:#FFF5EE;color:#9A3412}
    .sh-doc tr.on td{background:#FFF5EE}.sh-doc tr.on{outline:2px dashed #F15C16}
    .sh-units{width:100%;font-size:12px}.sh-units td,.sh-units th{padding:4px 4px}.sh-units input,.sh-units select{width:100%!important;min-width:0;padding:5px 6px;font-size:12px;box-sizing:border-box}.sh-units select[data-uk=status]{min-width:118px}.sh-g label.sh-ck,label.sh-ck{display:flex!important;flex-direction:row!important;justify-content:flex-start!important;align-items:center;gap:6px;color:#0B2A66;font-size:12.5px;width:auto}.sh-ck input{width:auto!important;margin:0}.sh-units input[type=date]{min-width:128px}
    @media(max-width:700px){.sh-g{grid-template-columns:1fr 1fr}}`;
  const style = () => { if (!$('sh-css')) { const c = document.createElement('style'); c.id = 'sh-css'; c.textContent = CSS; document.head.appendChild(c); } };

  X.routes['p-shipments'] = async function (el) {
    style(); el.innerHTML = X.head('Shipments', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Shipments', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    draw(el);
    const want = new URLSearchParams((location.hash.split('?')[1]) || '').get('id'); if (want && SH.find((s) => String(s.id) === want)) openShip(want, el);
  };

  function draw(el) {
    const live = SH.filter((s) => !s.closed), q = V.q.toLowerCase();
    const rows = SH.filter((s) => (V.show === 'all' || (V.show === 'open' ? !s.closed : s.closed)) && (!q || [s.ref, unitName(s), unitsOf(s).map((u) => [u.haulier, u.haulier_ref, u.container_no].join(' ')).join(' '), s.customer, s.vessel, s.booking_ref, s.bl_no, s.mrn, s.container_no, s.destination_country, s.arrival_port, s.departure_port, s.haulier].join(' ').toLowerCase().includes(q)));
    const wk = live.filter((s) => SEA(s.mode) && s.etd && days(s.etd) >= 0 && days(s.etd) <= 7 && !at(s, 'shipped')).length;
    const sea = live.filter((s) => at(s, 'shipped') && !at(s, 'arrived')).length;
    el.innerHTML = X.head('Shipments', 'Every sold unit on its way to the customer – export and UK. Vessel, ports, references, dates, paperwork and costs in one place.') +
      X.tiles([{ l: 'Live movements', v: live.length, s: live.filter((s) => !at(s, 'collected')).length + ' still with us' }, { l: 'Sailing in the next 7 days', v: wk, c: 'o' }, { l: 'At sea', v: sea },
        { l: 'Need attention', v: live.filter((s) => flag(s)).length, s: live.filter((s) => flag(s) === 'late').length + ' late', c: live.some((s) => flag(s) === 'late') ? 'r' : '' }]) +
      `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-bottom:10px">
        ${[['board', 'Board'], ['list', 'List']].map(([k, t]) => `<button class="${V.view === k ? 'pri2' : ''}" data-v="${k}">${t}</button>`).join('')}
        <label class="small">Show <select id="sh_show">${[['open', 'Live'], ['closed', 'Finished'], ['all', 'All']].map(([k, t]) => `<option value="${k}" ${V.show === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="small">Search <input id="sh_q" value="${esc(V.q)}" placeholder="Unit, customer, vessel, B/L, MRN…" style="width:240px"></label>
        <button class="pri2" id="sh_new" style="margin-left:auto">+ New shipment</button></div><div id="sh_newbox"></div><div id="sh_body"></div></div>`;
    el.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => { V.view = b.dataset.v; draw(el); }));
    $('sh_show').onchange = (e) => { V.show = e.target.value; draw(el); };
    $('sh_q').oninput = (e) => { V.q = e.target.value; clearTimeout(V.t); V.t = setTimeout(() => { draw(el); const i = $('sh_q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); };
    $('sh_new').onclick = () => newBox(el);
    const body = $('sh_body');
    if (!rows.length) { body.innerHTML = '<div class="empty">No shipments yet. “+ New shipment” starts one from a sold unit or an accepted sales quote.</div>'; return; }
    const card = (s) => { const i = issues(s); return `<div class="sh-card ${flag(s)}" data-open="${s.id}"><div class="t">${esc(s.ref)} · ${esc(unitName(s))}</div><div class="m">${esc(s.customer || 'Customer to be confirmed')}${s.destination_country ? ' · ' + esc(s.destination_country) : ''}${unitsOf(s).length > 1 ? ' · <b>' + goneN(s) + '/' + unitsOf(s).length + ' collected</b>' : ''}</div>
      <div class="m">${SEA(s.mode) ? (s.vessel ? '🚢 ' + esc(s.vessel) + ' · ' : '') + (s.etd ? 'ETD ' + fd(s.etd) : 'no ETD') + (s.eta ? ' · ETA ' + fd(s.eta) : '') : esc((MODES.find((x) => x[0] === s.mode) || [, ''])[1]) + ((unitsOf(s).map((u) => u.collect_date).filter(Boolean).sort()[0]) ? ' · ' + fd(unitsOf(s).map((u) => u.collect_date).filter(Boolean).sort()[0]) : '')}</div>${i.length ? `<div class="f">${esc(i[0][1])}${i.length > 1 ? ' +' + (i.length - 1) : ''}</div>` : ''}</div>`; };
    if (V.view === 'board') {
      body.innerHTML = `<div class="sh-board">${ALLSTAGES.map(([k, t]) => { const c = rows.filter((s) => (s.stage || 'sold') === k); return `<div class="sh-col"><h4>${t}<span>${c.length}</span></h4>${c.map(card).join('')}</div>`; }).join('')}</div>`;
    } else {
      body.innerHTML = `<table class="t"><thead><tr><th>Ref</th><th>Unit</th><th>Customer</th><th>Route</th><th>Vessel</th><th>Window</th><th>ETD</th><th>ETA</th><th>Stage</th><th></th></tr></thead><tbody>${rows.map((s) => `<tr class="r" data-open="${s.id}" style="cursor:pointer"><td><b>${esc(s.ref)}</b></td><td>${esc(unitName(s))}</td><td>${esc(s.customer || '')}</td>
        <td class="small">${esc([s.departure_port, s.arrival_port].filter(Boolean).join(' → ') || s.destination_country || '')}</td><td class="small">${esc(s.vessel || '')}</td><td class="small">${s.receive_from || s.receive_to ? fd(s.receive_from) + ' – ' + fd(s.receive_to) : ''}</td>
        <td>${s.atd ? '<b>' + fd(s.atd) + '</b>' : fd(s.etd)}</td><td>${s.ata ? '<b>' + fd(s.ata) + '</b>' : fd(s.eta)}</td><td>${esc(stageName(s))}</td><td class="small" style="color:${flag(s) === 'late' ? '#B91C1C' : '#9A3412'}">${esc((issues(s)[0] || [, ''])[1])}</td></tr>`).join('')}</tbody></table>`;
    }
    body.querySelectorAll('[data-open]').forEach((c) => (c.onclick = () => openShip(c.dataset.open, el)));
  }

  // ---- start a shipment from a sold / reserved unit, an accepted sales quote, or blank ----
  function newBox(el) {
    const box = $('sh_newbox'); if (box.innerHTML) { box.innerHTML = ''; return; }
    const used = new Set(SH.flatMap((x) => unitsOf(x).map((u) => u.stock_id)).filter(Boolean)), usedQ = new Set(SH.map((x) => x.quote_id).filter(Boolean));
    const st = STK.filter((k) => ['sold', 'reserved'].includes(k.status) && !used.has(k.id));
    const qs = QS.filter((q) => /accepted/i.test(q.status || '') && !usedQ.has(q.id));
    box.innerHTML = `<div class="box2" style="padding:12px;margin-bottom:12px"><b>Start a shipment</b>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin-top:8px">
      <label class="small">From an accepted sales quote (brings every unit on it)<select id="sn_q"><option value="">–</option>${qs.map((q) => `<option value="${q.id}">${esc(q.ref)} v${q.version || 1} – ${esc(q.customer || '')}</option>`).join('')}</select></label>
      <label class="small">How it goes<select id="sn_m">${MODES.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></label></div>
      <div class="small" style="margin-top:8px">and / or tick the sold or reserved units going together:</div>
      <div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin:4px 0;max-height:160px;overflow:auto">${st.map((k) => `<label class="small" style="display:flex;gap:5px;align-items:center"><input type="checkbox" data-pick="${k.id}">${esc(k.reg)}${k.buyer ? ' – ' + esc(k.buyer) : ''} <span class="muted">(${k.status})</span></label>`).join('') || '<span class="small muted">No sold or reserved units without a shipment.</span>'}</div>
      <div style="display:flex;gap:8px;margin-top:6px"><button class="pri2" id="sn_go">Create</button><button id="sn_blank" class="mini">Blank shipment</button></div>
      <div class="hint">The quote fills in the customer and contact; each unit gets its own transport line, collected from where it is now. Add more units later in the shipment.</div></div>`;
    const go = async (blank) => {
      let q = !blank && $('sn_q').value ? QS.find((x) => String(x.id) === $('sn_q').value) : null;
      const ids = blank ? [] : [...box.querySelectorAll('[data-pick]:checked')].map((c) => +c.dataset.pick);
      const qLines = q ? (q.lines || []).filter((l) => l.stock_id || /sale/i.test(l.type || '')) : [];
      qLines.forEach((l) => { if (l.stock_id && !ids.includes(l.stock_id)) ids.push(l.stock_id); });
      const units = ids.map((id) => unitFor(STK.find((x) => x.id === id), null));
      qLines.filter((l) => !l.stock_id && l.desc).forEach((l) => { for (let n = 0; n < Math.max(1, +l.qty || 1); n++) units.push(unitFor(null, String(l.desc).split('\n')[0])); });
      const ks = units.map(stk).filter(Boolean);
      if (!q && ks.length) { const kq = ks.find((k) => k.quote_id); q = (kq && QS.find((x) => x.id === kq.quote_id)) || null; }
      const cust = (q && q.customer) || (ks.find((k) => k.buyer) || {}).buyer || null; const who = await me(), first = ks[0], paid = ks.length && ks.every((k) => k.paid_at);
      const body = { units, stock_id: first ? first.id : null, quote_id: q ? q.id : null, mode: $('sn_m').value, customer: cust,
        contact_name: q && q.contact_name || null, contact_email: q && q.contact_email || null, contact_phone: q && q.contact_phone || null, delivery_address: q && (q.site || q.customer_address) || null,
        stage: paid ? 'paid' : 'sold', steps: { sold: { date: (first && first.sold_at) || today(), by: who } }, created_by: who, history: [{ at: new Date().toISOString(), by: who, what: 'Shipment started' + (units.length ? ' with ' + units.length + ' unit' + (units.length > 1 ? 's' : '') : '') }] };
      if (paid) body.steps.paid = { date: ks.map((k) => k.paid_at).sort().pop(), by: 'invoice' };
      try { const res = await api('shipments', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); const n = Array.isArray(res) ? res[0] : res; SH.unshift(n); draw(el); openShip(n.id, el); }
      catch (e) { alertBox('Could not create: ' + e.message); }
    };
    $('sn_go').onclick = () => go(false); $('sn_blank').onclick = () => go(true);
  }
  function unitFor(k, text) {
    const loc = k && k.location_id && X.tax ? X.tax.locs().find((l) => l.id === k.location_id) : null;
    return { stock_id: k ? k.id : null, unit_text: k ? null : text || null, collect_location_id: loc ? loc.id : null, collect_text: loc ? loc.name + (loc.address ? ', ' + loc.address : '') : (k && k.location) || null, haulier: null, haulier_ref: null, collect_date: null, container_no: null, status: 'waiting' };
  }
  const alertBox = (t) => { const b = $('sh_newbox'); if (b) b.insertAdjacentHTML('afterbegin', `<div class="hint" style="color:#B91C1C">${esc(t)}</div>`); };

  // ---- the shipment drawer ----
  async function sign(paths) {
    const need = [...new Set(paths.filter((p) => p && !URLS[p]))]; if (!need.length) return;
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session();
      const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths: need }) });
      const j = await r.json(); (Array.isArray(j) ? j : []).forEach((x) => { if (x.signedURL) URLS[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) { /* links unavailable */ }
  }
  async function upload(file, s, key) {
    const cfg = window.SUPABASE_CONFIG, ss = await X.session();
    const path = 'shipments/' + s.id + '/' + key + '-' + Date.now() + '-' + String(file.name || 'file').replace(/[^\w.\-]+/g, '_').slice(-60);
    const r = await fetch(cfg.url + '/storage/v1/object/inspections/' + path, { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': file.type || 'application/octet-stream' }, body: file });
    if (!r.ok) throw new Error('upload failed (' + r.status + ')'); return path;
  }

  // ---- haulier jobs: one per unit, each with its own link ----
  const jobOf = (u, JB) => (u.job_id ? JB.find((j) => j.id === u.job_id && j.status !== 'cancelled') : null);
  const jobLink = (j) => new URL('job/', location.href.split('#')[0]).href + '#' + j.token;
  const JST = { issued: ['Sent – not opened', '#64748B'], viewed: ['Opened by haulier', '#164698'], collected: ['Collected', '#B45309'], delivered: ['Delivered', '#15803D'], cancelled: ['Cancelled', '#94A3B8'] };
  const ftm = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
  function jobCell(u, JB) {
    const j = jobOf(u, JB); if (!j) return '';
    const [t, c] = JST[j.status] || [j.status, '#64748B'];
    return `<span class="pill" style="background:${c};color:#fff;border-radius:20px;padding:2px 8px;font-size:11px;font-weight:600">${t}</span><div class="small muted">${esc(j.ref || '')}${j.collected_at ? ' · ' + ftm(j.collected_at) : ''}</div><button class="mini" data-jcopy="${j.id}" style="margin-top:3px">Copy link</button>`;
  }
  function jobCard(j) {
    const [t, c] = JST[j.status] || [j.status, '#64748B'], I = j.info || {};
    const ph = (st, h) => { const P = (st && st.photos) || []; return P.length ? `<div class="small" style="margin-top:6px"><b>${h}</b> · ${ftm(st.at)} · ${esc(st.name || '')}${st.vehicle ? ' · ' + esc(st.vehicle) : ''}${st.receiver ? ' · received by ' + esc(st.receiver) : ''}${st.lat ? ` · <a href="https://www.google.com/maps?q=${st.lat},${st.lng}" target="_blank" rel="noopener">where</a>` : ''}${st.notes ? '<br>Notes: ' + esc(st.notes) : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">${P.map((p) => `<a href="${esc(URLS[p.path] || '#')}" target="_blank" rel="noopener" title="${esc(p.label || '')}"><img src="${esc(URLS[p.path] || '')}" alt="" style="width:92px;height:69px;object-fit:cover;border-radius:6px;border:1px solid #E3E7EE"></a>`).join('')}</div>` : ''; };
    return `<div style="border:1px solid #E3E7EE;border-left:4px solid ${c};border-radius:8px;padding:9px 11px;margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><div><b>${esc(j.ref || '')}</b> · ${esc((I.unit || {}).fleet || '')} · ${esc(j.haulier || '')}${j.haulier_ref ? ' (' + esc(j.haulier_ref) + ')' : ''}<div class="small muted">${esc((I.collect || {}).name || '')} → ${esc((I.deliver || {}).name || '')}</div></div>
      <div style="text-align:right"><span style="background:${c};color:#fff;border-radius:20px;padding:2px 9px;font-size:11px;font-weight:600">${t}</span><div class="small muted">${j.viewed_at ? 'opened ' + ftm(j.viewed_at) : 'not opened yet'}</div></div></div>
      ${ph(j.collect, 'Collected')}${ph(j.deliver, 'Delivered')}
      ${(j.events || []).filter((e) => /problem/i.test(e.what)).map((e) => `<div class="small" style="color:#B91C1C;margin-top:4px">⚠ ${ftm(e.at)} ${esc(e.what)}</div>`).join('')}
      ${j.status !== 'cancelled' && !j.delivered_at ? `<div style="display:flex;gap:6px;margin-top:6px"><button class="mini" data-jcopy="${j.id}">Copy link</button><a class="mini" href="${esc(jobLink(j))}" target="_blank" rel="noopener" style="border:1px solid #CBD5E1;border-radius:6px;padding:3px 8px;font-size:11.5px;text-decoration:none">Open as haulier</a>${j.collected_at ? '' : `<button class="mini" data-jcancel="${j.id}" style="color:#B91C1C">Cancel link</button>`}</div>` : ''}</div>`;
  }
  async function issueBox(s, el, JB, only) {
    const box = $('sd_jobbox'); const U = unitsOf(s), m = s.mode || 'roro';
    const pend = U.map((u, i) => [u, i]).filter(([u, i]) => !jobOf(u, JB) && (only == null || i === only));
    const files = Object.entries(s.docs || {}).flatMap(([k, d]) => (d.files || []).map((f) => ({ k, name: f.name, path: f.path, label: (DOCS.find((x) => x[0] === k) || [, k])[1] })));
    const DEF = ['booking', 'certs', 'mrn', 'bl', 'handover'], who = await me();
    const portName = s.departure_port ? s.departure_port + (/port|dock|terminal/i.test(s.departure_port) ? '' : ' port') : '';
    const hau = (pend[0] && pend[0][0].haulier) || '';
    box.innerHTML = `<div class="box2" style="padding:12px;margin-top:12px;border:2px solid #F15C16;border-radius:10px"><b>Issue haulier jobs</b><div class="small muted">Each unit gets its own job and link. The haulier sees the unit, where to collect it, where to take it, the documents you tick, and takes photos at both ends. Prices and the customer’s details are never shown.</div>
      <div class="sh-g" style="margin-top:8px">
        <label class="w3">Units<span style="display:flex;flex-wrap:wrap;gap:4px 14px;color:#0B2A66">${pend.map(([u, i]) => `<label class="sh-ck"><input type="checkbox" data-ji="${i}" checked> ${esc(uShort(u))} <span class="muted">from ${esc(((u.collect_text || '').split(',')[0]) || '?')}${u.collect_date ? ' · ' + fd(u.collect_date) : ''}</span></label>`).join('') || '<span class="muted">Every unit already has a job.</span>'}</span></label>
        <label>Haulier<input id="jb_h" value="${esc(hau)}"></label><label>Haulier email (for the email button)<input id="jb_he" type="email"></label><label>Haulier ref (optional)<input id="jb_hr"></label>
        <label>Deliver to<select id="jb_k"><option value="port" ${SEA(m) ? 'selected' : ''}>Port / terminal</option><option value="customer" ${SEA(m) ? '' : 'selected'}>Customer’s address</option><option value="other">Somewhere else</option></select></label>
        <label class="w2">Delivery place name<input id="jb_dn" value="${esc(SEA(m) ? portName : s.customer || '')}" placeholder="e.g. Southampton Eastern Docks – Gate 10"></label>
        <label class="w2">Delivery address<textarea id="jb_da" rows="2" placeholder="Full address / terminal gate and postcode">${esc(SEA(m) ? '' : s.delivery_address || '')}</textarea></label><label>Deliver by / window<input id="jb_dw" placeholder="${s.etd ? 'e.g. by ' + fd(s.etd) : 'e.g. 9am–4pm Tue 6 Jan'}"></label>
        <label>Contact at the drop<input id="jb_dc"></label><label>Their phone<input id="jb_dp"></label><label>Drop notes<input id="jb_dx" placeholder="e.g. book in at reception, cut-off 2pm"></label>
        <label>Collection contact (all units)<input id="jb_cc" placeholder="optional"></label><label>Collection phone<input id="jb_cp" placeholder="optional"></label><label>Collection notes<input id="jb_cx" placeholder="e.g. keys in the office"></label>
        <label class="w3">Instructions for the driver<textarea id="jb_in" rows="2" placeholder="e.g. tanks are empty and clean, no hazard plates; drop with legs down; RoRo booking ${esc(s.booking_ref || '')}"></textarea></label>
        <label>Our contact<input id="jb_on" value="${esc(who ? who.replace(/^\w/, (c) => c.toUpperCase()) : '')}"></label><label>Our phone<input id="jb_op" value="01525 371 707"></label><span></span>
        <label class="w3">Documents the haulier can open<span style="display:flex;flex-direction:column;gap:2px;color:#0B2A66">${files.map((f, n) => `<label class="sh-ck"><input type="checkbox" data-jd="${n}" ${DEF.includes(f.k) ? 'checked' : ''}> ${esc(f.label)} – ${esc(f.name)}</label>`).join('') || '<span class="muted">No files attached to the shipment yet – drop them in Paperwork first if the driver needs them.</span>'}</span></label></div>
      <div style="display:flex;gap:8px;margin-top:10px"><button class="pri2" id="jb_go">Create the jobs</button><button id="jb_x">Cancel</button><span id="jb_say" class="small"></span></div></div>`;
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('jb_x').onclick = () => { box.innerHTML = ''; };
    $('jb_go').onclick = async () => {
      const pick = [...box.querySelectorAll('[data-ji]:checked')].map((c) => +c.dataset.ji); if (!pick.length) { $('jb_say').textContent = 'Tick at least one unit.'; return; }
      const g = (id) => ($(id).value || '').trim(); if (!g('jb_dn') && !g('jb_da')) { $('jb_say').textContent = 'Where is it going? Fill in the delivery place.'; return; }
      $('jb_go').disabled = true; $('jb_say').textContent = 'Creating…';
      const docs = [...box.querySelectorAll('[data-jd]:checked')].map((c) => { const f = files[+c.dataset.jd]; return { name: f.label + ' – ' + f.name, path: f.path, kind: f.k }; });
      const units = U.map((u) => Object.assign({}, u, { uid: u.uid || Math.random().toString(36).slice(2, 10) }));
      const used = JB.length;
      const rows = pick.map((i, n) => { const u = units[i], k = stk(u), loc = u.collect_location_id && X.tax ? X.tax.locs().find((l) => l.id === u.collect_location_id) : null;
        const ct = String(u.collect_text || ''), cName = loc ? loc.name : ct.split(',')[0], cAddr = loc ? loc.address || '' : ct.split(',').slice(1).join(',').trim();
        return { status: 'issued', shipment_id: s.id, unit_uid: u.uid, stock_id: u.stock_id || null, ref: s.ref + '-' + (used + n + 1), haulier: g('jb_h') || u.haulier || null, haulier_email: g('jb_he') || null, haulier_ref: g('jb_hr') || u.haulier_ref || null, docs, created_by: who,
          info: { unit: { fleet: uShort(u), title: k ? String(k.reg).split(/\s+[-–]\s+/).slice(1).join(' – ') : '', notes: '' },
            collect: { name: cName, address: cAddr, when: u.collect_date ? fd(u.collect_date) : '', contact: g('jb_cc'), phone: g('jb_cp'), notes: g('jb_cx') },
            deliver: { kind: $('jb_k').value, name: g('jb_dn'), address: g('jb_da'), when: g('jb_dw'), contact: g('jb_dc'), phone: g('jb_dp'), notes: g('jb_dx') },
            ship: $('jb_k').value === 'port' ? { ref: s.ref, booking: s.booking_ref || '', vessel: s.vessel || '', line: s.shipping_line || '', etd: s.etd || '' } : { ref: s.ref },
            contact: { name: g('jb_on'), phone: g('jb_op') }, instructions: g('jb_in') }, events: [{ at: new Date().toISOString(), what: 'Job issued by ' + who }] }; });
      try {
        const made = await api('ship_jobs', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(rows) });
        (Array.isArray(made) ? made : []).forEach((j) => { const u = units.find((x) => x.uid === j.unit_uid); if (u) Object.assign(u, { job_id: j.id, job_token: j.token, haulier: u.haulier || j.haulier, status: ['waiting', '', null, undefined].includes(u.status) ? 'booked' : u.status }); });
        const ex = { units }; if (!at(s, 'booked') && idx(s, 'booked') >= 0) { ex.stage = 'booked'; ex.steps = Object.assign({}, s.steps); stagesFor(m).forEach(([x], i2) => { if (i2 <= idx(s, 'booked') && !ex.steps[x]) ex.steps[x] = { date: today(), by: who }; }); }
        LAST = { jobs: made, email: g('jb_he'), haulier: rows[0].haulier };
        await save2(s, ex, 'Issued ' + made.length + ' haulier job' + (made.length > 1 ? 's' : '') + ' to ' + (rows[0].haulier || 'haulier'));
      } catch (e) { $('jb_go').disabled = false; $('jb_say').textContent = 'Could not create: ' + e.message; }
    };
  }
  let LAST = null, save2 = null;
  function linksBox(s) {
    if (!LAST || !LAST.jobs || !LAST.jobs.length) return ''; const L = LAST; LAST = null;
    const lines = L.jobs.map((j) => `${(j.info.unit || {}).fleet} – collect from ${(j.info.collect || {}).name || ''}: ${jobLink(j)}`).join('\n');
    const body = `Hello,\n\nPlease find the transport jobs for ${s.ref} below. Each link has the collection and delivery details and documents, and is where your driver takes photos on collection and on delivery.\n\n${lines}\n\nThank you,\nCompton Tankers\n01525 371 707`;
    return `<div class="box2" style="padding:12px;margin-top:10px;border:2px solid #15803D;border-radius:10px"><b>${L.jobs.length} job link${L.jobs.length > 1 ? 's' : ''} ready</b><textarea id="jl_t" rows="${Math.min(10, L.jobs.length + 6)}" style="width:100%;margin-top:6px;font-size:12px">${esc(body)}</textarea>
      <div style="display:flex;gap:8px;margin-top:6px"><button class="pri2 mini" id="jl_c">Copy message</button><a class="mini" style="border:1px solid #CBD5E1;border-radius:6px;padding:4px 10px;text-decoration:none" href="mailto:${esc(L.email || '')}?subject=${encodeURIComponent('Transport jobs ' + s.ref + ' – Compton Tankers')}&body=${encodeURIComponent(body)}">Open in email</a></div></div>`;
  }

  async function openShip(id, el) {
    const s = SH.find((x) => String(x.id) === String(id)); if (!s) return; OPEN = s.id;
    document.querySelectorAll('.sh-dw,.sh-bg').forEach((x) => x.remove());
    const JB = await api('ship_jobs?shipment_id=eq.' + s.id + '&select=*&order=id').catch(() => []);
    const files = Object.values(s.docs || {}).flatMap((d) => d.files || []).map((f) => f.path); await sign([...files, ...JB.flatMap((j) => [...((j.collect || {}).photos || []), ...((j.deliver || {}).photos || [])].map((p) => p.path))]);
    const bg = document.createElement('div'); bg.className = 'sh-bg'; const dw = document.createElement('div'); dw.className = 'sh-dw'; document.body.append(bg, dw);
    const close = () => { bg.remove(); dw.remove(); OPEN = null; draw(el); }; bg.onclick = close;
    const m = s.mode || 'roro', U = unitsOf(s), ST = stagesFor(m), cur = idx(s, s.stage || 'sold');
    const f = (key, label, type, cls, extra) => `<label class="${cls || ''}">${label}<input data-f="${key}" type="${type || 'text'}" value="${esc(s[key] == null ? '' : s[key])}" ${extra || ''}></label>`;
    const sel = (key, label, opts, cls) => `<label class="${cls || ''}">${label}<select data-f="${key}">${opts.map((o) => { const [v, t] = Array.isArray(o) ? o : [o.split(' – ')[0], o]; return `<option value="${esc(v)}" ${String(s[key] || '') === v ? 'selected' : ''}>${esc(t || '–')}</option>`; }).join('')}</select></label>`;
    const locs = X.tax ? X.tax.locs() : [];
    const costs = (s.costs || []), ctot = costs.reduce((a, c) => a + (+c.amount || 0), 0), crec = costs.filter((c) => c.recharge).reduce((a, c) => a + (+c.amount || 0), 0);
    const sale = saleOf(s);
    const iss = issues(s);
    dw.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:start;gap:10px"><div><div class="small muted">${esc(s.ref)}${s.created_by ? ' · started by ' + esc(s.created_by) : ''}</div><h2 style="margin:2px 0;color:#082956">${esc(unitName(s))}</h2>
        <div>${esc(s.customer || 'Customer to be confirmed')}${s.destination_country ? ' · ' + esc(s.destination_country) : ''}</div></div><button id="sd_x">Close</button></div>
      <div class="sh-prog">${ST.map(([key, t], i) => `<button data-stage="${key}" class="${i < cur ? 'd' : i === cur ? 'c' : ''}" title="Set the shipment to “${t}”">${t}<small>${s.steps && s.steps[key] && s.steps[key].date ? fd(s.steps[key].date) : '&nbsp;'}</small></button>`).join('')}</div>
      <div class="small muted">Click a step to move the shipment on (or back). Each step keeps its date.</div>
      ${iss.length ? `<ul class="sh-iss">${iss.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ul>` : '<div class="small" style="color:#15803D;margin-top:8px">✓ Nothing outstanding</div>'}
      <div class="sh-sec"><h4>Customer & destination</h4><div class="sh-g">
        ${f('customer', 'Customer', '', 'w2')}${f('customer_po', 'Customer PO / reference')}
        ${f('contact_name', 'Contact')}${f('contact_phone', 'Phone')}${f('contact_email', 'Email')}
        ${f('destination_country', 'Destination country')}${f('delivery_address', 'Delivery address', '', 'w2')}
        ${sel('incoterm', 'Incoterm', INCOTERMS)}</div></div>
      <div class="sh-sec"><h4>How it travels</h4><div class="sh-g">
        ${sel('mode', 'Method', MODES)}
        ${SEA(m) ? f('departure_port', 'Departure port') + f('arrival_port', 'Arrival port') + f('shipping_line', 'Shipping line / forwarder') + f('vessel', 'Vessel name') + f('voyage', 'Voyage no.') + f('booking_ref', 'Booking ref') + f('bl_no', 'Bill of lading no.') + f('mrn', 'Export declaration (MRN)') : ''}</div></div>
      <div class="sh-sec"><h4>Units & transport jobs <span class="small muted" style="font-weight:400">${U.length} unit${U.length === 1 ? '' : 's'}${U.length > 1 ? ' · ' + goneN(s) + ' collected' : ''}</span></h4>
        <div class="small muted" style="margin-bottom:6px">One line per unit – each is its own transport job${m === 'collect' ? ' (customer collects)' : ''}. The sea leg above is shared.</div>
        <div style="overflow-x:auto"><table class="t sh-units"><thead><tr><th>Unit</th><th>Collected from</th>${m === 'collect' ? '' : '<th>Haulier</th><th>Job ref</th>'}<th>${m === 'collect' ? 'Collects on' : 'Collection'}</th>${SEA(m) && m !== 'roro' ? '<th>Container</th>' : ''}<th>Status</th><th>Haulier job</th><th></th></tr></thead><tbody>
        ${U.map((u, i) => { const k = stk(u); return `<tr>
          <td style="min-width:150px">${k ? `<b>${esc(uShort(u))}</b><div class="small muted">${esc(String(k.reg).split(/\s+[-–]\s+/).slice(1).join(' – '))}</div>` : `<input data-u="${i}" data-uk="unit_text" value="${esc(u.unit_text || '')}" placeholder="Unit / description">`}</td>
          <td style="min-width:170px"><select data-u="${i}" data-uk="collect_location_id"><option value="">Other…</option>${locs.map((l) => `<option value="${l.id}" ${u.collect_location_id === l.id ? 'selected' : ''}>${esc(l.short || l.name)}</option>`).join('')}</select>
            <input data-u="${i}" data-uk="collect_text" value="${esc(u.collect_location_id ? '' : u.collect_text || '')}" placeholder="Address" style="margin-top:3px;${u.collect_location_id ? 'display:none' : ''}"></td>
          ${m === 'collect' ? '' : `<td><input data-u="${i}" data-uk="haulier" value="${esc(u.haulier || '')}" style="width:120px"></td><td><input data-u="${i}" data-uk="haulier_ref" value="${esc(u.haulier_ref || '')}" style="width:100px"></td>`}
          <td><input type="date" data-u="${i}" data-uk="collect_date" value="${esc(u.collect_date || '')}"></td>
          ${SEA(m) && m !== 'roro' ? `<td><input data-u="${i}" data-uk="container_no" value="${esc(u.container_no || '')}" style="width:110px"></td>` : ''}
          <td><select data-u="${i}" data-uk="status">${USTAT.filter(([v]) => SEA(m) || !['port', 'shipped'].includes(v)).map(([v, t]) => `<option value="${v}" ${(u.status || 'waiting') === v ? 'selected' : ''}>${t}</option>`).join('')}</select></td>
          <td style="min-width:120px">${jobCell(u, JB) || (m !== 'collect' ? `<button class="mini" data-jissue="${i}">Issue job</button>` : '')}</td>
          <td><a href="#" data-urm="${i}" style="color:#B91C1C" title="Take this unit off the shipment">✕</a></td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">No units yet.</td></tr>'}</tbody></table></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px">
          <select id="sd_uadd" style="width:auto;max-width:360px"><option value="">+ Add a unit from stock…</option>${STK.filter((x) => ['sold', 'reserved', 'for_sale'].includes(x.status) && !SH.some((o) => unitsOf(o).some((u) => u.stock_id === x.id))).map((x) => `<option value="${x.id}">${esc(x.reg)} (${x.status})</option>`).join('')}</select>
          ${m !== 'collect' && U.some((u) => !jobOf(u, JB)) ? '<button class="mini pri2" id="sd_jall">Issue haulier jobs…</button>' : ''}<button class="mini" id="sd_uaddt">+ Unit not in stock</button>${U.length > 1 && m !== 'collect' ? '<button class="mini" id="sd_ucopy" title="Copy the first line’s haulier and collection date into the empty lines">Same haulier & date for all</button>' : ''}</div></div>
      <div id="sd_jobbox">${linksBox(s)}</div>${JB.length ? `<div class="sh-sec"><h4>Haulier jobs</h4>${JB.map((j) => jobCard(j)).join('')}</div>` : ''}
      <div class="sh-sec"><h4>Dates</h4><div class="sh-g">
        ${f('receive_from', 'Customer can receive from', 'date')}${f('receive_to', '… until', 'date')}<span></span>
        ${SEA(m) ? f('etd', 'ETD – estimated departure', 'date') + f('eta', 'ETA – estimated arrival', 'date') + '<span></span>' + f('atd', 'Actually sailed', 'date') + f('ata', 'Actually arrived', 'date') : ''}
        ${m === 'collect' ? '' : f('delivered_date', 'Delivered', 'date')}</div></div>
      <div class="sh-sec"><h4>Paperwork</h4>
        <div id="sd_drop" class="sh-drop">Drop PDFs or photos here – each is filed under the right line from its name (B/L, MRN, invoice, V5C…). Or drop onto a line below, or <label style="display:inline;color:#164698;text-decoration:underline;cursor:pointer">choose files<input type="file" id="sd_pick" multiple style="display:none"></label>.</div>
        <table class="sh-doc" style="width:100%;border-collapse:collapse"><tbody>${docsFor(m).map(([key, label, before]) => { const d = (s.docs || {})[key] || {}, need = (ST.find((x) => x[0] === before) || [, ''])[1];
          return `<tr data-drop="${key}"><td style="width:26px"><input type="checkbox" data-doc="${key}" ${d.done ? 'checked' : ''}></td><td><span class="${d.done ? 'ok' : ''}">${esc(label)}</span>${need ? `<div class="small sh-mut">needed before “${esc(need)}”</div>` : ''}</td>
          <td class="small">${(d.files || []).map((x, j) => `<a href="${esc(URLS[x.path] || '#')}" target="_blank" rel="noopener">${esc(x.name)}</a> <a href="#" data-rmf="${key}:${j}" style="color:#B91C1C" title="Remove this file">✕</a>`).join('<br>')}</td>
          <td style="text-align:right;white-space:nowrap"><label class="mini" style="cursor:pointer;border:1px solid #CBD5E1;border-radius:6px;padding:3px 8px;font-size:11.5px">Attach<input type="file" data-up="${key}" style="display:none" multiple></label></td></tr>`; }).join('')}</tbody></table>
        <div class="small muted" style="margin-top:4px">Attaching a file ticks the line. Drop a file onto a line to file it there. Files are private to staff.</div></div>
      <div class="sh-sec"><h4>Costs</h4><table class="t"><thead><tr><th>What</th><th>Supplier</th><th style="text-align:right">Amount (ex VAT)</th><th>Recharged to customer</th><th></th></tr></thead><tbody>
        ${costs.map((c, i) => `<tr><td><input data-c="${i}" data-ck="desc" value="${esc(c.desc || '')}" list="sh_cl"></td><td><input data-c="${i}" data-ck="supplier" value="${esc(c.supplier || '')}"></td><td><input data-c="${i}" data-ck="amount" type="number" step="0.01" value="${c.amount == null ? '' : c.amount}" style="text-align:right;width:110px"></td><td style="text-align:center"><input type="checkbox" data-c="${i}" data-ck="recharge" ${c.recharge ? 'checked' : ''}></td><td><a href="#" data-cx="${i}" style="color:#B91C1C">✕</a></td></tr>`).join('')}
        </tbody></table><datalist id="sh_cl">${COSTS.map((c) => `<option value="${c}">`).join('')}</datalist>
        <div style="display:flex;gap:14px;align-items:center;margin-top:6px;flex-wrap:wrap"><button class="mini" id="sd_cadd">+ Add a cost</button><span class="small">Total <b>${gbp(ctot)}</b>${crec ? ' · recharged ' + gbp(crec) + ' · our cost <b>' + gbp(ctot - crec) + '</b>' : ''}${sale != null ? ' · sale price ' + gbp(sale) + ' → <b>' + gbp(sale - (ctot - crec)) + '</b> after shipping' : ''}</span></div></div>
      <div class="sh-sec"><h4>Notes</h4><textarea data-f="notes" rows="3" style="width:100%">${esc(s.notes || '')}</textarea></div>
      <div style="display:flex;gap:8px;margin:14px 0;align-items:center;flex-wrap:wrap"><button class="pri2" id="sd_save">Save</button><span id="sd_say" class="small"></span>
        <span style="margin-left:auto"></span>${s.closed ? '<button id="sd_reopen">Reopen</button>' : '<button id="sd_close">Mark finished</button>'}<button id="sd_del" style="color:#B91C1C">Delete</button></div>
      <div class="sh-sec"><h4>History</h4><div class="small">${(s.history || []).slice().reverse().map((h) => `<div>${new Date(h.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(h.by || '')} · ${esc(h.what)}</div>`).join('') || '–'}</div></div>`;
    $('sd_x').onclick = close;
    let dirty = false; dw.querySelectorAll('[data-f],[data-c],[data-u]').forEach((i) => i.addEventListener('change', () => { dirty = true; $('sd_say').textContent = 'Unsaved changes'; }));
    const read = () => { const b = {}; dw.querySelectorAll('[data-f]').forEach((i) => { const v = i.value.trim(); b[i.dataset.f] = v === '' ? null : i.dataset.f === 'collect_location_id' ? +v : v; });
      b.units = U.map((u, i) => { const o = Object.assign({}, u); dw.querySelectorAll(`[data-u="${i}"]`).forEach((x) => { const v = x.value.trim(); o[x.dataset.uk] = v === '' ? null : x.dataset.uk === 'collect_location_id' ? +v : v; });
        if (o.collect_location_id) { const l = locs.find((z) => z.id === o.collect_location_id); o.collect_text = l ? l.name + (l.address ? ', ' + l.address : '') : o.collect_text; } return o; });
      b.stock_id = (b.units.find((u) => u.stock_id) || {}).stock_id || null;
      b.costs = (s.costs || []).map((c, i) => { const g = (kk) => dw.querySelector(`[data-c="${i}"][data-ck="${kk}"]`); return { desc: g('desc').value.trim(), supplier: g('supplier').value.trim(), amount: g('amount').value === '' ? null : +g('amount').value, recharge: g('recharge').checked }; }); return b; };
    const save = async (extra, what) => {
      const b = Object.assign(read(), extra || {}); b.updated_at = new Date().toISOString();
      if (b.units && b.units.some((u) => u.job_id)) { try { const [cur] = await api('shipments?id=eq.' + s.id + '&select=units'); const SU = (cur && cur.units) || [];   // the haulier may have moved a unit on while this was open
        b.units = b.units.map((u) => { const v = u.job_id && SU.find((x) => x.uid && x.uid === u.uid); return v && v.job_status && GONE.includes(v.status) && !GONE.includes(u.status) ? Object.assign({}, u, { status: v.status, job_status: v.job_status }) : u; }); } catch (e) { /* keep ours */ } }
      const who = await me(); if (what) b.history = [...(s.history || []), { at: b.updated_at, by: who, what }];
      // actual dates move the tracker on
      const autos = [['atd', 'shipped'], ['ata', 'arrived'], ['delivered_date', 'delivered']];
      autos.forEach(([d, st]) => { if (b[d] && !s[d] && idx(Object.assign({}, s, b), st) > idx(Object.assign({}, s, b), b.stage || s.stage || 'sold')) { b.stage = st; b.steps = Object.assign({}, s.steps, b.steps, { [st]: { date: b[d], by: who } }); b.history = [...(b.history || s.history || []), { at: b.updated_at, by: who, what: 'Moved to ' + st + ' (date entered)' }]; } });
      try { const res = await api('shipments?id=eq.' + s.id, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) }); Object.assign(s, b, Array.isArray(res) && res[0] ? res[0] : {}); SH = SH.map((x) => (x.id === s.id ? s : x)); if (!SH.includes(s)) SH.unshift(s); dirty = false; openShip(s.id, el); }
      catch (e) { $('sd_say').textContent = 'Could not save: ' + e.message; }
    };
    $('sd_save').onclick = () => save(null, 'Details updated');
    dw.querySelector('[data-f="mode"]').onchange = () => save(null, 'Method changed');
    dw.querySelectorAll('[data-stage]').forEach((b) => (b.onclick = async () => {
      const key = b.dataset.stage, who = await me(), steps = Object.assign({}, s.steps); const t = ST.findIndex(([x]) => x === key);
      ST.forEach(([x], i) => { if (i <= t && !steps[x]) steps[x] = { date: today(), by: who }; if (i > t) delete steps[x]; });
      const ex = { stage: key, steps }; if (key === 'shipped' && !s.atd && !dw.querySelector('[data-f="atd"]')?.value) ex.atd = today(); if (key === 'arrived' && !s.ata && !dw.querySelector('[data-f="ata"]')?.value) ex.ata = today();
      if (key === 'delivered' && !s.delivered_date && !dw.querySelector('[data-f="delivered_date"]')?.value) ex.delivered_date = today(); 
      save(ex, 'Moved to “' + ST[t][1] + '”');
    }));
    dw.querySelectorAll('[data-doc]').forEach((c) => (c.onchange = () => { const docs = Object.assign({}, s.docs); docs[c.dataset.doc] = Object.assign({}, docs[c.dataset.doc], { done: c.checked, at: today() }); save({ docs }, (c.checked ? 'Ticked ' : 'Unticked ') + (DOCS.find((d) => d[0] === c.dataset.doc) || [, c.dataset.doc])[1]); }));
    // upload files to paperwork lines: { key: [files] } – one save for the lot
    const addFiles = async (byKey) => {
      const keys = Object.keys(byKey).filter((k) => byKey[k].length); if (!keys.length) return;
      const docs = Object.assign({}, s.docs), names = []; $('sd_say').textContent = 'Uploading…';
      try { for (const key of keys) { const d = Object.assign({ files: [] }, docs[key]);
          for (const file of byKey[key]) { d.files = [...(d.files || []), { path: await upload(file, s, key), name: file.name, at: today() }]; names.push(file.name + ' → ' + (DOCS.find((x) => x[0] === key) || [, key])[1]); }
          d.done = true; d.at = today(); docs[key] = d; }
        save({ docs }, 'Attached ' + names.join('; ')); }
      catch (e) { $('sd_say').textContent = 'Could not upload: ' + e.message; }
    };
    const sorted = (files) => { const o = {}; [...files].forEach((f) => { const k = guess(f.name, m); (o[k] = o[k] || []).push(f); }); return o; };
    dw.querySelectorAll('[data-up]').forEach((u) => (u.onchange = () => addFiles({ [u.dataset.up]: [...u.files] })));
    $('sd_pick').onchange = (e) => addFiles(sorted(e.target.files));
    const hasFiles = (e) => [...(e.dataTransfer && e.dataTransfer.types || [])].includes('Files');
    const zone = (el2, onDrop) => {
      el2.addEventListener('dragover', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; el2.classList.add('on'); });
      el2.addEventListener('dragleave', (e) => { if (!el2.contains(e.relatedTarget)) el2.classList.remove('on'); });
      el2.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); e.stopPropagation(); el2.classList.remove('on'); onDrop(e.dataTransfer.files); });
    };
    zone($('sd_drop'), (files) => addFiles(sorted(files)));
    dw.querySelectorAll('[data-drop]').forEach((tr) => zone(tr, (files) => addFiles({ [tr.dataset.drop]: [...files] })));
    // a file dropped anywhere else in the drawer: sort it, rather than the browser opening it
    dw.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
    dw.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); addFiles(sorted(e.dataTransfer.files)); });
    dw.querySelectorAll('[data-rmf]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const [key, j] = a.dataset.rmf.split(':'); const docs = Object.assign({}, s.docs), d = Object.assign({}, docs[key]); const gone = (d.files || [])[+j]; d.files = (d.files || []).filter((_, i) => i !== +j); docs[key] = d; save({ docs }, 'Removed ' + (gone ? gone.name : 'a file')); }));
    dw.querySelectorAll('[data-uk="collect_location_id"]').forEach((x) => (x.onchange = () => { const t = dw.querySelector(`[data-u="${x.dataset.u}"][data-uk="collect_text"]`); t.style.display = x.value ? 'none' : ''; }));
    dw.querySelectorAll('[data-uk="status"]').forEach((x) => (x.onchange = () => save(null, uShort(U[+x.dataset.u]) + ' → ' + (USTAT.find((z) => z[0] === x.value) || [, x.value])[1])));
    $('sd_uadd').onchange = (e) => { if (!e.target.value) return; const b = read(); b.units.push(unitFor(STK.find((x) => String(x.id) === e.target.value), null)); save({ units: b.units, stock_id: b.units[0].stock_id || b.stock_id }, 'Added ' + uShort(b.units[b.units.length - 1])); };
    $('sd_uaddt').onclick = () => { const b = read(); b.units.push(unitFor(null, '')); s.units = b.units; Object.assign(s, b); openShip(s.id, el); };
    if ($('sd_ucopy')) $('sd_ucopy').onclick = () => { const b = read(), f0 = b.units[0]; b.units.forEach((u, i) => { if (i && !u.haulier) u.haulier = f0.haulier; if (i && !u.collect_date) u.collect_date = f0.collect_date; }); save({ units: b.units }, 'Copied haulier and date to all units'); };
    dw.querySelectorAll('[data-urm]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const b = read(), gone = b.units.splice(+a.dataset.urm, 1)[0]; save({ units: b.units, stock_id: (b.units.find((u) => u.stock_id) || {}).stock_id || null }, 'Took ' + uShort(gone) + ' off the shipment'); }));
    save2 = (s2, ex, what) => save(ex, what); if ($('jl_c')) $('jl_c').onclick = async () => { try { await navigator.clipboard.writeText($('jl_t').value); $('jl_c').textContent = 'Copied ✓'; } catch (e) { $('jl_t').select(); } };
    if ($('sd_jall')) $('sd_jall').onclick = () => issueBox(s, el, JB, null);
    dw.querySelectorAll('[data-jissue]').forEach((b) => (b.onclick = () => issueBox(s, el, JB, +b.dataset.jissue)));
    dw.querySelectorAll('[data-jcopy]').forEach((b) => (b.onclick = async () => { const j = JB.find((x) => String(x.id) === b.dataset.jcopy); try { await navigator.clipboard.writeText(jobLink(j)); b.textContent = 'Copied ✓'; } catch (e) { prompt('Copy this link:', jobLink(j)); } }));
    dw.querySelectorAll('[data-jcancel]').forEach((b) => (b.onclick = async () => { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Click again to cancel the link'; return; }
      const j = JB.find((x) => String(x.id) === b.dataset.jcancel); await api('ship_jobs?id=eq.' + j.id, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled', updated_at: new Date().toISOString() }) });
      const b2 = read(); b2.units = b2.units.map((u) => (u.job_id === j.id ? Object.assign({}, u, { job_id: null, job_token: null }) : u)); save({ units: b2.units }, 'Cancelled haulier job ' + j.ref); }));
    $('sd_cadd').onclick = () => { const b = read(); s.costs = [...b.costs, { desc: '', supplier: '', amount: null, recharge: false }]; Object.assign(s, b, { costs: s.costs }); openShip(s.id, el); };
    dw.querySelectorAll('[data-cx]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const b = read(); b.costs.splice(+a.dataset.cx, 1); s.costs = b.costs; save({ costs: b.costs }, 'Cost removed'); }));
    if ($('sd_close')) $('sd_close').onclick = () => save({ closed: true }, 'Marked finished');
    if ($('sd_reopen')) $('sd_reopen').onclick = () => save({ closed: false }, 'Reopened');
    $('sd_del').onclick = async () => { const y = $('sd_say'); if (y.dataset.sure !== '1') { y.dataset.sure = '1'; y.innerHTML = '<b style="color:#B91C1C">Click Delete again to remove ' + esc(s.ref) + ' for good.</b>'; return; }
      await api('shipments?id=eq.' + s.id, { method: 'DELETE' }); SH = SH.filter((x) => x.id !== s.id); close(); };
  }

  // used elsewhere: the shipment for a stock unit
  X.shipmentFor = async (stockId) => { const [s] = await api('shipments?units=cs.' + encodeURIComponent(JSON.stringify([{ stock_id: +stockId }])) + '&select=id,ref,stage,closed&order=id.desc&limit=1').catch(() => []); return s || null; };
})();
