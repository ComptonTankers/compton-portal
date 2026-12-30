/* Contract page – everything about one hire contract (a portal hire agreement, or an MCS-era contract ref) on one page:
   the units, what it has earned, what is clocked up and not invoiced yet, the value still committed, deposit, documents,
   invoices, delivery / return checks, inspections and what's due. Route: #/p-contract?ref=<agreement or contract ref>
   Also #/p-contracts – every contract, live and ended, for all customers. */
(function () {
  const X = window.CT; const { api, esc, gbp } = X;
  const $ = (id) => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const dOf = (s) => new Date(String(s).slice(0, 10) + 'T00:00:00Z');
  const iso = (d) => d.toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = dOf(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = dOf(s); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
  const days = (a, b) => Math.round((dOf(b) - dOf(a)) / 864e5);
  const fd = (s) => (s ? dOf(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–');
  const g0 = (n) => gbp(Math.round(+n || 0));
  const nm = (x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ckey = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  const enc = encodeURIComponent;
  // pro rata: monthly = weekly × 52 ÷ 12, a day = weekly ÷ 7
  const dayRate = (monthly) => (+monthly || 0) * 12 / 52 / 7;
  // what a unit earns between two dates (both included): monthly (PCM) hire is a flat monthly rate, with part months pro rata
  // to the days in that month; weekly / spot hire is weekly ÷ 7 a day
  const isPCM = (u, ag) => (ag ? /pcm|month/i.test(ag.hire_type || '') : /month/i.test(u.billing || 'Monthly'));
  function valueOf(rate, pcm, a, b) { if (!a || !b || b < a) return 0; if (!pcm) return (days(a, b) + 1) * dayRate(rate);
    let v = 0, d = a; while (d <= b) { const y = +d.slice(0, 4), m = +d.slice(5, 7), me = iso(new Date(Date.UTC(y, m, 0))), z = me < b ? me : b, dim = +me.slice(8, 10);
      v += (+rate || 0) * (days(d, z) + 1) / dim; d = addDays(z, 1); } return v; }
  const NOTICE = { spot14: [14, 'd', '14 days’ notice'], contract1m: [1, 'm', '1 month’s notice'], contract3m: [3, 'm', '3 months’ notice'] };

  async function openFile(path) { const w = window.open('', '_blank');
    try { const ss = await X.session(), cfg = window.SUPABASE_CONFIG, r = await fetch(cfg.url + '/storage/v1/object/authenticated/inspections/' + path, { headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token } });
      if (!r.ok) throw new Error(); const u = URL.createObjectURL(await r.blob()); if (w) w.location.href = u; } catch (e) { if (w) w.close(); alert('Could not open the file.'); } }
  async function sign(paths) { const out = {}; if (!paths.length) return out;
    try { const cfg = window.SUPABASE_CONFIG, ss = await X.session(); const r = await fetch(cfg.url + '/storage/v1/object/sign/inspections', { method: 'POST', headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + ss.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600, paths }) });
      (await r.json()).forEach((x) => { if (x.signedURL) out[x.path] = cfg.url + '/storage/v1' + x.signedURL; }); } catch (e) {} return out; }

  /* ---------------- load everything for one ref ---------------- */
  async function loadRef(ref) {
    const r = enc(ref);
    const [cons, ags] = await Promise.all([api('contracts?select=*&external_ref=eq.' + r + '&order=unit.asc').catch(() => []), api('hire_agreements?select=*&ref=eq.' + r).catch(() => [])]);
    const ag = ags[0] || null;
    const unitNames = [...new Set([...cons.map((c) => c.unit), ...((ag && ag.units) || []).map((u) => u.unit)].filter(Boolean))];
    const assets = unitNames.length ? await api('assets?select=id,unit,reg,status,location,make,model,year,description,photo_url,category_id,chassis_no,guide_token&or=(' + unitNames.map((u) => 'unit.eq.' + enc(u)).join(',') + ')').catch(() => []) : [];
    const aIds = assets.map((a) => a.id), cIds = cons.map((c) => c.id), inA = aIds.length ? 'in.(' + aIds.join(',') + ')' : 'eq.0', inC = cIds.length ? 'in.(' + cIds.join(',') + ')' : 'eq.0';
    const agId = ag ? ag.id : 0;
    const start = [...cons.map((c) => c.start_date), ag && ag.start_date].filter(Boolean).sort()[0] || today();
    const q = (p) => api(p).catch(() => []);
    const [lines, bill, docs, checks, cins, jobs, defs, comp, xis, invs, tasks] = await Promise.all([
      q('hire_invoice_lines?select=*&contract_ref=eq.' + r + '&order=invoice_date.asc'),
      q('hire_billing?select=*&contract_id=' + inC + '&order=period_from.asc'),
      q('hire_docs?select=*&or=(contract_id.' + inC + ',agreement_ref.eq.' + r + ',customer.ilike.' + enc(String((cons[0] || ag || {}).customer || '#').trim().split(/\s+/)[0]) + '*)&order=created_at.desc'),
      q('hire_checks?select=*&or=(agreement_id.eq.' + agId + ',contract_id.' + inC + ')&order=check_date.desc'),
      q('hire_checkins?select=*&agreement_id=eq.' + agId + '&order=due_date.asc'),
      q('jobs?select=id,ref,status,insp_type,due_date,submitted_at,reviewed_at,notes,source,asset_id,contract_id,hire_check_id,reg,data&status=neq.cancelled&or=(agreement_id.eq.' + agId + ',and(asset_id.' + inA + ',created_at.gte.' + start + '))&order=created_at.desc'),
      q('defect_reports?select=*&asset_id=' + inA + '&created_at=gte.' + start + '&order=created_at.desc'),
      q('asset_compliance?select=*&active=is.true&asset_id=' + inA + '&order=next_due.asc.nullslast'),
      q('xero_invoices?select=*&reference=ilike.' + r + '*'),
      q('invoices?select=*&reference=ilike.' + r + '*&order=issue_date.asc'),
      q('crm_tasks?select=*&quote_ref=eq.' + r + '&order=created_at.desc&limit=20')]);
    // portal hire invoices for this contract come through hire_billing
    const billInv = [...new Set(bill.map((b) => b.invoice_id).filter(Boolean))].filter((id) => !invs.some((i) => i.id === id));
    if (billInv.length) invs.push(...(await q('invoices?select=*&id=in.(' + billInv.join(',') + ')')));
    // bring the portal's Xero invoices up to date first (sent, paid, number) – waits up to 8 seconds, otherwise shows what we have
    const stale = invs.filter((i) => i.xero_invoice_id && !['PAID', 'VOIDED', 'DELETED'].includes(i.status));
    if (stale.length && X.invoices && X.invoices.call) await Promise.race([Promise.all(stale.map((i) => X.invoices.call('refresh', { id: i.id }).then((r) => { const n = (r.invoices || [])[0]; if (n && !n.error) Object.assign(i, n); }).catch(() => {}))), new Promise((ok) => setTimeout(ok, 8000))]);
    // this contract's own documents, plus the customer's master agreement, insurance and account forms
    const ck = ckey((cons[0] || ag || {}).customer), un = unitNames.map(nm), sameC = (d) => ckey(d.customer) === ck;
    const mine = docs.filter((d) => cIds.includes(d.contract_id) || d.agreement_ref === ref || (sameC(d) && d.kind === 'agreement' && un.includes(nm(d.unit)) && !d.contract_id));
    const seen = new Set(), custDocs = docs.filter((d) => sameC(d) && ['master', 'insurance', 'account'].includes(d.kind) && !mine.includes(d)).filter((d) => { const k = d.kind + '|' + (d.title || d.path); if (seen.has(k)) return false; seen.add(k); return true; });
    return { ref, cons, ag, assets, lines, bill, docs: mine, custDocs, checks, cins, jobs, defs, comp, xis, invs, tasks };
  }

  /* ---------------- money ---------------- */
  function money(D) {
    const t = today(), ag = D.ag;
    const units = (D.cons.length ? D.cons : ((ag && ag.units) || []).map((u) => ({ unit: u.unit, start_date: ag.start_date, end_date: ag.rolls === false ? ag.initial_term_end : null, rolling: ag.rolls !== false, monthly_rate: (+u.weekly_rate || 0) * 52 / 12, active: false, pending: true, customer: ag.customer })))
      .map((c) => Object.assign({}, c, { a: D.assets.find((a) => nm(a.unit) === nm(c.unit)) || null }));
    const live = units.filter((u) => u.active);
    const monthly = (live.length ? live : units.filter((u) => u.pending)).reduce((s, u) => s + (+u.monthly_rate || 0), 0);
    // invoiced: MCS lines (by contract ref) and portal hire billing (by contract)
    const inv = [...D.lines.filter((l) => l.doc_kind !== 'Credit' || true).map((l) => ({ no: l.invoice_no, date: l.invoice_date, unit: l.unit, from: l.period_from, to: l.period_to, net: (l.doc_kind === 'Credit' ? -1 : 1) * (+l.net || 0), kind: l.kind || 'hire', item: l.item, src: 'MCS' })),
      ...D.bill.map((b) => { const i = D.invs.find((x) => x.id === b.invoice_id); return { no: i ? i.number : '', date: i ? i.issue_date : b.period_to, unit: b.unit, from: b.period_from, to: b.period_to, net: +b.amount || 0, kind: b.kind || 'hire', item: (b.unit || '') + ' ' + (b.kind || 'hire'), src: 'Portal', inv: i }; })];
    const earned = inv.reduce((s, x) => s + x.net, 0), hireEarned = inv.filter((x) => x.kind === 'hire').reduce((s, x) => s + x.net, 0);
    // clocked up, not invoiced: each live unit from the day after its last invoiced hire period (or its start) to today
    let accrued = 0; const acc = [];
    live.forEach((u) => { const last = inv.filter((x) => x.kind === 'hire' && nm(x.unit) === nm(u.unit) && x.to).map((x) => x.to).sort().pop();
      const from = last ? addDays(last, 1) : (u.start_date || t), to = u.end_date && u.end_date < t ? u.end_date : t;
      const fr2 = last ? from : addDays(from, +u.free_days || 0), n = fr2 <= to ? days(fr2, to) + 1 : 0; const v = valueOf(u.monthly_rate, isPCM(u, ag), fr2, to);
      accrued += v; acc.push({ unit: u.unit, from, to, n: Math.max(0, n), v }); });
    // still committed: to a fixed end date / end of the initial term, plus the notice period from today if it rolls on
    let committed = 0, endBy = null, nlab = '';
    const nt = ag && NOTICE[ag.notice_term];
    units.filter((u) => u.active || u.pending).forEach((u) => {
      const from = u.pending ? (u.start_date || t) : t > (u.start_date || t) ? t : u.start_date;
      let end;
      if (!u.rolling && u.end_date) { end = u.end_date; }
      else { const termEnd = ag && ag.initial_term_end && ag.initial_term_end > from ? ag.initial_term_end : from;
        if (nt) { end = nt[1] === 'd' ? addDays(termEnd, nt[0]) : addMonths(termEnd, nt[0]); nlab = nt[2]; }
        else if (u.notice_days) { end = addDays(termEnd, +u.notice_days); nlab = u.notice_days + ' days’ notice'; }
        else { const wk = /week/i.test(u.billing || ''); end = wk ? addDays(termEnd, 14) : addMonths(termEnd, 1); nlab = (wk ? '14 days’' : '1 month’s') + ' notice (assumed – not set on the contract)'; } }
      const cf = u.pending ? from : addDays(from, 1);   // today is already in 'clocked up'
      u.cFrom = cf; u.cTo = end; u.pcm = isPCM(u, ag);
      committed += valueOf(u.monthly_rate, u.pcm, cf, end);
      if (!endBy || end > endBy) endBy = end; });
    const startD = [...units.map((u) => u.start_date), ag && ag.start_date].filter(Boolean).sort()[0] || null;
    const fixedEnd = ag && ag.initial_term_end ? ag.initial_term_end : (units.every((u) => !u.rolling && u.end_date) ? units.map((u) => u.end_date).sort().pop() : null);
    return { units, live, monthly, inv, earned, hireEarned, accrued, acc, committed, endBy, nlab, startD, fixedEnd };
  }

  /* ---------------- the page ---------------- */
  X.routes['p-contract'] = async function (el) {
    const prm = new URLSearchParams(location.hash.split('?')[1] || ''), ref = prm.get('ref');
    if (!ref) { location.hash = '#/p-contracts'; return; }
    el.innerHTML = X.head('Contract ' + esc(ref), 'Loading…') + '<div class="card"><div class="empty">Loading the contract…</div></div>';
    if (X.tax && X.tax.load && !(X.tax.locs() || []).length) await X.tax.load().catch(() => {});
    let D; try { D = await loadRef(ref); } catch (e) { el.innerHTML = X.head('Contract ' + esc(ref), '') + `<div class="card"><div class="hint">Could not load it: ${esc(e.message)}</div></div>`; return; }
    if (!D.cons.length && !D.ag) { el.innerHTML = X.head('Contract ' + esc(ref), '') + '<div class="card"><div class="hint">No contract or hire agreement with that reference. <a href="#/p-contracts">All contracts ›</a></div></div>'; return; }
    const M = money(D), t = today(), ag = D.ag, cust = (D.cons[0] || ag).customer || '';
    const st = ag ? ag.status : (M.live.length ? 'On hire' : 'Ended'), stCol = st === 'On hire' ? 'g' : st === 'Ended' || st === 'Cancelled' ? '' : 'a';
    const totalVal = M.earned + M.accrued + M.committed;
    // % through: elapsed of start → end of the fixed / minimum term; rolling with no term → past
    let pct = null, pctLab = '';
    if (M.startD && M.fixedEnd && M.fixedEnd > M.startD) { pct = Math.max(0, Math.min(100, days(M.startD, t < M.startD ? M.startD : t) / days(M.startD, M.fixedEnd) * 100)); pctLab = `${Math.round(pct)}% through the ${ag && ag.rolls !== false ? 'minimum term' : 'term'} · ${t < M.fixedEnd ? days(t, M.fixedEnd) + ' days left' : 'term finished'}${ag && ag.rolls !== false && t >= M.fixedEnd ? ' – now rolling' : ''}`; }
    else if (M.startD) { pctLab = 'Rolling – no fixed end date. On hire ' + Math.max(0, days(M.startD, t)) + ' days.'; }
    // deposit
    const depInv = D.invs.find((i) => i.kind === 'deposit' || /deposit/i.test(i.reference || '')), depX = depInv && D.xis.find((x) => x.number === depInv.number);
    const depAmt = ag && +ag.deposit ? +ag.deposit : 0, depPaid = depInv && (depInv.status === 'PAID' || (depX && +depX.amount_due === 0 && +depX.paid > 0));
    const depLine = depAmt ? `${g0(depAmt)} – ${depPaid ? '<span style="color:#15803D;font-weight:700">paid, held</span>' : depInv ? 'invoiced ' + esc(depInv.number || '') + ', <span style="color:#B45309;font-weight:700">not paid yet</span>' : '<span style="color:#B45309;font-weight:700">not invoiced yet</span>'}` : 'None on this contract';
    const ckRef = ckey(cust);

    el.innerHTML = `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px"><a href="#/p-crm?c=${enc(ckRef)}" class="mini" style="text-decoration:none">← ${esc(cust)}</a><a href="#/p-contracts" class="mini" style="text-decoration:none">All contracts</a></div>` +
      X.head(`${esc(ref)} <span class="pill ${stCol}" style="vertical-align:middle">${esc(st)}</span>`, `${esc(cust)} · ${M.units.length} unit${M.units.length === 1 ? '' : 's'} · ${esc(ag ? (ag.hire_type || 'Hire') : 'MCS contract')} · ${M.startD > t ? 'starts' : 'started'} ${fd(M.startD)}${M.fixedEnd ? ' · ' + (ag && ag.rolls !== false ? 'minimum term to ' : 'ends ') + fd(M.fixedEnd) : ''}`) +
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 10px">${ag ? `<button class="mini pri2" id="ct_pdf">${ag.signed_at ? 'Signed agreement (PDF)' : 'Agreement (PDF)'}</button><a class="mini" style="text-decoration:none" href="#/p-agreements?a=${ag.id}">Edit agreement ›</a>` : ''}
        <a class="mini" style="text-decoration:none" href="#/p-crm?c=${enc(ckRef)}">Customer account ›</a><a class="mini" style="text-decoration:none" href="#/p-hireinvoicing">Hire invoicing ›</a></div>` +
      '<div id="ct_hand"></div>' +
      X.tiles([{ l: M.live.length ? 'Hire rate' : 'Rate', v: g0(M.monthly) + '/mo', s: (M.units.some((u) => isPCM(u, ag)) ? 'billed monthly (PCM) · ' : 'billed weekly · ') + g0(M.monthly * 12 / 52) + ' a week', c: 'g' },
        { l: 'Earned so far', v: g0(M.earned), s: M.inv.length ? 'invoiced on ' + new Set(M.inv.map((x) => x.no)).size + ' invoices' : 'nothing invoiced yet' },
        { l: 'Clocked up, not invoiced', v: g0(M.accrued), s: M.acc.length ? 'since ' + fd(M.acc.map((a) => a.from).sort()[0]) : 'nothing on hire', c: M.accrued ? 'o' : '' },
        { l: 'Still committed', v: g0(M.committed), s: M.endBy ? 'to ' + fd(M.endBy) + (M.nlab ? ' · ' + M.nlab.replace(/ \(assumed.*/, '*') : '') : 'nothing left', c: 'o' },
        { l: 'Total contract value', v: g0(totalVal), s: 'earned + not invoiced + committed' },
        { l: 'Deposit', v: depAmt ? g0(depAmt) : '–', s: depAmt ? (depPaid ? 'paid – held' : depInv ? 'invoiced, not paid' : 'not invoiced yet') : 'none on this contract', c: depAmt && !depPaid ? 'r' : '' }]) +
      '<div id="ct_ins"></div>' +
      `<div class="card">${pct != null ? `<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap">
          <div style="display:flex;align-items:baseline;gap:6px"><span style="font-size:44px;font-weight:800;color:#082956;line-height:1">${Math.round(pct)}%</span><span style="font-weight:700;color:#5B6472">through the ${ag && ag.rolls !== false ? 'minimum term' : 'term'}</span></div>
          <div style="background:${t < M.fixedEnd && days(t, M.fixedEnd) <= 90 ? '#FFF7ED;border:2px solid #F15C16' : '#EEF3FB;border:2px solid #164698'};border-radius:12px;padding:6px 14px;text-align:center"><div style="font-size:28px;font-weight:800;color:${t < M.fixedEnd && days(t, M.fixedEnd) <= 90 ? '#C2410C' : '#082956'};line-height:1.1">${t < M.fixedEnd ? days(t, M.fixedEnd) : 0}</div><div class="small" style="font-weight:700">days left</div></div>
          <div class="small muted" style="flex:1;min-width:180px">${t < M.fixedEnd ? (ag && ag.rolls !== false ? 'Minimum term ends ' : 'Ends ') + '<b style="color:#082956">' + fd(M.fixedEnd) + '</b>' + (ag && ag.rolls !== false ? ' – then rolls on with ' + esc(M.nlab || 'notice') : '') : 'Term finished ' + fd(M.fixedEnd) + (ag && ag.rolls !== false ? ' – now rolling' : '')}</div></div>
          <div style="position:relative;height:22px;background:#EEF2F7;border-radius:11px;overflow:hidden;margin-top:10px"><div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#082956,#164698)"></div><span style="position:absolute;left:${Math.min(94, Math.max(1, pct - 5))}%;top:3px;font:800 12px inherit;color:#fff">${pct >= 8 ? Math.round(pct) + '%' : ''}</span></div>
          <div style="display:flex;justify-content:space-between;font-weight:600" class="small"><span>${M.startD > t ? 'Starts' : 'Started'} ${fd(M.startD)}</span><span>${fd(M.fixedEnd)}</span></div>`
        : `<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span style="font-size:26px;font-weight:800;color:#082956">Rolling</span><span class="small muted">${esc(pctLab)}</span></div>`}

        ${M.nlab && /assumed/.test(M.nlab) ? '<div class="small muted" style="margin-top:6px">* No notice period is set on this contract, so the committed value assumes ' + esc(M.nlab.replace(/ notice.*/, '')) + ' notice.</div>' : ''}
        <div id="ct_chart" style="margin-top:12px"></div></div>
      <div id="ct_off"></div>
      <div class="row"><div id="ct_units"></div><div id="ct_due"></div></div>
      <div class="card"><h3>Invoices</h3><div id="ct_inv"></div></div>
      <div class="row"><div class="card"><h3>Delivery, returns &amp; inspections</h3><div id="ct_chk"></div></div><div class="card"><h3>Documents</h3><div id="ct_docs"></div></div></div>
      <div class="card"><h3>Deposit &amp; terms</h3><div id="ct_terms"></div></div>`;
    if (X.insurance) X.insurance.card($('ct_ins'), cust, null, { compact: true });
    X._ctCtx = { cust, ag };   // the send-link buttons read this; the click handler is added once
    if (!el._hlk) { el._hlk = true; el.addEventListener('click', (e) => { const b = e.target.closest('[data-hlk]'); if (!b || !X.hireCheckLinkBox) return; const [k, aid, un, cid] = b.dataset.hlk.split('|'), x = X._ctCtx || {};
      X.hireCheckLinkBox({ kind: k === 'off' ? 'Off hire' : 'On hire', asset_id: +aid, unit: un, customer: x.cust, contract_id: cid ? +cid : null, agreement_id: x.ag && k === 'on' ? x.ag.id : null }); }); }
    /* -- going out: collected or delivered, and when billing starts -- */
    (() => { const H = $('ct_hand'), hc = D.cons.find((c) => c.handed_over_at), hAt = (ag && ag.handover_at) || (hc && hc.handed_over_at), hType = (ag && ag.handover_type) || (hc && hc.handover_type);
      const bill = M.startD, pcm = M.units.some((u) => isPCM(u, ag));
      const monthEnd = (s) => iso(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)));
      // hire is invoiced in arrears in the month-end run: the first invoice is the end of the month billing starts in
      const firstInv = bill ? monthEnd(bill) : null, firstAmt = bill ? M.units.reduce((s, u) => s + valueOf(u.monthly_rate, isPCM(u, ag), bill, firstInv), 0) : 0;
      const lastInv = M.inv.filter((x) => x.kind === 'hire').map((x) => x.to).sort().pop(), nextInv = lastInv ? monthEnd(addDays(lastInv, 1)) : firstInv;
      const dt = (s) => new Date(s).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      const chkBtns = M.units.filter((u) => u.a).map((u) => `<a class="mini" style="text-decoration:none" href="#/p-hirecheck?new=on&u=${u.a.id}${ag ? '&ag=' + ag.id : ''}">${hType === 'Delivered' ? 'Delivery' : 'Collection'} check – ${esc(u.unit)} (photos + their signature)</a>`).join(' ');
      if (ag && ['Signed', 'Sent', 'Draft'].includes(ag.status)) {
        const open = /[?&]handover=1/.test(location.hash) || ag.status === 'Signed';
        H.innerHTML = `<div class="card" style="border:2px solid #F15C16;background:#FFF7ED">
          <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="font-size:30px">🚚</div><div style="flex:1;min-width:220px"><div style="font-size:18px;font-weight:800;color:#082956">Not gone out yet</div>
            <div class="small">When ${esc(M.units.map((u) => u.unit).join(', '))} ${M.units.length > 1 ? 'are' : 'is'} collected or delivered, record it here. Billing starts on the date you set – it can be later than the day it goes out.</div></div>
            ${open ? '' : '<button class="mini pri2" id="ho_show">Collected / delivered</button>'}</div>
          <div id="ho_form" style="display:${open ? 'block' : 'none'};margin-top:10px"><div class="form" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;align-items:end">
            <div><label>How it went out</label><select id="ho_t"><option>Collected</option><option>Delivered</option></select></div>
            <div><label>Out on (date &amp; time)</label><input type="datetime-local" id="ho_at" value="${new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 16)}"></div>
            <div><label>Billing starts <b style="color:#F15C16">*</b></label><input type="date" id="ho_b" value="${esc(ag.start_date || t)}"></div>
            <div><label>Notes</label><input id="ho_n" placeholder="e.g. collected by their driver, J. Smith"></div></div>
            <div class="small" id="ho_sum" style="margin-top:8px"></div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap"><button class="pri2" id="ho_go">Record it – units out</button><span class="small muted">or do the check – completing it marks it out for you:</span>${M.units.filter((u) => u.a).map((u) => `<a class="mini" style="text-decoration:none" href="#/p-hirecheck?new=on&u=${u.a.id}&ag=${ag.id}">Collection / delivery check – ${esc(u.unit)}</a> <button class="mini" data-hlk="on|${u.a.id}|${esc(u.unit)}|">📲 Send as a link</button>`).join(' ')}<span id="ho_m" class="small"></span></div></div></div>`;
        const sum = () => { const b = $('ho_b').value, at = $('ho_at').value; if (!b) { $('ho_sum').textContent = ''; return; }
          const fi = monthEnd(b), fa = M.units.reduce((s, u) => s + valueOf(u.monthly_rate, isPCM(u, ag), b, fi), 0), gap = at && b > at.slice(0, 10) ? days(at.slice(0, 10), b) : 0;
          $('ho_sum').innerHTML = `Billing from <b>${fd(b)}</b>${gap ? ` – <b style="color:#C2410C">${gap} day${gap > 1 ? 's' : ''} out with them before billing starts</b>` : ''}. First invoice in the <b>${fd(fi)}</b> month-end run: ${fd(b)} – ${fd(fi)}, <b>${g0(fa)}</b>${pcm ? ' (part month of ' + g0(M.monthly) + ' PCM)' : ''}. 3-monthly inspection due ${fd(addMonths(b, 3))}.`; };
        ['ho_b', 'ho_at'].forEach((id) => { $(id).onchange = sum; $(id).oninput = sum; }); sum();
        if ($('ho_show')) $('ho_show').onclick = () => { $('ho_form').style.display = 'block'; $('ho_show').remove(); };
        $('ho_go').onclick = async () => { const b = $('ho_b').value, at = $('ho_at').value, m = $('ho_m'); if (!b || !at) { m.innerHTML = '<span style="color:#b3261e">Fill in when it went out and when billing starts.</span>'; return; }
          if (ag.status !== 'Signed' && !confirm('This agreement hasn’t been signed yet. Record it as gone out anyway?')) return;
          $('ho_go').disabled = true; m.textContent = 'Saving…';
          try { await X.agreements.startHire(ag, { billing: b, out: new Date(at).toISOString(), type: $('ho_t').value, notes: $('ho_n').value.trim() || null });
            if (X.fleetReg && X.fleetReg.load) await X.fleetReg.load(true).catch(() => {});
            location.hash = '#/p-contract?ref=' + enc(ref) + '&t=' + Date.now(); } catch (e) { m.innerHTML = '<span style="color:#b3261e">Could not save: ' + esc(e.message) + '</span>'; $('ho_go').disabled = false; } };
      } else if (M.live.length || hAt) {
        H.innerHTML = `<div class="card" style="border:2px solid #16A34A;background:#F0FDF4"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;align-items:center">
          <div><div class="small muted">${hType ? esc(hType) : 'On hire'}</div><div style="font-size:17px;font-weight:800;color:#15803D">${hAt ? '✓ ' + dt(hAt) : 'Since ' + fd(M.startD)}</div>${ag && ag.handover_notes ? `<div class="small muted">${esc(ag.handover_notes)}</div>` : ''}</div>
          <div><div class="small muted">Billing ${bill > t ? 'starts' : 'started'}</div><div style="font-size:17px;font-weight:800;color:#082956">${fd(bill)}</div>${hAt && bill > hAt.slice(0, 10) ? `<div class="small" style="color:#C2410C">${days(hAt.slice(0, 10), bill)} days out before billing</div>` : ''}</div>
          <div><div class="small muted">${lastInv ? 'Next invoice' : 'First invoice'}</div><div style="font-size:17px;font-weight:800;color:#082956">${fd(nextInv)}</div><div class="small">${lastInv ? 'month-end run' : fd(bill) + ' – ' + fd(firstInv) + ' · ' + g0(firstAmt)}</div></div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${D.checks.some((h) => h.kind !== 'Off hire') ? '<span class="pill g">✓ ' + (hType === 'Delivered' ? 'Delivery' : 'Collection') + ' check done</span>' : chkBtns}</div></div></div>`;
      } })();
    if ($('ct_pdf')) $('ct_pdf').onclick = () => (X.agreements && X.agreements.pdf ? X.agreements.pdf(ag, !!ag.signed_at) : alert('Open it from the Agreements page.'));

    /* -- OFF-HIRE: 1) log their notice and agree the final billing date  2) return check in the yard ends the contract and books
       the off-hire inspection  3) final invoice – hire to the final billing date plus damage, cleaning, tyres, fuel… -- */
    (() => { const host = $('ct_off'); if (!host) return;
      const list = M.units.filter((u) => u.id && (u.active || u.offhire_status) && !u.pending);
      if (!list.length) { host.innerHTML = ''; return; }
      const noticeOf = (u) => { const nt = ag && NOTICE[ag.notice_term]; if (nt) return nt; if (u.notice_days) return [+u.notice_days, 'd', u.notice_days + ' days’ notice'];
        return /week/i.test(u.billing || '') ? [14, 'd', '14 days’ notice (assumed)'] : [1, 'm', '1 month’s notice (assumed)']; };
      const noticeEnd = (u, rec) => { const n = noticeOf(u); let e = n[1] === 'd' ? addDays(rec, n[0]) : addMonths(rec, n[0]); const term = (ag && ag.initial_term_end) || (!u.rolling && u.end_date) || null; if (term && term > e) e = term; return e; };
      const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
      const lastBilled = (u) => M.inv.filter((x) => x.kind === 'hire' && nm(x.unit) === nm(u.unit) && x.to).map((x) => x.to).sort().pop();
      const STEP = (n, on, done, lab) => `<div style="display:flex;align-items:center;gap:6px;opacity:${on || done ? 1 : .45}"><span style="width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;background:${done ? '#16A34A' : on ? '#F15C16' : '#E3E7EE'};color:${done || on ? '#fff' : '#5B6472'}">${done ? '✓' : n}</span><span class="small" style="font-weight:700">${lab}</span></div>`;
      const job = (u) => D.jobs.find((j) => j.insp_type === 'offhire' && (j.contract_id === u.id || (u.a && j.asset_id === u.a.id))) || null;
      const chk = (u) => D.checks.find((h) => h.id === u.return_check_id) || D.checks.find((h) => h.kind === 'Off hire' && (h.contract_id === u.id));
      host.innerHTML = `<div class="card"><h3>Off-hire</h3>${list.map((u) => { const s = u.offhire_status, j = job(u), h = chk(u);
        const steps = `<div style="display:flex;gap:14px;flex-wrap:wrap;margin:6px 0 8px">${STEP(1, !s, !!s, 'Notice logged')}${STEP(2, s === 'Notice', ['Returned', 'Inspected', 'Invoiced'].includes(s), 'Back – return check')}${STEP(3, s === 'Returned' || s === 'Inspected', s === 'Invoiced' || (j && ['submitted', 'reviewed'].includes(j.status)), 'Off-hire inspection')}${STEP(4, s === 'Returned' || s === 'Inspected', s === 'Invoiced', 'Final invoice')}</div>`;
        let body = '';
        if (!s) body = `<button class="mini pri2" data-ohn="${u.id}">Customer has given notice – log it</button> <span class="small muted">${esc(noticeOf(u)[2])}</span>`;
        else if (s === 'Notice') body = `<div class="small">Notice <b>${fd(u.offhire_notice_at)}</b>${u.offhire_notice_how ? ' by ' + esc(u.offhire_notice_how.toLowerCase()) : ''} · notice ends <b>${fd(u.offhire_notice_end)}</b> · ${esc(u.offhire_return_type || 'Back')} <b>${fd(u.offhire_return_date)}</b>${u.return_location_id && X.tax ? ' to <b>' + esc((X.tax.loc(u.return_location_id) || {}).name || '') + '</b>' : ''} · <span style="background:#FFF7ED;border:1px solid #F15C16;border-radius:6px;padding:1px 6px">final billing date <b>${fd(u.final_bill_date)}</b></span>${u.offhire_notes ? '<div class="muted">' + esc(u.offhire_notes) + '</div>' : ''}</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">${u.a ? `<a class="mini pri2" style="text-decoration:none" href="#/p-hirecheck?new=off&u=${u.a.id}&c=${u.id}">Return check – ${esc(u.unit)} (when it's back)</a> <button class="mini" data-hlk="off|${u.a.id}|${esc(u.unit)}|${u.id}">📲 Send return check link</button>` : ''}<button class="mini" data-ohn="${u.id}">Change dates</button><button class="mini" data-ohx="${u.id}">Cancel the off-hire</button></div>`;
        else body = `<div class="small">Back <b>${fd(u.offhire_return_date)}</b>${u.return_location_id && X.tax ? ' to <b>' + esc((X.tax.loc(u.return_location_id) || {}).name || '') + '</b>' : ''}${h ? ` · <a href="#/p-hirecheck?id=${h.id}">return check ${esc(h.ref || '')}</a> – ${(h.damage || []).length} damage item${(h.damage || []).length === 1 ? '' : 's'}` : ''} · billed to <b>${fd(u.final_bill_date || u.end_date)}</b>${j ? ` · <a href="#/p-stock?fj=${j.id}">off-hire inspection ${esc(j.ref || '')}</a> – <b>${esc({ assigned: 'to do', in_progress: 'in progress', submitted: 'done – to review', reviewed: 'reviewed' }[j.status] || j.status)}</b>` : ''}</div>
            ${s === 'Invoiced' ? `<div class="small" style="margin-top:4px;color:#15803D;font-weight:700">✓ Final invoice raised${(D.invs.find((i) => i.id === u.final_invoice_id) || {}).number ? ' – ' + esc(D.invs.find((i) => i.id === u.final_invoice_id).number) : ''}</div>` : `<button class="mini pri2" data-ohi="${u.id}" style="margin-top:6px">Final invoice – ${esc(u.unit)}</button>${j && !['submitted', 'reviewed'].includes(j.status) ? ' <span class="small muted">you can wait for the off-hire inspection so its damage can go on the invoice</span>' : ''}`}`;
        return `<div style="padding:10px 0;border-top:1px solid #EEF0F4"><div style="display:flex;gap:8px;align-items:baseline;flex-wrap:wrap"><b style="font-size:16px;color:#082956">${esc(u.unit)}</b>${!s ? '<span class="pill g">on hire</span>' : s === 'Notice' ? '<span class="pill a">off-hire booked</span>' : s === 'Invoiced' ? '<span class="pill">finished</span>' : '<span class="pill b">back – to invoice</span>'}</div>${steps}${body}<div data-ohf="${u.id}"></div></div>`; }).join('')}</div>`;
      const reload = () => { location.hash = '#/p-contract?ref=' + enc(ref) + '&t=' + Date.now(); };
      // 1) notice
      host.querySelectorAll('[data-ohn]').forEach((b) => (b.onclick = () => { const u = list.find((x) => x.id === +b.dataset.ohn), f = host.querySelector(`[data-ohf="${u.id}"]`);
        const rec0 = u.offhire_notice_at || t, ret0 = u.offhire_return_date || noticeEnd(u, rec0);
        f.innerHTML = `<div style="background:#F7F9FC;border-radius:10px;padding:10px 12px;margin-top:8px"><div class="form" style="grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;align-items:end">
          <div><label>Notice received</label><input type="date" id="oh_r" value="${rec0}"></div><div><label>How</label><select id="oh_h">${['Phone', 'Email', 'Letter', 'In person'].map((x) => `<option ${x === u.offhire_notice_how ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
          <div><label>Coming back</label><select id="oh_t">${['We collect', 'They return it'].map((x) => `<option ${x === u.offhire_return_type ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label>Back on</label><input type="date" id="oh_d" value="${ret0}"></div><div><label>Coming back to</label><select id="oh_l"><option value="">Choose…</option>${(X.returnLocs ? X.returnLocs() : []).map((l) => `<option value="${l.id}" ${l.id === u.return_location_id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
          <div id="oh_why" class="small" style="margin:8px 0"></div>
          <div class="form" style="grid-template-columns:1fr 2fr auto;gap:10px;align-items:end"><div><label style="color:#C2410C;font-weight:800">Final billing date *</label><input type="date" id="oh_b" value="${u.final_bill_date || later(ret0, noticeEnd(u, rec0))}"></div><div><label>Notes</label><input id="oh_n" value="${esc(u.offhire_notes || '')}" placeholder="e.g. agreed to waive notice – spoke to Dave"></div><div><button class="pri2" id="oh_go">Save off-hire</button></div></div><span id="oh_m" class="small"></span></div>`;
        const why = () => { const ne = noticeEnd(u, $('oh_r').value || t), rd = $('oh_d').value, sug = later(rd, ne);
          $('oh_why').innerHTML = `Notice ends <b>${fd(ne)}</b> (${esc(noticeOf(u)[2])}${(ag && ag.initial_term_end && ag.initial_term_end >= ne) ? ', minimum term to ' + fd(ag.initial_term_end) : ''}) · back <b>${fd(rd)}</b>. <button class="mini" id="oh_un">Bill to notice end – ${fd(ne)}</button> <button class="mini" id="oh_ur">Bill to the day it's back – ${fd(rd)}</button> <span class="muted">or type your own date (overrides the notice).</span>`;
          $('oh_un').onclick = () => { $('oh_b').value = ne; }; $('oh_ur').onclick = () => { $('oh_b').value = rd; }; if (!u.final_bill_date && !$('oh_b').dataset.t) $('oh_b').value = sug; };
        ['oh_r', 'oh_d'].forEach((id) => ($(id).onchange = why)); $('oh_b').oninput = () => { $('oh_b').dataset.t = 1; }; why();
        $('oh_go').onclick = async () => { const fb = $('oh_b').value, rd = $('oh_d').value, rc = $('oh_r').value; if (!fb || !rd || !rc) { $('oh_m').innerHTML = '<span style="color:#b3261e">Fill in the dates.</span>'; return; }
          try { await api('contracts?id=eq.' + u.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ offhire_status: 'Notice', offhire_notice_at: rc, offhire_notice_how: $('oh_h').value, offhire_notice_end: noticeEnd(u, rc), offhire_return_date: rd, offhire_return_type: $('oh_t').value, return_location_id: +$('oh_l').value || null, final_bill_date: fb, offhire_notes: $('oh_n').value.trim() || null, end_date: fb, rolling: false }) });
            await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ customer: cust, title: u.unit + ' off hire – ' + ($('oh_t').value === 'We collect' ? 'collect it' : 'they bring it back') + ' ' + fd(rd), notes: 'Do the return check when it is back. Final billing date ' + fd(fb) + '.', due_date: rd, assigned_to: (ag && ag.our_contact_name) || null, kind: 'To-do', priority: 'Normal', quote_ref: ref, created_by: 'off-hire' }) }).catch(() => {});
            reload(); } catch (e) { $('oh_m').textContent = 'Could not save: ' + e.message; } }; }));
      host.querySelectorAll('[data-ohx]').forEach((b) => (b.onclick = async () => { const u = list.find((x) => x.id === +b.dataset.ohx); if (!confirm('Cancel the off-hire for ' + u.unit + '? It goes back to being on hire with no end date.')) return;
        await api('contracts?id=eq.' + u.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ offhire_status: null, offhire_notice_at: null, offhire_notice_end: null, offhire_return_date: null, offhire_return_type: null, final_bill_date: null, end_date: ag && ag.rolls === false ? ag.initial_term_end : null, rolling: !(ag && ag.rolls === false) }) }).catch((e) => alert(e.message)); reload(); }));
      // 4) final invoice: hire to the final billing date + charges from the return check + anything from the off-hire inspection
      host.querySelectorAll('[data-ohi]').forEach((b) => (b.onclick = async () => { const u = list.find((x) => x.id === +b.dataset.ohi), h = chk(u), j = job(u), fb = u.final_bill_date || u.end_date || t;
        const lb = lastBilled(u), from = lb ? addDays(lb, 1) : u.start_date, pcm = isPCM(u, ag), hireAmt = from <= fb ? valueOf(u.monthly_rate, pcm, from, fb) : 0;
        const lines = [];
        if (hireAmt > 0) lines.push({ desc: `${u.unit} – final hire ${fd(from)} to ${fd(fb)}${pcm ? ' (' + g0(u.monthly_rate) + ' a month, part months pro rata)' : ''}`, qty: 1, rate: Math.round(hireAmt * 100) / 100, _k: 'hire', _from: from, _to: fb });
        ((h && h.charges) || []).forEach((c) => lines.push({ desc: `${u.unit} – ${c.desc || c.item || 'charge'}${h.ref ? ' (return check ' + h.ref + ')' : ''}`, qty: +c.qty || 1, rate: +c.rate || 0, _k: 'charge' }));
        const defs = ((j && j.data && j.data.defects) || []).filter((d) => d && (d.text || d.note || d.desc || d.label));
        const f = host.querySelector(`[data-ohf="${u.id}"]`);
        f.innerHTML = `<div style="background:#F7F9FC;border-radius:10px;padding:10px 12px;margin-top:8px"><b class="small">Add charges</b> <span class="small muted">– pick what to bill, then build the invoice</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin:6px 0">${['Damage', 'Cleaning', 'Tyre wear', 'Fuel', 'Other'].map((k) => `<button class="mini" data-ohc="${k}">+ ${k}</button>`).join('')}</div>
          ${defs.length ? `<div class="small" style="margin:6px 0"><b>Found on the off-hire inspection ${esc(j.ref || '')}:</b>${defs.map((d, i) => `<div><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-ohd="${i}" style="width:auto"> ${esc(d.text || d.note || d.desc || d.label)}</label></div>`).join('')}</div>` : j ? `<div class="small muted">Off-hire inspection ${esc(j.ref || '')}: ${j.status === 'submitted' || j.status === 'reviewed' ? 'no defects recorded' : 'not done yet'}.</div>` : ''}
          <div id="oh_l" class="small"></div><div style="margin-top:8px"><button class="pri2" id="oh_inv">Build the final invoice ›</button> <span class="small muted">opens the Xero invoice – check it, then create and email it</span></div></div>`;
        const extra = [];
        const drawL = () => { $('oh_l').innerHTML = [...lines, ...extra].map((l) => `<div style="display:flex;gap:8px;padding:3px 0;border-bottom:1px solid #EEF0F4"><span style="flex:1">${esc(l.desc)}</span><b>${l.rate === '' ? 'price?' : g0((+l.qty || 1) * (+l.rate || 0))}</b></div>`).join('') || '<span class="muted">Nothing to bill yet.</span>'; };
        f.querySelectorAll('[data-ohc]').forEach((x) => (x.onclick = () => { extra.push({ desc: `${u.unit} – ${x.dataset.ohc.toLowerCase()}${x.dataset.ohc === 'Fuel' ? ' (litres × price)' : ''}`, qty: 1, rate: '', _k: 'charge' }); drawL(); }));
        f.querySelectorAll('[data-ohd]').forEach((x) => (x.onchange = () => { const d = defs[+x.dataset.ohd], k = 'def' + x.dataset.ohd, i = extra.findIndex((e) => e._d === k);
          if (x.checked && i < 0) extra.push({ desc: `${u.unit} – damage: ${d.text || d.note || d.desc || d.label}`, qty: 1, rate: '', _k: 'charge', _d: k }); if (!x.checked && i >= 0) extra.splice(i, 1); drawL(); }));
        drawL();
        $('oh_inv').onclick = async () => { if (!X.invoices || !X.invoices.builder) { alert('Xero is not set up.'); return; }
          const all = [...lines, ...extra], refTxt = ref + ' final – ' + u.unit;
          await X.invoices.builder({ title: 'Final invoice – ' + u.unit + ' – ' + ref, kind: 'hire', customer: cust, email: (ag && (ag.invoice_email || ag.contact_email)) || '', address: (ag && ag.customer_address) || '', reference: refTxt, due_days: 30,
            note: 'Hire to the final billing date ' + fd(fb) + ' and the charges you picked. Put the price on any charge lines, then create it.', lines: all.map((l) => ({ desc: l.desc, qty: l.qty, rate: l.rate })),
            after: async () => { try { const [iv] = await api('invoices?select=id,number,net&reference=eq.' + enc(refTxt) + '&order=id.desc&limit=1');
              if (iv) { if (hireAmt > 0) await api('hire_billing', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ invoice_id: iv.id, kind: 'hire', contract_id: u.id, unit: u.unit, customer: cust, period_from: from, period_to: fb, days: days(from, fb) + 1, amount: Math.round(hireAmt * 100) / 100 }) });
                if (h) { await api('hire_billing', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ invoice_id: iv.id, kind: 'charges', contract_id: u.id, hire_check_id: h.id, unit: u.unit, customer: cust, amount: null }) }); await api('hire_checks?id=eq.' + h.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ charges_status: 'Invoiced' }) }); }
                await api('contracts?id=eq.' + u.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ offhire_status: 'Invoiced', final_invoice_id: iv.id }) });
                if (j) await api('jobs?id=eq.' + j.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data: Object.assign({}, j.data || {}, { final_invoice: iv.number || iv.id }) }) }).catch(() => {}); }
              } catch (e) { alert('Invoice made, but linking it to the contract failed: ' + e.message); } reload(); } }); }; }));
    })();

    /* -- month by month: invoiced (navy), clocked up this month (orange), committed (pale) -- */
    (() => { const m0 = (M.startD || t).slice(0, 7), mNow = t.slice(0, 7), mEnd = (M.endBy || t).slice(0, 7);
      const ym = (s) => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; }, lab = (k) => new Date(Date.UTC(Math.floor(k / 12), k % 12, 1)).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' });
      let a = Math.max(ym(m0), ym(mNow) - 17), b = Math.max(ym(mEnd), ym(mNow) + 2); if (b - a > 30) b = a + 30;
      const rows = []; for (let k = a; k <= b; k++) rows.push({ k, inv: 0, acc: 0, com: 0 });
      M.inv.forEach((x) => { const f = x.from || x.date, e = x.to && x.to >= f ? x.to : f, n = days(f, e) + 1;   // spread each invoice over its hire period
        for (let k = ym(f.slice(0, 7)); k <= ym(e.slice(0, 7)); k++) { const ms = iso(new Date(Date.UTC(Math.floor(k / 12), k % 12, 1))), me = iso(new Date(Date.UTC(Math.floor(k / 12), k % 12 + 1, 0))), s = ms > f ? ms : f, z = me < e ? me : e;
          const r = rows.find((y) => y.k === k); if (r && z >= s) r.inv += x.net * (days(s, z) + 1) / n; } });
      const rNow = rows.find((y) => y.k === ym(mNow)); if (rNow) rNow.acc = M.accrued;
      rows.forEach((r) => { const s = iso(new Date(Date.UTC(Math.floor(r.k / 12), r.k % 12, 1))), e = iso(new Date(Date.UTC(Math.floor(r.k / 12), r.k % 12 + 1, 0)));
        M.units.filter((u) => u.cFrom).forEach((u) => { const a = u.cFrom > s ? u.cFrom : s, b = u.cTo < e ? u.cTo : e; r.com += valueOf(u.monthly_rate, u.pcm, a, b); }); });
      const max = Math.max(1, ...rows.map((r) => r.inv + r.acc + r.com)), W = 100 / rows.length;
      $('ct_chart').innerHTML = `<div style="display:flex;gap:12px;flex-wrap:wrap" class="small"><b style="color:#082956">Month by month</b><span><i style="display:inline-block;width:10px;height:10px;background:#082956;border-radius:2px"></i> Invoiced</span><span><i style="display:inline-block;width:10px;height:10px;background:#F15C16;border-radius:2px"></i> Clocked up, not invoiced</span><span><i style="display:inline-block;width:10px;height:10px;background:#C9D6EA;border-radius:2px"></i> Committed</span></div>
        <div style="display:flex;align-items:flex-end;gap:3px;height:190px;margin-top:6px;border-bottom:1px solid #CBD5E1">${rows.map((r) => { const tot = r.inv + r.acc + r.com, now = r.k === ym(mNow);
          const kf = (v) => (v >= 10000 ? '£' + (v / 1000).toFixed(1) + 'k' : g0(v));
          const seg = (v, c, fg, tip) => { if (v <= 0) return ''; const h = v / max * 160; return `<div title="${lab(r.k)} – ${tip} ${g0(v)}" style="height:${h}px;background:${c};color:${fg};font:700 10px inherit;display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap">${h >= 14 ? kf(v) : ''}</div>`; };
          return `<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;height:100%;${now ? 'outline:1.5px dashed #F15C16;outline-offset:1px;border-radius:3px' : ''}">
            <div style="font:700 10px inherit;color:#082956;text-align:center;white-space:nowrap;overflow:hidden;margin-bottom:2px">${tot && tot / max * 160 < 14 ? kf(tot) : ''}</div>
            <div style="display:flex;flex-direction:column-reverse;border-radius:4px 4px 0 0;overflow:hidden">${seg(r.inv, '#082956', '#fff', 'invoiced')}${seg(r.acc, '#F15C16', '#fff', 'clocked up, not invoiced')}${seg(r.com, '#C9D6EA', '#082956', 'committed')}</div></div>`; }).join('')}</div>
        <div style="display:grid;grid-template-columns:repeat(${rows.length},1fr)" class="small muted">${rows.map((r, i) => `<span style="text-align:center;font-size:10px">${rows.length > 14 && i % 2 ? '' : lab(r.k)}</span>`).join('')}</div>`; })();

    /* -- units -- */
    (async () => { const urls = {};
      const heroes = M.units.map((u) => u.a && u.a.photo_url).filter(Boolean);
      $('ct_units').innerHTML = `<div class="card" style="margin:0"><h3>Units on this contract</h3>${M.units.map((u) => { const a = u.a, earnedU = M.inv.filter((x) => nm(x.unit) === nm(u.unit)).reduce((s, x) => s + x.net, 0), acU = (M.acc.find((x) => x.unit === u.unit) || {}).v || 0;
        const dfs = D.defs.filter((d) => a && d.asset_id === a.id && d.status !== 'Closed'), lastChk = D.checks.find((c) => a && c.asset_id === a.id);
        return `<div style="display:flex;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid #EEF0F4">
          ${a && a.photo_url ? `<img src="${esc(a.photo_url)}" alt="" style="width:120px;height:80px;object-fit:contain;background:#F7F9FC;border-radius:8px">` : '<div style="width:120px;height:80px;background:#F3F5F8;border-radius:8px"></div>'}
          <div style="flex:1;min-width:0"><div>${a ? `<a href="#/p-asset?u=${a.id}"><b style="font-size:16px">${esc(u.unit)}</b></a>` : `<b style="font-size:16px">${esc(u.unit)}</b>`} ${u.pending ? '<span class="pill a">not started</span>' : u.active ? '<span class="pill g">on hire</span>' : '<span class="pill">off hire ' + fd(u.end_date) + '</span>'}</div>
            <div class="small muted">${esc([a && [a.make, a.model].filter(Boolean).join(' '), a && a.year, a && a.reg && a.reg !== a.unit ? a.reg : '', u.asset_type || ''].filter(Boolean).join(' · '))}</div>
            <div class="small">${g0(u.monthly_rate)}/mo · on hire from ${fd(u.start_date)}${u.end_date ? ' to ' + fd(u.end_date) : ' (rolling)'}</div>
            <div class="small">Earned <b>${g0(earnedU)}</b>${acU ? ` · <span style="color:#C2410C">${g0(acU)} not invoiced</span>` : ''}${dfs.length ? ` · <a href="#/p-wm" style="color:#b3261e;font-weight:700">${dfs.length} open defect${dfs.length > 1 ? 's' : ''}</a>` : ''}${lastChk ? ` · last check ${fd(lastChk.check_date)}` : ''}</div></div>
          ${a && a.guide_token ? `<a class="mini" style="text-decoration:none" target="_blank" href="maintenance/#${esc(a.guide_token)}">Maintenance guide ↗</a>` : ''}</div>`; }).join('')}</div>`;
    })();

    /* -- what's due: inspections, 3-monthly, compliance, term end, notice -- */
    (() => { const due = [];
      D.cins.filter((c) => !['Submitted', 'Reviewed', 'Cancelled'].includes(c.status)).forEach((c) => due.push({ d: c.due_date, what: 'Customer 3-monthly inspection – ' + c.unit, sub: c.status === 'Sent' ? 'link sent' : 'link not sent yet', link: ag ? '#/p-agreements?a=' + ag.id : '' }));
      D.jobs.filter((j) => ['assigned', 'in_progress'].includes(j.status)).forEach((j) => due.push({ d: j.due_date || t, what: ({ prehire: 'Pre-hire', offhire: 'Off-hire', damage: 'Damage', periodic: 'Periodic' }[j.insp_type] || '') + ' inspection – ' + j.reg, sub: j.source ? 'booked automatically: ' + j.source : 'booked', link: '#/p-stock?fj=' + j.id }));
      D.comp.filter((c) => c.next_due).forEach((c) => { const a = D.assets.find((x) => x.id === c.asset_id); due.push({ d: c.next_due, what: (c.kind || 'Compliance') + ' – ' + (a ? a.unit : ''), sub: 'compliance', link: a ? '#/p-asset?u=' + a.id : '' }); });
      if (M.fixedEnd && M.fixedEnd >= t) due.push({ d: M.fixedEnd, what: ag && ag.rolls !== false ? 'Minimum term ends – rolls on after' : 'Contract ends', sub: 'talk renewal before this', big: 1 });
      M.units.filter((u) => u.active && !u.rolling && u.end_date && u.end_date >= t && u.end_date !== M.fixedEnd).forEach((u) => due.push({ d: u.end_date, what: u.unit + ' due back', sub: 'contract end', big: 1 }));
      due.sort((a, b) => (a.d < b.d ? -1 : 1));
      // 12-month strip
      const strip = []; for (let i = 0; i < 12; i++) { const s = addMonths(t.slice(0, 7) + '-01', i); strip.push({ s, n: due.filter((d) => d.d && d.d.slice(0, 7) === s.slice(0, 7)) }); }
      $('ct_due').innerHTML = `<div class="card" style="margin:0"><h3>What’s due</h3>
        <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:3px;margin-bottom:10px">${strip.map((m) => `<div title="${esc(m.n.map((x) => x.what).join('\n'))}" style="text-align:center"><div style="height:30px;border-radius:6px;background:${m.n.some((x) => x.d < t) ? '#FEE2E2' : m.n.some((x) => x.big) ? '#FFEDD5' : m.n.length ? '#DBEAFE' : '#F3F5F8'};display:flex;align-items:center;justify-content:center;font-weight:700;color:#082956;font-size:12px">${m.n.length || ''}</div><div style="font-size:10px" class="muted">${dOf(m.s).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</div></div>`).join('')}</div>
        ${due.length ? due.slice(0, 12).map((x) => `<div style="display:flex;gap:10px;padding:6px 0;border-bottom:1px solid #EEF0F4"><span class="small" style="min-width:86px;font-weight:600;color:${x.d < t ? '#b3261e' : x.d <= addDays(t, 30) ? '#B45309' : '#082956'}">${fd(x.d)}</span><span style="flex:1">${x.link ? `<a href="${x.link}">${esc(x.what)}</a>` : esc(x.what)}<div class="small muted">${esc(x.sub || '')}</div></span></div>`).join('') : '<div class="hint">Nothing due.</div>'}</div>`; })();

    /* -- invoices: grouped by invoice number, with Xero payment status -- */
    (() => { const by = new Map(); M.inv.forEach((x) => { const k = x.no || '(no number)'; if (!by.has(k)) by.set(k, { no: k, date: x.date, net: 0, units: new Set(), from: x.from, to: x.to, src: x.src, inv: x.inv }); const g = by.get(k); g.net += x.net; if (x.unit) g.units.add(x.unit); if (x.from && (!g.from || x.from < g.from)) g.from = x.from; if (x.to && (!g.to || x.to > g.to)) g.to = x.to; });
      D.invs.filter((i) => i.kind === 'deposit' || /deposit/i.test(i.reference || '')).forEach((i) => { if (!by.has(i.number || 'deposit')) by.set(i.number || 'deposit', { no: i.number || 'draft', date: i.issue_date, net: +i.net || 0, units: new Set(), dep: true, inv: i, src: 'Portal' }); });
      const G = [...by.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
      const stat = (g) => { const x = D.xis.find((y) => y.number === g.no) || null, i = g.inv;
        if (x) return +x.amount_due === 0 && +x.paid > 0 ? '<span class="pill g">Paid</span>' : x.due_date && x.due_date < t ? `<span class="pill r">Overdue – ${g0(x.amount_due)}</span>` : `<span class="pill a">Due ${fd(x.due_date)}</span>`;
        if (i) { const L = { PAID: ['g', 'Paid'], AUTHORISED: [i.due_date && i.due_date < t ? 'r' : 'a', 'Sent – ' + g0(i.amount_due) + ' due ' + fd(i.due_date)], SUBMITTED: ['a', 'Awaiting approval in Xero'], DRAFT: ['a', 'Draft in Xero'], VOIDED: ['', 'Voided'], DELETED: ['', 'Deleted'] }[i.status] || ['a', i.status || 'Draft'];
          return `<span class="pill ${L[0]}">${esc(L[1])}</span>`; } return '<span class="small muted">–</span>'; };
      $('ct_inv').innerHTML = (G.length ? `<div class="box2"><table><thead><tr><th>Invoice</th><th>Date</th><th>Period</th><th>Units</th><th class="n">Net £</th><th>Status</th></tr></thead><tbody>${G.map((g) => `<tr><td><b>${esc(g.no)}</b>${g.dep ? ' <span class="pill b">deposit</span>' : ''}${g.inv && g.inv.xero_invoice_id ? `<div style="display:flex;gap:6px;margin-top:3px">${g.inv.online_url ? `<a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="${esc(g.inv.online_url)}">View ↗</a>` : ''}<button class="mini" data-ipdf="${g.inv.id}">PDF copy</button></div>` : ''}<div class="small muted">${esc(g.src)}</div></td><td>${fd(g.date)}</td><td class="small">${g.from ? fd(g.from) + ' – ' + fd(g.to) : ''}</td><td class="small">${esc([...g.units].join(', '))}</td><td class="n">${gbp(g.net)}</td><td>${stat(g)}</td></tr>`).join('')}</tbody>
          <tfoot><tr style="border-top:2px solid #082956"><td colspan="4"><b>Invoiced to date</b></td><td class="n"><b>${gbp(M.earned)}</b></td><td></td></tr>${M.accrued ? `<tr><td colspan="4" style="color:#C2410C">Clocked up since, not invoiced yet <span class="small muted">(${M.acc.filter((a) => a.n).map((a) => a.unit + ': ' + a.n + ' days from ' + fd(a.from)).join(' · ')})</span></td><td class="n" style="color:#C2410C"><b>${gbp(M.accrued)}</b></td><td></td></tr>` : ''}</tfoot></table></div>` : '<div class="hint">No invoices for this contract yet.</div>'); })();

    $('ct_inv').querySelectorAll('[data-ipdf]').forEach((b) => (b.onclick = async () => { b.disabled = true; b.textContent = 'Getting it…';
      try { const r = await X.invoices.call('pdf', { id: +b.dataset.ipdf }), bin = atob(r.base64), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
        const u = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })), a = document.createElement('a'); a.href = u; a.download = r.name || 'invoice.pdf'; document.body.appendChild(a); a.click(); a.remove(); window.open(u, '_blank'); }
      catch (e) { alert('Could not get the PDF from Xero: ' + e.message); } b.disabled = false; b.textContent = 'PDF copy'; }));
    /* -- delivery / returns / inspections -- */
    (() => { const L = [
        ...D.checks.map((h) => ({ d: h.check_date, ic: h.kind === 'Off hire' ? '↩' : '🚚', what: (h.kind === 'Off hire' ? 'Return check' : 'Delivery check') + ' – ' + (h.unit || ''), sub: [h.status, (h.damage || []).length ? (h.damage || []).length + ' damage items' : '', h.customer_name ? 'signed by ' + h.customer_name : ''].filter(Boolean).join(' · '), link: '#/p-hirecheck?id=' + h.id })),
        ...D.cins.filter((c) => c.submitted_at).map((c) => ({ d: c.submitted_at.slice(0, 10), ic: '📷', what: 'Customer 3-monthly – ' + c.unit, sub: (c.status === 'Reviewed' ? 'reviewed' : 'to review') + (Object.values((c.data || {}).answers || {}).filter((v) => v === 'attention').length ? ' · items need attention' : ''), link: ag ? '#/p-agreements?a=' + ag.id : '' })),
        ...D.jobs.filter((j) => ['submitted', 'reviewed'].includes(j.status)).map((j) => ({ d: (j.submitted_at || '').slice(0, 10), ic: '🔍', what: ({ prehire: 'Pre-hire', offhire: 'Off-hire', damage: 'Damage', periodic: 'Periodic', new: 'New machine', sales: 'Sales' }[j.insp_type] || '') + ' inspection – ' + j.reg, sub: ((j.data && j.data.defects) || []).length ? ((j.data.defects).length + ' defects') : 'no defects', link: '#/p-stock?fj=' + j.id })),
        ...D.defs.map((x) => ({ d: x.created_at.slice(0, 10), ic: '⚠', what: 'Defect reported – ' + (x.unit || ''), sub: (x.status || '') + ' · ' + (x.description || '').slice(0, 80), link: '#/p-wm' }))].filter((x) => x.d).sort((a, b) => (a.d < b.d ? 1 : -1));
      $('ct_chk').innerHTML = (L.length ? L.slice(0, 15).map((x) => `<div style="display:flex;gap:10px;padding:6px 0;border-bottom:1px solid #EEF0F4"><span style="width:22px;text-align:center">${x.ic}</span><span class="small" style="min-width:80px">${fd(x.d)}</span><span style="flex:1">${x.link ? `<a href="${x.link}">${esc(x.what)}</a>` : esc(x.what)}<div class="small muted">${esc(x.sub)}</div></span></div>`).join('') : '<div class="hint">No delivery check, return check or inspection on this contract yet.</div>') +
        `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">${M.units.filter((u) => u.a).map((u) => `<a class="mini" style="text-decoration:none" href="#/p-hirecheck?new=${u.active ? 'off' : 'on'}&u=${u.a.id}">${u.active ? 'Return check' : 'Delivery check'} – ${esc(u.unit)}</a>`).join('')}</div>`; })();

    /* -- documents: the agreement, OneDrive agreements, customer master / insurance / account forms -- */
    (() => { const rows = [];
      if (ag) rows.push({ ic: '✍', t: (ag.signed_at ? 'Signed hire agreement ' : 'Hire agreement ') + ag.ref, s: ag.signed_at ? 'signed ' + fd(ag.signed_at) + ' by ' + (ag.signed_name || '') : 'status: ' + ag.status, btn: 'pdf' });
      D.docs.forEach((d) => rows.push({ ic: '📄', t: d.title || d.kind, s: [d.kind === 'agreement' ? 'hire agreement' : d.kind, d.unit, d.agreement_ref, d.start_date ? 'from ' + fd(d.start_date) : ''].filter(Boolean).join(' · '), path: d.path }));
      D.checks.forEach((h) => rows.push({ ic: h.kind === 'Off hire' ? '↩' : '🚚', t: (h.kind === 'Off hire' ? 'Return report ' : 'Delivery note ') + (h.ref || ''), s: (h.unit || '') + ' · ' + fd(h.check_date), link: '#/p-hirecheck?id=' + h.id }));
      D.custDocs.forEach((d) => rows.push({ ic: '🗂', t: d.title || d.kind, s: ({ master: 'Master hire agreement', insurance: 'Insurance', account: 'Account form' }[d.kind] || d.kind) + (d.valid_to ? ' · valid to ' + fd(d.valid_to) : ''), path: d.path, warn: d.valid_to && d.valid_to < t }));
      $('ct_docs').innerHTML = (rows.length ? rows.map((r, i) => `<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid #EEF0F4"><span style="width:22px;text-align:center">${r.ic}</span><span style="flex:1;min-width:0">${esc(r.t)}<div class="small ${r.warn ? '' : 'muted'}" style="${r.warn ? 'color:#b3261e;font-weight:700' : ''}">${esc(r.s)}${r.warn ? ' – expired' : ''}</div></span>${r.btn ? '<button class="mini" data-dpdf="1">Open</button>' : r.path ? `<button class="mini" data-dp="${i}">Open</button>` : r.link ? `<a class="mini" style="text-decoration:none" href="${r.link}">Open</a>` : ''}</div>`).join('') : '<div class="hint">No documents linked to this contract yet.</div>') +
        (!ag && !D.docs.some((d) => d.kind === 'agreement') ? '<div class="small" style="color:#B45309;margin-top:6px">No hire agreement on file for this contract.</div>' : '');
      $('ct_docs').querySelectorAll('[data-dp]').forEach((b) => b.onclick = () => openFile(rows[+b.dataset.dp].path));
      $('ct_docs').querySelectorAll('[data-dpdf]').forEach((b) => b.onclick = () => $('ct_pdf').click()); })();

    /* -- deposit & terms -- */
    (() => { const nt = ag && NOTICE[ag.notice_term];
      const kv = [['Deposit', depLine], ['Hire type', esc(ag ? ag.hire_type || '' : (D.cons[0] || {}).billing ? 'Billed ' + String(D.cons[0].billing).toLowerCase() : '')],
        ['Minimum term', ag && ag.min_term_months ? ag.min_term_months + ' months, to ' + fd(ag.initial_term_end) : M.fixedEnd ? 'to ' + fd(M.fixedEnd) : 'none – rolling'],
        ['Notice to return', nt ? esc(nt[2]) + (ag.rolls !== false ? ' after the minimum term' : '') : esc(M.nlab || '–')],
        ['Payment terms', esc((ag && ag.payment_terms) || '30 days end of month')], ['PO', esc((ag && ag.signed_po) || '–')],
        ['Delivery', esc((ag && ag.delivery_location) || '–')], ['Collection', esc((ag && ag.collection_location) || '–')],
        ['Our contact', esc((ag && ag.our_contact_name) || '–')], ['Their contact', esc(ag ? [ag.contact_name, ag.contact_phone, ag.contact_email].filter(Boolean).join(' · ') : '–')]];
      $('ct_terms').innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:6px 18px">${kv.map(([k, v]) => `<div style="padding:5px 0;border-bottom:1px solid #EEF0F4"><div class="small muted">${k}</div><div>${v || '–'}</div></div>`).join('')}</div>
        ${ag && ag.special_terms ? `<div style="margin-top:10px"><div class="small muted">Special terms</div><div style="white-space:pre-wrap">${esc(ag.special_terms)}</div></div>` : ''}
        ${D.tasks.length ? `<div style="margin-top:12px"><b class="small">To-dos on this contract</b>${D.tasks.slice(0, 8).map((x) => `<div class="small" style="padding:4px 0;border-bottom:1px solid #EEF0F4">${x.status === 'Done' ? '✓' : '○'} ${esc(x.title)} <span class="muted">· ${fd(x.due_date)}</span></div>`).join('')}</div>` : ''}`; })();
  };

  /* ---------------- all contracts ---------------- */
  X.routes['p-contracts'] = async function (el) {
    el.innerHTML = X.head('Contracts', 'Loading…');
    const [cons, ags, lines] = await Promise.all([api('contracts?select=id,unit,customer,start_date,end_date,rolling,monthly_rate,external_ref,active').catch(() => []), api('hire_agreements?select=id,ref,customer,status,start_date,initial_term_end,units,rolls').catch(() => []), api('hire_invoice_lines?select=contract_ref,net,doc_kind').catch(() => [])]);
    const earned = {}; lines.forEach((l) => { earned[l.contract_ref] = (earned[l.contract_ref] || 0) + (l.doc_kind === 'Credit' ? -1 : 1) * (+l.net || 0); });
    const G = new Map(); cons.forEach((c) => { const k = c.external_ref || 'C' + c.id; if (!G.has(k)) G.set(k, { ref: k, customer: c.customer, units: [], monthly: 0, live: 0, start: c.start_date, end: null, rolling: false });
      const g = G.get(k); g.units.push(c.unit); if (c.active) { g.live++; g.monthly += +c.monthly_rate || 0; } if (c.start_date && c.start_date < g.start) g.start = c.start_date; if (c.rolling) g.rolling = true; else if (c.end_date && (!g.end || c.end_date > g.end)) g.end = c.end_date; });
    ags.filter((a) => !['Draft', 'Cancelled'].includes(a.status)).forEach((a) => { const g = G.get(a.ref) || { ref: a.ref, customer: a.customer, units: (a.units || []).map((u) => u.unit), monthly: (a.units || []).reduce((s, u) => s + (+u.weekly_rate || 0) * 52 / 12, 0), live: 0, start: a.start_date, end: a.initial_term_end, rolling: a.rolls !== false };
      g.ag = a; G.set(a.ref, g); });
    let F = 'live';
    const draw = () => { const t = today(); const rows = [...G.values()].filter((g) => F === 'all' || (F === 'live' ? g.live || (g.ag && ['Sent', 'Signed', 'On hire'].includes(g.ag.status)) : !g.live && !(g.ag && ['Sent', 'Signed', 'On hire'].includes(g.ag.status)))).sort((a, b) => String(a.customer).localeCompare(String(b.customer)) || (a.ref < b.ref ? -1 : 1));
      const liveM = [...G.values()].reduce((s, g) => s + g.monthly, 0);
      el.innerHTML = X.head('Contracts', 'Every hire contract – open one for everything about it') +
        X.tiles([{ l: 'Live contracts', v: [...G.values()].filter((g) => g.live).length, s: [...G.values()].reduce((s, g) => s + g.live, 0) + ' units on hire' }, { l: 'On hire a month', v: g0(liveM), s: g0(liveM * 12) + ' a year', c: 'g' },
          { l: 'Ending in 90 days', v: [...G.values()].filter((g) => g.live && !g.rolling && g.end && g.end >= t && g.end <= addDays(t, 90)).length, c: 'o', s: 'fixed-term contracts' }, { l: 'Awaiting signature / start', v: ags.filter((a) => ['Sent', 'Signed'].includes(a.status)).length }]) +
        `<div class="card"><div style="display:flex;gap:8px;margin-bottom:8px">${[['live', 'Live & upcoming'], ['ended', 'Ended'], ['all', 'All']].map(([k, l]) => `<button class="mini ${F === k ? 'pri2' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
        <div class="box2"><table><thead><tr><th>Contract</th><th>Customer</th><th>Units</th><th>Started</th><th>Ends</th><th class="n">£/month</th><th class="n">Earned £</th><th>Status</th></tr></thead><tbody>
        ${rows.map((g) => `<tr style="cursor:pointer" data-ref="${esc(g.ref)}"><td><a href="#/p-contract?ref=${enc(g.ref)}"><b>${esc(g.ref)}</b></a></td><td>${esc(g.customer)}</td><td class="small">${esc(g.units.join(', '))}</td><td>${fd(g.start)}</td><td style="${!g.rolling && g.end && g.end <= addDays(t, 90) && g.end >= t ? 'color:#B8470F;font-weight:600' : ''}">${g.rolling ? 'Rolling' + (g.end ? ' after ' + fd(g.end) : '') : fd(g.end)}</td><td class="n">${g0(g.monthly)}</td><td class="n">${g0(earned[g.ref] || 0)}</td>
          <td>${g.ag && !g.live ? `<span class="pill a">${esc(g.ag.status)}</span>` : g.live ? '<span class="pill g">On hire</span>' : '<span class="pill">Ended</span>'}</td></tr>`).join('')}</tbody></table></div></div>`;
      el.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { F = b.dataset.f; draw(); });
      el.querySelectorAll('tr[data-ref]').forEach((tr) => tr.onclick = (e) => { if (e.target.closest('a')) return; location.hash = '#/p-contract?ref=' + enc(tr.dataset.ref); }); };
    draw();
  };
  X.contractUrl = (ref) => '#/p-contract?ref=' + enc(ref);
})();
