/* PARKING CRM – its own overview, pipeline, quotes, agreements (with e-signature), drivers and site inductions,
   and invoicing through Xero. Kept apart from hire and sales: pipeline and quotes rows carry division 'parking'.
   Pages: p-parkov (overview), p-parkpipe (pipeline), p-parkquotes (quotes), p-parkag (one agreement), p-parkset (setup). */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, all, gbp, esc } = X;
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = (s, n) => { const d = new Date(s); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  const fdl = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const base = () => location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '');
  const prm = () => new URLSearchParams((location.hash.split('?')[1]) || '');
  const STAGES = ['Enquiry', 'Viewing', 'Quoted', 'Negotiating', 'Agreed', 'Won', 'Lost', 'On hold'];
  const PROB = { Enquiry: 10, Viewing: 25, Quoted: 40, Negotiating: 60, Agreed: 85, Won: 100, Lost: 0, 'On hold': 10 };
  const OPEN = ['Enquiry', 'Viewing', 'Quoted', 'Negotiating', 'Agreed'];
  const QST = ['Draft', 'Sent', 'Accepted', 'Declined', 'Expired'];
  const AST = ['Draft', 'Awaiting signature', 'Active', 'On notice', 'Waiting list', 'Enquiry', 'Ended'];
  const BILL = ['Monthly in advance', 'Weekly in advance', 'Quarterly in advance'];
  const KINDS = ['HGV', 'Small bay', 'Artic / trailer', 'Rigid', 'Van', 'Car', 'Container / storage', 'Other'];
  const Q_INTRO = 'Thank you for your enquiry about parking at our yard. We are pleased to quote as follows.';
  const Q_TERMS = 'All prices exclude VAT.\nCharged per space per week, invoiced monthly in advance.\nSpaces are allocated by Compton Tankers on a licence basis – no tenancy is created.\nVehicles are parked at the owner’s risk; you must hold your own motor and public liability insurance.\nEvery driver completes our short online site induction before parking.\nThis quote is valid until the date shown and is subject to space being available.';
  const DEFAULT_IND = {"induction_intro": "Welcome to the Compton Tankers yard. Every driver and member of staff from a company that parks here must complete this induction before entering the site. Once you have passed, you don't need to report to anyone – you are free to come and go. Please read the site rules below and look at the site map: it shows where the fire extinguishers, the fire assembly point and the first aid kit are. Then answer the questions. You need to get them all right to pass; you can try again if you don't.", "induction_rules": ["This induction must be completed before you enter the site. It is personal to you – don't share your link or let anyone in who hasn't done it.", "The yard is open 24 hours a day, 7 days a week, to authorised people only. Once inducted you don't need to report to anyone on arrival.", "The gate is open from 9am to 5pm. Outside those hours the gate is closed: call the gate entry number from the mobile number you registered in this induction. Only registered numbers open the gate, so keep your number up to date. Never let another vehicle or person follow you through the gate.", "The speed limit in the yard is 5 mph. Use dipped headlights and hazard lights when moving in the yard after dark.", "High-visibility clothing must be worn at all times in the yard. Three-strike rule: if you are found without hi-vis three times you will be removed from the site and refused entry in future.", "Pedestrians: keep walking to a minimum, use the walkways and the edges of the yard, never walk behind a reversing vehicle, and make eye contact with drivers before crossing their path. No children or pets in the yard; visitors must stay with you.", "Reverse park into bays only, and only in the bays allocated to your company. Never park on roadways, in front of the gate, the wash bay, fire points or another company's bays.", "When parked: handbrake on, engine off, no idling. Trailers must be parked with the brakes applied and landing legs down on firm ground. Lock your vehicle and don't leave valuables in it.", "No refuelling on site, including AdBlue, except from the onsite fuel provided.", "The wash bay can be used at an additional charge – pay at the card machine at the wash bay. No washing in parking bays.", "No repairs or maintenance on site except what is needed to get a broken-down vehicle moved safely – ask Compton Tankers first.", "Vehicles carrying dangerous goods (ADR) must only be parked loaded if this has been agreed with Compton Tankers in writing, in the area agreed.", "Spills and leaks must be reported straight away. Use the spill kit, stop it reaching drains, and never wash anything into the drains. Take all your rubbish away with you – no fly-tipping.", "No smoking or vaping except in the designated smoking area, and never near fuel, vehicles being fuelled or dangerous goods.", "Alcohol and drugs are not allowed on site. Anyone who appears to be under the influence will be removed and refused entry.", "If your vehicle is left for more than 24 hours, the keys must be made available through the parking company that pays for your space.", "Report every accident, injury, near miss, damage, spill or security problem to Compton Tankers on 01525 371 707 straight away. In an emergency call 999 first.", "In a fire: raise the alarm, call 999, go to the fire assembly point shown on the site map and don't go back for vehicles or belongings.", "The site is covered by CCTV for safety and security."], "induction_questions": [{"q": "What is the speed limit in the yard?", "options": ["10 mph", "5 mph", "15 mph", "20 mph"], "answer": 1}, {"q": "When must you wear hi-vis in the yard?", "options": ["Only when it is dark", "Only when walking near the workshop", "At all times in the yard", "Only when loading or unloading"], "answer": 2}, {"q": "What happens if you are found without hi-vis three times?", "options": ["You get a written warning", "You are removed from the site and refused entry in future", "You pay a fine", "Nothing, as long as you are in your cab"], "answer": 1}, {"q": "The gate is closed outside 9am–5pm. How do you get in?", "options": ["Call the gate entry number from the mobile number you registered", "Wait for another vehicle and follow it in", "Ask another driver to open it", "Use the pedestrian gate and walk in"], "answer": 0}, {"q": "A vehicle you don't recognise wants to follow you through the gate. What do you do?", "options": ["Let it through – it's quicker", "Don't let it follow you in – everyone needs their own access", "Let it in if the driver is wearing hi-vis", "Hold the gate open for it"], "answer": 1}, {"q": "How do you park in a bay?", "options": ["Drive in forwards", "Reverse in, in a bay allocated to your company", "Either way, in any free bay", "Across two bays if there is space"], "answer": 1}, {"q": "Can you refuel your vehicle on site?", "options": ["Yes, from your own fuel bowser", "Only AdBlue from your own supply", "Only from the onsite fuel provided – this includes AdBlue", "Yes, as long as you clean up any spills"], "answer": 2}, {"q": "How do you pay to use the wash bay?", "options": ["It is free", "At the card machine at the wash bay", "Wash in your parking bay instead", "Pay cash in the office"], "answer": 1}, {"q": "You notice diesel leaking from a vehicle. What do you do?", "options": ["Hose it into the drain", "Ignore it – it's not your vehicle", "Use the spill kit, keep it out of the drains and report it to Compton Tankers straight away", "Cover it with sand and leave"], "answer": 2}, {"q": "Your vehicle will be left for more than 24 hours. What happens to the keys?", "options": ["Leave them in the cab", "Take them home with you", "They must be made available through the parking company that pays for your space", "Hide them on the vehicle"], "answer": 2}, {"q": "Where can you smoke or vape?", "options": ["Anywhere outside", "In your cab only", "Only in the designated smoking area – never near fuel or vehicles", "Next to the fuel point"], "answer": 2}, {"q": "Where do you go if there is a fire?", "options": ["Stay in your cab", "The fire assembly point shown on the site map", "Drive out of the yard", "Go back for your belongings first"], "answer": 1}]};
  let D = { SITES: [], CAP: [], AG: [], PEO: [], DEALS: [], QUO: [], INV: [], SET: null };

  // ------------------------------------------------------------ data
  async function load() {
    await X.parking.load(); Object.assign(D, X.parking.data());
    const [peo, deals, quo, inv, set] = await Promise.all([
      all('park_people', 'id.asc').catch(() => []), api('pipeline?select=*&division=eq.parking&order=updated_at.desc').catch(() => []),
      api('quotes?select=*&division=eq.parking&order=id.desc').catch(() => []), api('invoices?select=*&park_agreement_id=not.is.null&order=issue_date.desc').catch(() => []),
      api('park_settings?select=*&id=eq.1').catch(() => [])]);
    Object.assign(D, { PEO: peo, DEALS: deals, QUO: quo, INV: inv, SET: set[0] || null });
    // changes to the number of spaces: any whose start date has come are applied to the agreement
    D.SC = await api('park_space_changes?select=*&order=effective_date.asc,id.asc').catch(() => []);
    const due = D.SC.filter((c) => !c.applied && c.effective_date <= today());
    for (const c of due) { try { const b = { spaces: c.to_spaces }; if (c.to_rate != null) b.weekly_rate = c.to_rate; if (c.bays) b.bays = c.bays;
      await api('park_agreements?id=eq.' + c.agreement_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(b) });
      await api('park_space_changes?id=eq.' + c.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ applied: true }) }); c.applied = true;
      const ag = (D.AG || []).find((x) => x.id === c.agreement_id); if (ag) Object.assign(ag, b); } catch (e) { /* tried again next time */ } }
  }
  const site = (id) => D.SITES.find((s) => s.id === id) || {};
  const weekly = (a) => (+a.spaces || 0) * (+a.weekly_rate || 0);
  const live = (a, d) => X.parking.live(a, d || today());
  const dealMonthly = (p) => (+p.qty || 0) * (+p.weekly_rate || 0) * 52 / 12;
  const settings = () => D.SET || {};
  const terms = () => (settings().agreement_terms && settings().agreement_terms.trim()) || X.PARK_TERMS || (window.CT && window.CT.PARK_TERMS) || '';
  const inductionReady = () => { const s = settings(), q = s.induction_questions || []; return q.length > 0 && q.every((x) => x.q && (x.options || []).filter(Boolean).length >= 2 && x.answer != null && x.answer !== '' && (x.options || [])[x.answer]); };
  const who = async () => { try { const s = await X.session(); const u = s && s.user; const st = u ? await api('staff?select=name&user_id=eq.' + u.id).catch(() => []) : []; return (st[0] && st[0].name) || (u && (u.user_metadata?.name || u.email)) || ''; } catch (e) { return ''; } };
  function style() {
    if (document.getElementById('pk_css')) return; const s = document.createElement('style'); s.id = 'pk_css';
    s.textContent = `.pk-pill{display:inline-block;border-radius:10px;padding:1px 8px;font-size:11px;font-weight:600;white-space:nowrap}.pk-g{background:#E7F6EC;color:#166534}.pk-o{background:#FEF3E2;color:#B45309}.pk-r{background:#FDECEC;color:#B3261E}.pk-b{background:#E8EEF9;color:#1E3A8A}.pk-m{background:#EEF0F3;color:#5B6472}
      .pk-act{display:flex;flex-direction:column;gap:6px}.pk-act a{display:flex;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid #E6E9EE;border-radius:8px;text-decoration:none;color:inherit}.pk-act a:hover{border-color:#F15C16}
      .pk-cols{display:grid;grid-template-columns:repeat(5,minmax(170px,1fr));gap:10px;overflow-x:auto}.pk-col{background:#F6F8FB;border-radius:10px;padding:8px;min-height:120px}.pk-col h4{margin:2px 4px 8px;font-size:13px;display:flex;justify-content:space-between}
      .pk-card{background:#fff;border:1px solid #E6E9EE;border-radius:8px;padding:8px 10px;margin-bottom:8px;cursor:pointer}.pk-card:hover{border-color:#F15C16}.pk-card b{display:block}.pk-card .s{font-size:12px;color:#6B7280}
      .pk-sec{margin-top:14px}.pk-sec h3{margin-bottom:4px}.pk-kv{display:grid;grid-template-columns:140px 1fr;gap:4px 12px;font-size:13px}.pk-kv span{color:#6B7280}
      .pk-q{border:1px solid #E6E9EE;border-radius:10px;padding:10px 12px;margin:8px 0}.pk-q .opt{display:flex;gap:6px;align-items:center;margin:4px 0}`;
    document.head.appendChild(s);
  }
  const pill = (t, c) => `<span class="pk-pill pk-${c}">${esc(t)}</span>`;
  const agPill = (a) => (a.status === 'Active' ? pill(a.signed_at ? 'Active · signed' : 'Active', 'g') : a.status === 'Awaiting signature' ? pill('Awaiting signature', 'o') : a.status === 'On notice' ? pill('On notice', 'o') : a.status === 'Ended' ? pill('Ended', 'm') : pill(a.status, 'b'));
  const peoPill = (p) => (p.induction_passed_at ? pill('Inducted ' + fd(p.induction_passed_at), 'g') : p.details_at ? pill('Details in, induction not passed', 'o') : p.sent_at ? pill('Link sent ' + fd(p.sent_at), 'o') : pill('Not sent', 'm'));
  const fail = (el, t, e) => { el.innerHTML = X.head(t, '') + `<div class="card"><div class="hint">Could not load: ${esc(e.message)}${/park_people|park_settings|does not exist|schema cache/.test(e.message) ? ' – the parking database update has not been applied yet.' : ''}</div></div>`; };

  // invoices due: agreements invoiced through Xero whose paid-up-to date is before the end of this month
  function nextPeriod(a) {
    const t = today(), from = a.invoiced_to ? addDays(a.invoiced_to, 1) : (a.start_date && a.start_date > t.slice(0, 8) + '01' ? a.start_date : t.slice(0, 8) + '01');
    const f = new Date(from), bill = a.billing || 'Monthly in advance';
    let to;
    if (/Weekly/.test(bill)) to = addDays(from, 6);
    else if (/Quarterly/.test(bill)) { const e = new Date(f.getFullYear(), f.getMonth() + 3, 0); to = new Date(e.getTime() - e.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
    else { const e = new Date(f.getFullYear(), f.getMonth() + 1, 0); to = new Date(e.getTime() - e.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
    if (a.end_date && to > a.end_date) to = a.end_date;
    const days = Math.round((new Date(to) - new Date(from)) / 864e5) + 1;
    // a whole calendar month is charged at weekly × 52 ÷ 12, part months pro rata by day
    const fullMonths = /Weekly/.test(bill) ? 0 : ((d) => { const s = new Date(from), e = new Date(to); return s.getDate() === 1 && new Date(e.getFullYear(), e.getMonth() + 1, 0).getDate() === e.getDate() ? (e.getFullYear() - s.getFullYear()) * 12 + e.getMonth() - s.getMonth() + 1 : 0; })();
    const amount = fullMonths ? weekly(a) * 52 / 12 * fullMonths : weekly(a) / 7 * days;
    return { from, to, days, amount: r2(amount), months: fullMonths };
  }
  const xeroBilled = (a) => a.invoiced_in === 'Xero';
  const dueNow = (a) => xeroBilled(a) && live(a) && (!a.invoiced_to || a.invoiced_to < addDays(today(), 7));

  async function invoice(a, done) {
    if (!X.invoices) { alert('Invoicing is still loading – try again.'); return; }
    const st = await X.invoices.status(); if (!st.connected) { if (confirm('Xero is not connected yet. Open the Invoices page to connect it?')) location.hash = '#/p-invoices'; return; }
    const p = nextPeriod(a), s = site(a.site_id);
    if (p.from > (a.end_date || '9999')) { alert('This agreement is already invoiced to its end date.'); return; }
    const desc = `Parking at ${s.name || 'our yard'} – ${a.spaces} × ${a.kind} space${a.spaces > 1 ? 's' : ''} at ${gbp(a.weekly_rate)} per space per week\nPeriod ${fdl(p.from)} to ${fdl(p.to)}${p.months ? '' : ' (' + p.days + ' days, pro rata)'} · Agreement ${a.ref || ''}`;
    X.invoices.builder({ kind: 'parking', title: 'Parking invoice – ' + esc(a.customer), customer: a.customer, address: a.customer_address, email: a.contact_email, reference: (a.ref || 'Parking') + ' ' + new Date(p.from).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }),
      note: `Next period for <b>${esc(a.customer)}</b>: ${fdl(p.from)} to ${fdl(p.to)}. ${p.months ? p.months + ' whole month' + (p.months > 1 ? 's' : '') + ' at weekly × 52 ÷ 12' : p.days + ' days pro rata'}.${a.invoiced_to ? ' Last invoiced to ' + fdl(a.invoiced_to) + '.' : ''}`,
      account_key: 'parking_account', lines: [{ desc, qty: 1, rate: p.amount }],
      extra: { park_agreement_id: a.id, period_from: p.from, period_to: p.to },
      after: async (inv, mode) => { if (mode !== 'draft') await api('park_agreements?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ invoiced_to: p.to }) }).catch(() => {}); done && done(); } });
  }

  // ------------------------------------------------------------ OVERVIEW
  X.routes['p-parkov'] = async function (el) {
    style(); el.innerHTML = X.head('Parking overview', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { return fail(el, 'Parking overview', e); }
    let yd = []; try { if (X.yard) { await X.yard.load(); yd = X.yard.due(); } } catch (e) {}
    const t = today(), ym = t.slice(0, 7), PV = X.pv, open = D.SITES.filter((s) => s.status === 'Open').map((s) => s.id);
    const act = D.AG.filter((a) => live(a, t)), wk = act.reduce((x, a) => x + weekly(a), 0), occ = X.parking.occupancy(null, t);
    const cap = D.CAP.filter((c) => open.includes(c.site_id)), byKind = {};
    cap.forEach((c) => { const k = c.kind; byKind[k] = byKind[k] || { cap: 0, let: 0, list: c.list_rate }; byKind[k].cap += +c.spaces || 0; });
    act.filter((a) => open.includes(a.site_id)).forEach((a) => { byKind[a.kind] = byKind[a.kind] || { cap: 0, let: 0 }; byKind[a.kind].let += +a.spaces || 0; });
    const free = Object.values(byKind).reduce((x, k) => x + Math.max(0, k.cap - k.let), 0);
    const potential = Object.entries(byKind).reduce((x, [k, v]) => x + Math.max(0, v.cap - v.let) * (+v.list || 0), 0);
    const deals = D.DEALS.filter((p) => OPEN.includes(p.stage)), dealM = deals.reduce((x, p) => x + dealMonthly(p), 0), dealW = deals.reduce((x, p) => x + dealMonthly(p) * (p.probability ?? PROB[p.stage] ?? 0) / 100, 0);
    const qOpen = D.QUO.filter((q) => ['Draft', 'Sent'].includes(q.status));
    const owed = D.INV.filter((i) => i.status === 'AUTHORISED'), overdue = owed.filter((i) => i.due_date < t);
    const unsigned = D.AG.filter((a) => !a.signed_at && ['Draft', 'Awaiting signature', 'Active', 'On notice'].includes(a.status));
    const notInd = D.PEO.filter((p) => !p.induction_passed_at && (D.AG.find((a) => a.id === p.agreement_id) || {}).status !== 'Ended');
    const noPeople = act.filter((a) => !D.PEO.some((p) => p.agreement_id === a.id));
    const ending = act.filter((a) => (a.end_date && a.end_date <= addDays(t, 60)) || a.status === 'On notice');
    const due = D.AG.filter(dueNow), mcs = act.filter((a) => a.invoiced_in !== 'Xero');
    const follow = deals.filter((p) => p.next_action_date && p.next_action_date <= t);
    const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + i - 3, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); });
    const custRev = {}; act.forEach((a) => { custRev[a.customer] = (custRev[a.customer] || 0) + weekly(a) * 52 / 12; });
    const top = Object.entries(custRev).sort((a, b) => b[1] - a[1]), topShare = wk ? (top[0] ? top[0][1] / (wk * 52 / 12) : 0) : 0;
    const act1 = (href, l, r, c) => `<a href="${href}"><span>${l}</span><span>${r != null ? pill(String(r), c || 'o') : ''}</span></a>`;

    el.innerHTML = X.head('Parking overview', 'Occupancy, availability, money and opportunity across the parking sites. Rates are per space per week; months are weekly × 52 ÷ 12. Values ex VAT.') +
      X.tiles([
        { l: 'Occupancy', v: occ.pct == null ? '–' : occ.pct.toFixed(0) + '%', s: occ.used + ' of ' + occ.cap + ' spaces let', c: occ.pct != null && occ.pct < 70 ? 'o' : 'g' },
        { l: 'Spaces free', v: free, s: potential ? 'worth ' + gbp(potential * 52 / 12) + ' a month at list' : 'set list rates in Customers & sites' },
        { l: 'Monthly run rate', v: gbp(wk * 52 / 12), s: gbp(wk) + ' a week · ' + gbp(wk * 52) + ' a year' },
        { l: 'This month (pro rata)', v: gbp(X.parking.monthRevenue(ym)), s: new Date(ym + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) },
        { l: 'Pipeline', v: gbp(dealM), s: deals.length + ' open deals a month · weighted ' + gbp(dealW) },
        { l: 'Quotes out', v: qOpen.length, s: gbp(qOpen.reduce((x, q) => x + (q.lines || []).filter((l) => l.type === 'parking').reduce((y, l) => y + (+l.qty || 0) * (+l.rate || 0), 0), 0) * 52 / 12) + ' a month' },
        { l: 'Owed to us', v: gbp(owed.reduce((x, i) => x + (+i.amount_due || 0), 0)), s: overdue.length ? overdue.length + ' overdue · ' + gbp(overdue.reduce((x, i) => x + (+i.amount_due || 0), 0)) : 'parking invoices in Xero', c: overdue.length ? 'o' : '' },
        { l: 'Biggest customer', v: top[0] ? Math.round(topShare * 100) + '%' : '–', s: top[0] ? esc(top[0][0]) + ' of parking income' : '' }]) +
      `<div class="pv-grid pv-g2">
        <div class="card"><h3>Needs doing</h3><div class="pk-act">
          ${act1('#/p-parking', 'Active customers with no signed agreement', unsigned.length, unsigned.length ? 'o' : 'g')}
          ${act1('#/p-parking', 'Drivers who have not passed the induction', notInd.length, notInd.length ? 'o' : 'g')}
          ${act1('#/p-parking', 'Active customers with no drivers registered', noPeople.length, noPeople.length ? 'o' : 'g')}
          ${act1('#/p-parkov', 'Xero invoices due in the next week', due.length, due.length ? 'o' : 'g')}
          ${act1('#/p-parking', 'Still invoiced in MCS (switch to Xero on the agreement)', mcs.length, mcs.length ? 'b' : 'g')}
          ${act1('#/p-parkpipe', 'Pipeline follow-ups due', follow.length, follow.length ? 'o' : 'g')}
          ${act1('#/p-parking', 'Ending or on notice in 60 days', ending.length, ending.length ? 'r' : 'g')}
          ${act1('#/p-yard', 'Yard maintenance overdue or due soon', yd.length, yd.some((t) => X.yard.state(t) === 'over') ? 'r' : yd.length ? 'o' : 'g')}
          ${inductionReady() ? '' : act1('#/p-parkset', '<b>Set up the induction questions and answers before sending links</b>', '!', 'r')}</div></div>
        <div class="card"><h3>Availability by space type</h3><div class="hint">Open sites. Blue = let, orange = free.</div><div id="po1"></div>
          <table style="margin-top:6px"><thead><tr><th>Type</th><th class="n">Spaces</th><th class="n">Let</th><th class="n">Free</th><th class="n">List £/wk</th></tr></thead><tbody>${Object.entries(byKind).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${v.cap}</td><td class="n">${v.let}</td><td class="n"><b>${Math.max(0, v.cap - v.let)}</b>${v.let > v.cap ? ' <span class="small" style="color:#b3261e">over by ' + (v.let - v.cap) + '</span>' : ''}</td><td class="n">${v.list ? gbp(v.list) : '–'}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="pv-grid pv-g2"><div class="card"><h3>Parking income by month</h3><div class="hint">From the agreements, pro rata by day. Future months assume today’s agreements carry on to their end dates.</div><div id="po2"></div></div>
        <div class="card"><h3>Income by customer</h3><div class="hint">Monthly run rate of active agreements.</div><div id="po3"></div></div></div>
      ${due.length ? `<div class="card"><h3>Invoices due</h3><div class="hint">Agreements invoiced through Xero whose next period starts within a week.</div><table><thead><tr><th>Customer</th><th>Agreement</th><th>Period</th><th class="n">Amount ex VAT</th><th></th></tr></thead><tbody>${due.map((a) => { const p = nextPeriod(a); return `<tr><td>${esc(a.customer)}</td><td>${esc(a.ref || '')}</td><td>${fd(p.from)} – ${fd(p.to)}</td><td class="n">${gbp(p.amount)}</td><td><button class="mini pri2" data-inv="${a.id}">Raise invoice</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}
      ${gateCard()}
      <div class="card"><h3>Pipeline by stage</h3><table><thead><tr><th>Stage</th><th class="n">Deals</th><th class="n">Spaces</th><th class="n">£ a month</th><th class="n">Weighted</th></tr></thead><tbody>${OPEN.map((s) => { const r = deals.filter((p) => p.stage === s); return `<tr><td>${s}</td><td class="n">${r.length}</td><td class="n">${r.reduce((x, p) => x + (+p.qty || 0), 0)}</td><td class="n">${gbp(r.reduce((x, p) => x + dealMonthly(p), 0))}</td><td class="n">${gbp(r.reduce((x, p) => x + dealMonthly(p) * (p.probability ?? PROB[s]) / 100, 0))}</td></tr>`; }).join('')}</tbody></table>
        <div style="margin-top:8px"><a href="#/p-parkpipe">Open the parking pipeline →</a></div></div>`;
    if (PV) {
      const K = PV.K0;
      PV.hbar(el.querySelector('#po1'), Object.entries(byKind).map(([k, v]) => ({ l: k, v: v.let, v2: Math.max(0, v.cap - v.let) })), { fmt: (n) => String(Math.round(n)), left: 150, pair: 1 });
      PV.barChart(el.querySelector('#po2'), { labels: months.map((m) => new Date(m + '-01').toLocaleDateString('en-GB', { month: 'short' })), h: 230, series: [{ color: K.blue, vals: months.map((m) => X.parking.monthRevenue(m)), cf: (i) => (months[i] === ym ? K.orange : months[i] > ym ? K.mut : K.blue) }], fmt: PV.kf, tip: (i) => `<b>${new Date(months[i] + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><br>${gbp(X.parking.monthRevenue(months[i]))}` });
      if (top.length) PV.hbar(el.querySelector('#po3'), top.slice(0, 12).map(([k, v]) => ({ l: k, v, c: K.blue })), { fmt: PV.kf, left: 160 });
    }
    el.querySelectorAll('[data-inv]').forEach((b) => (b.onclick = () => invoice(D.AG.find((a) => a.id === +b.dataset.inv), () => X.routes['p-parkov'](el))));
    wireGate(el);
  };


  // gate access: every driver's mobile, so the out-of-hours gate can be set to let registered numbers in
  const gateRows = () => D.PEO.filter((p) => p.phone && (D.AG.find((a) => a.id === p.agreement_id) || {}).status !== 'Ended').map((p) => ({ p, a: D.AG.find((a) => a.id === p.agreement_id) || {} }));
  function gateCard() {
    const R = gateRows();
    return `<div class="card"><h3>Gate access list</h3><div class="hint">Drivers' mobile numbers for the out-of-hours gate (9am–5pm the gate is open; after that only registered numbers open it). Only add numbers for drivers who have passed the induction.</div>
      <div style="margin:6px 0;display:flex;gap:6px;flex-wrap:wrap"><button class="mini" id="gt_copy">Copy inducted mobiles</button><button class="mini" id="gt_csv">Download list (CSV)</button><span id="gt_msg" class="small"></span></div>
      <table><thead><tr><th>Driver</th><th>Company</th><th>Mobile</th><th>Work vehicles</th><th>Induction</th></tr></thead><tbody>${R.map(({ p, a }) => `<tr><td>${esc(p.name || '')}</td><td><a href="#/p-parkag?id=${a.id}">${esc(a.customer || '')}</a></td><td><b>${esc(p.phone)}</b></td><td>${(p.work_vehicles || []).map((v) => esc(v.reg)).join(', ')}</td><td>${peoPill(p)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No drivers registered yet.</td></tr>'}</tbody></table></div>`;
  }
  function wireGate(el) {
    const R = gateRows(), q = (s) => el.querySelector(s); if (!q('#gt_copy')) return;
    q('#gt_copy').onclick = async () => { const t = R.filter(({ p }) => p.induction_passed_at).map(({ p }) => p.phone).join('\n'); try { await navigator.clipboard.writeText(t); q('#gt_msg').textContent = 'Copied ' + t.split('\n').filter(Boolean).length + ' numbers ✓'; } catch (e) { q('#gt_msg').textContent = t; } };
    q('#gt_csv').onclick = () => { const cell = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const rows = [['Driver', 'Company', 'Mobile', 'Work vehicles', 'Inducted']].concat(R.map(({ p, a }) => [p.name, a.customer, p.phone, (p.work_vehicles || []).map((v) => v.reg).join(' '), p.induction_passed_at ? p.induction_passed_at.slice(0, 10) : 'No']));
      const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); const a = document.createElement('a'); a.href = url; a.download = 'gate-access-list.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); };
  }

  // ------------------------------------------------------------ PIPELINE
  let PF = 'open';
  X.routes['p-parkpipe'] = async function (el) {
    style(); el.innerHTML = X.head('Parking pipeline', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { return fail(el, 'Parking pipeline', e); }
    drawPipe(el);
    const id = prm().get('id'); if (id) dealForm(el, D.DEALS.find((p) => p.id === +id));
  };
  function drawPipe(el) {
    const t = today(), open = D.DEALS.filter((p) => OPEN.includes(p.stage)), won = D.DEALS.filter((p) => p.stage === 'Won'), lost = D.DEALS.filter((p) => p.stage === 'Lost');
    const fy0 = (() => { const d = new Date(); return (d.getMonth() >= 4 ? d.getFullYear() : d.getFullYear() - 1) + '-05-01'; })();
    const wonFY = won.filter((p) => (p.won_at || '') >= fy0), lostFY = lost.filter((p) => (p.lost_at || '') >= fy0);
    el.innerHTML = X.head('Parking pipeline', 'Parking enquiries and deals – separate from hire and sales. Value is spaces × £ per space per week × 52 ÷ 12.') +
      X.tiles([{ l: 'Open deals', v: open.length, s: open.reduce((x, p) => x + (+p.qty || 0), 0) + ' spaces' }, { l: 'Pipeline a month', v: gbp(open.reduce((x, p) => x + dealMonthly(p), 0)), s: 'weighted ' + gbp(open.reduce((x, p) => x + dealMonthly(p) * (p.probability ?? PROB[p.stage]) / 100, 0)) },
        { l: 'Won this financial year', v: wonFY.length, s: gbp(wonFY.reduce((x, p) => x + dealMonthly(p), 0)) + ' a month' }, { l: 'Win rate', v: wonFY.length + lostFY.length ? Math.round(wonFY.length / (wonFY.length + lostFY.length) * 100) + '%' : '–', s: lostFY.length + ' lost this year' },
        { l: 'Follow-ups due', v: open.filter((p) => p.next_action_date && p.next_action_date <= t).length, c: open.some((p) => p.next_action_date && p.next_action_date <= t) ? 'o' : '' }]) +
      `<div class="card"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><button class="pri2" id="pp_new">+ New enquiry</button><a class="mini" href="#/p-parkquotes" style="text-decoration:none">Parking quotes</a>
        <span style="margin-left:auto" class="small">Show <select id="pp_f"><option value="open" ${PF === 'open' ? 'selected' : ''}>Open (board)</option><option value="all" ${PF === 'all' ? 'selected' : ''}>All (list)</option></select></span></div><div id="pp_form"></div>
        ${PF === 'open' ? `<div class="pk-cols">${OPEN.map((s) => { const r = open.filter((p) => p.stage === s); return `<div class="pk-col"><h4><span>${s}</span><span class="small muted">${r.length} · ${gbp(r.reduce((x, p) => x + dealMonthly(p), 0))}</span></h4>
          ${r.map((p) => `<div class="pk-card" data-deal="${p.id}"><b>${esc(p.customer)}</b><div class="s">${p.qty || '?'} × ${esc(p.park_kind || 'space')} · ${p.weekly_rate ? gbp(p.weekly_rate) + '/wk' : 'rate tbc'}</div><div class="s">${gbp(dealMonthly(p))} a month${p.start_date ? ' · from ' + fd(p.start_date) : ''}</div>${p.next_action ? `<div class="s" style="${p.next_action_date && p.next_action_date <= today() ? 'color:#B3261E;font-weight:600' : ''}">→ ${esc(p.next_action)}${p.next_action_date ? ' · ' + fd(p.next_action_date) : ''}</div>` : ''}</div>`).join('') || '<div class="small muted" style="padding:4px">None</div>'}</div>`; }).join('')}</div>`
          : `<table><thead><tr><th>Ref</th><th>Customer</th><th>Stage</th><th class="n">Spaces</th><th class="n">£/space/wk</th><th class="n">£ a month</th><th>Start</th><th>Next action</th><th>Updated</th></tr></thead><tbody>${D.DEALS.map((p) => `<tr><td><a href="#" data-deal="${p.id}">${esc(p.ref || '')}</a></td><td>${esc(p.customer)}</td><td>${esc(p.stage)}</td><td class="n">${p.qty || ''}</td><td class="n">${p.weekly_rate ? gbp(p.weekly_rate) : ''}</td><td class="n">${gbp(dealMonthly(p))}</td><td>${fd(p.start_date)}</td><td class="small">${esc(p.next_action || '')} ${fd(p.next_action_date)}</td><td class="small">${fd(p.updated_at)}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">No parking deals yet.</td></tr>'}</tbody></table>`}</div>`;
    el.querySelector('#pp_new').onclick = () => dealForm(el, null);
    el.querySelector('#pp_f').onchange = (e) => { PF = e.target.value; drawPipe(el); };
    el.querySelectorAll('[data-deal]').forEach((c) => (c.onclick = (e) => { e.preventDefault(); dealForm(el, D.DEALS.find((p) => p.id === +c.dataset.deal)); }));
  }
  function dealForm(el, p) {
    const v = p || { stage: 'Enquiry', qty: 1, park_site_id: (D.SITES.find((s) => s.status === 'Open') || D.SITES[0] || {}).id, park_kind: 'HGV' }, f = (k) => esc(v[k] ?? '');
    const box = el.querySelector('#pp_form'), qs = p ? D.QUO.filter((q) => q.pipeline_id === p.id) : [], ag = p ? D.AG.filter((a) => a.pipeline_id === p.id) : [];
    const listRate = (sid, k) => (D.CAP.find((c) => c.site_id === +sid && c.kind === k) || {}).list_rate;
    box.innerHTML = `<div class="box2" style="padding:12px;margin-bottom:12px"><h3 style="margin:0 0 8px">${p ? esc(p.ref || '') + ' – ' + esc(p.customer) : 'New parking enquiry'}</h3>
      <div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
      <label>Customer<input id="pd_customer" value="${f('customer')}"></label><label>Contact<input id="pd_contact_name" value="${f('contact_name')}"></label><label>Phone<input id="pd_contact_phone" value="${f('contact_phone')}"></label><label>Email<input id="pd_contact_email" value="${f('contact_email')}"></label>
      <label>Site<select id="pd_park_site_id">${D.SITES.map((s) => `<option value="${s.id}" ${s.id === v.park_site_id ? 'selected' : ''}>${esc(s.name)}${s.status !== 'Open' ? ' (' + esc(s.status) + ')' : ''}</option>`).join('')}</select></label>
      <label>Space type<select id="pd_park_kind">${KINDS.map((k) => `<option ${k === v.park_kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      <label>Spaces<input id="pd_qty" type="number" min="1" value="${f('qty')}"></label><label>£ per space per week<input id="pd_weekly_rate" type="number" step="0.01" value="${f('weekly_rate')}" placeholder="${listRate(v.park_site_id, v.park_kind) ?? ''}"></label>
      <label>Wanted from<input id="pd_start_date" type="date" value="${f('start_date')}"></label><label>Minimum term (months)<input id="pd_term_months" type="number" min="0" value="${f('term_months')}"></label>
      <label>Stage<select id="pd_stage">${STAGES.map((s) => `<option ${s === v.stage ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label>Probability %<input id="pd_probability" type="number" min="0" max="100" value="${v.probability ?? ''}" placeholder="${PROB[v.stage]}"></label>
      <label>Source / sector<input id="pd_sector" value="${f('sector')}" placeholder="e.g. website, referral, haulier"></label><label>Owner<input id="pd_owner" value="${f('owner')}"></label>
      <label>Next action<input id="pd_next_action" value="${f('next_action')}"></label><label>Next action date<input id="pd_next_action_date" type="date" value="${f('next_action_date')}"></label>
      <label style="grid-column:span 2">Notes<textarea id="pd_notes" rows="2">${f('notes')}</textarea></label><label style="grid-column:span 2">Lost reason<input id="pd_lost_reason" value="${f('lost_reason')}"></label></div>
      <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="pri2" id="pd_save">Save</button>${p ? '<button id="pd_quote">Make a quote</button><button id="pd_ag">Create agreement</button>' : ''}<button id="pd_x">Close</button>${p ? '<button id="pd_del" style="margin-left:auto">Delete</button>' : ''}<span id="pd_msg" class="small"></span></div>
      ${qs.length || ag.length ? `<div class="small" style="margin-top:8px">${qs.map((q) => `Quote <a href="#/p-parkquotes?q=${q.id}">${esc(q.ref)} v${q.version}</a> (${esc(q.status)})`).join(' · ')}${ag.map((a) => ` · Agreement <a href="#/p-parkag?id=${a.id}">${esc(a.ref)}</a>`).join('')}</div>` : ''}
      ${p && (p.history || []).length ? `<div class="small muted" style="margin-top:6px">${(p.history || []).map((h) => fd(h.at) + ' ' + esc(h.to)).join(' → ')}</div>` : ''}</div>`;
    const g = (k) => box.querySelector('#pd_' + k).value.trim(), msg = (t) => (box.querySelector('#pd_msg').textContent = t);
    const rateHint = () => { const r = listRate(g('park_site_id'), g('park_kind')); box.querySelector('#pd_weekly_rate').placeholder = r ?? ''; };
    box.querySelector('#pd_park_site_id').onchange = rateHint; box.querySelector('#pd_park_kind').onchange = rateHint;
    const body = () => ({ division: 'parking', customer: g('customer'), contact_name: g('contact_name') || null, contact_phone: g('contact_phone') || null, contact_email: g('contact_email') || null,
      park_site_id: +g('park_site_id') || null, park_kind: g('park_kind'), qty: +g('qty') || null, weekly_rate: g('weekly_rate') === '' ? listRate(g('park_site_id'), g('park_kind')) ?? null : +g('weekly_rate'), start_date: g('start_date') || null, term_months: g('term_months') === '' ? null : +g('term_months'),
      stage: g('stage'), probability: g('probability') === '' ? PROB[g('stage')] : +g('probability'), sector: g('sector') || null, owner: g('owner') || null, next_action: g('next_action') || null, next_action_date: g('next_action_date') || null, notes: g('notes') || null, lost_reason: g('lost_reason') || null,
      kit: g('qty') + ' × ' + g('park_kind') + ' parking', fleet_type: 'Parking' });
    const save = async () => { const b = body(); if (!b.customer) { msg('Add the customer.'); return null; }
      try { const [r] = await api(p ? 'pipeline?id=eq.' + p.id : 'pipeline', { method: p ? 'PATCH' : 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) }); return r; } catch (e) { msg('Could not save: ' + e.message); return null; } };
    box.querySelector('#pd_save').onclick = async () => { if (await save()) { await load(); drawPipe(el); } };
    box.querySelector('#pd_x').onclick = () => (box.innerHTML = '');
    if (p) {
      box.querySelector('#pd_quote').onclick = async () => { const r = await save(); if (r) location.hash = '#/p-parkquotes?deal=' + r.id; };
      box.querySelector('#pd_ag').onclick = async () => { const r = await save(); if (r) location.hash = '#/p-parkag?deal=' + r.id; };
      box.querySelector('#pd_del').onclick = async (e) => { if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Click again to delete'; return; } await api('pipeline?id=eq.' + p.id, { method: 'DELETE' }); await load(); drawPipe(el); };
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ------------------------------------------------------------ QUOTES
  let QF = 'open';
  X.routes['p-parkquotes'] = async function (el) {
    style(); el.innerHTML = X.head('Parking quotes', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { return fail(el, 'Parking quotes', e); }
    const P = prm();
    if (P.get('q')) return quoteEd(el, D.QUO.find((q) => q.id === +P.get('q')));
    if (P.get('deal')) { const p = D.DEALS.find((x) => x.id === +P.get('deal')); const ex = p && D.QUO.find((q) => q.pipeline_id === p.id); if (ex) return quoteEd(el, ex); if (p) return quoteEd(el, freshQuote(p)); }
    if (P.get('new')) return quoteEd(el, freshQuote(null));
    quoteList(el);
  };
  function freshQuote(p) {
    const sid = (p && p.park_site_id) || (D.SITES.find((s) => s.status === 'Open') || {}).id, s = site(sid), k = (p && p.park_kind) || 'HGV';
    const rate = (p && p.weekly_rate) ?? (D.CAP.find((c) => c.site_id === sid && c.kind === k) || {}).list_rate ?? '';
    return { id: null, division: 'parking', version: 1, status: 'Draft', pipeline_id: p ? p.id : null, ref: p ? p.ref : null, customer: p ? p.customer : '', contact_name: p ? p.contact_name : '', contact_email: p ? p.contact_email : '', contact_phone: p ? p.contact_phone : '',
      quote_date: today(), valid_until: addDays(today(), 30), intro: Q_INTRO, terms: Q_TERMS, source: 'parking',
      lines: [{ type: 'parking', site_id: sid, kind: k, desc: (s.name || 'Yard') + ' – ' + k + ' parking', qty: (p && p.qty) || 1, rate, term: (p && p.term_months) || '' }] };
  }
  const qWeekly = (q) => (q.lines || []).filter((l) => l.type === 'parking').reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0);
  function quoteList(el) {
    const L = D.QUO.filter((q) => QF === 'all' || ['Draft', 'Sent'].includes(q.status)), m = today().slice(0, 7);
    el.innerHTML = X.head('Parking quotes', 'Parking quotes only – hire and sales have their own. Accepted quotes turn into a parking agreement to sign online.') +
      X.tiles([{ l: 'Open quotes', v: D.QUO.filter((q) => ['Draft', 'Sent'].includes(q.status)).length, s: gbp(D.QUO.filter((q) => ['Draft', 'Sent'].includes(q.status)).reduce((t, q) => t + qWeekly(q), 0) * 52 / 12) + ' a month' },
        { l: 'Sent this month', v: D.QUO.filter((q) => (q.sent_at || '').slice(0, 7) === m).length }, { l: 'Accepted', v: D.QUO.filter((q) => q.status === 'Accepted').length, s: 'all time' }, { l: 'Declined / expired', v: D.QUO.filter((q) => ['Declined', 'Expired'].includes(q.status)).length }]) +
      `<div class="card"><div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><button class="pri2" id="pq_new">+ New parking quote</button><span style="margin-left:auto" class="small">Show <select id="pq_f"><option value="open" ${QF === 'open' ? 'selected' : ''}>Open</option><option value="all" ${QF === 'all' ? 'selected' : ''}>All</option></select></span></div>
      <table><thead><tr><th>Ref</th><th>Customer</th><th>Parking</th><th class="n">£ a week</th><th class="n">£ a month</th><th>Date</th><th>Valid until</th><th>Status</th></tr></thead><tbody>
      ${L.map((q) => `<tr><td><a href="#/p-parkquotes?q=${q.id}">${esc(q.ref || '')} v${q.version}</a></td><td>${esc(q.customer || '')}</td><td class="small">${(q.lines || []).filter((l) => l.type === 'parking').map((l) => l.qty + ' × ' + esc(l.kind || l.desc)).join(', ')}</td><td class="n">${gbp(qWeekly(q))}</td><td class="n">${gbp(qWeekly(q) * 52 / 12)}</td><td>${fd(q.quote_date)}</td><td style="${q.status === 'Sent' && q.valid_until < today() ? 'color:#B3261E' : ''}">${fd(q.valid_until)}</td><td>${esc(q.status)}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No parking quotes yet.</td></tr>'}</tbody></table></div>`;
    el.querySelector('#pq_new').onclick = () => quoteEd(el, freshQuote(null));
    el.querySelector('#pq_f').onchange = (e) => { QF = e.target.value; quoteList(el); };
  }
  function splitAddr(s) { const a = String(s || '').split('\n'); while (a.length < 5) a.push(''); return a.slice(0, 5); }
  function quoteEd(el, q0) {
    if (!q0) return quoteList(el);
    const q = JSON.parse(JSON.stringify(q0)), locked = ['Accepted', 'Declined'].includes(q.status), dis = locked ? 'disabled' : '', addr = splitAddr(q.customer_address);
    const deal = D.DEALS.find((p) => p.id === q.pipeline_id), ag = D.AG.find((a) => a.quote_id === q.id);
    el.innerHTML = X.head('Parking quote' + (q.ref ? ' ' + q.ref + ' v' + q.version : ' – new'), (deal ? 'Pipeline: <a href="#/p-parkpipe?id=' + deal.id + '">' + esc(deal.stage) + '</a> · ' : '') + 'Status: <b>' + esc(q.status) + '</b>' + (ag ? ' · Agreement <a href="#/p-parkag?id=' + ag.id + '">' + esc(ag.ref) + '</a>' : '')) +
      `<div style="margin-bottom:10px"><a href="#/p-parkquotes">← All parking quotes</a></div>
      <div class="card"><h3>Customer</h3><div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
        <label style="grid-column:span 2">Company<input id="qq_customer" value="${esc(q.customer || '')}" ${dis}></label><label>Contact<input id="qq_contact_name" value="${esc(q.contact_name || '')}" ${dis}></label><label>Phone<input id="qq_contact_phone" value="${esc(q.contact_phone || '')}" ${dis}></label>
        <label style="grid-column:span 2">Email<input id="qq_contact_email" value="${esc(q.contact_email || '')}" ${dis}></label><label>Quote date<input id="qq_quote_date" type="date" value="${q.quote_date || ''}" ${dis}></label><label>Valid until<input id="qq_valid_until" type="date" value="${q.valid_until || ''}" ${dis}></label>
        <label>Address line 1<input id="qq_a0" value="${esc(addr[0])}" ${dis}></label><label>Address line 2<input id="qq_a1" value="${esc(addr[1])}" ${dis}></label><label>Town<input id="qq_a2" value="${esc(addr[2])}" ${dis}></label><label>County / postcode<input id="qq_a3" value="${esc([addr[3], addr[4]].filter(Boolean).join(' '))}" ${dis}></label></div></div>
      <div class="card"><h3>Parking</h3><div class="hint">One line per site and space type. Rate is per space per week, ex VAT.</div><table><thead><tr><th>Site</th><th>Space type</th><th>Description on the quote</th><th class="n">Spaces</th><th class="n">£/space/wk</th><th class="n">Min term (months)</th><th class="n">£ a week</th><th></th></tr></thead><tbody id="qq_lines"></tbody></table>
        ${locked ? '' : '<button class="mini" id="qq_addp" style="margin-top:6px">+ Parking line</button>'}
        <h3 style="margin-top:14px">Extras</h3><div class="hint">One-off charges such as a deposit, gate fob or key.</div><table><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">£ each</th><th class="n">Total</th><th></th></tr></thead><tbody id="qq_ex"></tbody></table>
        ${locked ? '' : '<button class="mini" id="qq_adde" style="margin-top:6px">+ Extra</button>'}<div id="qq_tot" style="margin-top:10px;text-align:right"></div></div>
      <div class="card"><h3>Wording</h3><div class="form"><label>Opening line<textarea id="qq_intro" rows="2" ${dis}>${esc(q.intro || '')}</textarea></label><label>Terms (one per line)<textarea id="qq_terms" rows="6" ${dis}>${esc(q.terms || '')}</textarea></label></div></div>
      <div class="card" style="position:sticky;bottom:0;z-index:5"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
        ${locked ? '' : '<button class="pri2" id="qq_save">Save</button>'}<button id="qq_pdf">PDF</button>${q.id && q.status === 'Draft' ? '<button id="qq_sent">Mark as sent</button>' : ''}
        ${q.id && ['Draft', 'Sent'].includes(q.status) ? '<button id="qq_acc" style="border-color:#16A34A;color:#15803D">Accepted – create agreement</button><button id="qq_dec">Declined</button>' : ''}
        ${q.id && q.status === 'Accepted' && !ag ? '<button class="pri2" id="qq_mkag">Create agreement</button>' : ''}${q.id && q.status !== 'Draft' ? '<button id="qq_rev">New version</button>' : ''}<span id="qq_msg" class="small"></span></div></div>`;
    const $ = (s) => el.querySelector(s), msg = (t, ok) => ($('#qq_msg').innerHTML = `<span style="color:${ok ? '#15803D' : '#B3261E'}">${esc(t)}</span>`);
    const P = () => q.lines.filter((l) => l.type === 'parking'), E = () => q.lines.filter((l) => l.type !== 'parking');
    const lr = (sid, k) => (D.CAP.find((c) => c.site_id === +sid && c.kind === k) || {}).list_rate;
    const draw = () => {
      $('#qq_lines').innerHTML = P().map((l) => { const i = q.lines.indexOf(l); return `<tr><td><select data-i="${i}" data-k="site_id" ${dis}>${D.SITES.map((s) => `<option value="${s.id}" ${s.id === +l.site_id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></td>
        <td><select data-i="${i}" data-k="kind" ${dis}>${KINDS.map((k) => `<option ${k === l.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></td><td><input data-i="${i}" data-k="desc" value="${esc(l.desc || '')}" style="min-width:220px" ${dis}><input data-i="${i}" data-k="notes" value="${esc(l.notes || '')}" placeholder="more detail (optional)" style="min-width:220px;margin-top:4px" ${dis}></td>
        <td class="n"><input data-i="${i}" data-k="qty" type="number" min="1" value="${l.qty}" style="width:60px;text-align:right" ${dis}></td><td class="n"><input data-i="${i}" data-k="rate" type="number" step="0.01" value="${l.rate}" placeholder="${lr(l.site_id, l.kind) ?? ''}" style="width:90px;text-align:right" ${dis}></td>
        <td class="n"><input data-i="${i}" data-k="term" type="number" min="0" value="${l.term || ''}" style="width:60px;text-align:right" ${dis}></td><td class="n">${gbp((+l.qty || 0) * (+l.rate || 0))}</td><td>${locked ? '' : `<a href="#" data-rm="${i}">✕</a>`}</td></tr>`; }).join('');
      $('#qq_ex').innerHTML = E().map((l) => { const i = q.lines.indexOf(l); return `<tr><td><input data-i="${i}" data-k="desc" value="${esc(l.desc || '')}" style="min-width:280px" ${dis}></td><td class="n"><input data-i="${i}" data-k="qty" type="number" value="${l.qty}" style="width:60px;text-align:right" ${dis}></td><td class="n"><input data-i="${i}" data-k="rate" type="number" step="0.01" value="${l.rate}" style="width:90px;text-align:right" ${dis}></td><td class="n">${gbp((+l.qty || 0) * (+l.rate || 0))}</td><td>${locked ? '' : `<a href="#" data-rm="${i}">✕</a>`}</td></tr>`; }).join('') || '<tr><td colspan="5" class="small muted">No extras.</td></tr>';
      const w = qWeekly(q), one = E().reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0);
      $('#qq_tot').innerHTML = `Parking <b>${gbp(w)}</b> a week · <b>${gbp(w * 52 / 12)}</b> a month${one ? ' · extras <b>' + gbp(one) + '</b>' : ''} <span class="small muted">ex VAT</span>`;
      el.querySelectorAll('[data-k]').forEach((i) => (i.onchange = () => { const l = q.lines[+i.dataset.i], k = i.dataset.k; l[k] = ['qty', 'rate', 'term', 'site_id'].includes(k) ? (i.value === '' ? '' : +i.value) : i.value;
        if ((k === 'site_id' || k === 'kind') && l.type === 'parking') { l.desc = (site(+l.site_id).name || 'Yard') + ' – ' + l.kind + ' parking'; if (l.rate === '' || l.rate == null) l.rate = lr(l.site_id, l.kind) ?? ''; } draw(); }));
      el.querySelectorAll('[data-rm]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); q.lines.splice(+a.dataset.rm, 1); draw(); }));
    };
    draw();
    if ($('#qq_addp')) $('#qq_addp').onclick = () => { const s0 = D.SITES.find((s) => s.status === 'Open') || D.SITES[0] || {}; q.lines.push({ type: 'parking', site_id: s0.id, kind: 'HGV', desc: (s0.name || 'Yard') + ' – HGV parking', qty: 1, rate: lr(s0.id, 'HGV') ?? '', term: '' }); draw(); };
    if ($('#qq_adde')) $('#qq_adde').onclick = () => { q.lines.push({ type: 'charge', desc: '', qty: 1, rate: '' }); draw(); };
    const read = () => { const g = (k) => ($('#qq_' + k) ? $('#qq_' + k).value.trim() : '');
      Object.assign(q, { customer: g('customer'), contact_name: g('contact_name') || null, contact_phone: g('contact_phone') || null, contact_email: g('contact_email') || null, quote_date: g('quote_date') || today(), valid_until: g('valid_until') || null, intro: g('intro'), terms: g('terms'),
        customer_address: [g('a0'), g('a1'), g('a2'), g('a3')].filter(Boolean).join('\n') || null }); };
    const save = async (extra) => {
      if (!locked) read(); if (!q.customer) { msg('Add the customer.'); return false; }
      if (!P().length) { msg('Add at least one parking line.'); return false; }
      const p0 = P()[0], w = qWeekly(q);
      try {
        // the pipeline deal carries the ref
        const dealBody = { division: 'parking', customer: q.customer, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone, park_site_id: +p0.site_id || null, park_kind: p0.kind,
          qty: P().reduce((t, l) => t + (+l.qty || 0), 0), weekly_rate: P().reduce((t, l) => t + (+l.qty || 0), 0) ? r2(w / P().reduce((t, l) => t + (+l.qty || 0), 0)) : null, term_months: +p0.term || null, quote_date: q.quote_date, quote_valid_until: q.valid_until, kit: P().map((l) => l.qty + ' × ' + l.kind).join(' + ') + ' parking', fleet_type: 'Parking' };
        if (!q.pipeline_id) { const [d] = await api('pipeline', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(Object.assign({ stage: 'Quoted', probability: PROB.Quoted }, dealBody)) }); q.pipeline_id = d.id; q.ref = d.ref; }
        else { const cur = D.DEALS.find((x) => x.id === q.pipeline_id); await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(Object.assign(dealBody, cur && ['Enquiry', 'Viewing'].includes(cur.stage) ? { stage: 'Quoted', probability: PROB.Quoted } : {})) }); if (!q.ref && cur) q.ref = cur.ref; }
        const body = Object.assign({ division: 'parking', ref: q.ref, version: q.version || 1, pipeline_id: q.pipeline_id, status: q.status, customer: q.customer, customer_address: q.customer_address, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone,
          quote_date: q.quote_date, valid_until: q.valid_until, intro: q.intro, terms: q.terms, lines: q.lines, source: 'parking', totals: { weekly: w, monthly: w * 52 / 12 }, updated_at: new Date().toISOString() }, extra || {});
        const [r] = await api(q.id ? 'quotes?id=eq.' + q.id : 'quotes', { method: q.id ? 'PATCH' : 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) });
        Object.assign(q, r); await load(); return true;
      } catch (e) { msg('Could not save: ' + e.message); return false; }
    };
    if ($('#qq_save')) $('#qq_save').onclick = async () => { if (await save()) { msg('Saved ✓', 1); if (!q0.id) location.hash = '#/p-parkquotes?q=' + q.id; else quoteEd(el, q); } };
    $('#qq_pdf').onclick = async () => { if (!locked && !(await save())) return; const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal.'); return; } w.document.write(X.parkQuoteDoc(q, { base: base(), print: true, who: await who() })); w.document.close(); };
    if ($('#qq_sent')) $('#qq_sent').onclick = async () => { if (await save({ status: 'Sent', sent_at: new Date().toISOString() })) quoteEd(el, q); };
    if ($('#qq_dec')) $('#qq_dec').onclick = async () => { const why = prompt('Why was it declined? (goes on the pipeline deal)') ; if (await save({ status: 'Declined' })) { await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Lost', probability: 0, lost_reason: why || null }) }).catch(() => {}); await load(); quoteEd(el, D.QUO.find((x) => x.id === q.id)); } };
    const mkAg = async () => { const p0 = P()[0], s = site(+p0.site_id);
      const body = { customer: q.customer, customer_address: q.customer_address, contact_name: q.contact_name, contact_email: q.contact_email, contact_phone: q.contact_phone, site_id: +p0.site_id, kind: p0.kind, spaces: +p0.qty || 1, weekly_rate: +p0.rate || 0,
        min_term_months: +p0.term || null, notice_weeks: 4, billing: 'Monthly in advance', status: 'Draft', invoiced_in: 'Xero', start_date: (D.DEALS.find((x) => x.id === q.pipeline_id) || {}).start_date || today(), pipeline_id: q.pipeline_id, quote_id: q.id, notes: P().length > 1 ? 'Quote had ' + P().length + ' parking lines – only the first is on this agreement.' : null };
      try { const [a] = await api('park_agreements', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) }); location.hash = '#/p-parkag?id=' + a.id; } catch (e) { msg('Could not create the agreement: ' + e.message); } };
    if ($('#qq_acc')) $('#qq_acc').onclick = async () => { if (!(await save({ status: 'Accepted', accepted_at: new Date().toISOString() }))) return; await api('pipeline?id=eq.' + q.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Agreed', probability: PROB.Agreed }) }).catch(() => {}); await mkAg(); };
    if ($('#qq_mkag')) $('#qq_mkag').onclick = mkAg;
    if ($('#qq_rev')) $('#qq_rev').onclick = async () => { const n = JSON.parse(JSON.stringify(q)); delete n.id; n.version = (q.version || 1) + 1; n.status = 'Draft'; n.sent_at = null; n.accepted_at = null; n.quote_date = today(); n.valid_until = addDays(today(), 30);
      try { const [r] = await api('quotes', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ division: 'parking', ref: n.ref, version: n.version, pipeline_id: n.pipeline_id, status: 'Draft', customer: n.customer, customer_address: n.customer_address, contact_name: n.contact_name, contact_email: n.contact_email, contact_phone: n.contact_phone, quote_date: n.quote_date, valid_until: n.valid_until, intro: n.intro, terms: n.terms, lines: n.lines, source: 'parking', totals: n.totals }) });
        location.hash = '#/p-parkquotes?q=' + r.id; } catch (e) { msg('Could not copy: ' + e.message); } };
  }

  // ------------------------------------------------------------ AGREEMENT (one customer)
  X.routes['p-parkag'] = async function (el) {
    style(); el.innerHTML = X.head('Parking agreement', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { return fail(el, 'Parking agreement', e); }
    const P = prm(); let a = P.get('id') ? D.AG.find((x) => x.id === +P.get('id')) : null;
    if (!a && P.get('deal')) { const p = D.DEALS.find((x) => x.id === +P.get('deal')); a = D.AG.find((x) => x.pipeline_id === +P.get('deal')) || (p ? { customer: p.customer, contact_name: p.contact_name, contact_email: p.contact_email, contact_phone: p.contact_phone, site_id: p.park_site_id, kind: p.park_kind || 'HGV', spaces: p.qty || 1, weekly_rate: p.weekly_rate, min_term_months: p.term_months, start_date: p.start_date || today(), pipeline_id: p.id, status: 'Draft', notice_weeks: 4, billing: 'Monthly in advance', invoiced_in: 'Xero' } : null); }
    if (!a) a = { site_id: (D.SITES.find((s) => s.status === 'Open') || {}).id, kind: 'HGV', spaces: 1, status: 'Draft', notice_weeks: 4, billing: 'Monthly in advance', invoiced_in: 'Xero', start_date: today() };
    agEd(el, a);
  };
  const compMsg = (a, long) => { const link = base() + 'park/#c=' + a.induct_token, sn = site(a.site_id).name || 'our yard';
    return long ? `Hello${a.contact_name ? ' ' + a.contact_name.split(' ')[0] : ''},\n\nBefore any of your drivers or staff park at Compton Tankers (${sn}), each person needs to complete our short online site induction. Please forward this link to everyone who will use the yard – each person opens it on their phone, fills in their details and vehicle registrations, and answers a few safety questions. It takes about 5 minutes.\n\n${link}\n\nTheir mobile number is used to open the gate out of hours, so it must be their own.\n\nKind regards,\nCompton Tankers · 01525 371 707`
      : `Compton Tankers site induction for ${a.customer} drivers (${sn}): everyone must complete this before coming on site – about 5 minutes on your phone: ${link}`; };
  // ---- adding or removing spaces on an agreement: a dated change, agreed in writing, kept alongside the signed agreement ----
  const scOf = (a) => (D.SC || []).filter((c) => c.agreement_id === a.id);
  function spacesCard(a) {
    const L = scOf(a), first = L.length ? (L[0].from_spaces ?? a.spaces) : a.spaces, firstRate = L.length ? (L[0].from_rate ?? a.weekly_rate) : a.weekly_rate;
    return `<div class="card"><h3>Spaces</h3><div class="hint">Customer adding or giving up a space? Record the change here – no new agreement needed. It starts on the date you give, updates the weekly charge from then, and prints on the agreement with who agreed it.</div>
      <table><thead><tr><th>From</th><th class="n">Spaces</th><th class="n">£ per space / week</th><th class="n">£ a week</th><th>Bays</th><th>Agreed</th><th></th></tr></thead><tbody>
      <tr><td>${fd(a.start_date) || 'Start'}</td><td class="n">${first}</td><td class="n">${gbp(firstRate)}</td><td class="n">${gbp((+first || 0) * (+firstRate || 0))}</td><td class="small">–</td><td class="small muted">${a.signed_at ? 'Signed agreement' : 'The agreement'}</td><td></td></tr>
      ${L.map((c) => `<tr><td>${fd(c.effective_date)}${c.applied ? '' : ' <span class="small" style="color:#B45309">(coming)</span>'}</td><td class="n"><b>${c.to_spaces}</b> <span class="small ${c.to_spaces > c.from_spaces ? '' : 'muted'}">(${c.to_spaces > c.from_spaces ? '+' : ''}${c.to_spaces - (c.from_spaces || 0)})</span></td><td class="n">${gbp(c.to_rate ?? c.from_rate)}</td><td class="n">${gbp(c.to_spaces * +(c.to_rate ?? c.from_rate ?? 0))}</td><td class="small">${esc(c.bays || '')}</td>
        <td class="small">${esc([c.agreed_by, c.agreed_how].filter(Boolean).join(' · '))}${c.notes ? `<div class="muted">${esc(c.notes)}</div>` : ''}</td><td>${c.applied ? '' : `<a href="#" class="small" data-scx="${c.id}" style="color:#B3261E">cancel</a>`}</td></tr>`).join('')}</tbody></table>
      <div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px">
        <label>New number of spaces<input id="sc_n" type="number" min="0" value="${+a.spaces || 0}"></label><label>From (date)<input id="sc_d" type="date" value="${today()}"></label><label>£ per space per week<input id="sc_r" type="number" step="0.01" value="${a.weekly_rate ?? ''}"></label><label>Bays (optional)<input id="sc_b" placeholder="e.g. B12–B15" value="${esc(a.bays || '')}"></label>
        <label>Agreed by (their name)<input id="sc_by" value="${esc(a.contact_name || '')}"></label><label>How<select id="sc_how"><option>Email</option><option>Phone, confirmed by email</option><option>Signed letter</option><option>In person</option></select></label><label style="grid-column:span 2">Notes<input id="sc_no" placeholder="e.g. email from Gary 10 Dec – one extra trailer bay"></label></div>
      <div style="margin-top:8px;display:flex;gap:8px;align-items:center"><button class="pri2" id="sc_go">Record the change</button><span id="sc_m" class="small"></span></div></div>`; }
  function wireSpaces(el, a) {
    const $ = (s) => el.querySelector(s); if (!$('#sc_go')) return;
    const re = async () => { await load(); agEd(el, D.AG.find((x) => x.id === a.id)); };
    $('#sc_go').onclick = async () => { const n = +$('#sc_n').value, d = $('#sc_d').value, r = $('#sc_r').value === '' ? +a.weekly_rate : +$('#sc_r').value, m = $('#sc_m');
      if (!d) { m.innerHTML = '<span style="color:#B3261E">Give the date it starts.</span>'; return; } if (n === +a.spaces && r === +a.weekly_rate) { m.innerHTML = '<span style="color:#B3261E">That is the same as now.</span>'; return; }
      if (!$('#sc_by').value.trim()) { m.innerHTML = '<span style="color:#B3261E">Who agreed it on their side?</span>'; return; }
      if (n < +a.spaces && !confirm(`Reduce from ${a.spaces} to ${n} spaces from ${fdl(d)}? Check the notice period${a.notice_weeks ? ' (' + a.notice_weeks + ' weeks)' : ''} and the minimum term.`)) return;
      const prev = scOf(a).filter((c) => !c.applied).pop(), from = prev ? prev.to_spaces : +a.spaces, fromR = prev ? +(prev.to_rate ?? a.weekly_rate) : +a.weekly_rate;
      try { const who = await X.session().then((s) => s && s.user && s.user.email).catch(() => null);
        await api('park_space_changes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ agreement_id: a.id, effective_date: d, from_spaces: from, to_spaces: n, from_rate: fromR, to_rate: r, bays: $('#sc_b').value.trim() || null, agreed_by: $('#sc_by').value.trim(), agreed_how: $('#sc_how').value, notes: $('#sc_no').value.trim() || null, created_by: who }) });
        await re(); } catch (er) { m.innerHTML = `<span style="color:#B3261E">Could not save: ${esc(er.message)}</span>`; } };
    el.querySelectorAll('[data-scx]').forEach((x) => (x.onclick = async (e) => { e.preventDefault(); if (!confirm('Cancel this change? It has not started yet.')) return; await api('park_space_changes?id=eq.' + x.dataset.scx, { method: 'DELETE' }); await re(); }));
  }
  function agEd(el, a) {
    const people = a.id ? D.PEO.filter((p) => p.agreement_id === a.id) : [], invs = a.id ? D.INV.filter((i) => i.park_agreement_id === a.id) : [], addr = splitAddr(a.customer_address);
    const signed = !!a.signed_at, f = (k) => esc(a[k] ?? ''), s = site(a.site_id), np = a.id && xeroBilled(a) ? nextPeriod(a) : null;
    el.innerHTML = X.head(a.id ? 'Parking agreement ' + esc(a.ref || '') + ' – ' + esc(a.customer || '') : 'New parking agreement', a.id ? agPill(a) + (a.sign_token && !signed ? (a.viewed_at ? ' · opened by the customer ' + fd(a.viewed_at) : ' · signing link sent ' + fd(a.sent_at) + ', not opened yet') : '') + (signed ? ' · signed by ' + esc(a.signed_name) + ' on ' + fd(a.signed_at) : '') : 'Fill in the details, save, then send it for signature.') +
      `<div style="margin-bottom:10px;display:flex;gap:12px;flex-wrap:wrap"><a href="#/p-parking">← Customers & sites</a>${a.quote_id ? `<a href="#/p-parkquotes?q=${a.quote_id}">Quote</a>` : ''}${a.pipeline_id ? `<a href="#/p-parkpipe?id=${a.pipeline_id}">Pipeline deal</a>` : ''}</div>
      ${signed ? '<div class="card" style="border-left:4px solid #16A34A"><b>Signed.</b> The agreement details are locked so they match what the customer signed. Status, end date, notice, billing and invoicing can still change. To change the terms, end this one and make a new agreement.</div>' : ''}
      <div class="card"><h3>Licensee (the customer)</h3><div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
        <label style="grid-column:span 2">Company<input id="ae_customer" value="${f('customer')}" ${signed ? 'disabled' : ''}></label><label>Company number<input id="ae_company_no" value="${f('company_no')}" ${signed ? 'disabled' : ''}></label><label>Contact<input id="ae_contact_name" value="${f('contact_name')}"></label>
        <label>Phone<input id="ae_contact_phone" value="${f('contact_phone')}"></label><label>Email (signing link and invoices)<input id="ae_contact_email" value="${f('contact_email')}"></label>
        <label>Address line 1<input id="ae_a0" value="${esc(addr[0])}" ${signed ? 'disabled' : ''}></label><label>Address line 2<input id="ae_a1" value="${esc(addr[1])}" ${signed ? 'disabled' : ''}></label><label>Town<input id="ae_a2" value="${esc(addr[2])}" ${signed ? 'disabled' : ''}></label><label>County / postcode<input id="ae_a3" value="${esc([addr[3], addr[4]].filter(Boolean).join(' '))}" ${signed ? 'disabled' : ''}></label></div></div>
      <div class="card"><h3>Parking</h3><div class="form" style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
        <label>Site<select id="ae_site_id" ${signed ? 'disabled' : ''}>${D.SITES.map((x) => `<option value="${x.id}" ${x.id === a.site_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
        <label>Space type<select id="ae_kind" ${signed ? 'disabled' : ''}>${KINDS.map((k) => `<option ${k === a.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label>Spaces<input id="ae_spaces" type="number" min="1" value="${f('spaces')}" ${signed ? 'disabled' : ''}></label>
        <label>£ per space per week<input id="ae_weekly_rate" type="number" step="0.01" value="${f('weekly_rate')}" ${signed ? 'disabled' : ''}></label>
        <label>Bays (optional)<input id="ae_bays" value="${f('bays')}" placeholder="e.g. B12–B14" ${signed ? 'disabled' : ''}></label><label>Start date<input id="ae_start_date" type="date" value="${f('start_date')}" ${signed ? 'disabled' : ''}></label>
        <label>Minimum term (months)<input id="ae_min_term_months" type="number" min="0" value="${f('min_term_months')}" ${signed ? 'disabled' : ''}></label><label>End date (blank = rolling)<input id="ae_end_date" type="date" value="${f('end_date')}"></label>
        <label>Notice (weeks)<input id="ae_notice_weeks" type="number" min="0" value="${f('notice_weeks')}"></label><label>Billing<select id="ae_billing">${BILL.map((b) => `<option ${b === (a.billing || BILL[0]) ? 'selected' : ''}>${b}</option>`).join('')}</select></label>
        <label>Deposit £<input id="ae_deposit" type="number" step="0.01" value="${f('deposit')}" ${signed ? 'disabled' : ''}></label><label>Invoiced in<select id="ae_invoiced_in">${['Xero', 'MCS', 'Not invoiced yet'].map((k) => `<option ${k === a.invoiced_in ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
        <label>Status<select id="ae_status">${AST.map((k) => `<option ${k === a.status ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label style="grid-column:span 3">Internal notes (not on the agreement)<input id="ae_notes" value="${f('notes')}"></label></div>
        <div id="ae_sum" class="small" style="margin-top:8px"></div></div>
      ${a.id ? spacesCard(a) : ''}
      <div class="card" style="position:sticky;bottom:0;z-index:5"><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><button class="pri2" id="ae_save">Save</button><button id="ae_pdf">${signed ? 'Signed copy (PDF)' : 'Preview / PDF'}</button>
        ${a.id && !signed ? '<button class="pri2" id="ae_send">Send for e-signature</button>' : ''}${a.id && xeroBilled(a) && live(a) ? '<button id="ae_inv">Raise invoice</button>' : ''}<span id="ae_msg" class="small"></span></div><div id="ae_box"></div></div>
      ${a.id ? `<div class="card"><h3>Drivers and vehicles</h3><div class="hint">Everyone from ${esc(a.customer)} who parks here. Send each one their own link: they fill in their contact details, emergency contacts and vehicle registrations, read the site rules and pass the induction questions. It's all stored here.</div>
        ${a.induct_token ? `<div class="box2" style="padding:10px;margin:8px 0"><b>Induction link for ${esc(a.customer)}</b> – send this one link to the company (like an inspection link). Each driver or member of their staff opens it on their phone, fills in their details and passes the induction, and appears in the list below. They must do it before they come on site.
          <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input id="cl_link" readonly value="${esc(base() + 'park/#c=' + a.induct_token)}" style="flex:1;min-width:280px" onclick="this.select()"><button class="mini" id="cl_copy">Copy message</button>
          <a class="mini" style="text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(compMsg(a))}">WhatsApp</a><a class="mini" style="text-decoration:none" href="sms:?&body=${encodeURIComponent(compMsg(a))}">Text message</a>
          <a class="mini" style="text-decoration:none" href="mailto:${encodeURIComponent(a.contact_email || '')}?subject=${encodeURIComponent('Compton Tankers site induction – ' + a.customer)}&body=${encodeURIComponent(compMsg(a, 1))}">Email it</a><a class="mini" style="text-decoration:none" target="_blank" href="${esc(base() + 'park/#c=' + a.induct_token)}">Preview</a></div></div>` : ''}
        ${inductionReady() ? '' : '<div class="note" style="margin:8px 0">The induction questions and answers are not set up yet – <a href="#/p-parkset">set them up</a> before sending links. Details can still be collected.</div>'}
        <table><thead><tr><th>Name</th><th>Phone</th><th>Work vehicles</th><th>Own cars</th><th>Emergency contact</th><th>Induction</th><th></th></tr></thead><tbody>
        ${people.map((p) => `<tr><td><b>${esc(p.name || '(not filled in yet)')}</b>${p.role ? `<div class="small muted">${esc(p.role)}</div>` : ''}${p.email ? `<div class="small muted">${esc(p.email)}</div>` : ''}</td><td>${esc(p.phone || '')}</td>
          <td>${(p.work_vehicles || []).map((v) => `<b>${esc(v.reg)}</b>${v.type ? ' <span class="small muted">' + esc(v.type) + '</span>' : ''}`).join('<br>') || '–'}</td><td class="small">${(p.personal_vehicles || []).map((v) => esc(v.reg) + (v.make ? ' ' + esc(v.make) : '') + (v.colour ? ', ' + esc(v.colour) : '')).join('<br>') || '–'}</td>
          <td class="small">${(p.emergency || []).map((c) => esc(c.name || '') + (c.relation ? ' (' + esc(c.relation) + ')' : '') + ' ' + esc(c.phone || '')).join('<br>') || '–'}</td><td>${peoPill(p)}${p.induction_attempts ? `<div class="small muted">${p.induction_attempts} attempt${p.induction_attempts > 1 ? 's' : ''}${p.induction_score != null ? ', last ' + p.induction_score + '%' : ''}</div>` : ''}</td>
          <td style="white-space:nowrap"><button class="mini" data-link="${p.id}">${p.sent_at ? 'Link again' : 'Send link'}</button> <a href="#" class="small" data-pdel="${p.id}">remove</a></td></tr>`).join('') || '<tr><td colspan="7" class="empty">No drivers yet.</td></tr>'}</tbody></table>
        <div class="form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px"><label>Name<input id="pp_n"></label><label>Mobile<input id="pp_p"></label><label>Email<input id="pp_e" type="email"></label><label>Role<input id="pp_r" placeholder="e.g. driver, transport manager"></label><button id="pp_add">+ Add driver</button></div><div id="pp_box"></div></div>
      <div class="card"><h3>Invoices</h3>${xeroBilled(a) ? `<div class="hint">${a.invoiced_to ? 'Invoiced up to ' + fdl(a.invoiced_to) + '. ' : 'Not invoiced through Xero yet. '}${np ? 'Next period ' + fdl(np.from) + ' – ' + fdl(np.to) + ': ' + gbp(np.amount) + ' ex VAT.' : ''}</div>` : '<div class="hint">This agreement is invoiced in ' + esc(a.invoiced_in || '–') + '. Set "Invoiced in" to Xero to invoice it from here.</div>'}
        <table><thead><tr><th>Number</th><th>Period</th><th>Date</th><th>Due</th><th class="n">Total</th><th>Status</th></tr></thead><tbody>${invs.map((i) => `<tr><td>${esc(i.number || '–')}</td><td>${fd(i.period_from)} – ${fd(i.period_to)}</td><td>${fd(i.issue_date)}</td><td style="${i.status === 'AUTHORISED' && i.due_date < today() ? 'color:#B3261E;font-weight:600' : ''}">${fd(i.due_date)}</td><td class="n">${gbp(i.total)}</td><td>${esc(i.status === 'AUTHORISED' ? 'Awaiting payment' : i.status === 'PAID' ? 'Paid' : (i.status || '').toLowerCase())}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No invoices yet.</td></tr>'}</tbody></table>
        <div class="small" style="margin-top:6px"><a href="#/p-invoices">All invoices and Xero settings →</a></div></div>` : ''}`;
    const $ = (sel) => el.querySelector(sel), msg = (t, ok) => ($('#ae_msg').innerHTML = `<span style="color:${ok ? '#15803D' : '#B3261E'}">${t}</span>`);
    const sum = () => { const sp = +$('#ae_spaces').value || 0, r = +$('#ae_weekly_rate').value || 0; $('#ae_sum').innerHTML = `${sp} × ${gbp(r)} = <b>${gbp(sp * r)}</b> a week · <b>${gbp(sp * r * 52 / 12)}</b> a month · ${gbp(sp * r * 52)} a year, ex VAT`; };
    ['#ae_spaces', '#ae_weekly_rate'].forEach((s) => ($(s).oninput = sum)); sum();
    const read = () => { const g = (k) => $('#ae_' + k).value.trim(), n = (k) => (g(k) === '' ? null : +g(k));
      const b = { contact_name: g('contact_name') || null, contact_phone: g('contact_phone') || null, contact_email: g('contact_email') || null, end_date: g('end_date') || null, notice_weeks: n('notice_weeks'), billing: g('billing'), invoiced_in: g('invoiced_in'), status: g('status'), notes: g('notes') || null };
      if (!signed) Object.assign(b, { customer: g('customer'), company_no: g('company_no') || null, customer_address: [g('a0'), g('a1'), g('a2'), g('a3')].filter(Boolean).join('\n') || null, site_id: +g('site_id'), kind: g('kind'), spaces: +g('spaces') || 1, weekly_rate: +g('weekly_rate') || 0,
        bays: g('bays') || null, start_date: g('start_date') || null, min_term_months: n('min_term_months'), deposit: n('deposit') });
      ['pipeline_id', 'quote_id'].forEach((k) => { if (!a.id && a[k]) b[k] = a[k]; });
      return b; };
    const save = async (extra) => { const b = Object.assign(read(), extra || {}); if (!signed && !b.customer) { msg('Add the customer.'); return null; }
      try { const [r] = await api(a.id ? 'park_agreements?id=eq.' + a.id : 'park_agreements', { method: a.id ? 'PATCH' : 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify(b) });
        if (!a.id && r.pipeline_id) await api('pipeline?id=eq.' + r.pipeline_id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ stage: 'Agreed', probability: PROB.Agreed }) }).catch(() => {});
        Object.assign(a, r); await load(); return r; } catch (e) { msg('Could not save: ' + esc(e.message)); return null; } };
    const doc = async (print) => { const map = a.id ? await api('rpc/park_map_for', { method: 'POST', body: JSON.stringify({ a_id: a.id }) }).catch(() => null) : null;
      return Object.assign({}, a, { site_name: site(a.site_id).name, site_location: site(a.site_id).location, terms: (a.signed_snapshot && a.signed_snapshot.terms) || terms(), rules: (a.signed_snapshot && a.signed_snapshot.rules) || settings().induction_rules || [], map, space_changes: scOf(a), people: D.PEO.filter((p) => p.agreement_id === a.id) }); };
    $('#ae_save').onclick = async () => { const r = await save(); if (r) { if (location.hash !== '#/p-parkag?id=' + r.id) location.hash = '#/p-parkag?id=' + r.id; else agEd(el, D.AG.find((x) => x.id === r.id)); } };
    $('#ae_pdf').onclick = async () => { if (!signed && !(await save())) return; const w = window.open('', '_blank'); if (!w) { alert('Allow pop-ups for the portal.'); return; } w.document.write((X.parkAgreementDoc || X.parkDoc)(await doc(), { base: base(), print: true, who: await who() })); w.document.close(); };
    if ($('#ae_send')) $('#ae_send').onclick = async () => {
      const r0 = await save(); if (!r0) return; if (!a.contact_email && !confirm('There is no email on the agreement. Make the link anyway?')) return;
      const tok = a.sign_token || crypto.randomUUID();
      const r = await save({ sign_token: tok, status: ['Draft', 'Enquiry', 'Waiting list'].includes(a.status) ? 'Awaiting signature' : a.status, sent_at: a.sent_at || new Date().toISOString(), sent_to: a.contact_email || null }); if (!r) return;
      const link = base() + 'park/#s=' + tok, first = (a.contact_name || '').split(' ')[0];
      const subj = 'Parking agreement ' + a.ref + ' – ' + a.customer + ' – please sign', body = `Hello${first ? ' ' + first : ''},\n\nPlease find your parking agreement ${a.ref} for ${a.spaces} × ${a.kind} space${a.spaces > 1 ? 's' : ''} at ${site(a.site_id).name || 'our yard'}. You can read it and sign it online here:\n\n${link}\n\nIt takes a couple of minutes on a phone or computer. Once it's signed we'll send each of your drivers a short online site induction.\n\nKind regards,\n${await who() || 'Compton Tankers'}\nCompton Tankers · 01525 371 707`;
      $('#ae_box').innerHTML = `<div class="box2" style="padding:10px;margin-top:8px"><b>Signing link for ${esc(a.customer)}</b> – send it to whoever signs for them. It works until they sign.
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input id="es_link" readonly value="${esc(link)}" style="flex:1;min-width:280px" onclick="this.select()"><button class="mini" id="es_copy">Copy link</button>
        <a class="mini" style="text-decoration:none" href="mailto:${encodeURIComponent(a.contact_email || '')}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}">Email it (opens Outlook)</a><a class="mini" style="text-decoration:none" target="_blank" href="${esc(link)}">Preview what they see</a></div></div>`;
      $('#es_copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#es_copy').textContent = 'Copied ✓'; } catch (e) { $('#es_link').select(); } };
      msg('Status set to Awaiting signature ✓', 1);
    };
    if ($('#ae_inv')) $('#ae_inv').onclick = async () => { const r = await save(); if (r) invoice(D.AG.find((x) => x.id === r.id), async () => { await load(); agEd(el, D.AG.find((x) => x.id === r.id)); }); };
    if (!a.id) return;
    wireSpaces(el, a);
    if ($('#cl_copy')) $('#cl_copy').onclick = async () => { try { await navigator.clipboard.writeText(compMsg(a)); $('#cl_copy').textContent = 'Copied ✓'; } catch (e) { prompt('Copy this message', compMsg(a)); } };
    // drivers
    $('#pp_add').onclick = async () => { const n = $('#pp_n').value.trim(); if (!n) { $('#pp_n').focus(); return; }
      try { await api('park_people', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ agreement_id: a.id, name: n, phone: $('#pp_p').value.trim() || null, email: $('#pp_e').value.trim() || null, role: $('#pp_r').value.trim() || null }) }); await load(); agEd(el, D.AG.find((x) => x.id === a.id)); }
      catch (e) { $('#pp_box').innerHTML = `<div class="small" style="color:#B3261E">Could not add: ${esc(e.message)}</div>`; } };
    el.querySelectorAll('[data-pdel]').forEach((x) => (x.onclick = async (e) => { e.preventDefault(); const p = D.PEO.find((y) => y.id === +x.dataset.pdel); if (!confirm('Remove ' + (p.name || 'this driver') + ' and their details and induction record?')) return; await api('park_people?id=eq.' + p.id, { method: 'DELETE' }); await load(); agEd(el, D.AG.find((y) => y.id === a.id)); }));
    el.querySelectorAll('[data-link]').forEach((b) => (b.onclick = async () => {
      const p = D.PEO.find((y) => y.id === +b.dataset.link), link = base() + 'park/#i=' + p.token, sname = site(a.site_id).name || 'our yard', first = (p.name || '').split(' ')[0];
      if (!inductionReady() && !confirm('The induction questions are not set up yet, so they can fill in their details but not pass the induction. Send anyway?')) return;
      await api('park_people?id=eq.' + p.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ sent_at: new Date().toISOString() }) }).catch(() => {});
      const txt = `Hi${first ? ' ' + first : ''}, before you park at Compton Tankers (${sname}) please fill in your details and complete our short site induction here: ${link} – it takes about 5 minutes on your phone. Thanks, Compton Tankers 01525 371 707`;
      $('#pp_box').innerHTML = `<div class="box2" style="padding:10px;margin-top:8px"><b>Induction link for ${esc(p.name || 'this driver')}</b> – personal to them. It stays live so they can update their details later.
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><input id="il_link" readonly value="${esc(link)}" style="flex:1;min-width:280px" onclick="this.select()"><button class="mini" id="il_copy">Copy link</button><button class="mini" id="il_ctxt">Copy as a text message</button>
        ${p.phone ? `<a class="mini" style="text-decoration:none" href="sms:${encodeURIComponent(p.phone)}?&body=${encodeURIComponent(txt)}">Text it (phone)</a><a class="mini" style="text-decoration:none" target="_blank" href="https://wa.me/${encodeURIComponent(String(p.phone).replace(/\D/g, '').replace(/^0/, '44'))}?text=${encodeURIComponent(txt)}">WhatsApp</a>` : ''}
        ${p.email ? `<a class="mini" style="text-decoration:none" href="mailto:${encodeURIComponent(p.email)}?subject=${encodeURIComponent('Compton Tankers site induction')}&body=${encodeURIComponent(txt)}">Email it</a>` : ''}<a class="mini" style="text-decoration:none" target="_blank" href="${esc(link)}">Preview</a></div></div>`;
      $('#il_copy').onclick = async () => { try { await navigator.clipboard.writeText(link); $('#il_copy').textContent = 'Copied ✓'; } catch (e) { $('#il_link').select(); } };
      $('#il_ctxt').onclick = async () => { try { await navigator.clipboard.writeText(txt); $('#il_ctxt').textContent = 'Copied ✓'; } catch (e) {} };
    }));
  }

  // ------------------------------------------------------------ SETUP: induction + agreement terms
  X.routes['p-parkset'] = async function (el) {
    style(); el.innerHTML = X.head('Parking agreement & induction setup', '') + '<div class="empty">Loading…</div>';
    try { await load(); } catch (e) { return fail(el, 'Parking setup', e); }
    const S = JSON.parse(JSON.stringify(settings().induction_questions ? settings() : Object.assign({}, DEFAULT_IND, settings())));
    S.induction_rules = S.induction_rules || []; S.induction_questions = S.induction_questions || [];
    const draw = () => {
      const ready = inductionReady.call(null);
      el.innerHTML = X.head('Parking agreement & induction setup', 'What tenants agree to, and the health and safety induction every driver passes before parking.') +
        `<div class="card"><h3>Site induction</h3><div class="hint">Drivers read the welcome and the site rules, then answer the questions. Answers are marked on the server; drivers only see which ones they got wrong, never the right answers. Changing the questions moves the version on – earlier passes stay on record.</div>
          <div class="form"><label>Welcome / introduction<textarea id="ps_intro" rows="3">${esc(S.induction_intro || '')}</textarea></label></div>
          <h3 style="margin-top:12px">Site rules <span class="small muted">(one per line – shown before the questions)</span></h3><div class="form"><textarea id="ps_rules" rows="10">${esc((S.induction_rules || []).join('\n'))}</textarea></div>
          <h3 style="margin-top:12px">Questions</h3><div class="hint">Give each question at least two answers and tick the right one.</div><div id="ps_q"></div><button class="mini" id="ps_qadd">+ Question</button>
          <div class="form" style="margin-top:10px;max-width:220px"><label>Pass mark %<input id="ps_pass" type="number" min="1" max="100" value="${S.pass_mark ?? 100}"></label></div></div>
        <div class="card"><h3>Parking agreement terms</h3><div class="hint">One clause per line. Start a clause with a short heading and a full stop (e.g. "Access. …") and the heading is shown in bold. Signed agreements keep the terms they were signed on. <b>These starting terms are a draft – have them checked before relying on them.</b></div>
          <div class="form"><textarea id="ps_terms" rows="16">${esc(S.agreement_terms || terms())}</textarea></div></div>
        <div class="card" style="position:sticky;bottom:0;z-index:5"><button class="pri2" id="ps_save">Save</button> <span id="ps_msg" class="small"></span></div>`;
      const qbox = el.querySelector('#ps_q');
      const drawQ = () => { qbox.innerHTML = S.induction_questions.map((q, i) => `<div class="pk-q"><div style="display:flex;gap:8px;align-items:center"><b>${i + 1}.</b><input data-q="${i}" value="${esc(q.q || '')}" placeholder="Question" style="flex:1"><a href="#" data-qrm="${i}" class="small">remove</a></div>
          ${(q.options || []).map((o, j) => `<div class="opt"><input type="radio" name="ans${i}" data-ans="${i}" value="${j}" ${+q.answer === j && q.answer !== '' && q.answer != null ? 'checked' : ''} title="Right answer" style="width:auto"><input data-o="${i}" data-j="${j}" value="${esc(o || '')}" placeholder="Answer ${j + 1}" style="flex:1"><a href="#" data-orm="${i}" data-j="${j}" class="small">✕</a></div>`).join('')}
          <a href="#" data-oadd="${i}" class="small">+ answer</a>${q.answer == null || q.answer === '' || !(q.options || [])[q.answer] ? ' <span class="small" style="color:#B3261E">← tick the right answer</span>' : ''}</div>`).join('') || '<div class="small muted">No questions yet.</div>';
        qbox.querySelectorAll('[data-q]').forEach((i) => (i.oninput = () => (S.induction_questions[+i.dataset.q].q = i.value)));
        qbox.querySelectorAll('[data-o]').forEach((i) => (i.oninput = () => (S.induction_questions[+i.dataset.o].options[+i.dataset.j] = i.value)));
        qbox.querySelectorAll('[data-ans]').forEach((i) => (i.onchange = () => { S.induction_questions[+i.dataset.ans].answer = +i.value; drawQ(); }));
        qbox.querySelectorAll('[data-qrm]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); S.induction_questions.splice(+a.dataset.qrm, 1); drawQ(); }));
        qbox.querySelectorAll('[data-oadd]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); S.induction_questions[+a.dataset.oadd].options.push(''); drawQ(); }));
        qbox.querySelectorAll('[data-orm]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); const q = S.induction_questions[+a.dataset.orm], j = +a.dataset.j; q.options.splice(j, 1); if (+q.answer === j) q.answer = null; else if (+q.answer > j) q.answer--; drawQ(); }));
      };
      drawQ();
      el.querySelector('#ps_qadd').onclick = () => { S.induction_questions.push({ q: '', options: ['', '', ''], answer: null }); drawQ(); };
      el.querySelector('#ps_save').onclick = async () => {
        const qs = S.induction_questions.map((q) => { const opts = (q.options || []).map((o) => String(o || '').trim()); const keep = opts.map((o, j) => [o, j]).filter(([o]) => o); const ans = keep.findIndex(([, j]) => j === +q.answer); return { q: String(q.q || '').trim(), options: keep.map(([o]) => o), answer: q.answer == null || q.answer === '' || ans < 0 ? null : ans }; }).filter((q) => q.q);
        const old = JSON.stringify((settings().induction_questions || []).map((q) => [q.q, q.options, q.answer]));
        const body = { id: 1, induction_intro: el.querySelector('#ps_intro').value.trim() || null, induction_rules: el.querySelector('#ps_rules').value.split('\n').map((x) => x.trim()).filter(Boolean), induction_questions: qs,
          pass_mark: Math.min(100, Math.max(1, +el.querySelector('#ps_pass').value || 100)), agreement_terms: el.querySelector('#ps_terms').value.trim() || null, updated_at: new Date().toISOString(),
          induction_version: (settings().induction_version || 1) + (old !== JSON.stringify(qs.map((q) => [q.q, q.options, q.answer])) && D.SET ? 1 : 0) };
        try { await api('park_settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) }); await load(); Object.assign(S, JSON.parse(JSON.stringify(settings())));
          draw(); el.querySelector('#ps_msg').innerHTML = `<span style="color:#15803D">Saved ✓${inductionReady() ? ' – induction links are ready to send.' : ' – some questions still need their right answer ticked.'}</span>`; }
        catch (e) { el.querySelector('#ps_msg').innerHTML = `<span style="color:#B3261E">Could not save: ${esc(e.message)}</span>`; }
      };
    };
    draw();
  };
  X.parkcrm = { load, nextPeriod, invoice, data: () => D };
})();
