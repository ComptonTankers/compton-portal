/* QUOTES – build a quote from the fleet register, the deal analyser or dealership stock; branded PDF;
   versions (Q-0012 v1, v2…); every quote is a pipeline deal (same Q- number) kept in step automatically. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const PROB = { Enquiry: 20, Quoted: 40, Negotiating: 60, Agreed: 90, Won: 100, Lost: 0, 'On hold': 10 };
  const LOGO = 'assets/compton-logo.png';
  const INTRO = 'Thank you for your enquiry. We are pleased to quote as follows.';
  const TERMS = 'All prices exclude VAT.\nHire rates are per unit, per week, for the minimum hire term shown, invoiced monthly in arrears; payment is due 30 days from the end of the month of invoice.\nDelivery, collection, damage and insurance are as set out in our standard terms and conditions of hire.\nThis quote is subject to availability and credit approval, and is valid until the date shown.';
  const CHARGES = ['Delivery', 'Collection', 'Clean / de-gas on return', 'Inspection / certification'];
  let DIV = 'hire', Q = [], P = [], DEALS = [], STOCK = [], CUST = [], HA = [], ORD = [], FAX = [], CHG = [], CUR = null, EL = null, FILTER = 'open';
  // address: kept as lines in customer_address (line 1, line 2, town, county, postcode)
  const PC = /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i;
  function splitAddr(t) { const L = String(t || '').split(/\n|,\s*/).map((x) => x.trim()).filter(Boolean); const o = ['', '', '', '', '']; if (L.length && PC.test(L[L.length - 1])) o[4] = L.pop().toUpperCase();
    if (L.length >= 4) { o[0] = L[0]; o[1] = L.slice(1, L.length - 2).join(', '); o[2] = L[L.length - 2]; o[3] = L[L.length - 1]; } else if (L.length === 3) { o[0] = L[0]; o[1] = L[1]; o[2] = L[2]; } else if (L.length === 2) { o[0] = L[0]; o[2] = L[1]; } else if (L.length) o[0] = L[0]; return o; }

  async function load() {
    if (X.fleetReg) await X.fleetReg.load();
    if (X.tax) await X.tax.load().catch(() => {});
    let crm = [], con = [];
    [Q, P, DEALS, STOCK, crm, con] = await Promise.all([all('quotes', 'id.desc'), all('pipeline', 'id.desc'), all('fleet_deals', 'updated_at.desc').catch(() => []),
      api("stock?select=id,reg,vehicle_type,status,asking_price,stock_ref,source,fa_id,cost,long_description,category_id,subgroup_id&status=not.in.(sold,moved_to_hire,written_off)").catch(() => []), all('crm_customers', 'name.asc').catch(() => []), api('contracts?select=customer&active=is.true').catch(() => [])]);
    HA = await api('hire_agreements?select=id,ref,quote_id,status').catch(() => []);
    CHG = await api('charge_items?select=code,name,kind,unit,standard_price,applies&active=is.true&unit=neq.note&order=sort').catch(() => []);
    try { if (X.fa) { await X.fa.load(); FAX = X.fa.get().assets.filter((a) => a.active); } } catch (e) { FAX = []; }
    ORD = await api('asset_orders?select=id,description,category,fleet_type,qty,unit_price,delivery_date,status,weekly_rate,term_months&order=delivery_date.asc').catch(() => []);
    ORD = ORD.filter((o) => !/deliver|cancel|received|complete/i.test(o.status || ''));
    CUST = [...new Set([...crm.map((c) => c.name), ...con.map((c) => c.customer), ...P.map((p) => p.customer)].filter(Boolean).map((s) => s.trim()))].sort();
  }
  const latest = () => { const m = {}; Q.forEach((q) => { if (!m[q.ref] || q.version > m[q.ref].version) m[q.ref] = q; }); return Object.values(m).sort((a, b) => b.id - a.id); };
  // ---- money ----
  function totals(q) {
    let weekly = 0, contract = 0, oneoff = 0, sale = 0, units = 0, maxTerm = 0;
    (q.lines || []).forEach((l) => { const qty = +l.qty || 0, r = +l.rate || 0;
      if (l.type === 'hire') { weekly += qty * r; units += qty; contract += qty * r * 52 / 12 * (+l.term || 0); maxTerm = Math.max(maxTerm, +l.term || 0); }
      else if (l.type === 'sale') sale += qty * r;
      else if (l.per === 'week') weekly += qty * r; else oneoff += qty * r; });
    return { weekly, monthly: weekly * 52 / 12, contract, oneoff, sale, units, maxTerm };
  }
  const summaryText = (q) => (q.lines || []).filter((l) => l.type !== 'charge').map((l) => (l.qty > 1 ? l.qty + ' × ' : '') + (l.desc || '')).join(' + ') || 'Quote';

  // ---------------- pages ----------------
  X.routes['p-quotes'] = async function (el) {
    EL = el; el.innerHTML = X.head('Quotes', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { el.innerHTML = X.head('Quotes', '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}</div></div>`; return; }
    const prm = new URLSearchParams(location.hash.split('?')[1] || '');
    DIV = prm.get('div') === 'sales' || prm.get('stock') || prm.get('sell') ? 'sales' : prm.get('div') === 'hire' ? 'hire' : DIV;
    if (prm.get('deal')) { const d0 = P.find((x) => x.id === +prm.get('deal')); if (d0) DIV = d0.division || 'hire'; }
    if (prm.get('q')) { const q0 = Q.find((x) => x.id === +prm.get('q')); if (q0) DIV = q0.division || 'hire'; }
    if (prm.get('q')) { CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === +prm.get('q')) || null)); }
    else if (prm.get('stock')) { const st = STOCK.find((x) => x.id === +prm.get('stock')); CUR = st ? fresh({ lines: [await stockLineFull(st)], source: 'dealership', intro: SALE_INTRO, terms: SALE_TERMS }) : null; }
    else if (prm.get('sell')) { const a = FAX.find((x) => x.id === +prm.get('sell')), st = a && STOCK.find((x) => x.fa_id === a.id); CUR = a ? fresh({ lines: [st ? await stockLineFull(st) : faLine(a)], source: 'fixed asset', intro: SALE_INTRO, terms: SALE_TERMS }) : null; }
    else if (prm.get('deal')) { const d = P.find((x) => x.id === +prm.get('deal')), ex = latest().find((x) => x.pipeline_id === +prm.get('deal'));
      const dSale = d && d.division === 'sales', dst = dSale && d.stock_id ? STOCK.find((x) => x.id === d.stock_id) : null;
      const dLines = !d ? [] : dSale ? (dst ? [await stockLineFull(dst)] : d.kit ? [{ type: 'sale', desc: d.kit, qty: d.qty || 1, rate: d.sale_value ?? '', per: 'each', notes: 'Sold as seen' }] : []) : d.kit ? [{ type: 'hire', desc: d.kit, qty: d.qty || 1, rate: d.weekly_rate, per: 'week', term: d.term_months || '' }] : [];
      if (dSale && dst && d.sale_value != null && dLines[0]) dLines[0].rate = +d.sale_value;
      CUR = ex ? JSON.parse(JSON.stringify(ex)) : d ? fresh({ division: dSale ? 'sales' : 'hire', pipeline_id: d.id, ref: d.ref, customer: d.customer, contact_name: d.contact_name, contact_email: d.contact_email, contact_phone: d.contact_phone,
        lines: dLines, fleet_deal_id: d.fleet_deal_id ? +d.fleet_deal_id : null, source: dSale ? 'dealership' : 'pipeline' }) : null; }
    else if (prm.get('unit') && X.fleetReg) { const FR = X.fleetReg; DIV = 'hire'; if (!FR.units().length) { try { await FR.load(); } catch (e) {} }   // "Quote this unit" from the Fleet register
      const u = FR.units().find((x) => x.id === +prm.get('unit')), c = u && FR.cat(u.category_id), sb = u && u.subgroup_id && X.tax ? X.tax.sub(u.subgroup_id) : null;
      CUR = u ? fresh({ division: 'hire', source: 'fleet', lines: [{ type: 'hire', cat_id: u.category_id, sub_id: u.subgroup_id || null, desc: (c && c.name) || u.unit, units: [u.unit], qty: 1, rate: sb && sb.default_weekly_rate != null ? +sb.default_weekly_rate : c && c.default_weekly_rate != null ? +c.default_weekly_rate : '', per: 'week', term: (c && c.min_term_months) || '', notes: (c && c.spec) || '' }] }) : null; }
    else if (prm.get('cust')) { CUR = fresh({ customer: prm.get('cust') }); setTimeout(() => { const c = $('qe_customer'); if (c) c.dispatchEvent(new Event('change')); }, 0); }   // "New quote" from a customer page
    else CUR = null;
    CUR ? editor() : list();
  };
  const fresh = (o) => { const S = ((o && o.division) || DIV) === 'sales'; return Object.assign({ division: DIV, id: null, ref: null, version: 1, status: 'Draft', quote_date: today(), valid_until: addDays(today(), 30), intro: S ? SALE_INTRO : INTRO, terms: S ? SALE_TERMS : TERMS, lines: [], source: 'blank' }, o || {}); };

  function list() {
    const L = latest().filter((q) => (q.division || 'hire') === DIV), SALE = DIV === 'sales', open = L.filter((q) => ['Draft', 'Sent'].includes(q.status)), m = today().slice(0, 7);
    const acc = L.filter((q) => q.status === 'Accepted'), dec = L.filter((q) => q.status === 'Declined'), rows = L.filter((q) => FILTER === 'all' || (FILTER === 'open' ? ['Draft', 'Sent'].includes(q.status) : q.status === FILTER));
    const stage = (q) => (P.find((p) => p.id === q.pipeline_id) || {}).stage || '';
    const xt = (q) => (q.lines || []).filter((l) => l.type === 'charge').reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0) * (l.per === 'week' ? 52 / 12 : 1), 0), val = (q) => (SALE ? totals(q).sale : totals(q).monthly);
    EL.innerHTML = X.head(SALE ? 'Sales quotes' : 'Hire quotes', SALE ? 'Quotes for units we are selling – from dealership stock or the fleet. Each one is also a deal in the sales pipeline (SQ- numbers).' : 'Quotes for hire – from the fleet register, kit on order or the deal analyser. Each one is also a deal in the hire pipeline.') +
      X.tiles([{ l: 'Open quotes', v: open.length, s: L.filter((q) => q.status === 'Sent').length + ' sent · ' + L.filter((q) => q.status === 'Draft').length + ' draft' },
        { l: SALE ? 'Open quotes – sale value' : 'Open quotes – hire / month', v: gbp(open.reduce((t, q) => t + val(q), 0)), s: 'ex VAT · extras ' + gbp(open.reduce((t, q) => t + xt(q), 0)) },
        { l: 'Accepted this month', v: acc.filter((q) => String(q.accepted_at || '').slice(0, 7) === m).length, s: gbp(acc.filter((q) => String(q.accepted_at || '').slice(0, 7) === m).reduce((t, q) => t + val(q), 0)) + (SALE ? ' sales' : '/month') + ' · extras ' + gbp(acc.filter((q) => String(q.accepted_at || '').slice(0, 7) === m).reduce((t, q) => t + xt(q), 0)) },
        { l: 'Win rate', v: acc.length + dec.length ? Math.round(acc.length / (acc.length + dec.length) * 100) + '%' : '–', s: acc.length + ' accepted · ' + dec.length + ' declined' }]) +
      `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${SALE ? '<button class="pri2" id="qn_st">+ Quote a unit from dealership stock</button><button id="qn_fa">Quote a fleet asset</button><button id="qn_sl">Quote from the spec library</button>' : '<button class="pri2" id="qn_new">+ New hire quote</button><button id="qn_an">From the deal analyser</button><button id="qn_sl">Quote from the spec library</button>'}<a class="mini" style="margin-left:6px" href="#/p-pipeline?div=${DIV}">${SALE ? 'Sales' : 'Hire'} pipeline</a>
        <span style="margin-left:auto" class="small">Show <select id="qn_f">${[['open', 'Open (draft and sent)'], ['Accepted', 'Accepted'], ['Declined', 'Declined'], ['all', 'All']].map(([k, t]) => `<option value="${k}" ${k === FILTER ? 'selected' : ''}>${t}</option>`).join('')}</select></span></div><div id="qn_pick"></div>
      <table><thead><tr><th>Quote</th><th>Customer</th><th>What</th>${SALE ? '<th class="n">Sale price</th><th class="n">Extras</th>' : '<th class="n">£/week</th><th class="n">£/month</th><th class="n">Extras</th>'}<th>Status</th><th>Valid until</th><th>Pipeline</th></tr></thead><tbody>
      ${rows.map((q) => { const t = totals(q), exp = q.status === 'Sent' && q.valid_until && q.valid_until < today();
        return `<tr style="cursor:pointer" data-open="${q.id}"><td><b>${esc(q.ref)}</b> <span class="muted small">v${q.version}</span></td><td>${esc(q.customer || '')}${(() => { const o = altOf(q); return o ? `<div class="small" style="color:#B45309;font-weight:600">⇄ Either/or with ${o.division === 'sales' ? 'sale' : 'hire'} ${esc(o.ref || '')}</div>` : ''; })()}</td><td class="small">${esc(summaryText(q)).slice(0, 70)}</td>
          ${SALE ? `<td class="n">${t.sale ? gbp(t.sale) : ''}</td><td class="n">${xt(q) ? gbp(xt(q)) : ''}</td>` : `<td class="n">${t.weekly ? gbp(t.weekly) : ''}</td><td class="n">${t.monthly ? gbp(t.monthly) : ''}</td><td class="n">${xt(q) ? gbp(xt(q)) : ''}</td>`}
          <td><span style="font-weight:600;color:${q.status === 'Accepted' ? '#16A34A' : q.status === 'Declined' ? '#DC2626' : q.status === 'Sent' ? '#164698' : '#B45309'}">${esc(q.status)}</span>${exp ? ' <span class="small" style="color:#DC2626">expired</span>' : ''}</td>
          <td>${q.valid_until ? new Date(q.valid_until).toLocaleDateString('en-GB') : ''}</td><td class="small">${esc(stage(q))}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No quotes yet – start one above.</td></tr>'}</tbody></table></div>`;
    $('qn_f').onchange = (e) => { FILTER = e.target.value; list(); };
    if ($('qn_new')) $('qn_new').onclick = () => { CUR = fresh(); editor(); };
    if ($('qn_an')) $('qn_an').onclick = () => pickDeal($('qn_pick'), (line, deal) => { CUR = fresh({ customer: (deal.customer || '').trim(), lines: line, source: 'analyser', fleet_deal_id: deal.id }); editor(); });
    if ($('qn_fa')) $('qn_fa').onclick = () => pickFA($('qn_pick'), (line) => { CUR = fresh({ lines: [line], source: 'fixed asset', intro: SALE_INTRO, terms: SALE_TERMS }); editor(); });
    if ($('qn_sl')) $('qn_sl').onclick = () => { CUR = SALE ? fresh({ lines: [], source: 'spec library', intro: SALE_INTRO, terms: SALE_TERMS }) : fresh({ lines: [], source: 'spec library' }); editor(); const b = $('qa_sl'); if (b) b.click(); };
    if ($('qn_st')) $('qn_st').onclick = () => pickStock($('qn_pick'), (line) => { CUR = fresh({ lines: [line], source: 'dealership', intro: SALE_INTRO, terms: SALE_TERMS }); editor(); });
    EL.querySelectorAll('[data-open]').forEach((r) => (r.onclick = () => { CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === +r.dataset.open))); editor(); }));
  }

  // ---- pickers ----
  function analyserLines(d) {
    const v = (d.payload || {}).values || {}, s = d.summary || {}, rate = +String(s.rate || '').replace(/[^\d.]/g, '') || +v.baseRate || 0, term = (+v.term || +v.baseYears || 0) * 12;
    const out = [{ type: 'hire', desc: (v.vehicleName || d.name || '').trim(), qty: 1, rate, per: 'week', term: term || '', notes: 'New build to your specification' }];
    if (v.oneMonthUpfront) out.push({ type: 'charge', desc: 'First month’s hire in advance (credited against the first invoice)', qty: 1, rate: Math.round(rate * 52 / 12 * 100) / 100, per: 'each' });
    return out;
  }
  function pickDeal(box, cb) {
    box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><b>Pick a saved deal from the deal analyser</b><table style="margin-top:6px"><tbody>${DEALS.map((d) => `<tr><td>${esc(d.name)}</td><td>${esc(d.customer || '')}</td><td>${esc((d.summary || {}).rate || '')}</td><td>${esc((d.summary || {}).health || '')}</td><td><button class="mini" data-dl="${d.id}">Use</button></td></tr>`).join('') || '<tr><td class="muted">No saved deals.</td></tr>'}</tbody></table></div>`;
    box.querySelectorAll('[data-dl]').forEach((b) => (b.onclick = () => { const d = DEALS.find((x) => x.id === +b.dataset.dl); cb(analyserLines(d), d); }));
  }
  const stockTitle = (s) => { const P = String(s.reg || '').split(/\s+[-–]\s+/), id = P[0], t = P.slice(1).join(' '), g = X.tax ? X.tax.label(s.category_id, s.subgroup_id) : '';
    return (t ? t.replace(/\b([A-Z]{4,})\b/g, (w) => w[0] + w.slice(1).toLowerCase()) : g || String(s.vehicle_type || '').replace(/_/g, ' ')) + ' – ' + id; };
  function stockLine(s) { return { type: 'sale', desc: stockTitle(s), stock_id: s.id, fa_id: s.fa_id || null, qty: 1, rate: +s.asking_price || 0, per: 'each', notes: 'Sold as seen' }; }
  // fill the line from the unit's inspection: make, model, year, body, condition
  async function stockLineFull(s) { const l = stockLine(s), r = await inspection(s.id, false); if (!r) { l.notes = (s.long_description ? s.long_description + '\n' : '') + 'Sold as seen, subject to inspection'; return l; }
    const v = (k) => ((r.rows.find(([, lab]) => lab.toLowerCase() === k) || [])[2] || '').trim();
    const title = [v('make'), v('model')].filter(Boolean).join(' '), yr = v('year of registration') || v('year of manufacture') || v('year');
    if (title) l.desc = title + (yr ? ' (' + yr + ')' : '') + ' – ' + String(s.reg || '').split(/\s+[-–]\s+/)[0];
    l.notes = [v('body type'), v('condition'), 'Inspected ' + r.date + ' – full report attached', 'Sold as seen'].filter(Boolean).join(' · ');
    if (s.long_description) l.notes = s.long_description + '\n' + l.notes; return l; }
  // kit on order (Kit on order page) – quote it before it arrives
  const mon = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : '');
  function orderLine(o) { const FR = X.fleetReg, c = FR ? FR.cats().find((x) => x.name === o.category || x.name === o.fleet_type) : null;
    return { type: 'hire', desc: (o.description || '').trim(), order_id: o.id, cat_id: c ? c.id : null, qty: 1, rate: +o.weekly_rate || '', per: 'week', term: o.term_months || '', notes: 'New – on order' + (o.delivery_date ? ', expected ' + mon(o.delivery_date) : '') }; }
  function pickOrder(box, cb) {
    box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><b>Pick kit that’s on order</b><table style="margin-top:6px"><tbody>${ORD.map((o) => `<tr><td><b>${esc(o.description || '')}</b><div class="small muted">${esc(o.category || o.fleet_type || '')}</div></td><td>${o.qty || 1} on order</td><td>expected ${esc(mon(o.delivery_date) || 'TBC')}</td><td class="n">${o.weekly_rate ? gbp(o.weekly_rate) + '/wk planned' : ''}</td><td><button class="mini" data-od="${o.id}">Use</button></td></tr>`).join('') || '<tr><td class="muted">Nothing on order – use “Hire – other / not in the fleet”.</td></tr>'}</tbody></table></div>`;
    box.querySelectorAll('[data-od]').forEach((b) => (b.onclick = () => cb(orderLine(ORD.find((x) => x.id === +b.dataset.od))))); }
  // selling a unit off the fixed asset register: accepting the quote records the disposal
  const SALE_TERMS = ['All prices exclude VAT.', 'Sold as seen, in the condition described in the inspection report attached.', 'Full payment is due before collection or delivery; ownership passes when payment is received in full.', 'Collection is from the location shown above unless delivery is quoted.', 'Collection on completion of sale is strictly within 14 days. If the asset has not been collected within 14 days, a storage charge of £150 per week will apply.', 'This quote is subject to the unit still being available, and is valid until the date shown.'].join('\n');
  const SALE_INTRO = 'Thank you for your interest. We are pleased to offer the following equipment for sale, subject to the terms below.';
  const bvToday = (a) => (X.fa && X.fa.sched(a) ? X.fa.nbvToday(a) : null);
  function faLine(a) { const FR = X.fleetReg, u = FR && FR.units ? (FR.units().find((x) => FR.norm(x.fa_ref || x.unit) === FR.norm(a.ref)) || null) : null, d = u ? FR.fullDesc(u) : null;
    return { type: 'sale', desc: (d && d.title ? d.title : a.description || 'Asset') + ' – ' + a.ref, fa_id: a.id, qty: 1, rate: '', per: 'each', notes: [d && d.year ? 'Year ' + d.year : '', d && d.chassis ? 'Chassis ' + d.chassis : '', d && d.tank ? 'Tank serial ' + d.tank : '', 'Sold as seen'].filter(Boolean).join(' · ') }; }
  function pickFA(box, cb) {
    const on = (a) => { const FR = X.fleetReg; if (!FR || !FR.units) return null; const u = FR.units().find((x) => FR.norm(x.fa_ref || x.unit) === FR.norm(a.ref)); return u && FR.con(u) ? FR.con(u).customer : null; };
    const list = FAX.filter((a) => !a.disposed_date);
    box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><b>Pick an asset from the fixed asset register</b> <input id="fa_q" placeholder="Search ref or description" style="margin-left:8px"><div style="max-height:320px;overflow:auto;margin-top:6px"><table><thead><tr><th>Asset</th><th>Description</th><th class="n">Cost</th><th class="n">Book value today</th><th></th><th></th></tr></thead><tbody id="fa_rows"></tbody></table></div></div>`;
    const draw = () => { const q = (box.querySelector('#fa_q').value || '').toLowerCase();
      box.querySelector('#fa_rows').innerHTML = list.filter((a) => !q || (a.ref + ' ' + (a.description || '')).toLowerCase().includes(q)).map((a) => { const h = on(a), bv = bvToday(a);
        return `<tr><td><b>${esc(a.ref)}</b></td><td>${esc(a.description || '')}</td><td class="n">${a.cost ? gbp(+a.cost) : '–'}</td><td class="n">${bv != null ? gbp(bv) : '–'}</td><td class="small" style="color:#B45309">${h ? 'on hire to ' + esc(h) : ''}</td><td><button class="mini" data-fa="${a.id}">Use</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">Nothing matches.</td></tr>';
      box.querySelectorAll('[data-fa]').forEach((b) => (b.onclick = () => cb(faLine(list.find((x) => x.id === +b.dataset.fa))))); };
    box.querySelector('#fa_q').oninput = draw; draw();
  }
  function pickStock(box, cb) {
    box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><b>Pick a unit from dealership stock</b><table style="margin-top:6px"><tbody>${STOCK.map((s) => `<tr><td>${esc(s.reg || s.stock_ref || '')}</td><td>${esc(String(s.vehicle_type || '').replace(/_/g, ' '))}</td><td class="small">${s.source === 'ex_fleet' ? 'Ex-fleet' : 'Bought for resale'} · ${esc(String(s.status || '').replace(/_/g, ' '))}</td><td class="n">${s.asking_price ? gbp(s.asking_price) : '<span class="muted">no price</span>'}</td><td><button class="mini" data-sk="${s.id}">Use</button></td></tr>`).join('') || '<tr><td class="muted">No stock for sale.</td></tr>'}</tbody></table></div>`;
    box.querySelectorAll('[data-sk]').forEach((b) => (b.onclick = async () => { b.disabled = true; b.textContent = 'Loading…'; cb(await stockLineFull(STOCK.find((x) => x.id === +b.dataset.sk))); }));
  }

  // action bar styling (quote editor)
  (function () { if (document.getElementById('qbar-css')) return; const c = document.createElement('style'); c.id = 'qbar-css';
    c.textContent = `.qbar{position:sticky;bottom:0;z-index:20;display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;background:#fff;border:1px solid #E3E7EE;border-radius:12px;padding:12px 16px;margin-top:12px;box-shadow:0 -4px 18px rgba(8,41,86,.08)}
      .qgrp{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.qgrp+.qgrp{padding-left:18px;border-left:1px solid #E3E7EE}.qend{margin-left:auto}.qlab{font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#94A3B8;font-weight:600;margin-right:2px}
      .qb{font:inherit;font-size:14px;font-weight:600;border-radius:8px;padding:9px 16px;cursor:pointer;border:1.5px solid transparent;line-height:1.1;transition:background .15s,box-shadow .15s}.qb:hover{box-shadow:0 2px 8px rgba(8,41,86,.15)}.qb:disabled{opacity:.5;cursor:default}
      .qb-pri{background:#082956;color:#fff}.qb-pri:hover{background:#0B3A7A}.qb-acc{background:#F15C16;color:#fff}.qb-acc:hover{background:#D84E0F}.qb-out{background:#fff;color:#082956;border-color:#082956}.qb-out:hover{background:#F1F5FA}
      .qb-ok{background:#16A34A;color:#fff}.qb-ok:hover{background:#15803D}.qb-no{background:#fff;color:#B91C1C;border-color:#FCA5A5}.qb-no:hover{background:#FEF2F2}
      .qb-ghost{background:transparent;color:#475569;border-color:#E3E7EE;font-weight:500}.qb-ghost:hover{background:#F8FAFC}.qb-del{color:#B91C1C}.qlink{font-size:13px;color:#475569}.qok{font-size:13px;color:#15803D;font-weight:600}.qmsg{flex-basis:100%;font-size:12.5px;color:#64748B}.qmsg:empty{display:none}
      .qadd{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 12px}.qtab td{vertical-align:top;padding:10px 8px}.qtab th{font-size:12px;text-transform:uppercase;letter-spacing:.4px;color:#64748B}.qrm{color:#94A3B8;text-decoration:none;font-size:16px}.qrm:hover{color:#B91C1C}
      .qts{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}.qt{border:1px solid #E3E7EE;border-radius:10px;padding:8px 14px;text-align:right;min-width:130px}.qt span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#94A3B8;font-weight:600}.qt b{font-size:16px;color:#082956}.qt i{display:block;font-style:normal;font-size:11.5px;color:#64748B}.qtm{background:#082956;border-color:#082956}.qtm span{color:#FDBA8C}.qtm b{color:#fff;font-size:19px}.qtm i{color:#CBD5E1}`;
    document.head.appendChild(c); })();
  // ---------------- editor ----------------
  let LOCS = [{ name: 'Compton’s Yard', address: 'Grovebury Road, Leighton Buzzard LU7 4TS' }];
  api('locations?select=name,address&active=is.true&order=sort').then((r) => { if (r && r.length) LOCS = r.map((l) => ({ name: l.name.replace("'", '’'), address: l.address || '' })); }).catch(() => {});
  const hoOf = (q) => q.handover || { mode: 'yard', place: LOCS[0].name, address: LOCS[0].address };   // standard: collection from Compton's Yard, on hire and sales
  function editor() {
    const HO = hoOf(CUR), SALE = CUR.division === 'sales';
    const q = CUR, locked = ['Accepted', 'Declined', 'Superseded'].includes(q.status), FR = X.fleetReg, cats = FR ? FR.cats().filter((c) => c.active !== false) : [];
    const deal = P.find((p) => p.id === q.pipeline_id), versions = Q.filter((x) => q.ref && x.ref === q.ref).sort((a, b) => a.version - b.version);
    const inp = (k, ph, t = 'text') => `<input id="qe_${k}" type="${t}" value="${esc(q[k] ?? '')}" placeholder="${ph || ''}" ${locked ? 'disabled' : ''}>`;
    EL.innerHTML = X.head((q.division === 'sales' ? 'Sales quote' : 'Hire quote') + (q.ref ? ' ' + q.ref + ' v' + q.version : ' – new'), (deal ? 'Pipeline: ' + esc(deal.stage) + ' · ' : '') + 'Status: ' + esc(q.status) + (locked ? ' – this version is closed; make a new version to change it.' : '')) +
      `<div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap"><button id="qe_back">← All ${q.division === 'sales' ? 'sales' : 'hire'} quotes</button>${versions.length > 1 ? 'Versions: ' + versions.map((v) => `<a href="#" data-ver="${v.id}" style="${v.id === q.id ? 'font-weight:700' : ''}">v${v.version} (${esc(v.status)})</a>`).join(' · ') : ''}</div>
      <div class="grid2"><div class="card"><h3>Customer</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label style="grid-column:span 2">Customer<input id="qe_customer" list="qe_cl" value="${esc(q.customer || '')}" ${locked ? 'disabled' : ''} placeholder="Start typing – known customers fill in their address and contact"><datalist id="qe_cl">${CUST.map((c) => `<option value="${esc(c)}">`).join('')}</datalist><span id="qe_cfill" class="small" style="font-weight:400"></span></label>
        ${(() => { const a = splitAddr(q.customer_address), d = locked ? 'disabled' : ''; return `<label style="grid-column:span 2">Address line 1<input id="qe_a0" value="${esc(a[0])}" ${d}></label><label style="grid-column:span 2">Address line 2<input id="qe_a1" value="${esc(a[1])}" ${d}></label>
        <label>Town / city<input id="qe_a2" value="${esc(a[2])}" ${d}></label><label>County<input id="qe_a3" value="${esc(a[3])}" ${d}></label><label>Postcode<input id="qe_a4" value="${esc(a[4])}" style="text-transform:uppercase" ${d}></label><span></span>`; })()}
        <label>Contact${inp('contact_name')}</label><label>Phone${inp('contact_phone')}</label><label>Email${inp('contact_email', '', 'email')}</label><label>Site / delivery to${inp('site')}</label></div></div>
        <div class="card"><h3>Quote</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Date${inp('quote_date', '', 'date')}</label><label>Valid until${inp('valid_until', '', 'date')}</label>
        <label style="grid-column:span 2">Opening line${inp('intro')}</label>
        ${true ? `<label>${SALE ? 'Collection / delivery' : 'Delivery / collection'}<select id="qe_ho" ${locked ? 'disabled' : ''}>${LOCS.map((l) => `<option value="${esc(l.name)}" ${HO.mode !== 'delivery' && HO.place === l.name ? 'selected' : ''}>Collection from ${esc(l.name)}</option>`).join('')}<option value="__del" ${HO.mode === 'delivery' ? 'selected' : ''}>Delivery to the customer's site</option></select></label>
        <label>${HO.mode === 'delivery' ? 'Delivery address <span class="small muted">(add the delivery charge as a line)</span>' : 'Collection address'}<input id="qe_hoa" value="${esc(HO.mode === 'delivery' ? (HO.address || CUR.site || '') : (HO.address || ''))}" ${locked ? 'disabled' : ''}></label>` : ''}
        <label style="grid-column:span 2;display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" id="qe_showp" style="width:auto" ${q.show_prices !== false ? 'checked' : ''} ${locked ? 'disabled' : ''}> Show prices on this quote <span class="small muted">– untick to send details without any prices. A single price left blank also shows nothing.</span></label>
        ${q.id && q.share_token ? `<div style="grid-column:span 2" class="small">${q.signed_at ? `<b style="color:#15803D">✓ Accepted and signed online</b> by ${esc(q.signed_name || '')}${q.signed_position ? ', ' + esc(q.signed_position) : ''} on ${new Date(q.signed_at).toLocaleString('en-GB')}${q.signed_po ? ' · PO ' + esc(q.signed_po) : ''}${q.signed_date ? ' · ' + (q.division === 'sales' ? 'collection / delivery ' : 'start ') + new Date(q.signed_date).toLocaleDateString('en-GB') : ''}${q.signature ? `<div><img src="${q.signature}" style="max-height:60px;margin-top:4px;background:#fff;border:1px solid #E3E7EE;border-radius:6px;padding:4px"></div>` : ''}` : q.status === 'Sent' ? `Online link for the customer to view and sign${q.viewed_at ? ' · <b>opened ' + new Date(q.viewed_at).toLocaleString('en-GB') + '</b>' : ' · not opened yet'} <button class="mini" id="qe_link">Copy link</button>` : ''}</div>` : ''}</div></div></div>
      ${(() => { const SALE = q.division === 'sales', ap = CHG.filter((c) => (c.applies || 'both') === 'both' || c.applies === (SALE ? 'sales' : 'hire'));
        return `<div class="card"><h3>${SALE ? 'Units for sale' : 'Equipment for hire'}</h3>
        ${locked ? '' : `<div class="qadd">${SALE ? '<button class="mini pri2" id="qa_st" title="A unit in dealership stock – brings its description and inspection report">+ A unit from dealership stock</button><button class="mini" id="qa_sl" title="A unit we don’t have (yet) – brings the photos and specification saved in the Spec library">+ From spec library</button><button class="mini" id="qa_fa" title="A unit on the fixed asset register that is not in sales stock yet">+ A fleet asset</button>'
          : '<button class="mini pri2" id="qa_fleet" title="An available unit on the fleet register">+ A unit from our fleet</button><button class="mini" id="qa_ord" title="Kit we have ordered that has not arrived yet">+ Kit on order</button><button class="mini" id="qa_cat" title="Quote a type of unit – photos and specification come from the typical unit in the Spec library">+ By category</button><button class="mini" id="qa_sl" title="A specific unit saved in the Spec library – brings its photos and specification">+ From spec library</button><button class="mini" id="qa_fh" title="Something we do not have yet – type the description">+ Not in the fleet yet</button><button class="mini" id="qa_an" title="New kit priced up in the deal analyser">+ From the deal analyser</button>'}</div><div id="qa_pick"></div>`}
        <table class="qtab"><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">${SALE ? 'Price £' : 'Rate £ a week'}</th>${SALE ? '' : '<th class="n">Min term (months)</th>'}<th class="n">Total</th><th></th></tr></thead><tbody id="qe_lines"></tbody></table>
        <div style="margin-top:12px;background:#F4F7FC;border:1px solid #DCE3EE;border-left:4px solid #F15C16;border-radius:10px;padding:10px 14px">
          <div style="font-weight:700;color:#082956;font-size:13px;margin-bottom:2px">${SALE ? 'Availability' : 'Availability and maintenance'} <span class="small muted" style="font-weight:400">– shown on the quote</span></div>
          <div class="form" style="display:grid;grid-template-columns:1fr 1.6fr;gap:8px">
          <label>Ready from <span class="small muted">– blank: not shown</span><span style="display:flex;gap:6px"><input id="qe_ready_from" type="date" value="${esc(q.ready_from || '')}" ${locked ? 'disabled' : ''} title="Pick the 1st of a month to show just the month, e.g. July 2027">${locked ? '' : '<button class="mini" id="qe_rnow" type="button" title="Ready now">Now</button>'}</span></label>
          <label>Availability note <span class="small muted">– optional</span><input id="qe_ready_note" value="${esc(q.ready_note || '')}" placeholder="e.g. New build – chassis slot confirmed" ${locked ? 'disabled' : ''}></label>
          ${SALE ? '' : `<label>Maintenance <span class="small muted">– shown on the quote</span><select id="qe_mt" ${locked ? 'disabled' : ''}><option value="">– not shown –</option>${['Included', 'Not included'].map((o) => `<option ${(q.maintenance || {}).status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
          <label>Maintenance note <span class="small muted">– optional</span><input id="qe_mtn" value="${esc((q.maintenance || {}).note || '')}" placeholder="e.g. Servicing, inspections and repairs by our workshops – tyres and damage extra" ${locked ? 'disabled' : ''}></label>`}
          <div style="grid-column:span 2" class="small muted">Pick the 1st of the month to show just the month (“Ready from July 2027”). A date more than a week away on a sales quote adds “Need cover while we build your new unit? Hire one…”.</div></div></div></div>
        <div class="card"><h3>Extras</h3><div class="hint">Charged on top of the ${SALE ? 'sale price' : 'hire'} and logged separately from it. Standard prices come from Admin → Lists &amp; prices. Leave a price blank to show the line with no price – for example collection from our depot.</div>
        ${locked ? '' : `<div class="qadd">${ap.length ? ap.map((c) => `<button class="mini" data-chg="${esc(c.name)}" data-pr="${c.standard_price ?? ''}" data-per="${/week/.test(c.unit) ? 'week' : 'each'}" title="${c.standard_price != null ? 'Standard price ' + gbp(c.standard_price) + ' ' + esc(c.unit) : 'No standard price set yet'}">+ ${esc(c.name)}</button>`).join('') : CHARGES.map((c) => `<button class="mini" data-chg="${esc(c)}">+ ${esc(c)}</button>`).join('')}<button class="mini" id="qa_free" title="Any line – leave the price blank to show no price">+ Any other line</button></div>`}
        <table class="qtab"><thead><tr><th>Extra</th><th class="n">Qty</th><th class="n">Price £</th><th>Charged</th><th class="n">Total</th><th></th></tr></thead><tbody id="qe_extras"></tbody></table>
        <div id="qe_tot" style="margin-top:12px"></div></div>`; })()}
      <div class="card" id="qe_pics" style="display:none"></div>
      <div class="card"><h3>Terms</h3><textarea id="qe_terms" rows="5" style="width:100%" ${locked ? 'disabled' : ''}>${esc(q.terms || '')}</textarea></div>
      <div class="qbar">
        ${(() => { const al = altOf(q); return al ? `<div class="qgrp"><span class="qlab" style="color:#B45309">⇄ Either/or</span><a href="#" class="qlink" id="qe_alt" title="Offered on the same quotation – the customer takes one or the other; accepting one declines the other">${SALE ? 'Hire' : 'Sale'} option ${esc(al.ref)}${al.version > 1 ? ' v' + al.version : ''} · ${esc(al.status)} – open</a></div>` : locked ? '' : `<div class="qgrp"><button class="qb qb-ghost" id="qe_addalt" title="Offer the same unit ${SALE ? 'on hire' : 'to buy outright'} on this quote – it is kept as its own ${SALE ? 'hire' : 'sales'} quote for the pipeline">+ ${SALE ? 'Rather hire? Add a hire option' : 'Rather buy? Add a purchase option'}</button></div>`; })()}
        <div class="qgrp">${locked ? '' : '<button class="qb qb-pri" id="qe_save">Save</button>'}<button class="qb qb-out" id="qe_pdf" title="Opens the quotation to check – nothing is sent or marked">${q.status === 'Draft' && !locked ? 'Preview quote PDF' : 'Quote PDF'}</button><button class="qb qb-out" id="qe_mail" title="Makes the PDF and opens an email to the customer with it, and the accept-online link">✉ Email quote</button>${q.status === 'Draft' && !locked ? '<button class="qb qb-acc" id="qe_sent" title="When you have checked the PDF and sent it to the customer">Mark as sent</button>' : ''}</div>
        ${q.id && !locked ? '<div class="qgrp"><span class="qlab">Customer’s answer</span><button class="qb qb-ok" id="qe_acc">✓ Accepted</button><button class="qb qb-no" id="qe_dec">✕ Declined</button></div>' : ''}
        ${q.status === 'Accepted' && (q.lines || []).some((l) => l.type !== 'hire') ? '<div class="qgrp"><span class="qlab">Invoicing</span>' + (q.invoice_no ? `<span class="qok">Invoiced ${esc(q.invoice_no)} · ${new Date(q.invoiced_at).toLocaleDateString('en-GB')}${q.paid_at ? ' · paid ' + new Date(q.paid_at).toLocaleDateString('en-GB') : ''}</span>${q.paid_at ? '' : '<button class="qb qb-out" id="qe_paid">Mark as paid</button>'}` : '<button class="qb qb-out" id="qe_dep">Deposit invoice</button><button class="qb qb-acc" id="qe_fin">Final invoice</button><a href="#" class="qlink" id="qe_inv" title="If the invoice was raised in Xero by hand">already invoiced in Xero?</a>') + '<span id="qe_invs" class="small"></span></div>' : ''}
        ${q.status === 'Accepted' && (q.lines || []).some((l) => l.type === 'hire') ? '<div class="qgrp"><span class="qlab">Hire</span>' + (HA.find((h) => h.quote_id === q.id) ? `<a class="qb qb-out" style="text-decoration:none" href="#/p-agreements?a=${HA.find((h) => h.quote_id === q.id).id}">Hire agreement ${esc(HA.find((h) => h.quote_id === q.id).ref)} (${esc(HA.find((h) => h.quote_id === q.id).status)})</a>` : '<button class="qb qb-acc" id="qe_ha">Raise hire agreement</button>') + '</div>' : ''}
        <div class="qgrp qend">${q.id ? '<button class="qb qb-ghost" id="qe_ver">New version</button><button class="qb qb-ghost" id="qe_dup" title="Same equipment, prices, photos and wording on a new quote for a different customer">Duplicate for another customer</button>' : ''}${q.id && q.status === 'Draft' ? '<button class="qb qb-ghost qb-del" id="qe_del">Delete draft</button>' : ''}${deal ? `<a href="#/p-pipeline" class="qlink">Open in pipeline (${esc(deal.ref)})</a>` : ''}</div>
        <div id="qe_msg" class="qmsg"></div></div>`;
    lines(); wire(locked);
  }
  function lines() {
    const q = CUR, locked = ['Accepted', 'Declined', 'Superseded'].includes(q.status), tb = $('qe_lines'), te = $('qe_extras'); if (!tb) return;
    setTimeout(() => picPanel(locked), 0);
    const dis = locked ? 'disabled' : '', SALE = q.division === 'sales', rm = (i) => (locked ? '' : `<a href="#" data-rm="${i}" class="qrm" title="Remove">✕</a>`);
    const main = q.lines.map((l, i) => [l, i]).filter(([l]) => l.type !== 'charge'), ext = q.lines.map((l, i) => [l, i]).filter(([l]) => l.type === 'charge');
    tb.innerHTML = main.map(([l, i]) => { const hire = l.type === 'hire', tot = hire ? (+l.qty || 0) * (+l.rate || 0) * 52 / 12 : (+l.qty || 0) * (+l.rate || 0);
      const st = l.stock_id && !l.fa_id ? STOCK.find((x) => x.id === l.stock_id) : null, pr = (+l.qty || 1) * (+l.rate || 0);
      return `<tr><td style="min-width:380px"><input data-l="${i}" data-k="desc" value="${esc(l.desc || '')}" placeholder="${hire ? 'What we are hiring, e.g. 26t jetvac combination unit' : 'Unit title'}" ${dis}>
          ${l.units && l.units.length ? `<div class="small muted" style="margin-top:4px">Units: ${esc(l.units.join(', '))}</div>` : ''}
          <textarea data-l="${i}" data-k="notes" rows="${hire ? 2 : 4}" placeholder="${hire ? 'Description shown on the quote (optional)' : 'Full description shown on the quote and invoice'}" style="margin-top:6px" ${dis}>${esc(l.notes || '')}</textarea>
          ${st ? `<div class="small" style="color:#64748B;margin-top:4px">Internal only – bought for resale${st.cost != null ? ' · cost ' + gbp(+st.cost) + (l.rate !== '' ? ' · margin <b style="color:' + (pr - st.cost >= 0 ? '#15803D' : '#b3261e') + '">' + gbp(pr - st.cost) + '</b>' : '') : ''}</div>` : ''}</td>
        <td class="n"><input data-l="${i}" data-k="qty" type="number" min="1" value="${l.qty ?? 1}" style="width:64px" ${dis}></td><td class="n"><input data-l="${i}" data-k="rate" type="number" step="0.01" value="${l.rate ?? ''}" style="width:110px" ${dis}></td>
        ${SALE ? '' : `<td class="n">${hire ? `<input data-l="${i}" data-k="term" type="number" min="0" value="${l.term ?? ''}" style="width:64px" ${dis}>` : ''}</td>`}
        <td class="n"><b>${gbp(tot)}</b><div class="small muted">${hire ? 'a month' : ''}</div></td><td>${rm(i)}</td></tr>`; }).join('') || `<tr><td colspan="6" class="muted">${SALE ? 'Add the unit you are selling with the buttons above.' : 'Add the equipment with the buttons above.'}</td></tr>`;
    te.innerHTML = ext.map(([l, i]) => { const tot = l.per === 'week' ? (+l.qty || 0) * (+l.rate || 0) * 52 / 12 : (+l.qty || 0) * (+l.rate || 0);
      return `<tr><td style="min-width:300px"><input data-l="${i}" data-k="desc" value="${esc(l.desc || '')}" placeholder="e.g. Delivery to site" ${dis}><input data-l="${i}" data-k="notes" value="${esc(l.notes || '')}" placeholder="Note (optional)" class="small" style="margin-top:4px" ${dis}></td>
        <td class="n"><input data-l="${i}" data-k="qty" type="number" min="1" value="${l.qty ?? 1}" style="width:64px" ${dis}></td><td class="n"><input data-l="${i}" data-k="rate" type="number" step="0.01" value="${l.rate ?? ''}" style="width:110px" ${dis}></td>
        <td><select data-l="${i}" data-k="per" ${dis} style="width:auto"><option value="each" ${l.per !== 'week' ? 'selected' : ''}>once</option><option value="week" ${l.per === 'week' ? 'selected' : ''}>per week</option></select></td>
        <td class="n"><b>${gbp(tot)}</b><div class="small muted">${l.per === 'week' ? 'a month' : ''}</div></td><td>${rm(i)}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted">No extras.</td></tr>';
    [tb, te].forEach((T) => { T.querySelectorAll('[data-l]').forEach((x) => (x.oninput = x.onchange = () => { const l = q.lines[+x.dataset.l], k = x.dataset.k; l[k] = ['qty', 'rate', 'term'].includes(k) ? (x.value === '' ? '' : +x.value) : x.value; if (x.tagName === 'SELECT') lines(); else tot(); }));
      T.querySelectorAll('[data-rm]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); q.lines.splice(+a.dataset.rm, 1); lines(); })); });
    tot();
  }
  function tot() {
    const q = CUR, t = totals(q), b = $('qe_tot'); if (!b) return;
    const ch = (q.lines || []).filter((l) => l.type === 'charge'), once = ch.filter((l) => l.per !== 'week').reduce((x, l) => x + (+l.qty || 0) * (+l.rate || 0), 0), wkx = ch.filter((l) => l.per === 'week').reduce((x, l) => x + (+l.qty || 0) * (+l.rate || 0), 0);
    const hireWk = t.weekly - wkx, box = (l, v, s, main) => `<div class="qt${main ? ' qtm' : ''}"><span>${l}</span><b>${v}</b>${s ? `<i>${s}</i>` : ''}</div>`;
    b.innerHTML = `<div class="qts">${q.division === 'sales'
      ? box('Unit price', gbp(t.sale)) + box('Extras', gbp(once + wkx * 52 / 12), wkx ? 'incl. weekly extras for a month' : '') + box('Total', gbp(t.sale + once + wkx * 52 / 12), 'ex VAT', 1)
      : box('Hire', gbp(hireWk) + ' / week', gbp(hireWk * 52 / 12) + ' a month') + box('Weekly extras', gbp(wkx) + ' / week', gbp(wkx * 52 / 12) + ' a month') + box('One-off extras', gbp(once)) + box('Per month', gbp(t.monthly), 'ex VAT' + (t.contract ? ' · ' + gbp(t.contract) + ' over the minimum term' : ''), 1)}</div>`;
  }

  function fleetPicker(box) {
    const FR = X.fleetReg, cats = FR.cats().filter((c) => c.active !== false);
    let cid = cats[0] && cats[0].id;
    const draw = () => { const c = FR.cat(cid), av = FR.units().filter((u) => u.category_id === cid && (!FR.forHire || FR.forHire(u)) && FR.status(u) === 'Available');
      box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><div class="form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
        <label>Category <select id="fp_c">${cats.map((x) => { const n = FR.units().filter((u) => u.category_id === x.id && FR.status(u) === 'Available').length; return `<option value="${x.id}" ${x.id === cid ? 'selected' : ''}>${esc(x.name)} (${n} available)</option>`; }).join('')}</select></label>
        <label>Qty <input id="fp_q" type="number" min="1" value="1" style="width:70px"></label><label>£/week <input id="fp_r" type="number" step="0.01" value="${c.default_weekly_rate ?? ''}" style="width:100px"></label>
        <label>Min term (months) <input id="fp_t" type="number" value="${c.min_term_months ?? ''}" style="width:80px"></label><button class="pri2" id="fp_add">Add to quote</button><button id="fp_x">Close</button></div>
        <div class="small" style="margin-top:8px">${av.length ? 'Optional – pick the actual units (ticking sets the qty): ' + av.map((u) => `<label style="display:inline-block;margin:2px 8px 2px 0"><input type="checkbox" data-u="${esc(u.unit)}"> ${esc(u.unit)}</label>`).join('') : '<span class="muted">No units of this type are free right now – you can still quote it (e.g. coming off hire or new build).</span>'}${(() => { const AV = X.availability; if (!AV) return ''; const soon = FR.units().filter((u) => u.category_id === cid && (!FR.forHire || FR.forHire(u)) && FR.status(u) !== 'Available' && u.status !== 'For sale').map((u) => [u, AV.freeFrom(u)]).filter(([, f]) => f).sort((a, b) => (a[1] < b[1] ? -1 : 1)).slice(0, 8);
          return soon.length ? '<div class="muted" style="margin-top:4px">Coming free: ' + soon.map(([u, f]) => esc(u.unit) + ' from ' + new Date(f).toLocaleDateString('en-GB')).join(' · ') + ' – <a href="#/p-availability?cat=' + cid + '">see the planner</a></div>' : ''; })()}</div></div>`;
      $('fp_c').onchange = (e) => { cid = +e.target.value; draw(); };
      box.querySelectorAll('[data-u]').forEach((x) => (x.onchange = () => { const n = box.querySelectorAll('[data-u]:checked').length; if (n) $('fp_q').value = n; }));
      $('fp_x').onclick = () => (box.innerHTML = '');
      $('fp_add').onclick = () => { const units = [...box.querySelectorAll('[data-u]:checked')].map((x) => x.dataset.u);
        CUR.lines.push({ type: 'hire', cat_id: cid, desc: c.name, units, qty: +$('fp_q').value || 1, rate: $('fp_r').value === '' ? '' : +$('fp_r').value, per: 'week', term: $('fp_t').value === '' ? '' : +$('fp_t').value, notes: c.spec || '' });
        box.innerHTML = ''; lines(); }; };
    draw();
  }
  function read() { const q = CUR; if ($('qe_a0')) q.customer_address = [0, 1, 2, 3, 4].map((i) => $('qe_a' + i).value.trim()).map((v, i) => (i === 4 ? v.toUpperCase() : v)).filter(Boolean).join('\n') || null;
    ['customer', 'contact_name', 'contact_phone', 'contact_email', 'site', 'quote_date', 'valid_until', 'intro', 'ready_from', 'ready_note'].forEach((k) => { const e = $('qe_' + k); if (e) q[k] = e.value.trim() || null; }); if ($('qe_terms')) q.terms = $('qe_terms').value; if ($('qe_showp')) q.show_prices = $('qe_showp').checked;
    if ($('qe_mt')) q.maintenance = $('qe_mt').value ? { status: $('qe_mt').value, note: $('qe_mtn').value.trim() || null } : null;
    if ($('qe_ho')) { const v = $('qe_ho').value; if (v === '__del') q.handover = { mode: 'delivery', address: $('qe_hoa').value.trim() }; else { const L = LOCS.find((l) => l.name === v) || LOCS[0], was = hoOf(q); q.handover = { mode: 'yard', place: L.name, address: was.place === L.name && was.mode !== 'delivery' ? $('qe_hoa').value.trim() : L.address }; } } }
  function wire(locked) {
    // a customer we have quoted before: fill in the address and contact from their last quote (only into empty boxes)
    // a customer we know: fill the address and contact from the CRM (then their last quote, hire agreement or invoice) – only into empty boxes
    if ($('qe_customer') && !locked) $('qe_customer').onchange = async () => { const nm = $('qe_customer').value.trim(); if (!nm || $('qe_customer').dataset.filled === nm) return; $('qe_customer').dataset.filled = nm; const ci = await custInfo(nm); const h = $('qe_cfill'); if (!ci) { if (h) h.innerHTML = '<span class="muted">New customer – their details are saved to Customers when you save this quote.</span>'; return; }
      if (ci.name && ci.name !== nm) { $('qe_customer').value = ci.name; $('qe_customer').dataset.filled = ci.name; }
      const a = splitAddr(ci.address); if (ci.address && ![0, 1, 2, 3, 4].some((i) => $('qe_a' + i).value.trim())) a.forEach((v, i) => { $('qe_a' + i).value = v; });
      const put = (c) => { if (!c) return; [['contact_name', c.name], ['contact_phone', c.phone], ['contact_email', c.email]].forEach(([k, v]) => { const e = $('qe_' + k); if (e && !e.value.trim() && v) e.value = v; }); };
      put(ci.contact); if ($('qe_site') && !$('qe_site').value.trim() && ci.site) $('qe_site').value = ci.site;
      if (h) { h.innerHTML = '<span style="color:#15803D">✓ Filled from ' + esc(ci.from) + '</span>' + (ci.contacts.length > 1 ? ' · other contacts: ' + ci.contacts.slice(1).map((c, i) => `<a href="#" data-oc="${i + 1}">${esc(c.name)}</a>`).join(', ') : '');
        h.querySelectorAll('[data-oc]').forEach((x) => (x.onclick = (e) => { e.preventDefault(); const c = ci.contacts[+x.dataset.oc]; ['contact_name', 'contact_phone', 'contact_email'].forEach((k) => { $('qe_' + k).value = ''; }); put(c); })); } };
    $('qe_back').onclick = () => { DIV = CUR.division || DIV; const h = '#/p-quotes?div=' + DIV; if (location.hash !== h) location.hash = h; else { CUR = null; list(); } };
    EL.querySelectorAll('[data-ver]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === +a.dataset.ver))); editor(); }));
    if (!locked) {
      if ($('qa_fleet')) $('qa_fleet').onclick = () => fleetPicker($('qa_pick'));
      if ($('qa_an')) $('qa_an').onclick = () => pickDeal($('qa_pick'), (ls, d) => { CUR.lines.push(...ls); CUR.source = CUR.source === 'blank' ? 'analyser' : CUR.source; CUR.fleet_deal_id = d.id; if (!CUR.customer && d.customer) { CUR.customer = d.customer.trim(); $('qe_customer').value = CUR.customer; } $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_fa')) $('qa_fa').onclick = () => pickFA($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_st')) $('qa_st').onclick = () => pickStock($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_sl')) $('qa_sl').onclick = async () => { const box = $('qa_pick'); if (!X.specLib) { box.innerHTML = '<div class="hint">The Spec library is still loading – try again in a moment.</div>'; return; }
        box.innerHTML = '<div class="small muted">Loading the Spec library…</div>'; if (X.tax) await X.tax.load(); const FRu = X.fleetReg ? X.fleetReg.units() || [] : [], uOf = (s) => s.asset_id ? FRu.find((u) => u.id === s.asset_id) : null, L = ((await X.specLib.list(CUR.division !== 'sales')) || []).filter((s) => !s.asset_id || (uOf(s) && ((s.photos || []).length || (s.spec || []).length)));
        box.innerHTML = `<div class="box2" style="padding:10px;margin-bottom:10px"><b>Pick from the Spec library</b> <span class="small muted">– its photos, specification and description go on the quote</span>${L.length ? `<table style="margin-top:6px"><tbody>${L.map((s) => `<tr><td><b>${esc(s.name || '')}</b>${s.asset_id ? ' <span class="small muted">(fleet unit – adds ' + esc(uOf(s).unit) + ')</span>' : ''}${s.typical ? ' <span class="small muted">(typical unit)</span>' : ''}</td><td class="small">${esc((X.tax && X.tax.label(s.category_id, s.subgroup_id)) || '')}</td><td class="small muted">${(s.photos || []).length} photos · ${(s.spec || []).length} details</td><td><button class="mini pri2" data-sl="${s.id}">Add</button></td></tr>`).join('')}</tbody></table>` : '<div class="small muted" style="margin-top:6px">Nothing saved in the Spec library yet.</div>'}</div>`;
        box.querySelectorAll('[data-sl]').forEach((b) => (b.onclick = () => { const s = L.find((x) => String(x.id) === b.dataset.sl); if (!s) return;
          const g = s.category_id && X.tax ? X.tax.group(s.category_id) : null, sb = s.subgroup_id && X.tax ? X.tax.sub(s.subgroup_id) : null;
          CUR.lines.push(CUR.division === 'sales' ? { type: 'sale', desc: s.name || '', spec_id: s.id, cat_id: s.category_id || null, sub_id: s.subgroup_id || null, qty: 1, rate: '', notes: '' }
            : { type: 'hire', desc: s.asset_id ? (X.tax && X.tax.label(s.category_id, s.subgroup_id)) || s.name || '' : s.name || '', spec_id: s.id, units: s.asset_id ? [uOf(s).unit] : undefined, cat_id: s.category_id || null, sub_id: s.subgroup_id || null, qty: 1, rate: sb && sb.default_weekly_rate != null ? +sb.default_weekly_rate : g && g.default_weekly_rate != null ? +g.default_weekly_rate : '', per: 'week', term: (g && g.min_term_months) || '', notes: '' });
          box.innerHTML = ''; lines(); })); };
      EL.querySelectorAll('[data-chg]').forEach((b) => (b.onclick = () => { CUR.lines.push({ type: 'charge', desc: b.dataset.chg, qty: 1, rate: b.dataset.pr === undefined || b.dataset.pr === '' ? '' : +b.dataset.pr, per: b.dataset.per || 'each' }); lines(); }));
      if ($('qa_ord')) $('qa_ord').onclick = () => pickOrder($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_cat')) $('qa_cat').onclick = async () => { await X.tax.load(); let pb = $('qa_catbox'); if (pb) { pb.remove(); return; }
        $('qa_cat').insertAdjacentHTML('afterend', `<div id="qa_catbox" class="box2" style="padding:10px;margin:8px 0"><b>Quote by category</b><div class="hint">The quote shows the photos and typical specification from Hire range. Set them up there first if the profile is missing.</div><div style="display:flex;gap:8px;align-items:center;margin-top:6px">${X.tax.pickHtml('qa_catpick', null, null)}<button class="mini pri2" id="qa_catadd">Add</button></div></div>`);
        $('qa_catadd').onclick = () => { const v = X.tax.parse($('qa_catpick').value); if (!v.category_id) return; const g = X.tax.group(v.category_id), s = v.subgroup_id ? X.tax.sub(v.subgroup_id) : null;
          const rate = s && s.default_weekly_rate != null ? +s.default_weekly_rate : g && g.default_weekly_rate != null ? +g.default_weekly_rate : '';
          CUR.lines.push({ type: 'hire', desc: X.tax.label(v.category_id, v.subgroup_id), cat_id: v.category_id, sub_id: v.subgroup_id, qty: 1, rate, per: 'week', term: (g && g.min_term_months) || '', notes: '' }); lines(); }; };
      if ($('qa_fh')) $('qa_fh').onclick = () => { CUR.lines.push({ type: 'hire', desc: '', qty: 1, rate: '', per: 'week', term: '', notes: '' }); lines(); };
      if ($('qa_free')) $('qa_free').onclick = () => { CUR.lines.push({ type: 'charge', desc: '', qty: 1, rate: '', per: 'each' }); lines(); };
      if ($('qa_col')) $('qa_col').onclick = () => { CUR.lines.push({ type: 'charge', desc: 'Collection from our depot', notes: 'Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS', qty: 1, rate: '', per: 'each' }); lines(); };
      if ($('qe_ho')) $('qe_ho').onchange = () => { read(); editor(); };
      if ($('qe_link')) $('qe_link').onclick = () => { const u = linkFor(CUR); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => msg('Link copied – paste it into your email.'), () => prompt('Copy this link', u)); };
      $('qe_save').onclick = async () => { read(); if (await save()) msg('Saved – pipeline deal ' + CUR.ref + ' updated.'); };
    }
    if ($('qe_addalt')) $('qe_addalt').onclick = addOption;
    if ($('qe_alt')) $('qe_alt').onclick = (e) => { e.preventDefault(); const al = altOf(CUR); if (al) { CUR = JSON.parse(JSON.stringify(al)); DIV = CUR.division || DIV; editor(); } };
    if ($('qe_rnow')) $('qe_rnow').onclick = () => { $('qe_ready_from').value = today(); };
    $('qe_pdf').onclick = async () => { if (!locked) { read(); if (!(await save())) return; } pdf(CUR, { noPrint: CUR.status === 'Draft' });
      if (CUR.status === 'Draft') msg('Preview opened – check it, then press “Mark as sent” once it has gone to the customer.'); };
    // emailing it is sending it: a draft is marked as sent, so the accept-online link in the email works (drafts can't be opened online)
    if ($('qe_mail')) $('qe_mail').onclick = async () => { if (!locked) { read(); if (!(await save())) return; } const wasDraft = CUR.status === 'Draft'; pdf(CUR, { noPrint: true, email: true });
      if (wasDraft) { await setStatus('Sent', { sent_at: new Date().toISOString() }, { stage: 'Quoted', next_action: 'Follow up quote ' + CUR.ref + ' v' + CUR.version, next_action_date: addDays(today(), 5) });
        msg('Email opened with the quote, and the quote is marked as sent so its online link works – follow-up set in the pipeline for ' + new Date(addDays(today(), 5)).toLocaleDateString('en-GB') + '.'); } };
    if ($('qe_sent')) $('qe_sent').onclick = async () => { read(); if (!(await save())) return;
      { await setStatus('Sent', { sent_at: new Date().toISOString() }, { stage: 'Quoted', next_action: 'Follow up quote ' + CUR.ref + ' v' + CUR.version, next_action_date: addDays(today(), 5) }); msg('Marked as sent – follow-up set in the pipeline for ' + new Date(addDays(today(), 5)).toLocaleDateString('en-GB') + '.'); } };
    if ($('qe_acc')) $('qe_acc').onclick = async () => { const who = prompt('Who accepted it? (name, and PO number if they gave one)', CUR.contact_name || ''); if (who === null) return; read(); if (!(await save())) return;
      await setStatus('Accepted', { accepted_at: new Date().toISOString(), accepted_by: who || null }, { stage: 'Agreed', next_action: 'Raise hire agreement / order for ' + CUR.ref, next_action_date: today() }); afterAccept(); };
    if ($('qe_ha')) $('qe_ha').onclick = raisePanel;
    if ($('qe_inv')) $('qe_inv').onclick = (e) => { e.preventDefault(); invoiceDialog(); };
    if ($('qe_dep') && X.invoices) $('qe_dep').onclick = () => X.invoices.deposit(CUR, () => editor());
    if ($('qe_fin') && X.invoices) $('qe_fin').onclick = () => X.invoices.final(CUR, null);
    if ($('qe_invs') && X.invoices && CUR.id) X.invoices.forQuote(CUR.id).then((L) => { const b = $('qe_invs'); if (b && L.length) b.innerHTML = ' · ' + L.map((i) => `<a href="#/p-invoices">${esc(i.kind)} ${esc(i.number || 'draft')} ${gbp(i.total)}${i.status === 'PAID' ? ' paid' : ''}</a>`).join(' · '); });
    if ($('qe_paid')) $('qe_paid').onclick = async () => { const d = prompt('Date the payment was received', today()); if (d === null) return; const dt = d || today();
      await api('quotes?id=eq.' + CUR.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ paid_at: dt }) });
      for (const l of (CUR.lines || []).filter((l) => l.stock_id)) await api('stock?id=eq.' + l.stock_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ paid_at: dt }) });
      if (CUR.pipeline_id) await api('pipeline?id=eq.' + CUR.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ next_action: null, next_action_date: null }) }).catch(() => {});
      await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === CUR.id))); editor(); msg('Payment recorded.'); };
    if ($('qe_dec')) $('qe_dec').onclick = async () => { const why = prompt('Why did they decline? (e.g. price, timing, went elsewhere)'); if (why === null) return; read(); if (!(await save())) return;
      await setStatus('Declined', {}, { stage: 'Lost', lost_reason: why || 'Not given' }); msg('Declined – pipeline deal marked Lost.'); };
    if ($('qe_ver')) $('qe_ver').onclick = async () => { read(); const maxV = Math.max(...Q.filter((x) => x.ref === CUR.ref).map((x) => x.version)), base = CUR;
      if (base.status === 'Draft' && !locked) await save();
      const nv = Object.assign(JSON.parse(JSON.stringify(base)), { id: null, version: maxV + 1, status: 'Draft', quote_date: today(), valid_until: addDays(today(), 30), sent_at: null, accepted_at: null, accepted_by: null });
      for (const old of Q.filter((x) => x.ref === base.ref && ['Draft', 'Sent'].includes(x.status))) await api('quotes?id=eq.' + old.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Superseded' }) });
      CUR = nv; await save(); msg('Version ' + nv.version + ' started – earlier open versions are marked superseded.'); };
    // same kit for a different customer: a fresh quote (own ref, own pipeline deal, version 1) with the lines, photos and wording copied – customer left blank to pick
    if ($('qe_dup')) $('qe_dup').onclick = () => { if (!locked) read(); const b = JSON.parse(JSON.stringify(CUR)), from = b.ref + (b.version > 1 ? ' v' + b.version : '') + ' (' + (b.customer || '') + ')';
      CUR = fresh({ division: b.division || DIV, intro: b.intro, terms: b.terms, lines: b.lines || [], show_prices: b.show_prices, handover: b.handover || null, photo_pick: b.photo_pick || null, maintenance: b.maintenance || null,
        ready_from: b.ready_from || null, ready_note: b.ready_note || null, source: b.source || 'blank' });
      DIV = CUR.division; editor(); msg('Copied from ' + from + ' – pick the new customer, check the prices, then Save. It gets its own quote number.'); const c = $('qe_customer'); if (c) c.focus(); };
    if ($('qe_del')) $('qe_del').onclick = async () => { if (!confirm('Delete this draft?')) return; await api('quotes?id=eq.' + CUR.id, { method: 'DELETE' }); await load(); CUR = null; list(); };
  }
  const msg = (t) => { const m = $('qe_msg'); if (m) m.textContent = t; };
  // accepted: sales are invoiced next (that is when stock, registers and cash flow update); hire goes to a hire agreement
  function afterAccept() {
    const q = CUR, sale = (q.lines || []).some((l) => l.type === 'sale'), hire = (q.lines || []).some((l) => l.type === 'hire');
    if (hire) raisePanel(); else msg('Accepted – pipeline moved to Agreed.' + (sale ? ' Raise the invoice, then press “Mark as invoiced”.' : ''));
  }
  // ---- invoicing (manual until Xero is connected) ----
  function invoiceDialog() {
    const q = CUR, t = totals(q), net = Math.round(((t.sale || 0) + (t.oneoff || 0)) * 100) / 100, sales = (q.lines || []).filter((l) => l.type === 'sale');
    if (!X.dispose) { alert('The disposals module is not loaded – refresh the page.'); return; }
    const bg = X.dispose.dialog('Mark ' + esc(q.ref) + ' as invoiced', `<div class="note"><b>1.</b> Raise the invoice in Xero to <b>${esc(q.customer || '')}</b>:<br>${(q.lines || []).filter((l) => l.type !== 'hire').map((l) => '• ' + esc(l.desc || '') + ' – ' + gbp((+l.qty || 1) * (+l.rate || 0))).join('<br>')}<br>Net ${gbp(net)} + VAT ${gbp(net * 0.2)} = <b>${gbp(net * 1.2)}</b><br><b>2.</b> Enter the invoice number below. The portal then updates everything else.</div>
      <label>Xero invoice number</label><input id="iv_no" placeholder="e.g. INV-2041"><label>Invoice date</label><input id="iv_dt" type="date" value="${today()}"><label>Net amount £ (ex VAT)</label><input id="iv_am" type="number" step="0.01" value="${net}">
      <div class="note">This will: ${sales.length ? 'mark the unit' + (sales.length > 1 ? 's' : '') + ' sold in dealership stock; record the disposal on the fixed asset register for any ex-fleet unit and take it off the fleet register; ' : ''}add the sale to the cash flow; move the pipeline deal to Won.</div>`, 'Mark as invoiced', async () => {
      const no = bg.querySelector('#iv_no').value.trim(), dt = bg.querySelector('#iv_dt').value, am = parseFloat(bg.querySelector('#iv_am').value) || 0;
      if (!no) throw new Error('Enter the invoice number'); if (!dt) throw new Error('Enter the invoice date');
      const done = await invoiced(q, no, dt, am); msg(done);
    });
  }
  X.quoteInvoiced = (q, no, dt, net) => invoiced(q, no, dt, net);
  async function invoiced(q, no, dt, net) {
    const notes = [], sales = (q.lines || []).filter((l) => l.type === 'sale');
    await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ invoice_no: no, invoiced_at: dt, invoice_total: net }) });
    Object.assign(q, { invoice_no: no, invoiced_at: dt, invoice_total: net });
    for (const l of sales) {
      const price = (+l.qty || 1) * (+l.rate || 0), st = stockOf(l);
      if (st && st.id) await api('stock?id=eq.' + st.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'sold', sold_at: dt, sale_price: price, buyer: q.customer, invoice_no: no, invoiced_at: dt, quote_id: q.id }) });
      const faId = l.fa_id || (st && st.fa_id), fa = faId && FAX.find((x) => x.id === faId);
      if (fa && !fa.disposed_date) { await X.dispose.record(fa, { date: dt, method: 'Sold', buyer: q.customer, proceeds: price, invoice: no, quote_id: q.id }); notes.push(fa.ref + ' disposed'); }
      else if (st && st.id) notes.push((st.reg || 'unit') + ' sold');
    }
    if (net) await X.dispose.addCf('asset_sales', dt.slice(0, 7), Math.round(net * 1.2 * 100) / 100);
    if (q.pipeline_id) await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Won', probability: 100, next_action: 'Chase payment of ' + no, next_action_date: dt }) }).catch(() => {});
    // HP still on an ex-fleet unit? It needs settling
    let hp = ''; try { const d = await X.loadFinance(true), refs = sales.map((l) => { const st = stockOf(l), fa = FAX.find((x) => x.id === (l.fa_id || (st && st.fa_id))); return fa ? fa.ref : null; }).filter(Boolean);
      const live = refs.filter((r) => d.ass.some((x) => String(x.unit).replace(/\s+/g, '').toUpperCase() === r.replace(/\s+/g, '').toUpperCase() && (d.agr.find((g) => g.id === x.agreement_id) || {}).active)); if (live.length) hp = ' HP is still live on ' + live.join(', ') + ' – settle it on the HP page.'; } catch (e) {}
    await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === q.id))); editor();
    return 'Invoiced ' + no + ' – ' + (notes.length ? notes.join(', ') + ', ' : '') + 'cash flow updated, deal Won.' + hp;
  }
  // accepted → raise the hire agreement and book the named units from the start date
  function raisePanel() {
    const named = (CUR.lines || []).filter((l) => l.type === 'hire').flatMap((l) => l.units || []), m = $('qe_msg'); if (!m) return;
    m.innerHTML = `<span class="form" style="display:inline-flex;gap:6px;flex-wrap:wrap;align-items:end"><b style="color:#15803D">Accepted ✓</b> Raise the hire agreement${named.length ? ' and book ' + esc(named.join(', ')) : ''} from <input id="ra_d" type="date" value="${today()}"> <button class="pri2" id="ra_go">Raise hire agreement</button></span>`;
    $('ra_go').onclick = async () => { try { const a = await X.agreements.fromQuote(CUR, $('ra_d').value || today()); location.hash = '#/p-agreements?a=' + a.id; } catch (e) { msg('Could not raise the agreement: ' + e.message); } };
  }

  // ---- save: the quote, and keep its pipeline deal in step ----
  /* "Rather hire?" / "Rather buy?": the same unit offered the other way, as its own quote in the other division (own pipeline entry), linked both ways */
  const altOf = (q) => { if (!q || !q.linked_id) return null; const a = Q.find((x) => x.id === q.linked_id); if (!a) return null;
    return Q.filter((x) => x.ref === a.ref).sort((x, y) => (y.version || 1) - (x.version || 1))[0] || a; };
  async function addOption() {
    const q = CUR; read(); if (!(await save())) return; const src = CUR, toSale = src.division !== 'sales';
    const main = (src.lines || []).filter((l) => l.type !== 'charge');
    const lines = main.map((l) => { if (toSale) return { type: 'sale', desc: l.desc || '', spec_id: l.spec_id || null, stock_id: l.stock_id || null, fa_id: l.fa_id || null, cat_id: l.cat_id || null, sub_id: l.sub_id || null, qty: +l.qty || 1, rate: '', notes: '' };
      const g = l.cat_id && X.tax ? X.tax.group(l.cat_id) : null, sb = l.sub_id && X.tax ? X.tax.sub(l.sub_id) : null;
      return { type: 'hire', desc: l.desc || '', spec_id: l.spec_id || null, stock_id: l.stock_id || null, cat_id: l.cat_id || null, sub_id: l.sub_id || null, qty: +l.qty || 1, rate: sb && sb.default_weekly_rate != null ? +sb.default_weekly_rate : g && g.default_weekly_rate != null ? +g.default_weekly_rate : '', per: 'week', term: (g && g.min_term_months) || '', notes: '' }; });
    const alt = fresh({ division: toSale ? 'sales' : 'hire', customer: src.customer, customer_address: src.customer_address, contact_name: src.contact_name, contact_email: src.contact_email, contact_phone: src.contact_phone, site: src.site,
      valid_until: src.valid_until, lines, source: 'option', linked_id: src.id, ready_from: src.ready_from || null, ready_note: src.ready_note || null, handover: { mode: 'yard', place: LOCS[0].name, address: LOCS[0].address } });
    CUR = alt; if (!(await save())) { CUR = src; editor(); return; }
    await api('quotes?id=eq.' + src.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ linked_id: CUR.id }) });
    await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === CUR.id))); editor(); msg((toSale ? 'Purchase' : 'Hire') + ' option added – set the ' + (toSale ? 'price' : 'weekly rate and term') + ', then save. It prints on ' + src.ref + ' under “' + (toSale ? 'Rather buy?' : 'Rather hire?') + '”.');
  }
  const ckey = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  // everything we know about a customer, from the CRM first, then their latest quote, hire agreement or invoice
  async function custInfo(name) { const k = ckey(name); if (!k) return null;
    const [cs, cp, ha, inv] = await Promise.all([X.apiAll('crm_customers?select=*&order=name'), X.apiAll('crm_contacts?select=*&order=id.asc'), api('hire_agreements?select=customer,customer_address,contact_name,contact_email,contact_phone,updated_at&order=updated_at.desc&limit=500'), api('invoices?select=customer,customer_address,contact_email,updated_at&order=updated_at.desc&limit=500')].map((p) => p.catch(() => [])));
    const rank = (c) => ({ 'Sales / orders': 0, 'Operations / site': 1, Director: 2, 'Accounts & invoices': 4 }[c.kind] ?? 3);
    const crm = cs.find((c) => ckey(c.name) === k), con = cp.filter((c) => ckey(c.customer) === k).sort((a, b) => rank(a) - rank(b)), q = Q.filter((x) => x.id !== (CUR && CUR.id) && ckey(x.customer) === k).sort((a, b) => b.id - a.id)[0], h = ha.find((x) => ckey(x.customer) === k), iv = inv.find((x) => ckey(x.customer) === k);
    if (!crm && !con.length && !q && !h && !iv) return null;
    const address = (crm && crm.address) || (q && q.customer_address) || (h && h.customer_address) || (iv && iv.customer_address) || '';
    const contact = con[0] ? con[0] : q && q.contact_name ? { name: q.contact_name, email: q.contact_email, phone: q.contact_phone } : h && h.contact_name ? { name: h.contact_name, email: h.contact_email, phone: h.contact_phone } : iv ? { email: iv.contact_email } : null;
    return { name: (crm && crm.name) || (con[0] && con[0].customer) || null, address, contact, contacts: con, site: q && q.site, from: crm || con.length ? 'Customers' : q ? 'their last quote ' + q.ref : h ? 'their hire agreement' : 'their last invoice' }; }
  // save what this quote taught us about the customer – new customers, a changed address and new contacts go into Customers
  async function rememberCust(q) { const k = ckey(q.customer); if (!k) return; const now = new Date().toISOString();
    const cs = await X.apiAll('crm_customers?select=name,address&order=name'); let c = cs.find((x) => ckey(x.name) === k);
    if (!c) { c = { name: q.customer.trim() }; await api('crm_customers', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ name: c.name, address: q.customer_address || null, updated_at: now }) }); }
    else if (q.customer_address && q.customer_address !== c.address) await api('crm_customers?name=eq.' + encodeURIComponent(c.name), { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ address: q.customer_address, updated_at: now }) });
    if (!q.contact_name) return; const cp = (await X.apiAll('crm_contacts?select=id,customer,name,email,phone&order=id')).filter((x) => ckey(x.customer) === k), m = cp.find((x) => String(x.name).trim().toLowerCase() === q.contact_name.trim().toLowerCase());
    if (!m) await api('crm_contacts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: c.name, name: q.contact_name.trim(), email: q.contact_email || null, phone: q.contact_phone || null }) });
    else if ((!m.email && q.contact_email) || (!m.phone && q.contact_phone)) await api('crm_contacts?id=eq.' + m.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ email: m.email || q.contact_email || null, phone: m.phone || q.contact_phone || null }) }); }
  async function save() {
    const q = CUR, t = totals(q);
    if (!q.customer) { msg('Add the customer first.'); return false; }
    if (!q.lines.length) { msg('Add at least one line.'); return false; }
    try {
      const firstCat = q.lines.find((l) => l.type === 'hire' && l.cat_id), cat = firstCat && X.fleetReg ? X.fleetReg.cat(firstCat.cat_id) : null;
      const deal = { customer: q.customer, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone, kit: summaryText(q).slice(0, 200), qty: t.units || 1,
        weekly_rate: t.units ? Math.round(t.weekly / t.units * 100) / 100 : t.weekly || null, term_months: t.maxTerm || null, quote_date: q.quote_date, quote_valid_until: q.valid_until, quote_terms: q.terms,
        fleet_type: cat ? cat.name : null, fleet_deal_id: q.fleet_deal_id ? String(q.fleet_deal_id) : null, new_kit: q.source === 'analyser', division: q.division || 'hire' };
      if (q.division === 'sales') { const sl = q.lines.find((l) => l.type === 'sale'); Object.assign(deal, { sale_value: t.sale || null, stock_id: sl && sl.stock_id ? sl.stock_id : null, weekly_rate: null, qty: q.lines.filter((l) => l.type === 'sale').length || 1, new_kit: false }); }
      if (!q.pipeline_id) { const r = await api('pipeline', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(Object.assign(deal, { stage: 'Enquiry', probability: PROB.Enquiry, next_action: 'Finish and send quote', next_action_date: today() })) });
        q.pipeline_id = r[0].id; q.ref = r[0].ref; }
      else await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(deal) });
      if (!q.ref) q.ref = (P.find((p) => p.id === q.pipeline_id) || {}).ref;
      const body = { division: q.division || 'hire', ref: q.ref, version: q.version, pipeline_id: q.pipeline_id, status: q.status, customer: q.customer, customer_address: q.customer_address || null, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone, site: q.site,
        quote_date: q.quote_date, valid_until: q.valid_until, intro: q.intro, terms: q.terms, lines: q.lines, totals: t, show_prices: q.show_prices !== false, handover: q.handover || null, photo_pick: q.photo_pick || null, maintenance: q.maintenance || null, ready_from: q.ready_from || null, ready_note: q.ready_note || null, source: q.source, fleet_deal_id: q.fleet_deal_id || null, linked_id: q.linked_id || null, updated_at: new Date().toISOString() };
      if (q.id) await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
      else { const r = await api('quotes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); q.id = r[0].id; }
      // the linked sale / hire option is the same unit: keep its ready date and note the same
      const lk = q.linked_id && Q.find((x) => x.id === q.linked_id);
      if (lk && !['Accepted', 'Declined', 'Superseded'].includes(lk.status) && ((lk.ready_from || null) !== (q.ready_from || null) || (lk.ready_note || null) !== (q.ready_note || null)))
        await api('quotes?id=eq.' + lk.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ ready_from: q.ready_from || null, ready_note: q.ready_note || null }) }).catch(() => {});
      try { await rememberCust(q); } catch (e) { /* the quote is saved either way */ }
      await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === q.id))); editor(); return true;
    } catch (e) { msg('Could not save: ' + e.message); return false; }
  }
  async function setStatus(status, extra, dealPatch) {
    const q = CUR; await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(Object.assign({ status, updated_at: new Date().toISOString() }, extra)) });
    const al = altOf(q);
    if (al && status === 'Sent' && al.status === 'Draft') { await api('quotes?id=eq.' + al.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Sent', sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }) });
      if (al.pipeline_id) await api('pipeline?id=eq.' + al.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Quoted', next_action: 'Option on ' + q.ref + ' – follow up with it', next_action_date: addDays(today(), 5) }) }).catch(() => {}); }
    if (al && status === 'Accepted' && ['Draft', 'Sent'].includes(al.status)) await api('quotes?id=eq.' + al.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Declined', notes: ((al.notes || '') + '\nNot taken – the customer chose ' + q.ref + '.').trim(), updated_at: new Date().toISOString() }) });
    if (q.pipeline_id && dealPatch) { const d = P.find((p) => p.id === q.pipeline_id) || {};
      if (dealPatch.stage === 'Quoted' && !['Enquiry', 'Quoted'].includes(d.stage)) delete dealPatch.stage;   // don't move a deal backwards
      if (dealPatch.stage && (q.division !== 'sales' || ['Won', 'Lost'].includes(dealPatch.stage))) dealPatch.probability = PROB[dealPatch.stage];   // sales: the probability is set by hand
      await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(dealPatch) }); }
    await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === q.id))); editor();
  }

  // ---- branded PDF (print window) ----
  // ---- the inspection behind a sale line (dealership stock), for the quote ----
  const BAD = /^(|not available|n\/a|na|-|–|unknown|tbc)$/i;
  // Spec library photos: the first cut-out (white background) is the cover picture; everything else (other cut-outs included) makes the photo pages
  // a cut-out's white background made see-through, so only the vehicle sits on the page. Only white joined to the edge of the picture goes – a white cab stays white.
  async function clearBg(src) { try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const k = Math.min(1, 1000 / Math.max(im.width, im.height)), W = Math.round(im.width * k), H = Math.round(im.height * k), c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0, W, H); const id = g.getImageData(0, 0, W, H), d = id.data, seen = new Uint8Array(W * H), st = [];
    const white = (p) => { const i = p * 4; return d[i + 3] < 20 || (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232); };
    for (let x = 0; x < W; x++) { st.push(x, (H - 1) * W + x); } for (let y = 0; y < H; y++) { st.push(y * W, y * W + W - 1); }
    while (st.length) { const p = st.pop(); if (seen[p] || !white(p)) continue; seen[p] = 1; d[p * 4 + 3] = 0; const x = p % W, y = (p / W) | 0;
      if (x > 0) st.push(p - 1); if (x < W - 1) st.push(p + 1); if (y > 0) st.push(p - W); if (y < H - 1) st.push(p + W); }
    for (let p = 0; p < W * H; p++) { if (seen[p]) continue; const x = p % W, y = (p / W) | 0;   // soften the edge: light pixels next to the cleared background fade out
      if ((x > 0 && seen[p - 1]) || (x < W - 1 && seen[p + 1]) || (y > 0 && seen[p - W]) || (y < H - 1 && seen[p + W])) { const i = p * 4, m = Math.min(d[i], d[i + 1], d[i + 2]); if (m > 200) d[i + 3] = Math.round(255 * (255 - m) / 55); } }
    g.putImageData(id, 0, 0); return c.toDataURL('image/png'); } catch (e) { return src; } }
  // cut-outs are only for the cover and the back page – the picture pages take the real photos
  async function specPhotos(list) { const L = (list || []).filter(Boolean), ph = (await Promise.all(L.filter((x) => !x.cut).map(async (x) => ({ label: x.label || '', path: x.path, src: await jpg(await photoData(x.path)) })))).filter((x) => x.src);
    const cutList = (await Promise.all(L.filter((x) => x.cut).map(async (x) => { const s0 = await photoData(x.path); return { path: x.path, src: s0 ? await clearBg(s0) : null }; }))).filter((x) => x.src);
    return { ph, cut: cutList.length ? cutList[0].src : null, cutList }; }
  // the photos a quote could show, without loading them – for the picker in the editor
  async function photoChoices(q) {
    const SALE = q.division === 'sales', ls = (q.lines || []).filter((l) => l.type !== 'charge');
    const fromJob = (j) => { const d = (j && j.data) || {}; return { from: 'inspection', photos: (d.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || '')).map((x) => ({ path: x.path, label: x.label || x.key || '' })),
      cuts: (d.cutouts || []).filter((c) => c && c.path).map((c, i) => ({ path: c.path, label: c.label || 'Cut-out ' + (i + 1) })) }; };
    const fromSpec = (sp) => ({ from: 'spec', photos: (sp.photos || []).filter((x) => x && !x.cut).map((x) => ({ path: x.path, label: x.label || '' })), cuts: (sp.photos || []).filter((x) => x && x.cut).map((x) => ({ path: x.path, label: x.label || 'Cut-out' })) });
    const job = async (f) => (await api('jobs?select=data&' + f + '&status=in.(submitted,reviewed)&order=created_at.desc&limit=1').catch(() => []))[0];
    if (SALE) { const sl = ls.find((l) => l.type === 'sale'); if (!sl) return null; const st = !sl.spec_id && stockOf(sl);
      if (st && st.id) { const j = await job('stock_id=eq.' + st.id); if (j) return fromJob(j); }
      if (sl.spec_id && X.specLib) { const sp = await X.specLib.get(sl.spec_id); if (sp) return fromSpec(sp); } return null; }
    const hst = ls.find((l) => l.type === 'hire' && l.stock_id); if (hst) { const st = stockOf(hst); if (st && st.id) { const j = await job('stock_id=eq.' + st.id); if (j) return fromJob(j); } }   // a stock unit offered on hire
    const hl = ls.find((l) => l.type === 'hire' && l.units && l.units.length);
    if (hl && X.fleetReg) { const FR = X.fleetReg, fu = FR.units().find((u) => FR.norm(u.unit) === FR.norm(hl.units[0])); if (fu) { const [ue] = await api('spec_library?select=*&asset_id=eq.' + fu.id).catch(() => []); if (ue && (ue.photos || []).length) return fromSpec(ue); } }   // the unit's own spec photos first
    if (hl) { const j = await job('reg=ilike.' + encodeURIComponent(String(hl.units[0]))); if (j) return fromJob(j); }
    const hs = ls.find((l) => l.type === 'hire' && l.spec_id); if (hs && X.specLib) { const sp = await X.specLib.get(hs.spec_id); if (sp) return fromSpec(sp); }
    const hc = ls.find((l) => l.type === 'hire' && (l.cat_id || l.sub_id)); if (hc && X.hireProfile) { let cid = hc.cat_id; if (!cid && hc.sub_id && X.tax) { await X.tax.load(); const sb = X.tax.sub(hc.sub_id); cid = sb && sb.category_id; }
      const pf = cid ? await X.hireProfile(cid, hc.sub_id) : null; if (pf) return fromSpec(pf); }
    return null; }
  const CORNERS = [/front.*driver/i, /front.*pass/i, /rear.*driver/i, /rear.*pass/i];
  const defaultPages = (q, photos) => { if (q.division === 'sales') return photos.map((x) => x.path); const got = CORNERS.map((re) => photos.find((x) => re.test(x.label || ''))).filter(Boolean); return (got.length ? got : photos).slice(0, 4).map((x) => x.path); };
  async function picPanel(locked) {
    const box = $('qe_pics'); if (!box) return; const q = CUR, me = q;
    const key = JSON.stringify((q.lines || []).filter((l) => l.type !== 'charge').map((l) => [l.type, l.spec_id, l.stock_id, l.fa_id, l.units, l.cat_id, l.sub_id]));
    if (box.dataset.key === key) return; box.dataset.key = key;
    const ch = await photoChoices(q).catch(() => null); if (CUR !== me || !$('qe_pics')) return;
    if (!ch || (!ch.photos.length && !ch.cuts.length)) { box.style.display = 'none'; return; }
    const all = [...ch.cuts, ...ch.photos], paths = all.map((x) => x.path); let urls = {};
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths }) });
      if (r.ok) (await r.json()).forEach((x) => { if (x.signedURL) urls[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) { /* thumbnails missing */ }
    if (CUR !== me) return;
    const PK = q.photo_pick && q.photo_pick.set ? q.photo_pick : null, okPages = PK ? PK.pages.filter((p) => ch.photos.some((x) => x.path === p)) : null;
    if (PK && Array.isArray(PK.order) && PK.order.length) { const at = (x) => { const i = PK.order.indexOf(x.path); return i < 0 ? 9999 : i; }; ch.photos.sort((a, b) => at(a) - at(b)); }   // the order chosen here; otherwise the inspection's own order
    let pages = new Set(PK && (okPages.length || !PK.pages.length) ? okPages : defaultPages(q, ch.photos)), cover = PK && ch.cuts.some((c) => c.path === PK.cover) ? PK.cover : (ch.cuts[0] || {}).path,
      back = PK && ch.cuts.some((c) => c.path === PK.back) ? PK.back : (ch.cuts.find((c) => c.path !== cover) || {}).path || null;
    const dis = locked ? 'disabled' : '', th = (x) => `<img src="${urls[x.path] || ''}" style="width:150px;height:112px;object-fit:${ch.cuts.includes(x) ? 'contain;background:#fff' : 'cover'};border-radius:6px;border:1px solid #E3E7EE;display:block">`;
    box.style.display = '';
    const render = () => {
    box.innerHTML = `<h3 style="margin-top:0">Pictures on this quote</h3><div class="hint">Cut-outs (white background) are only used on the <b>cover</b> and the <b>back page</b> – never on the picture pages. Tick the real photos you want on the picture pages and drag them into order – they start in the same order as the inspection.${ch.from === 'spec' ? ' Add or convert pictures in the <a href="#/p-specs">Spec library</a>.' : ''}</div>
      <div style="margin:10px 0 4px;font-weight:700;color:#082956;font-size:13px">Cut-outs – front cover and back page</div>
      ${ch.cuts.length ? `<div style="display:flex;gap:10px;flex-wrap:wrap">${ch.cuts.map((x) => `<div style="width:150px">${th(x)}<div class="small" style="margin-top:2px">${esc(x.label || 'Cut-out')}</div>
          <label class="small" style="font-weight:500;display:block"><input type="radio" name="qe_cov" value="${esc(x.path)}" ${x.path === cover ? 'checked' : ''} ${dis} style="width:auto"> Front cover</label>
          <label class="small" style="font-weight:500;display:block"><input type="radio" name="qe_back" value="${esc(x.path)}" ${x.path === back ? 'checked' : ''} ${dis} style="width:auto"> Back page</label></div>`).join('')}</div>
        ${ch.cuts.length < 2 ? '<div class="small" style="color:#B45309;margin-top:4px">Only one cut-out – make a second from the opposite side in the Spec library for the back page.</div>' : ''}`
        : '<div class="small" style="color:#B45309">No cut-out yet – the cover uses the first photo. Make one in the Spec library (“Make the cut-out”).</div>'}
      <div style="margin:14px 0 4px;font-weight:700;color:#082956;font-size:13px;display:flex;gap:10px;align-items:center">Picture pages <span class="small muted" style="font-weight:500" id="qe_pn"></span>${locked || !ch.photos.length ? '' : '<a href="#" class="small" id="qe_pall">tick all</a><a href="#" class="small" id="qe_pnone">none</a>'}</div>
      ${ch.photos.length ? `<div style="display:flex;gap:10px;flex-wrap:wrap">${ch.photos.map((x, i) => `<div style="width:150px;border-radius:8px;${locked ? '' : 'cursor:grab'}" ${locked ? '' : `draggable="true" data-pdrag="${i}"`} title="${locked ? '' : 'Drag to move'}"><div style="position:relative">${th(x)}<span style="position:absolute;left:5px;top:5px;background:#082956;color:#fff;font-size:11px;font-weight:700;border-radius:10px;padding:1px 7px">${i + 1}</span></div><label style="font-weight:500"><span class="small"><input type="checkbox" data-pp="${esc(x.path)}" ${pages.has(x.path) ? 'checked' : ''} ${dis} style="width:auto"> ${esc(x.label || '')}</span></label></div>`).join('')}</div>`
        : '<div class="small muted">No real photos – the quote has no picture pages (fine for a new build).</div>'}`;
    const upd = (moved) => { const pg = [...box.querySelectorAll('[data-pp]')].filter((c) => c.checked).map((c) => c.dataset.pp); cover = (box.querySelector('[name=qe_cov]:checked') || {}).value || null; back = (box.querySelector('[name=qe_back]:checked') || {}).value || null; pages = new Set(pg);
      CUR.photo_pick = { set: true, cover, back, pages: pg, order: ch.photos.map((x) => x.path) }; const n = $('qe_pn'); if (n) n.textContent = pg.length + ' ticked – saved when you save the quote'; };
    const n = $('qe_pn'); if (n) n.textContent = pages.size + ' ticked';
    // drag a picture onto another to put it in that place
    let from = null; const tiles = box.querySelectorAll('[data-pdrag]');
    tiles.forEach((t) => { t.addEventListener('dragstart', (e) => { from = +t.dataset.pdrag; t.style.opacity = '.4'; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(from)); } catch (er) { /* old browsers */ } });
      t.addEventListener('dragend', () => { t.style.opacity = ''; tiles.forEach((x) => { x.style.outline = ''; }); });
      t.addEventListener('dragover', (e) => { if (from === null) return; e.preventDefault(); tiles.forEach((x) => { x.style.outline = ''; }); t.style.outline = '3px solid #F15C16'; });
      t.addEventListener('drop', (e) => { e.preventDefault(); const to = +t.dataset.pdrag; if (from === null || from === to) return; upd(); const [m] = ch.photos.splice(from, 1); ch.photos.splice(to, 0, m); from = null; render(); upd(); }); });
    box.querySelectorAll('input').forEach((i) => (i.onchange = upd));
    if ($('qe_pall')) $('qe_pall').onclick = (e) => { e.preventDefault(); box.querySelectorAll('[data-pp]').forEach((c) => { c.checked = true; }); upd(); };
    if ($('qe_pnone')) $('qe_pnone').onclick = (e) => { e.preventDefault(); box.querySelectorAll('[data-pp]').forEach((c) => { c.checked = false; }); upd(); }; };
    render(); }
  // PDFs stay small: every photo goes in as a JPEG no bigger than the page needs (a WebP or PNG photo would go into the PDF uncompressed – about 5 MB each)
  async function jpg(src, max = 1280, q = 0.78) { if (!src) return src; try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); } catch (e) { return src; } }
  async function photoData(path) {
    try { const ss = await X.session(); const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) return null; const b = await r.blob(); return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); }); } catch (e) { return null; } }
  async function inspection(stockId, withPhotos, reg) {   // by sales stock id, or (hire) by the fleet unit's registration
    const [j] = await api('jobs?select=status,submitted_at,reviewed_at,vehicle_type,data&' + (reg ? 'reg=ilike.' + encodeURIComponent(reg) : 'stock_id=eq.' + stockId) + '&status=in.(submitted,reviewed)&order=created_at.desc&limit=1').catch(() => []);
    if (!j) return null; const d = j.data || {};
    const rows = (d.rows || []).filter(([g, l, v]) => g !== 'Job' && !BAD.test(String(v ?? '').trim()));
    const date = ((d.rows || []).find(([g, l]) => g === 'Job' && /inspection date/i.test(l)) || [])[2] || (j.submitted_at ? new Date(j.submitted_at).toLocaleDateString('en-GB') : '');
    const W = ['front_driver', 'front_pass', 'rear_pass', 'rear_driver', 'side_driver', 'side_pass', 'square_rear', 'square_front', 'pump', 'control_box'], ky = (x) => { const i = W.indexOf(x.key); return i < 0 ? 98 : i; };
    const ph = (d.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || '')).slice(0, 30);   // the inspection's own order
    const cutList = withPhotos ? (await Promise.all((d.cutouts || []).filter((c) => c && c.path).map(async (c) => { const s0 = await photoData(c.path); return { path: c.path, src: s0 ? await clearBg(s0) : null }; }))).filter((c) => c.src) : [], cut = cutList.length ? cutList[0].src : null;
    const photos = withPhotos ? (await Promise.all(ph.map(async (x) => ({ label: x.label, path: x.path, src: await jpg(await photoData(x.path)) })))).filter((x) => x.src) : ph.map((x) => ({ label: x.label }));
    const defects = (d.defects || []).filter((x) => x.note || x.path);
    return { status: j.status, date, rows, photos, defects, cut, cutList, vtype: j.vehicle_type || '' };
  }
  const stockOf = (l) => (l.stock_id ? STOCK.find((x) => x.id === l.stock_id) || { id: l.stock_id } : l.fa_id ? STOCK.find((x) => x.fa_id === l.fa_id && !['sold', 'written_off'].includes(x.status)) : null);

  const linkFor = (q) => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'quote/#' + q.share_token;
  // signed links to every photo, so the customer can see them full size on the online quote page
  async function makeGallery(q, photos) {
    if (!q.id || !photos || !photos.length) return;
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(), until = new Date(Math.max(Date.now() + 30 * 864e5, new Date(q.valid_until || 0).getTime() + 60 * 864e5));
      const secs = Math.round((until - Date.now()) / 1000), paths = photos.map((x) => x.path).filter(Boolean);
      const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: secs, paths }) });
      if (!r.ok) return; const sg = await r.json();
      const gallery = photos.map((x) => { const s = sg.find((y) => y.path === x.path); return s && s.signedURL ? { label: x.label || '', url: cfg.url + '/storage/v1' + s.signedURL } : null; }).filter(Boolean);
      await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ gallery, gallery_expires: until.toISOString() }) }); } catch (e) { /* the quote still works without the gallery */ } }
  async function pdf(q, opt) {
    const s = await X.session().catch(() => null), t = totals(q); let who = (s && s.user && (s.user.user_metadata?.name || s.user.email)) || '';
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    const w = window.open('', '_blank');
    if (!who && s) { try { const cfg = window.SUPABASE_CONFIG, u = await (await fetch(cfg.url + '/auth/v1/user', { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + s.access_token } })).json();
      const st = u && u.id ? await api('staff?select=name&user_id=eq.' + u.id).catch(() => []) : []; who = (st[0] && st[0].name) || (u.user_metadata && u.user_metadata.name) || u.email || ''; } catch (e) { /* keep the default */ } }
    who = who || 'Compton Tankers'; if (!w) { alert('Allow pop-ups for the portal to open the quote.'); return; }
    w.document.write('<p style="font-family:Arial;padding:30px;color:#164698">Preparing the quotation…</p>');
    if (!X.quoteDoc) { w.document.body.innerHTML = '<p style="font-family:Arial;padding:30px">The quotation layout is still loading – refresh the portal and try again.</p>'; return; }
    let mail = null;
    if (opt && opt.email) { const ME = X.mySig ? await X.mySig().catch(() => ({})) : {}, S2 = q.division === 'sales', lk = q.share_token && q.id ? linkFor(q) : '', first = String(q.contact_name || '').trim().split(' ')[0];
      const what = (q.lines || []).filter((l) => l.type !== 'charge').map((l) => ((+l.qty || 1) > 1 ? l.qty + ' × ' : '') + (l.desc || '')).join(', ');
      mail = { to: q.contact_email || '', subject: (S2 ? 'Sales' : 'Hire') + ' quotation ' + (q.ref || '') + (q.version > 1 ? ' v' + q.version : '') + ' – ' + (what || q.customer || ''),
        body: `Hello${first ? ' ' + first : ''},\n\nThank you for your enquiry. Please find attached our ${S2 ? 'sales' : 'hire'} quotation ${q.ref || ''}${q.version > 1 ? ' v' + q.version : ''}${what ? ' for ' + what : ''}.\n\n${lk ? 'You can view this quote digitally and sign for acceptance using the link below:\n' + lk + '\n\n' : ''}The quote is valid until ${q.valid_until ? new Date(q.valid_until).toLocaleDateString('en-GB') : 'the date shown'}. Any questions, just reply or call me.\n\nKind regards,\n${ME.name || who}${ME.position ? '\n' + ME.position : ''}\nCompton Tankers${ME.mobile ? '\nMobile ' + ME.mobile : ''}\nOffice 01525 371 707, option ${S2 ? 1 : 2}${ME.contact_email ? '\n' + ME.contact_email : ''}` }; }
    const SALE = q.division === 'sales', lines = (q.lines || []).filter((l) => l.type !== 'charge'), extras = (q.lines || []).filter((l) => l.type === 'charge');
    let unit = null, insp = null;
    if (SALE) { const sl = lines.find((l) => l.type === 'sale'), st = sl && !sl.spec_id && stockOf(sl);
      if (st && st.id) insp = await inspection(st.id, true);
      let sp = null;   // a unit from the Spec library: its saved photos, specification and description
      if (!insp && sl && sl.spec_id && X.specLib) { sp = await X.specLib.get(sl.spec_id);
        if (sp) { const { ph, cut, cutList } = await specPhotos(sp.photos);
          insp = { status: 'spec', date: '', rows: (sp.spec || []).filter((r) => r && String(r[2] ?? '').trim() && !BAD.test(String(r[2]).trim())), photos: ph, defects: [], cut, cutList, typical: !!sp.typical }; } }
      const v = (re) => { const r = insp && insp.rows.find(([, l]) => re.test(l)); return r ? String(r[2]) : ''; };
      const comps = v(/number of compartments/i), sz = v(/compartment sizes/i), szT = sz ? sz.split('=')[0].split('/').reduce((t, x) => t + (+String(x).replace(/[^\d.]/g, '') || 0), 0) : 0, cap = v(/total plated capacity|^capacity/i) || (szT ? szT.toLocaleString('en-GB') + ' L' : ''), cn = parseInt(comps, 10);
      unit = { title: sl ? String(sl.desc || '').split(' – ')[0] : '', year: v(/^year/i), type: st ? (X.tax && st.category_id ? (X.tax.group(st.category_id) || {}).name : '') || String(st.vehicle_type || '').replace(/_/g, ' ') : '',
        capacity: [cap, cn > 1 ? cn + ' compartments' : ''].filter(Boolean).join(' · ') || (sl ? String(sl.desc || '').split(' – ')[1] || '' : ''), long: (st && st.long_description) || (sp && sp.description) || (sl ? sl.notes : ''), vtype: st ? st.vehicle_type : sp ? sp.vehicle_type || '' : '' };
      if (sp && !unit.type && X.tax && sp.category_id) unit.type = (X.tax.group(sp.category_id) || {}).name || '';
    }
    if (!SALE) {   // hire of a unit from dealership stock (e.g. a sale + hire quote): its inspection, as on the sales quote
      const hs = lines.find((l) => l.type === 'hire' && l.stock_id), st = hs && stockOf(hs);
      if (st && st.id) { insp = await inspection(st.id, true);
        if (insp) { const v = (re) => { const r = insp.rows.find(([, l]) => re.test(l)); return r ? String(r[2]) : ''; };
          const sz = v(/compartment sizes/i), szT = sz ? sz.split('=')[0].split('/').reduce((t, x) => t + (+String(x).replace(/[^\d.]/g, '') || 0), 0) : 0, cap = v(/total plated capacity|^capacity/i) || (szT ? szT.toLocaleString('en-GB') + ' L' : ''), cn = parseInt(v(/number of compartments/i), 10);
          unit = { title: String(hs.desc || '').split(' – ')[0], year: v(/^year/i), type: '', capacity: [cap, cn > 1 ? cn + ' compartments' : ''].filter(Boolean).join(' · '), long: String(st.long_description || '').replace(/\s*Sold as seen\.?/i, ''), vtype: st.vehicle_type || insp.vtype }; } } }
    let UE = null, UEinsp = null;   // a fleet unit's own spec (Spec for fleet unit) comes first: its answers, photos and description
    if (!SALE && !insp) { const hl = lines.find((l) => l.type === 'hire' && l.units && l.units.length), reg = hl ? String(hl.units[0]) : '', nm = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const fu = reg && X.fleetReg ? (X.fleetReg.units() || []).find((u) => nm(u.unit) === nm(reg) || (u.reg && nm(u.reg) === nm(reg))) : null;
      if (fu) { const [ue] = await api('spec_library?select=*&asset_id=eq.' + fu.id).catch(() => []); if (ue && ((ue.spec || []).length || (ue.photos || []).length)) UE = Object.assign(ue, { _line: hl }); }
      if (UE && !(UE.photos || []).length && reg) UEinsp = await inspection(null, true, reg);   // no photos on the unit's spec yet: its inspection photos
    }
    if (!SALE && !insp && !UE) {   // hire: the first unit's latest inspection gives the photos and specification
      const hl = lines.find((l) => l.type === 'hire' && l.units && l.units.length), reg = hl ? String(hl.units[0]) : '';
      if (reg) insp = await inspection(null, true, reg);
      if (insp) { const v = (re) => { const r = insp.rows.find(([, l]) => re.test(l)); return r ? String(r[2]) : ''; };
        const sz = v(/compartment sizes/i), szT = sz ? sz.split('=')[0].split('/').reduce((t, x) => t + (+String(x).replace(/[^\d.]/g, '') || 0), 0) : 0, cap = v(/total plated capacity|^capacity/i) || (szT ? szT.toLocaleString('en-GB') + (/gal|\dg\b/i.test(sz) ? ' gallons' : ' L') : ''), cn = parseInt(v(/number of compartments/i), 10);
        unit = { title: String(hl.desc || '').split(' – ')[0], year: v(/^year/i), type: '', capacity: [cap, cn > 1 ? cn + ' compartments' : ''].filter(Boolean).join(' · '), long: '', vtype: insp.vtype }; }
    }
    if (!SALE && !insp && X.specLib) {   // a specific Spec library entry on the hire quote
      const hl = UE ? UE._line : lines.find((l) => l.type === 'hire' && l.spec_id), sp = UE || (hl ? await X.specLib.get(hl.spec_id) : null);
      if (sp) { const { ph, cut, cutList } = await specPhotos(sp.photos);
        insp = { status: 'spec', date: '', rows: (sp.spec || []).filter((r) => r && String(r[2] ?? '').trim() && !BAD.test(String(r[2]).trim()) && !/vin|chassis n|^registration$|fleet n|serial/i.test(r[1] || '')), photos: ph, cut, cutList, vtype: sp.vehicle_type || '', typical: !!sp.typical };
        unit = { title: String(hl.desc || sp.name || ''), year: '', type: '', capacity: '', long: String(sp.description || '').replace(/\s*Sold as seen\.?/i, ''), vtype: sp.vehicle_type || '', typical: !!sp.typical };
        if (UE && UEinsp && !(insp.photos || []).length) { insp.photos = UEinsp.photos || []; insp.cut = UEinsp.cut; insp.cutList = UEinsp.cutList || []; } } }
    if (!SALE && !insp && X.hireProfile) {   // quote by category: the Hire range profile for the line's group / subgroup
      const hl = lines.find((l) => l.type === 'hire' && (l.cat_id || l.sub_id)) || null; let cid = hl && hl.cat_id, sid = hl && hl.sub_id;
      if (hl && !cid && sid && X.tax) { await X.tax.load(); const s = X.tax.sub(sid); cid = s && s.category_id; }
      const pf = cid ? await X.hireProfile(cid, sid) : null;
      if (pf) { const { ph, cut, cutList } = await specPhotos(pf.photos);
        insp = { status: 'profile', date: '', rows: (pf.spec || []).filter((r) => !/vin|chassis n|^registration$|fleet n|serial/i.test(r[1] || '')), photos: ph, cut, cutList, vtype: pf.vehicle_type || '', typical: true };
        unit = { title: String(hl.desc || '').replace(/ › /, ' – '), year: '', type: '', capacity: '', long: String(pf.description || '').replace(/\s*Sold as seen\.?/i, ''), vtype: pf.vehicle_type || '', typical: true }; }
    }
    if (!SALE && X.fleetReg) { const FR = X.fleetReg, l0 = lines[0] || {}, u = (l0.units || []).map((x) => FR.units().find((y) => FR.norm(y.unit) === FR.norm(x))).find(Boolean), c = l0.cat_id ? FR.cat(l0.cat_id) : u ? FR.cat(u.category_id) : null;
      const ph = (u && u.photo_url) || (c && c.photo_url); if (ph && !unit) unit = { photo: ph }; }
    let picked = false;   // the pictures chosen in the editor: the cover cut-out and the photos for the picture pages
    if (insp) { const PK = q.photo_pick && q.photo_pick.set ? q.photo_pick : null, CL = insp.cutList || [];
      const cv = PK && CL.find((c) => c.path === PK.cover); if (cv) insp.cut = cv.src;
      insp.cuts = [insp.cut, ...CL.map((c) => c.src).filter((x) => x !== insp.cut)].filter(Boolean);
      const bk = PK && CL.find((c) => c.path === PK.back); if (bk) insp.backCut = bk.src;
      if (PK && Array.isArray(PK.pages)) { const by = new Map(insp.photos.map((x) => [x.path, x])), sel = PK.pages.map((p) => by.get(p)).filter(Boolean); if (sel.length || !PK.pages.length) { insp.photos = sel; picked = true; } } }
    if (insp && insp.photos.length) makeGallery(q, insp.photos);
    if (q.id && X.unitSpec && insp) { try { const S = X.unitSpec(Object.assign({}, unit || {}, SALE ? {} : { hire: true }), insp); if (S.has) { const snap = { title: (unit && unit.title) || '', sub: S.sub, desc: S.desc, hl: S.HL, comps: S.comps, cu: S.CU, total: S.compTotal, groups: S.groups.filter((g) => g.rows.length).map((g) => ({ t: g.t, k: g.k, rows: g.rows.map((r) => [r[1], r[2]]) })) };
        api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ unit_spec: snap }) }).catch(() => {}); } } catch (e) { /* the PDF still opens */ } }
    const link = q.share_token && q.id ? linkFor(q) : '';
    const al = altOf(q), alt = al ? { q: al, kind: al.division === 'sales' ? 'sales' : 'hire', lines: (al.lines || []).filter((l) => l.type !== 'charge'), extras: (al.lines || []).filter((l) => l.type === 'charge'), link: al.share_token && al.id ? linkFor(al) : '' } : null;
    w.document.open(); w.document.write(X.quoteDoc({ q, t, kind: SALE ? 'sales' : 'hire', who, lines, extras, unit, insp, link, alt, picked, mail, print: !(opt && opt.noPrint) }, base)); w.document.close();
  }
  X.quotes = { totals, pdf: (id, opt) => { const q = Q.find((x) => x.id === id); return q ? pdf(q, opt) : null; }, load };
})();
