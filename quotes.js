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
      CUR = ex ? JSON.parse(JSON.stringify(ex)) : d ? fresh({ pipeline_id: d.id, ref: d.ref, customer: d.customer, contact_name: d.contact_name, contact_email: d.contact_email, contact_phone: d.contact_phone,
        lines: d.kit ? [{ type: 'hire', desc: d.kit, qty: d.qty || 1, rate: d.weekly_rate, per: 'week', term: d.term_months || '' }] : [], fleet_deal_id: d.fleet_deal_id ? +d.fleet_deal_id : null, source: 'pipeline' }) : null; }
    else CUR = null;
    CUR ? editor() : list();
  };
  const fresh = (o) => Object.assign({ division: DIV, id: null, ref: null, version: 1, status: 'Draft', quote_date: today(), valid_until: addDays(today(), 30), intro: INTRO, terms: TERMS, lines: [], source: 'blank' }, o || {});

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
      `<div class="card"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">${SALE ? '<button class="pri2" id="qn_st">+ Quote a unit from dealership stock</button><button id="qn_fa">Quote a fleet asset</button>' : '<button class="pri2" id="qn_new">+ New hire quote</button><button id="qn_an">From the deal analyser</button>'}<a class="mini" style="margin-left:6px" href="#/p-pipeline?div=${DIV}">${SALE ? 'Sales' : 'Hire'} pipeline</a>
        <span style="margin-left:auto" class="small">Show <select id="qn_f">${[['open', 'Open (draft and sent)'], ['Accepted', 'Accepted'], ['Declined', 'Declined'], ['all', 'All']].map(([k, t]) => `<option value="${k}" ${k === FILTER ? 'selected' : ''}>${t}</option>`).join('')}</select></span></div><div id="qn_pick"></div>
      <table><thead><tr><th>Quote</th><th>Customer</th><th>What</th>${SALE ? '<th class="n">Sale price</th><th class="n">Extras</th>' : '<th class="n">£/week</th><th class="n">£/month</th><th class="n">Extras</th>'}<th>Status</th><th>Valid until</th><th>Pipeline</th></tr></thead><tbody>
      ${rows.map((q) => { const t = totals(q), exp = q.status === 'Sent' && q.valid_until && q.valid_until < today();
        return `<tr style="cursor:pointer" data-open="${q.id}"><td><b>${esc(q.ref)}</b> <span class="muted small">v${q.version}</span></td><td>${esc(q.customer || '')}</td><td class="small">${esc(summaryText(q)).slice(0, 70)}</td>
          ${SALE ? `<td class="n">${t.sale ? gbp(t.sale) : ''}</td><td class="n">${xt(q) ? gbp(xt(q)) : ''}</td>` : `<td class="n">${t.weekly ? gbp(t.weekly) : ''}</td><td class="n">${t.monthly ? gbp(t.monthly) : ''}</td><td class="n">${xt(q) ? gbp(xt(q)) : ''}</td>`}
          <td><span style="font-weight:600;color:${q.status === 'Accepted' ? '#16A34A' : q.status === 'Declined' ? '#DC2626' : q.status === 'Sent' ? '#164698' : '#B45309'}">${esc(q.status)}</span>${exp ? ' <span class="small" style="color:#DC2626">expired</span>' : ''}</td>
          <td>${q.valid_until ? new Date(q.valid_until).toLocaleDateString('en-GB') : ''}</td><td class="small">${esc(stage(q))}</td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">No quotes yet – start one above.</td></tr>'}</tbody></table></div>`;
    $('qn_f').onchange = (e) => { FILTER = e.target.value; list(); };
    if ($('qn_new')) $('qn_new').onclick = () => { CUR = fresh(); editor(); };
    if ($('qn_an')) $('qn_an').onclick = () => pickDeal($('qn_pick'), (line, deal) => { CUR = fresh({ customer: (deal.customer || '').trim(), lines: line, source: 'analyser', fleet_deal_id: deal.id }); editor(); });
    if ($('qn_fa')) $('qn_fa').onclick = () => pickFA($('qn_pick'), (line) => { CUR = fresh({ lines: [line], source: 'fixed asset', intro: SALE_INTRO, terms: SALE_TERMS }); editor(); });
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
  const SALE_TERMS = ['All prices exclude VAT.', 'Sold as seen, in the condition described in the inspection report attached.', 'Full payment is due before collection or delivery; ownership passes when payment is received in full.', 'Collection from our yard unless delivery is quoted above.', 'This quote is subject to the unit still being available, and is valid until the date shown.'].join('\n');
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
  function editor() {
    const q = CUR, locked = ['Accepted', 'Declined', 'Superseded'].includes(q.status), FR = X.fleetReg, cats = FR ? FR.cats().filter((c) => c.active !== false) : [];
    const deal = P.find((p) => p.id === q.pipeline_id), versions = Q.filter((x) => q.ref && x.ref === q.ref).sort((a, b) => a.version - b.version);
    const inp = (k, ph, t = 'text') => `<input id="qe_${k}" type="${t}" value="${esc(q[k] ?? '')}" placeholder="${ph || ''}" ${locked ? 'disabled' : ''}>`;
    EL.innerHTML = X.head((q.division === 'sales' ? 'Sales quote' : 'Hire quote') + (q.ref ? ' ' + q.ref + ' v' + q.version : ' – new'), (deal ? 'Pipeline: ' + esc(deal.stage) + ' · ' : '') + 'Status: ' + esc(q.status) + (locked ? ' – this version is closed; make a new version to change it.' : '')) +
      `<div style="margin-bottom:10px;display:flex;gap:8px;flex-wrap:wrap"><button id="qe_back">← All ${q.division === 'sales' ? 'sales' : 'hire'} quotes</button>${versions.length > 1 ? 'Versions: ' + versions.map((v) => `<a href="#" data-ver="${v.id}" style="${v.id === q.id ? 'font-weight:700' : ''}">v${v.version} (${esc(v.status)})</a>`).join(' · ') : ''}</div>
      <div class="grid2"><div class="card"><h3>Customer</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <label style="grid-column:span 2">Customer<input id="qe_customer" list="qe_cl" value="${esc(q.customer || '')}" ${locked ? 'disabled' : ''}><datalist id="qe_cl">${CUST.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></label>
        ${(() => { const a = splitAddr(q.customer_address), d = locked ? 'disabled' : ''; return `<label style="grid-column:span 2">Address line 1<input id="qe_a0" value="${esc(a[0])}" ${d}></label><label style="grid-column:span 2">Address line 2<input id="qe_a1" value="${esc(a[1])}" ${d}></label>
        <label>Town / city<input id="qe_a2" value="${esc(a[2])}" ${d}></label><label>County<input id="qe_a3" value="${esc(a[3])}" ${d}></label><label>Postcode<input id="qe_a4" value="${esc(a[4])}" style="text-transform:uppercase" ${d}></label><span></span>`; })()}
        <label>Contact${inp('contact_name')}</label><label>Phone${inp('contact_phone')}</label><label>Email${inp('contact_email', '', 'email')}</label><label>Site / delivery to${inp('site')}</label></div></div>
        <div class="card"><h3>Quote</h3><div class="form" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>Date${inp('quote_date', '', 'date')}</label><label>Valid until${inp('valid_until', '', 'date')}</label>
        <label style="grid-column:span 2">Opening line${inp('intro')}</label></div></div></div>
      ${(() => { const SALE = q.division === 'sales', ap = CHG.filter((c) => (c.applies || 'both') === 'both' || c.applies === (SALE ? 'sales' : 'hire'));
        return `<div class="card"><h3>${SALE ? 'Units for sale' : 'Equipment for hire'}</h3>
        ${locked ? '' : `<div class="qadd">${SALE ? '<button class="mini pri2" id="qa_st" title="A unit in dealership stock – brings its description and inspection report">+ A unit from dealership stock</button><button class="mini" id="qa_fa" title="A unit on the fixed asset register that is not in sales stock yet">+ A fleet asset</button>'
          : '<button class="mini pri2" id="qa_fleet" title="An available unit on the fleet register">+ A unit from our fleet</button><button class="mini" id="qa_ord" title="Kit we have ordered that has not arrived yet">+ Kit on order</button><button class="mini" id="qa_fh" title="Something we do not have yet – type the description">+ Not in the fleet yet</button><button class="mini" id="qa_an" title="New kit priced up in the deal analyser">+ From the deal analyser</button>'}</div><div id="qa_pick"></div>`}
        <table class="qtab"><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">${SALE ? 'Price £' : 'Rate £ a week'}</th>${SALE ? '' : '<th class="n">Min term (months)</th>'}<th class="n">Total</th><th></th></tr></thead><tbody id="qe_lines"></tbody></table></div>
        <div class="card"><h3>Extras</h3><div class="hint">Charged on top of the ${SALE ? 'sale price' : 'hire'} and logged separately from it. Standard prices come from Admin → Lists &amp; prices.</div>
        ${locked ? '' : `<div class="qadd">${ap.length ? ap.map((c) => `<button class="mini" data-chg="${esc(c.name)}" data-pr="${c.standard_price ?? ''}" data-per="${/week/.test(c.unit) ? 'week' : 'each'}" title="${c.standard_price != null ? 'Standard price ' + gbp(c.standard_price) + ' ' + esc(c.unit) : 'No standard price set yet'}">+ ${esc(c.name)}</button>`).join('') : CHARGES.map((c) => `<button class="mini" data-chg="${esc(c)}">+ ${esc(c)}</button>`).join('')}<button class="mini" id="qa_free">+ Any other extra</button></div>`}
        <table class="qtab"><thead><tr><th>Extra</th><th class="n">Qty</th><th class="n">Price £</th><th>Charged</th><th class="n">Total</th><th></th></tr></thead><tbody id="qe_extras"></tbody></table>
        <div id="qe_tot" style="margin-top:12px"></div></div>`; })()}
      <div class="card"><h3>Terms</h3><textarea id="qe_terms" rows="5" style="width:100%" ${locked ? 'disabled' : ''}>${esc(q.terms || '')}</textarea></div>
      <div class="qbar">
        <div class="qgrp">${locked ? '' : '<button class="qb qb-pri" id="qe_save">Save</button>'}<button class="qb qb-out" id="qe_pdf">${q.status === 'Draft' && !locked ? 'Quote PDF and mark as sent' : 'Quote PDF'}</button></div>
        ${q.id && !locked ? '<div class="qgrp"><span class="qlab">Customer’s answer</span><button class="qb qb-ok" id="qe_acc">✓ Accepted</button><button class="qb qb-no" id="qe_dec">✕ Declined</button></div>' : ''}
        ${q.status === 'Accepted' && (q.lines || []).some((l) => l.type !== 'hire') ? '<div class="qgrp"><span class="qlab">Invoicing</span>' + (q.invoice_no ? `<span class="qok">Invoiced ${esc(q.invoice_no)} · ${new Date(q.invoiced_at).toLocaleDateString('en-GB')}${q.paid_at ? ' · paid ' + new Date(q.paid_at).toLocaleDateString('en-GB') : ''}</span>${q.paid_at ? '' : '<button class="qb qb-out" id="qe_paid">Mark as paid</button>'}` : '<button class="qb qb-out" id="qe_dep">Deposit invoice</button><button class="qb qb-acc" id="qe_fin">Final invoice</button><a href="#" class="qlink" id="qe_inv" title="If the invoice was raised in Xero by hand">already invoiced in Xero?</a>') + '<span id="qe_invs" class="small"></span></div>' : ''}
        ${q.status === 'Accepted' && (q.lines || []).some((l) => l.type === 'hire') ? '<div class="qgrp"><span class="qlab">Hire</span>' + (HA.find((h) => h.quote_id === q.id) ? `<a class="qb qb-out" style="text-decoration:none" href="#/p-agreements?a=${HA.find((h) => h.quote_id === q.id).id}">Hire agreement ${esc(HA.find((h) => h.quote_id === q.id).ref)} (${esc(HA.find((h) => h.quote_id === q.id).status)})</a>` : '<button class="qb qb-acc" id="qe_ha">Raise hire agreement</button>') + '</div>' : ''}
        <div class="qgrp qend">${q.id ? '<button class="qb qb-ghost" id="qe_ver">New version</button>' : ''}${q.id && q.status === 'Draft' ? '<button class="qb qb-ghost qb-del" id="qe_del">Delete draft</button>' : ''}${deal ? `<a href="#/p-pipeline" class="qlink">Open in pipeline (${esc(deal.ref)})</a>` : ''}</div>
        <div id="qe_msg" class="qmsg"></div></div>`;
    lines(); wire(locked);
  }
  function lines() {
    const q = CUR, locked = ['Accepted', 'Declined', 'Superseded'].includes(q.status), tb = $('qe_lines'), te = $('qe_extras'); if (!tb) return;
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
    ['customer', 'contact_name', 'contact_phone', 'contact_email', 'site', 'quote_date', 'valid_until', 'intro'].forEach((k) => { const e = $('qe_' + k); if (e) q[k] = e.value.trim() || null; }); if ($('qe_terms')) q.terms = $('qe_terms').value; }
  function wire(locked) {
    // a customer we have quoted before: fill in the address and contact from their last quote (only into empty boxes)
    if ($('qe_customer') && !locked) $('qe_customer').onchange = () => { const nm = $('qe_customer').value.trim().toLowerCase(), prev = Q.find((x) => x.id !== CUR.id && String(x.customer || '').trim().toLowerCase() === nm); if (!prev) return;
      const a = splitAddr(prev.customer_address); if (![0, 1, 2, 3, 4].some((i) => $('qe_a' + i).value.trim())) a.forEach((v, i) => { $('qe_a' + i).value = v; });
      [['contact_name', 'contact_name'], ['contact_phone', 'contact_phone'], ['contact_email', 'contact_email']].forEach(([k]) => { const e = $('qe_' + k); if (e && !e.value.trim() && prev[k]) e.value = prev[k]; }); };
    $('qe_back').onclick = () => { DIV = CUR.division || DIV; const h = '#/p-quotes?div=' + DIV; if (location.hash !== h) location.hash = h; else { CUR = null; list(); } };
    EL.querySelectorAll('[data-ver]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === +a.dataset.ver))); editor(); }));
    if (!locked) {
      if ($('qa_fleet')) $('qa_fleet').onclick = () => fleetPicker($('qa_pick'));
      if ($('qa_an')) $('qa_an').onclick = () => pickDeal($('qa_pick'), (ls, d) => { CUR.lines.push(...ls); CUR.source = CUR.source === 'blank' ? 'analyser' : CUR.source; CUR.fleet_deal_id = d.id; if (!CUR.customer && d.customer) { CUR.customer = d.customer.trim(); $('qe_customer').value = CUR.customer; } $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_fa')) $('qa_fa').onclick = () => pickFA($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_st')) $('qa_st').onclick = () => pickStock($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      EL.querySelectorAll('[data-chg]').forEach((b) => (b.onclick = () => { CUR.lines.push({ type: 'charge', desc: b.dataset.chg, qty: 1, rate: b.dataset.pr === undefined || b.dataset.pr === '' ? '' : +b.dataset.pr, per: b.dataset.per || 'each' }); lines(); }));
      if ($('qa_ord')) $('qa_ord').onclick = () => pickOrder($('qa_pick'), (l) => { CUR.lines.push(l); $('qa_pick').innerHTML = ''; lines(); });
      if ($('qa_fh')) $('qa_fh').onclick = () => { CUR.lines.push({ type: 'hire', desc: '', qty: 1, rate: '', per: 'week', term: '', notes: '' }); lines(); };
      if ($('qa_free')) $('qa_free').onclick = () => { CUR.lines.push({ type: 'charge', desc: '', qty: 1, rate: '', per: 'each' }); lines(); };
      $('qe_save').onclick = async () => { read(); if (await save()) msg('Saved – pipeline deal ' + CUR.ref + ' updated.'); };
    }
    $('qe_pdf').onclick = async () => { if (!locked) { read(); if (!(await save())) return; } pdf(CUR);
      if (CUR.status === 'Draft') { await setStatus('Sent', { sent_at: new Date().toISOString() }, { stage: 'Quoted', next_action: 'Follow up quote ' + CUR.ref + ' v' + CUR.version, next_action_date: addDays(today(), 5) }); msg('Marked as sent – follow-up set in the pipeline for ' + new Date(addDays(today(), 5)).toLocaleDateString('en-GB') + '.'); } };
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
        quote_date: q.quote_date, valid_until: q.valid_until, intro: q.intro, terms: q.terms, lines: q.lines, totals: t, source: q.source, fleet_deal_id: q.fleet_deal_id || null, updated_at: new Date().toISOString() };
      if (q.id) await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(body) });
      else { const r = await api('quotes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); q.id = r[0].id; }
      await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === q.id))); editor(); return true;
    } catch (e) { msg('Could not save: ' + e.message); return false; }
  }
  async function setStatus(status, extra, dealPatch) {
    const q = CUR; await api('quotes?id=eq.' + q.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(Object.assign({ status, updated_at: new Date().toISOString() }, extra)) });
    if (q.pipeline_id && dealPatch) { const d = P.find((p) => p.id === q.pipeline_id) || {};
      if (dealPatch.stage === 'Quoted' && !['Enquiry', 'Quoted'].includes(d.stage)) delete dealPatch.stage;   // don't move a deal backwards
      if (dealPatch.stage) dealPatch.probability = PROB[dealPatch.stage];
      await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(dealPatch) }); }
    await load(); CUR = JSON.parse(JSON.stringify(Q.find((x) => x.id === q.id))); editor();
  }

  // ---- branded PDF (print window) ----
  // ---- the inspection behind a sale line (dealership stock), for the quote ----
  const BAD = /^(|not available|n\/a|na|-|–|unknown|tbc)$/i;
  async function photoData(path) {
    try { const ss = await X.session(); const r = await fetch(window.SUPABASE_CONFIG.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: window.SUPABASE_CONFIG.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) return null; const b = await r.blob(); return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); }); } catch (e) { return null; } }
  async function inspection(stockId, withPhotos) {
    const [j] = await api('jobs?select=status,submitted_at,reviewed_at,data&stock_id=eq.' + stockId + '&status=in.(submitted,reviewed)&order=created_at.desc&limit=1').catch(() => []);
    if (!j) return null; const d = j.data || {};
    const rows = (d.rows || []).filter(([g, l, v]) => g !== 'Job' && !BAD.test(String(v ?? '').trim()));
    const date = ((d.rows || []).find(([g, l]) => g === 'Job' && /inspection date/i.test(l)) || [])[2] || (j.submitted_at ? new Date(j.submitted_at).toLocaleDateString('en-GB') : '');
    const W = ['front_driver', 'front_pass', 'rear_pass', 'rear_driver', 'side_driver', 'side_pass', 'square_rear', 'square_front', 'pump', 'control_box'], ky = (x) => { const i = W.indexOf(x.key); return i < 0 ? 98 : i; };
    const ph = (d.photos || []).filter((x) => x.path && x.status !== 'skip' && x.status !== 'skipped' && !/_cert$|_plate$/.test(x.key || '')).sort((a, b) => ky(a) - ky(b)).slice(0, 8);
    const cutPath = ((d.cutouts || []).find((c) => c && c.path) || {}).path, cut = withPhotos && cutPath ? await photoData(cutPath) : null;
    const photos = withPhotos ? (await Promise.all(ph.map(async (x) => ({ label: x.label, src: await photoData(x.path) })))).filter((x) => x.src) : ph.map((x) => ({ label: x.label }));
    const defects = (d.defects || []).filter((x) => x.note || x.path);
    return { status: j.status, date, rows, photos, defects, cut };
  }
  const stockOf = (l) => (l.stock_id ? STOCK.find((x) => x.id === l.stock_id) || { id: l.stock_id } : l.fa_id ? STOCK.find((x) => x.fa_id === l.fa_id && !['sold', 'written_off'].includes(x.status)) : null);

  async function pdf(q, opt) {
    const s = await X.session().catch(() => null), t = totals(q); let who = (s && s.user && (s.user.user_metadata?.name || s.user.email)) || '';
    const base = location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
    const w = window.open('', '_blank');
    if (!who && s) { try { const cfg = window.SUPABASE_CONFIG, u = await (await fetch(cfg.url + '/auth/v1/user', { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + s.access_token } })).json();
      const st = u && u.id ? await api('staff?select=name&user_id=eq.' + u.id).catch(() => []) : []; who = (st[0] && st[0].name) || (u.user_metadata && u.user_metadata.name) || u.email || ''; } catch (e) { /* keep the default */ } }
    who = who || 'Compton Tankers'; if (!w) { alert('Allow pop-ups for the portal to open the quote.'); return; }
    w.document.write('<p style="font-family:Arial;padding:30px;color:#164698">Preparing the quotation…</p>');
    const SALE = q.division === 'sales', terms = (q.terms || '').split('\n').filter((x) => x.trim());
    const insp = []; for (const l of (q.lines || []).filter((l) => l.type === 'sale')) { const st = stockOf(l); if (st) { const r = await inspection(st.id, true); if (r) insp.push(Object.assign(r, { title: l.desc || st.reg })); } }
    const inspHtml = insp.map((r) => { let g = '';
      return `<div class="pb"></div><div class="eyb">Inspection report</div><h2 class="h2">${esc(r.title)}</h2><div class="sub">Inspected ${esc(r.date)}${r.status === 'reviewed' ? ' · checked by Compton Tankers' : ''}${r.defects.length ? ' · ' + r.defects.length + ' item' + (r.defects.length > 1 ? 's' : '') + ' noted' : ''}</div>
        ${r.photos.length ? `<div class="pg">${r.photos.slice(0, 4).map((x) => `<figure><img src="${x.src}" alt=""><figcaption>${esc(x.label || '')}</figcaption></figure>`).join('')}</div>` : ''}
        <div class="box"><h4>Inspection details</h4><table class="nt it">${r.rows.map(([cat, l, v]) => { const h = cat !== g ? `<tr><th colspan="2" class="ig">${esc(cat)}</th></tr>` : ''; g = cat; return h + `<tr><td>${esc(l)}</td><td>${esc(v)}</td></tr>`; }).join('')}</table></div>
        ${r.defects.filter((x) => x.note).length ? `<div class="box"><h4>Items noted</h4><ul>${r.defects.filter((x) => x.note).map((x) => `<li>${esc(x.note)}</li>`).join('')}</ul></div>` : ''}`; }).join('');
    w.document.open();
    const FR = X.fleetReg;
    const row = (l) => { const hire = l.type === 'hire', wk = hire || l.per === 'week', total = (+l.qty || 0) * (+l.rate || 0) * (wk ? 52 / 12 : 1);
      const cat = hire && FR && l.cat_id ? FR.cat(l.cat_id) : {};
      const unitTxt = (un) => { const u = FR && FR.units().find((x) => FR.norm(x.unit) === FR.norm(un)); if (!u) return '<div class="ud"><b>' + esc(un) + '</b></div>'; const d = FR.fullDesc(u);
        return '<div class="ud"><b>' + esc(u.unit) + '</b>' + (d.reg ? ' (' + esc(d.reg) + ')' : '') + ' – ' + esc(d.title) + (d.year || d.condition ? ' · ' + esc([d.year, d.condition].filter(Boolean).join(', ')) : '') + (d.long ? '<div class="kd">' + esc(d.long) + '</div>' : d.lines.length ? '<div class="kd">' + esc(d.lines.join(' · ')) + '</div>' : '') + '</div>'; };
      const long = (l.notes || '').trim(), many = l.type === 'sale' && long.length > 90;
      return `<tr><td class="dl"><span class="ty">${hire ? 'Hire' : l.type === 'sale' ? 'Sale' : 'Extra'}</span><b>${esc(l.desc || '')}</b>${cat.description ? `<div class="kd">${esc(cat.description)}</div>` : ''}${long && !many ? `<div class="kd">${esc(long).replace(/\n/g, '<br>')}</div>` : ''}${l.units && l.units.length ? l.units.map(unitTxt).join('') : ''}</td>
        <td>${l.qty || 1}</td><td>${l.rate !== '' && l.rate != null ? gbp(l.rate) : '–'}<div class="m">${hire ? 'per unit / week' : l.per === 'week' ? 'per week' : 'each'}</div></td>
        ${SALE ? '' : `<td>${hire && l.term ? l.term + ' months' : '–'}</td>`}<td><b>${gbp(total)}</b><div class="m">${wk ? 'per month' : 'one-off'}</div></td></tr>${many ? `<tr><td colspan="${SALE ? 4 : 5}" class="ks"><div class="ksh">Description</div><div class="kd">${esc(long).replace(/\n/g, '<br>')}</div></td></tr>` : ''}`; };
    const kind = SALE ? 'Sales quotation' : 'Hire quotation';
    const big = t.sale ? ['Sale price', gbp(t.sale + (t.oneoff || 0)), t.oneoff ? 'including ' + gbp(t.oneoff) + ' extras' : ''] : t.weekly ? ['Hire per month', gbp(t.monthly), gbp(t.weekly) + ' a week'] : ['Total', gbp(t.oneoff), ''];
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Quote ${esc(q.ref)} v${q.version} – ${esc(q.customer || '')}</title><style>
      @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap');@page{size:A4;margin:12mm 14mm 14mm}
      body{font-family:Poppins,Arial,sans-serif;color:#082956;font-size:9pt;margin:0}
      .ph{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #F15C16;padding-bottom:8px;margin-bottom:12px}.ph img{height:46px}.ph span.r{color:#82868C;font-size:8.5pt;text-align:right;line-height:1.5}
      .pt{margin:4px 0 12px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px}.eyb{color:#F15C16;font-weight:700;text-transform:uppercase;letter-spacing:1px;font-size:8.5pt}.pt h1{font-size:21pt;margin:2px 0 0;line-height:1.15}.h2{font-size:17pt;margin:2px 0 0}.sub{color:#82868C;font-size:9.5pt;margin-bottom:10px}
      .facts{display:grid;grid-template-columns:auto auto;gap:2px 14px;text-align:right;white-space:nowrap}.facts dt{color:#82868C}.facts dd{margin:0;font-weight:600}
      .box{border:1px solid #E6E9EE;border-radius:8px;padding:10px 14px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid}.box h4{margin:0 0 6px;font-size:11pt;border-bottom:2px solid #F15C16;display:inline-block;padding-bottom:2px}
      dl.kv{display:grid;grid-template-columns:120px 1fr;gap:3px 10px;margin:4px 0 0}dl.kv dt{color:#82868C}dl.kv dd{margin:0}
      .intro{margin:0 0 10px;line-height:1.6}table{width:100%;border-collapse:collapse}tr{page-break-inside:avoid}
      .eqw{border:1px solid #D5DBE5;border-radius:8px;overflow:hidden;margin:6px 0 4px}.eq th{background:#082956;color:#fff;font-weight:600;font-size:8.5pt;padding:8px 6px;text-align:center}.eq th:first-child{text-align:left}
      .eq td{border-top:1px solid #D5DBE5;padding:9px 6px;text-align:center;vertical-align:top}.eq td.dl{text-align:left}.eq td+td{border-left:1px solid #D5DBE5}.ty{display:inline-block;background:#FDE7DB;color:#B8470F;border-radius:4px;font-size:7pt;font-weight:700;text-transform:uppercase;letter-spacing:.5px;padding:1px 5px;margin-right:6px}
      .ks{text-align:left!important;background:#FAFBFD}.ksh{font-weight:600;font-size:8.5pt;margin-bottom:3px}.kd{color:#334155;font-size:8.5pt;line-height:1.55;margin-top:3px;white-space:normal}.m{color:#82868C;font-size:7.5pt}.ud{margin-top:6px;padding-left:8px;border-left:2px solid #F15C16;font-size:8.5pt}
      .tots{display:flex;gap:10px;justify-content:flex-end;align-items:stretch;margin-top:10px}.tots .t{border:1px solid #D5DBE5;border-radius:8px;padding:6px 14px;text-align:right}.tots span{display:block;font-size:7.5pt;color:#82868C;text-transform:uppercase;letter-spacing:.5px}.tots b{font-size:11pt}
      .tots .main{background:#082956;color:#fff;border-color:#082956}.tots .main span{color:#FDBA8C}.tots .main b{font-size:15pt}.tots .main i{display:block;font-style:normal;font-size:7.5pt;color:#CBD5E1}
      ul{margin:4px 0 0;padding-left:18px}li{margin:3px 0;line-height:1.5}.sig{display:grid;grid-template-columns:1fr 1fr;gap:16px 26px;margin-top:10px}.sig div{border-bottom:1px solid #94A3B8;height:28px;font-size:8pt;color:#82868C}
      .cta{background:#F15C16;color:#fff;border-radius:8px;padding:9px 14px;display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;font-weight:600}.cta span{font-weight:400;font-size:8.5pt}
      .pb{page-break-before:always}.pg{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 10px}.pg figure{margin:0}.pg img{width:100%;height:62mm;object-fit:cover;border-radius:8px}.pg figcaption{font-size:7.5pt;color:#82868C;margin-top:2px}
      .it td{padding:4px 6px;border-bottom:1px solid #EEF1F5;font-size:8.5pt}.it td:first-child{color:#82868C;width:42%}.it th.ig{text-align:left;font-size:8.5pt;color:#082956;padding:8px 6px 3px;border-bottom:1px solid #F15C16}
      .ft{margin-top:14px;border-top:1px solid #E6E9EE;padding-top:6px;color:#82868C;font-size:7.5pt;text-align:center}@media screen{body{max-width:820px;margin:20px auto;padding:20px}}
      </style></head><body>
      <div class="ph"><span style="display:flex;align-items:center;gap:14px"><img src="${base + LOGO}" alt="Compton Tankers"><img src="${base}assets/tanker-rent-logo.png" alt="Tanker Rent UK" style="height:36px;width:auto;padding-left:14px;border-left:1px solid #D5DBE5"></span><span class="r"><b style="color:#082956">Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</span></div>
      <div class="pt"><div><div class="eyb">${kind} ${esc(q.ref || '')}${q.version > 1 ? ' v' + q.version : ''}</div><h1>${esc(q.customer || '')}</h1></div>
        <dl class="facts"><dt>Quote date</dt><dd>${fd(q.quote_date)}</dd><dt>Valid until</dt><dd>${fd(q.valid_until)}</dd><dt>Prepared by</dt><dd>${esc(who)}</dd></dl></div>
      <div class="box"><h4>Customer</h4><dl class="kv"><dt>Company</dt><dd><b>${esc(q.customer || '')}</b></dd>${q.customer_address ? `<dt>Address</dt><dd>${esc(q.customer_address).replace(/\n/g, '<br>')}</dd>` : ''}${q.contact_name ? `<dt>Contact</dt><dd>${esc([q.contact_name, q.contact_phone].filter(Boolean).join(' · '))}</dd>` : ''}${q.contact_email ? `<dt>Email</dt><dd>${esc(q.contact_email)}</dd>` : ''}${q.site ? `<dt>Site / delivery</dt><dd>${esc(q.site)}</dd>` : ''}</dl></div>
      <div class="box"><h4>From</h4><dl class="kv"><dt>Company</dt><dd><b>Tanker Rent UK Ltd</b> (No. 04432719), trading as Compton Tankers</dd><dt>Address</dt><dd>Compton’s Yard, Grovebury Road, Leighton Buzzard, Bedfordshire LU7 4TS</dd><dt>Contact</dt><dd>${esc(who)} · 01525 371 707 · info@comptontankers.com</dd></dl></div>
      <p class="intro">${esc(q.intro || INTRO)}</p>
      <div class="box"><h4>1. What we are quoting</h4><div class="eqw"><table class="eq"><tr><th>Description</th><th>Qty</th><th>${SALE ? 'Price (ex VAT)' : 'Rate (ex VAT)'}</th>${SALE ? '' : '<th>Minimum term</th>'}<th>Total (ex VAT)</th></tr>${q.lines.map(row).join('')}</table></div>
        <div class="tots">${t.sale && t.oneoff ? `<div class="t"><span>Extras</span><b>${gbp(t.oneoff)}</b></div>` : ''}${t.sale && t.weekly ? `<div class="t"><span>Hire per month</span><b>${gbp(t.monthly)}</b></div>` : ''}${!t.sale && t.weekly && t.oneoff ? `<div class="t"><span>One-off charges</span><b>${gbp(t.oneoff)}</b></div>` : ''}${t.contract ? `<div class="t"><span>Over the minimum term</span><b>${gbp(t.contract)}</b></div>` : ''}
          <div class="t main"><span>${big[0]} · ex VAT</span><b>${big[1]}</b>${big[2] ? `<i>${big[2]}</i>` : ''}</div></div></div>
      ${terms.length ? `<div class="box"><h4>2. Terms</h4><ul>${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      <div class="box"><h4>${terms.length ? '3' : '2'}. Acceptance</h4><div>To go ahead, sign and return this page, or simply reply to this quote by email.</div><div class="sig"><div>Name</div><div>Position</div><div>Signature</div><div>Date</div><div>Purchase order no.</div><div>${t.sale && !t.weekly ? 'Collection / delivery date' : 'Required start date'}</div></div></div>
      <div class="cta">Questions about this quote? <span>Call ${esc(who)} on 01525 371 707 · info@comptontankers.com</span></div>
      ${inspHtml}
      <div class="ft">Tanker Rent UK Ltd · trading as Compton Tankers · Registered in England No. 04432719 · Leighton Buzzard · Ellesmere Port · Mpumalanga, South Africa</div>
      ${opt && opt.noPrint ? '' : '<script>window.onload=function(){setTimeout(function(){window.print()},600)}<\/script>'}</body></html>`);
    w.document.close();
  }
  X.quotes = { totals, pdf: (id, opt) => { const q = Q.find((x) => x.id === id); return q ? pdf(q, opt) : null; }, load };
})();
