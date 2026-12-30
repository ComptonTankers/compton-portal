/* My dashboard – one page per person: what is waiting on them today.
   Pulls from every part of the portal, each item linking straight to where it is dealt with:
   • Tasks & follow-ups (CRM) – tick off, add new, assign to someone
   • Quotes waiting on the customer, deals with a next step due
   • Hire: units back needing an off-hire check, deliveries going out, hires ending, off-hire charges to invoice
   • Fleet & workshop: open works orders, compliance due, inspections waiting for review
   • Parking: yard checks to review, yard jobs due, agreements sent but not signed
   • Money: invoices overdue
   "Mine" shows things assigned to you plus anything not yet assigned; "Everyone" shows the lot (admins).
   Sections follow the person's areas (Admin › Users), so a parking-only user sees parking. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, gbp, esc } = X;
  const $ = (id) => document.getElementById(id);
  const today = () => new Date().toISOString().slice(0, 10);
  const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (d) => (d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : '');
  const days = (d) => Math.round((new Date(String(d).slice(0, 10) + 'T12:00:00') - new Date(today() + 'T12:00:00')) / 864e5);
  const ckey = (s) => String(s || '').trim().toUpperCase().replace(/\s+(LIMITED|LTD\.?|PLC)$/, '').replace(/[^A-Z0-9]/g, '');
  const cust = (n) => (n ? `<a href="#/p-crm?c=${encodeURIComponent(ckey(n))}">${esc(n)}</a>` : '');
  const safe = (p) => p.catch(() => []);
  const when = (d) => { if (!d) return '<span class="small muted">no date</span>'; const n = days(d); return n < 0 ? `<span class="pill r">${-n}d overdue</span>` : n === 0 ? '<span class="pill a">today</span>' : n === 1 ? '<span class="pill a">tomorrow</span>' : `<span class="small">${fd(d)}</span>`; };
  let SCOPE = 'mine';

  // where a to-do takes you: the contract / agreement, quote, unit or customer it is about
  const taskLink = (x) => { const r = String(x.quote_ref || ''), s = (x.title || '') + ' ' + (x.notes || '');
    if (/^HA-/i.test(r)) return '#/p-contract?ref=' + encodeURIComponent(r);
    if (/^PA-/i.test(r)) return '#/p-parkagreements';
    if (r) return '#/p-quotes';
    const m = /\b(HA-\d{4,})\b/i.exec(s); if (m) return '#/p-contract?ref=' + encodeURIComponent(m[1].toUpperCase());
    if (/inspection booked|Fleet › Inspections/i.test(s)) return '#/p-stock';
    if (/defect reported/i.test(s)) return '#/p-wm';
    return x.customer ? '#/p-crm?c=' + encodeURIComponent(ckey(x.customer)) : ''; };
  X.routes['p-mydash'] = async (el) => {
    el.innerHTML = '<div class="card">Loading your dashboard…</div>';
    const ME = X.me || {}; let email = '';
    try { const s = await X.session(); email = ((s && s.user && s.user.email) || '').toLowerCase(); } catch (e) { /* */ }
    const areas = ME.role === 'admin' || !ME.areas || !ME.areas.length ? ['hire', 'sales', 'parking'] : ME.areas;
    const has = (a) => areas.includes(a), trade = has('hire') || has('sales');
    const t = today();
    const [staff, tasks, quotes, pipe, assets, cons, bookings, checks, wos, comp, jobs, ych, ytasks, pags, xinv, pinv, cins] = await Promise.all([
      safe(api('staff?select=name,email,role')),
      safe(api('crm_tasks?select=*&or=(status.eq.Open,and(status.eq.Done,done_at.gte.' + new Date(Date.now() - 7 * 864e5).toISOString() + '))&order=due_date.asc.nullslast')),
      trade ? safe(api('quotes?select=id,ref,version,customer,status,sent_at,valid_until,viewed_at,signed_at,owner,division,totals&status=eq.Sent&signed_at=is.null&order=sent_at.asc')) : [],
      safe(api('pipeline?select=id,ref,customer,stage,owner,next_action,next_action_date,division,weekly_rate,qty,sale_value&stage=not.in.(Won,Lost)&order=next_action_date.asc.nullslast')),
      trade ? safe(api('assets?select=id,unit,status,location_id&active=eq.true')) : [],
      has('hire') ? safe(api('contracts?select=id,unit,customer,end_date,rolling,active,monthly_rate&active=eq.true&rolling=eq.false&end_date=gte.' + t + '&end_date=lte.' + plus(30) + '&order=end_date.asc')) : [],
      has('hire') ? safe(api('hire_bookings?select=*&status=eq.Booked&order=start_date.asc')) : [],
      has('hire') ? safe(api('hire_checks?select=id,ref,kind,unit,customer,status,charges_status,created_at&or=(status.eq.Draft,charges_status.eq.To%20invoice)')) : [],
      trade ? safe(api('works_orders?select=id,ref,unit,title,status,priority,due_date,vor&status=not.in.(Complete,Completed,Closed,Cancelled)&order=due_date.asc.nullslast')) : [],
      trade ? safe(api('asset_compliance?select=id,asset_id,kind,next_due&active=eq.true&next_due=lte.' + plus(30) + '&order=next_due.asc')) : [],
      has('sales') ? safe(api('jobs?select=id,ref,reg,stock_ref,status,submitted_at&status=eq.submitted&order=submitted_at.asc')) : [],
      has('parking') ? safe(api('yard_checks?select=id,kind,status,due_date,submitted_at&status=eq.submitted')) : [],
      has('parking') ? safe(api('yard_tasks?select=id,name,next_due&active=eq.true&next_due=lte.' + plus(30) + '&order=next_due.asc')) : [],
      has('parking') ? safe(api('park_agreements?select=id,ref,customer,status,sent_at,signed_at&signed_at=is.null&sent_at=not.is.null')) : [],
      safe(api('xero_invoices?select=number,customer,amount_due,due_date,status&status=neq.Paid&due_date=lt.' + t + '&order=due_date.asc')),
      safe(api('invoices?select=id,number,customer,amount_due,due_date,kind&amount_due=gt.0&due_date=lt.' + t + '&order=due_date.asc')),
      has('hire') ? safe(api('hire_checkins?select=id,agreement_id,unit,customer,due_date,status,sent_at&or=(status.eq.Submitted,and(status.in.(Due,Sent),due_date.lte.' + plus(7) + '))&order=due_date.asc')) : []
    ]);
    const meName = (staff.find((s) => (s.email || '').toLowerCase() === email) || {}).name || ME.name || '';
    const isMe = (v) => { const s = String(v || '').toLowerCase(); return !s || s === email || (meName && s === meName.toLowerCase()); };
    const mine = (v) => SCOPE === 'all' || isMe(v);
    const who = (v) => { if (!v) return '<span class="small muted">unassigned</span>'; const s = staff.find((x) => (x.email || '').toLowerCase() === String(v).toLowerCase() || x.name === v); return `<span class="small">${esc(s ? s.name : v)}</span>`; };
    const unit = (id) => assets.find((a) => a.id === id) || {};

    const DONE = tasks.filter((x) => x.status === 'Done' && mine(x.assigned_to)).sort((a, b) => (a.done_at < b.done_at ? 1 : -1));
    const T = tasks.filter((x) => x.status !== 'Done' && mine(x.assigned_to));
    const Tover = T.filter((x) => x.due_date && x.due_date < t), Tnow = T.filter((x) => x.due_date === t);
    const Q = quotes.filter((x) => mine(x.owner));
    const P = pipe.filter((x) => mine(x.owner) && x.stage !== 'On hold' && (!x.next_action_date || x.next_action_date <= plus(7)));
    const back = assets.filter((a) => a.status === 'Off-hired');
    const goOut = bookings.filter((b) => b.start_date && b.start_date <= plus(14));
    const draftChk = checks.filter((h) => h.status === 'Draft'), toInv = checks.filter((h) => h.charges_status === 'To invoice');
    const overdue = [...xinv.map((x) => ({ no: x.number, c: x.customer, d: x.due_date, v: +x.amount_due })), ...pinv.map((x) => ({ no: x.number || ('#' + x.id), c: x.customer, d: x.due_date, v: +x.amount_due }))];
    const ciSend = cins.filter((c) => c.status === 'Due'), ciLate = cins.filter((c) => c.status === 'Sent' && c.due_date < plus(-7)), ciRev = cins.filter((c) => c.status === 'Submitted');   // 3-monthly customer inspections
    // motor insurance: every customer with kit on hire (or about to go out) must have a current certificate
    let insBad = [];
    if (has('hire') && X.insurance) { try { const [lc, la] = await Promise.all([safe(api('contracts?select=customer&active=eq.true')), safe(api('hire_agreements?select=customer&status=in.(Sent,Signed,On hire)'))]);
      await X.insurance.load(); const seen = new Set();
      [...lc, ...la].forEach((r) => { const k = ckey(r.customer); if (!r.customer || seen.has(k)) return; seen.add(k); const s = X.insurance.status(r.customer); if (s.st !== 'ok') insBad.push({ c: r.customer, s }); });
      const ord = { expired: 0, missing: 1, expiring: 2, nodate: 3 }; insBad.sort((a, b) => ord[a.s.st] - ord[b.s.st] || String(a.c).localeCompare(String(b.c))); } catch (e) { insBad = []; } }
    const hireN = back.length + insBad.length + goOut.length + cons.length + toInv.length + draftChk.length + ciSend.length + ciLate.length + ciRev.length, fleetN = wos.length + comp.length + jobs.length, parkN = ych.length + ytasks.length + pags.length;

    const row = (l, r, extra) => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:7px 0;border-top:1px solid #eef1f5${extra || ''}"><div style="min-width:0">${l}</div><div style="flex-shrink:0;text-align:right">${r}</div></div>`;
    const card = (title, n, body, link) => `<div class="card" style="margin:0"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><h3 style="margin:0 0 6px">${title}${n ? ` <span class="pill">${n}</span>` : ''}</h3>${link || ''}</div>${body}</div>`;
    const none = (s) => `<div class="hint" style="padding:6px 0">${s}</div>`;
    const go = (href, l) => `<a class="small" href="${href}">${l} ›</a>`;
    const hr = new Date().getHours(), hi = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';

    el.innerHTML = `${X.head('My dashboard', hi + (meName ? ', ' + esc(meName.split(' ')[0]) : '') + ' – what needs you today')}<div id="md_signed"></div>
      ${ME.role === 'admin' ? `<div style="display:flex;gap:6px;margin:0 0 10px"><button class="mini ${SCOPE === 'mine' ? 'pri2' : ''}" id="md_mine">Mine</button><button class="mini ${SCOPE === 'all' ? 'pri2' : ''}" id="md_all">Everyone</button><span class="small muted" style="align-self:center">“Mine” = assigned to you, plus anything not assigned to anyone yet.</span></div>` : ''}
      ${X.tiles([
        { l: 'Tasks overdue', v: Tover.length, s: Tnow.length + ' due today', c: Tover.length ? 'r' : 'g' },
        ...(trade ? [{ l: 'Quotes waiting', v: Q.length, s: Q.filter((q) => q.sent_at && days(q.sent_at) <= -7).length + ' sent over a week ago', c: 'o' }, { l: 'Deals – next step due', v: P.length, s: 'this week or no date set' }] : []),
        ...(has('hire') ? [{ l: 'Hire actions', v: hireN, s: back.length + ' back · ' + goOut.length + ' going out', c: hireN ? 'o' : '' }] : []),
        ...(trade ? [{ l: 'Fleet & workshop', v: fleetN, s: wos.length + ' works orders open' }] : []),
        ...(has('parking') ? [{ l: 'Parking', v: parkN, s: pags.length + ' agreements unsigned' }] : []),
        { l: 'Overdue invoices', v: overdue.length, s: gbp(overdue.reduce((a, x) => a + x.v, 0)) + ' owed', c: overdue.length ? 'r' : 'g' }])}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px;margin-top:14px">
        ${card('Tasks & follow-ups', T.length, `
          <div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 8px"><input id="md_t" placeholder="Add a task…" style="flex:2;min-width:160px"><input id="md_c" placeholder="Customer (optional)" style="flex:1;min-width:120px"><input id="md_d" type="date" value="${t}" style="width:auto"><select id="md_w" style="width:auto">${staff.map((s) => `<option value="${esc(s.email || '')}" ${(s.email || '').toLowerCase() === email ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select><button class="mini pri2" id="md_add">Add</button></div><div id="md_msg" class="small"></div>
          ${T.length ? T.slice(0, 25).map((x) => row(`<div style="display:flex;gap:8px;align-items:flex-start" data-trow="${x.id}"><input type="checkbox" data-done="${x.id}" title="Tick off as done" style="width:18px;height:18px;margin-top:2px;flex:none;cursor:pointer"><span style="flex:1">${taskLink(x) ? `<a href="${taskLink(x)}"><b>${esc(x.title || '')}</b></a>` : `<b>${esc(x.title || '')}</b>`}${x.customer ? ' – ' + cust(x.customer) : ''}${x.notes ? `<div class="small muted">${esc(String(x.notes).slice(0, 120))}</div>` : ''}</span></div>`, when(x.due_date) + (taskLink(x) ? ` <a class="small" href="${taskLink(x)}">View ›</a>` : '') + (SCOPE === 'all' ? '<div>' + who(x.assigned_to) + '</div>' : ''))).join('') + (T.length > 25 ? none('+ ' + (T.length - 25) + ' more in the CRM') : '') : none('Nothing on your list. Add one above, or log a call on a customer and set a follow-up.')}${DONE.length ? `<details style="margin-top:8px"><summary class="small" style="cursor:pointer;font-weight:700;color:#164698">Ticked off in the last 7 days (${DONE.length})</summary>${DONE.slice(0, 20).map((x) => `<div class="small" style="display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid #EEF0F4"><span style="color:#15803D">✓</span><span style="flex:1">${taskLink(x) ? `<a href="${taskLink(x)}">${esc(x.title || '')}</a>` : esc(x.title || '')}${x.customer ? ' – ' + esc(x.customer) : ''}</span><button class="mini" data-reopen="${x.id}">Put back</button></div>`).join('')}</details>` : ''}`, go('#/p-crm', 'CRM'))}
        ${trade ? card('Quotes waiting on the customer', Q.length, Q.length ? Q.slice(0, 15).map((q) => { const age = q.sent_at ? -days(q.sent_at) : null, exp = q.valid_until && q.valid_until <= plus(7); return row(`<a href="#/p-quotes?q=${q.id}"><b>${esc(q.ref || 'Quote')}</b>${q.version > 1 ? ' v' + q.version : ''}</a> ${cust(q.customer)} <span class="small muted">${esc(q.division || '')}</span>`, `${age != null ? `<span class="small ${age >= 7 ? 'pill a' : ''}">sent ${age === 0 ? 'today' : age + 'd ago'}</span>` : ''}${q.viewed_at ? ' <span class="pill g" title="The customer opened it">seen</span>' : ''}${exp ? ` <span class="pill r">expires ${fd(q.valid_until)}</span>` : ''}`); }).join('') : none('No quotes out waiting for an answer.'), go('#/p-quotes', 'Quotes')) : ''}
        ${trade || has('parking') ? card('Deals – next step', P.length, P.length ? P.slice(0, 15).map((d) => row(`<b>${esc(d.customer || d.ref || 'Deal')}</b> <span class="pill b">${esc(d.stage)}</span><div class="small">${esc(d.next_action || 'No next step set – add one')}</div>`, when(d.next_action_date) + (SCOPE === 'all' ? '<div>' + who(d.owner) + '</div>' : ''))).join('') : none('No deals with a step due this week.'), go('#/p-pipeline?div=hire', 'Pipeline')) : ''}
        ${has('hire') ? card('Hire', hireN, `
          ${insBad.map((x) => row(`<b style="color:${x.s.st === 'nodate' || x.s.st === 'expiring' ? '#B45309' : '#B91C1C'}">🛡 ${x.s.st === 'missing' ? 'No motor insurance' : x.s.st === 'expired' ? 'Motor insurance expired' : x.s.st === 'expiring' ? 'Motor insurance expires ' + X.insurance.fd(x.s.expires) : 'Motor insurance – no expiry date'}</b> – ${cust(x.c)}`, `<a class="small" href="#/p-crm?c=${encodeURIComponent(ckey(x.c))}">Sort it ›</a>`)).join('')}
          ${ciSend.map((c) => row(`<b>${esc(c.unit)}</b> 3-monthly inspection due – send ${cust(c.customer)} the link`, `${when(c.due_date)} <a class="small" href="#/p-agreements?a=${c.agreement_id}">Send ›</a>`)).join('')}
          ${ciLate.map((c) => row(`<b>${esc(c.unit)}</b> 3-monthly inspection <b style="color:#B91C1C">not returned</b> by ${cust(c.customer)} – chase them`, `${when(c.due_date)} <a class="small" href="#/p-agreements?a=${c.agreement_id}">Open ›</a>`)).join('')}
          ${ciRev.map((c) => row(`<b>${esc(c.unit)}</b> 3-monthly inspection returned by ${cust(c.customer)} – review it`, `<a class="small" href="#/p-agreements?a=${c.agreement_id}">Review ›</a>`)).join('')}
          ${back.map((a) => row(`<b>${esc(a.unit)}</b> is back – do the off-hire check`, `<a class="mini pri2" style="text-decoration:none" href="#/p-hirecheck?new=off&u=${a.id}">Off-hire check</a>`)).join('')}
          ${draftChk.map((h) => row(`${h.kind === 'On hire' ? 'Delivery' : 'Off-hire'} check <b>${esc(h.ref || '')}</b> ${esc(h.unit || '')} not finished`, `<a class="small" href="#/p-hirecheck?id=${h.id}">Finish ›</a>`)).join('')}
          ${goOut.map((b) => row(`<b>${esc(b.unit || 'Unit to pick')}</b> going out to ${cust(b.customer)}`, when(b.start_date))).join('')}
          ${cons.map((c) => row(`${(() => { const a = assets.find((x) => String(x.unit).replace(/\s/g, '').toUpperCase() === String(c.unit).replace(/\s/g, '').toUpperCase()); return a ? `<a href="#/p-asset?u=${a.id}"><b>${esc(c.unit)}</b></a>` : `<b>${esc(c.unit)}</b>`; })()} hire with ${cust(c.customer)} ends – renew or plan the return`, when(c.end_date))).join('')}
          ${toInv.map((h) => row(`Off-hire charges on <b>${esc(h.ref || '')}</b> ${esc(h.unit || '')} (${esc(h.customer || '')}) to go on the next invoice`, go('#/p-hirechecks', 'Charges'))).join('')}
          ${hireN ? '' : none('Nothing waiting on hire.')}`, go('#/p-hirechecks', 'Delivery & returns')) : ''}
        ${trade ? card('Fleet & workshop', fleetN, `
          ${wos.slice(0, 12).map((w) => row(`<a href="#/p-workshop?wo=${w.id}"><b>${esc(w.ref || 'Job')}</b></a> ${esc(w.unit || '')} – ${esc(w.title || '')}${w.vor ? ' <span class="pill r">VOR</span>' : ''}`, when(w.due_date))).join('')}
          ${comp.slice(0, 12).map((c) => { const a = unit(c.asset_id); return row(`<b>${esc(a.unit || 'Unit')}</b> – ${esc(c.kind || 'compliance')} due`, when(c.next_due)); }).join('')}
          ${jobs.slice(0, 8).map((j) => row(`Inspection <b>${esc(j.ref || j.reg || j.stock_ref || '')}</b> submitted – review it`, `<a class="small" href="#/p-stock">Review ›</a>`)).join('')}
          ${fleetN ? '' : none('Nothing due in the workshop or compliance in the next 30 days.')}`, go('#/p-workshop', 'Workshop')) : ''}
        ${has('parking') ? card('Parking', parkN, `
          ${pags.map((p) => row(`Agreement <b>${esc(p.ref || '')}</b> ${cust(p.customer)} sent ${fd(p.sent_at)} – not signed yet`, `<a class="small" href="#/p-parkag?id=${p.id}">Open ›</a>`)).join('')}
          ${ych.map((y) => row(`Yard check (${esc(y.kind || '')}) submitted – review it`, `<a class="small" href="#/p-yard">Review ›</a>`)).join('')}
          ${ytasks.map((y) => row(`<b>${esc(y.name)}</b>`, when(y.next_due))).join('')}
          ${parkN ? '' : none('Nothing waiting on parking.')}`, go('#/p-parkov', 'Parking')) : ''}
        ${card('My details & signature', 0, `<div class="hint">Shown as “Your contact” on agreements you build, and used to sign them for Compton Tankers.</div><div id="md_sig" style="margin-top:6px"></div>`, '')}
        ${card('Overdue invoices', overdue.length, overdue.length ? overdue.slice(0, 15).map((x) => row(`<b>${esc(x.no)}</b> ${cust(x.c)}`, `${gbp(x.v)} ${when(x.d)}`)).join('') + '<div class="hint" style="margin-top:6px">From the last Xero check and portal invoices.</div>' : none('Nothing overdue on record.'), '')}
      </div>`;

    const re = () => X.routes['p-mydash'](el);
    (async () => { const box = $('md_sig'); if (!box) return; const S = X.mySig ? await X.mySig() : {};
      const show = () => { box.innerHTML = `${S.signature ? `<img src="${S.signature}" alt="Your signature" style="max-height:60px;max-width:260px;display:block;border-bottom:1px solid #CBD5E1;padding-bottom:4px">` : '<div class="small muted">No signature saved yet.</div>'}
        <div class="small" style="margin-top:4px">${esc(S.name || '')}${S.position ? ' · ' + esc(S.position) : ''}<br>${S.mobile ? esc(S.mobile) : '<span class="muted">no mobile</span>'} · ${S.contact_email ? esc(S.contact_email) : '<span class="muted">no contact email</span>'}</div><button class="mini" id="md_sigch" style="margin-top:6px">${S.signature ? 'Change' : 'Draw my signature'}</button>`;
        $('md_sigch').onclick = edit; };
      const edit = () => { box.innerHTML = `<label>Your position<input id="md_pos" value="${esc(S.position || '')}" placeholder="e.g. Head of Industrial and Waste"></label><label>Mobile<input id="md_mob" value="${esc(S.mobile || '')}"></label><label>Contact email<input id="md_em" type="email" value="${esc(S.contact_email || '')}"></label><div class="small muted" style="margin-top:4px">Draw a new signature below only if you want to change it.</div><div id="md_pad" style="margin-top:6px"></div><div style="display:flex;gap:6px;margin-top:6px"><button class="mini pri2" id="md_sigsave">Save</button><button class="mini" id="md_sigx">Cancel</button><span id="md_sigm" class="small"></span></div>`;
        const pad = X.sigPad ? X.sigPad($('md_pad')) : null; $('md_sigx').onclick = show;
        $('md_sigsave').onclick = async () => { const pos = $('md_pos').value.trim(), sg = pad && pad.get(); 
          try { const mob = $('md_mob').value.trim(), em = $('md_em').value.trim(); await api('rpc/set_my_signature', { method: 'POST', body: JSON.stringify({ p_signature: sg || null, p_position: pos || null }) }); await api('rpc/set_my_details', { method: 'POST', body: JSON.stringify({ p_mobile: mob || null, p_email: em || null }) }); if (sg) S.signature = sg; if (pos) S.position = pos; if (mob) S.mobile = mob; if (em) S.contact_email = em; show(); } catch (e) { $('md_sigm').textContent = 'Could not save: ' + e.message; } }; };
      show(); })();
    if ($('md_mine')) { $('md_mine').onclick = () => { SCOPE = 'mine'; re(); }; $('md_all').onclick = () => { SCOPE = 'all'; re(); }; }
    $('md_add').onclick = async () => {
      const tt = $('md_t').value.trim(); if (!tt) { $('md_msg').textContent = 'Say what needs doing.'; return; }
      try { await api('crm_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ title: tt, customer: $('md_c').value.trim() || null, due_date: $('md_d').value || null, assigned_to: $('md_w').value || email || null, created_by: email || null, status: 'Open' }) }); re(); }
      catch (e) { $('md_msg').textContent = 'Could not add: ' + e.message; }
    };
    $('md_t').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('md_add').click(); });
    if (X.signedBanner) X.signedBanner(document.getElementById('md_signed'));
    el.querySelectorAll('[data-reopen]').forEach((b) => (b.onclick = async () => { try { await api('crm_tasks?id=eq.' + b.dataset.reopen, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Open', done_at: null, done_by: null }) }); re(); } catch (e) { alert(e.message); } }));
    el.querySelectorAll('[data-done]').forEach((b) => (b.onchange = async () => {
      b.disabled = true;
      try { await api('crm_tasks?id=eq.' + b.dataset.done, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Done', done_at: new Date().toISOString(), done_by: email || null }) });
        const rw = b.closest('[data-trow]'), sp = rw && rw.querySelector('span'); if (sp) sp.style.cssText += ';text-decoration:line-through;opacity:.6';
        const u = document.createElement('button'); u.className = 'mini'; u.textContent = 'Undo'; u.style.marginLeft = '6px'; if (rw) rw.appendChild(u);
        const tm = setTimeout(re, 8000);
        u.onclick = async () => { clearTimeout(tm); try { await api('crm_tasks?id=eq.' + b.dataset.done, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'Open', done_at: null, done_by: null }) }); } catch (e) {} re(); }; }
      catch (e) { b.disabled = false; alert('Could not tick off: ' + e.message); }
    }));
  };
})();
