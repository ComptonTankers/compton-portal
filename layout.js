/* NEW MENU LAYOUT pages: Fleet overview, Hire overview, and Workshop & maintenance (one page, four tabs over the existing pages).
   The new menu itself is in index.html (#nav_new) – switch back any time with "Back to the old menu" at the bottom of it. */
(function () {
  const X = window.CT; if (!X || !X.routes) return;
  const { api, esc } = X;
  const today = () => new Date().toISOString().slice(0, 10);
  const plus = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB') : '');
  const safe = (p) => p.catch(() => []);
  const row = (l, r) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid #EEF0F3">${l}<span class="small" style="white-space:nowrap">${r || ''}</span></div>`;
  const card = (t, n, inner, link) => `<div class="card"><h3 style="display:flex;justify-content:space-between;align-items:center">${t}${n != null ? ` <span class="small muted">${n}</span>` : ''}</h3>${inner}${link ? `<div style="margin-top:8px"><a class="small" href="${link[0]}">${link[1]} ›</a></div>` : ''}</div>`;
  const none = (t) => `<div class="small muted">${t}</div>`;
  const FR = () => X.fleetReg;
  const loadFR = async () => { if (FR() && !FR().units().length) { try { await FR().load(); } catch (e) {} } return FR(); };

  // ---------- Fleet › Overview ----------
  X.routes['p-fleetov'] = async function (el) {
    el.innerHTML = X.head('Fleet', 'Overview') + '<div class="empty">Loading…</div>';
    const fr = await loadFR(), U = fr ? fr.units() : [], t = today();
    const [wos, defs, comp, ords, jobs] = await Promise.all([
      safe(api('works_orders?select=id,ref,unit,title,status,priority,due_date,vor&status=not.in.(Completed,Closed,Cancelled,Complete)&order=due_date.asc.nullslast')),
      safe(api('defect_reports?select=id,unit,customer,description,status,created_at&status=neq.Closed&order=created_at.desc')),
      safe(api('asset_compliance?select=id,asset_id,kind,next_due&active=eq.true&next_due=lte.' + plus(30) + '&order=next_due.asc')),
      safe(api('asset_orders?select=id,description,qty,delivery_date,status,destination,supplier&status=neq.Delivered&order=delivery_date.asc.nullslast')),
      safe(api('jobs?select=id,ref,reg,stock_ref,status,submitted_at&status=eq.submitted&order=submitted_at.asc'))]);
    const st = (u) => (fr ? fr.status(u) : u.status), hire = U.filter((u) => !fr || fr.forHire(u));
    const onHire = hire.filter((u) => st(u) === 'On hire'), avail = hire.filter((u) => st(u) === 'Available'), shop = U.filter((u) => /workshop|vor|repair/i.test(st(u) || ''));
    const vorU = [...new Set(wos.filter((w) => w.vor).map((w) => w.unit).filter(Boolean))]; shop.push(...vorU.filter((n) => !shop.some((u) => u.unit === n)).map((n) => ({ unit: n })));
    const notReady = hire.filter((u) => !u.photo_url || !(u.spec_sections && u.spec_sections.length) || !(u.long_description || u.description));
    const unitOf = (id) => (U.find((u) => u.id === id) || {}).unit || '';
    el.innerHTML = X.head('Fleet', 'Every unit we own or have on order – the kit itself. Hire and Sales use it; this is where it is set up, inspected, maintained and kept legal.') +
      X.tiles([{ l: 'Hire fleet', v: hire.length, s: onHire.length + ' on hire · ' + (hire.length ? Math.round(onHire.length / hire.length * 100) : 0) + '% utilisation', c: 'g' },
        { l: 'Available', v: avail.length, s: notReady.length + ' not ready to quote', c: avail.length ? 'o' : '' },
        { l: 'Workshop / VOR', v: shop.length, s: wos.length + ' open works orders', c: shop.length ? 'r' : '' },
        { l: 'Defects reported', v: defs.length, s: defs.filter((d) => d.status === 'New').length + ' new', c: defs.length ? 'r' : '' },
        { l: 'Compliance due', v: comp.length, s: comp.filter((c) => c.next_due < t).length + ' overdue · next 30 days', c: comp.length ? 'a' : '' },
        { l: 'Kit on order', v: ords.reduce((n, o) => n + (+o.qty || 1), 0), s: ords[0] && ords[0].delivery_date ? 'next due ' + fd(ords[0].delivery_date) : 'expected', c: '' }]) +
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px">
        ${card('Defects reported', defs.length, defs.length ? defs.slice(0, 8).map((d) => row(`<span><b>${esc(d.unit || '')}</b> ${esc(d.customer || '')}<div class="small muted">${esc(String(d.description || '').slice(0, 90))}</div></span>`, `<span style="color:${d.status === 'New' ? '#B91C1C' : '#B45309'};font-weight:600">${esc(d.status)}</span>`)).join('') : none('No open defects.'), ['#/p-wm?tab=defects', 'All defects'])}
        ${card('Workshop – open works orders', wos.length, wos.length ? wos.slice(0, 8).map((w) => row(`<span><b>${esc(w.unit || '')}</b> ${esc(w.title || '')}${w.vor ? ' <b style="color:#B91C1C">VOR</b>' : ''}</span>`, (w.due_date ? fd(w.due_date) : '') + ' ' + esc(w.status || ''))).join('') : none('No open works orders.'), ['#/p-wm?tab=works', 'Works orders'])}
        ${card('Compliance due in 30 days', comp.length, comp.length ? comp.slice(0, 8).map((c) => row(`<span><b>${esc(unitOf(c.asset_id))}</b> ${esc(c.kind || '')}</span>`, `<span style="color:${c.next_due < t ? '#B91C1C' : '#B45309'};font-weight:600">${fd(c.next_due)}</span>`)).join('') : none('Nothing due in the next 30 days.'), ['#/p-wm?tab=compliance', 'Compliance calendar'])}
        ${card('Kit on order – expected', ords.length, ords.length ? ords.slice(0, 8).map((o) => row(`<span><b>${esc(o.description || '')}</b>${(+o.qty || 1) > 1 ? ' ×' + o.qty : ''}<div class="small muted">${esc(o.supplier || '')}${o.destination ? ' · for ' + esc(o.destination) : ''}</div></span>`, o.delivery_date ? (o.delivery_date < t ? '<b style="color:#B91C1C">due ' + fd(o.delivery_date) + ' – overdue</b>' : 'due ' + fd(o.delivery_date)) : 'no date')).join('') : none('Nothing on order.'), ['#/p-orders', 'Kit on order'])}
        ${card('Not ready to quote', notReady.length, notReady.length ? notReady.slice(0, 10).map((u) => row(`<b>${esc(u.unit)}</b>`, [!u.photo_url && 'photo', !(u.spec_sections && u.spec_sections.length) && 'spec', !(u.long_description || u.description) && 'description'].filter(Boolean).join(' · ') + ' missing')).join('') : none('Every hire unit has a photo, spec and description.'), ['#/p-register', 'Fleet register'])}
        ${card('Inspections waiting for review', jobs.length, jobs.length ? jobs.slice(0, 8).map((j) => row(`<b>${esc(j.ref || j.reg || j.stock_ref || '')}</b>`, fd(j.submitted_at))).join('') : none('None waiting.'), ['#/p-stock', 'Inspections'])}
      </div>`;
  };

  // ---------- Hire › Overview ----------
  X.routes['p-hireov'] = async function (el) {
    el.innerHTML = X.head('Hire', 'Overview') + '<div class="empty">Loading…</div>';
    const fr = await loadFR(), U = fr ? fr.units().filter((u) => fr.forHire(u)) : [], t = today();
    const [quotes, ags, cons, bks] = await Promise.all([
      safe(api('quotes?select=id,ref,version,customer,status,sent_at,valid_until,division&division=eq.hire&status=eq.Sent&signed_at=is.null&order=sent_at.asc')),
      safe(api('hire_agreements?select=id,ref,customer,status,sent_at,start_date&status=in.(Draft,Sent,Signed)&order=start_date.asc')),
      safe(api('contracts?select=id,unit,customer,end_date,rolling&active=eq.true&rolling=eq.false&end_date=gte.' + t + '&end_date=lte.' + plus(30) + '&order=end_date.asc')),
      safe(api('hire_bookings?select=*&status=eq.Booked&start_date=lte.' + plus(30) + '&order=start_date.asc'))]);
    const st = (u) => (fr ? fr.status(u) : u.status), onHire = U.filter((u) => st(u) === 'On hire'), avail = U.filter((u) => st(u) === 'Available');
    el.innerHTML = X.head('Hire', 'Customers, contracts and what the hire fleet is doing.') +
      X.tiles([{ l: 'On hire', v: onHire.length, s: (U.length ? Math.round(onHire.length / U.length * 100) : 0) + '% of ' + U.length + ' hire units', c: 'g' },
        { l: 'Available now', v: avail.length, s: 'see Hire fleet', c: avail.length ? 'o' : '' },
        { l: 'Coming back in 30 days', v: cons.length, s: 'fixed terms ending', c: cons.length ? 'a' : '' },
        { l: 'Going out in 30 days', v: bks.length, s: 'booked', c: '' },
        { l: 'Quotes waiting', v: quotes.length, s: 'sent, not accepted', c: '' },
        { l: 'Agreements to sign / start', v: ags.length, s: ags.filter((a) => a.status === 'Sent').length + ' awaiting signature', c: ags.length ? 'o' : '' }]) +
      `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px">
        ${card('Agreements in progress', ags.length, ags.length ? ags.map((a) => row(`<a href="#/p-agreements?a=${a.id}"><b>${esc(a.ref)}</b></a> ${esc(a.customer || '')}`, esc(a.status) + (a.start_date ? ' · starts ' + fd(a.start_date) : ''))).join('') : none('None.'), ['#/p-agreements', 'Agreements'])}
        ${card('Going out in 30 days', bks.length, bks.length ? bks.map((b) => row(`<b>${esc(b.unit || '')}</b> ${esc(b.customer || '')}`, fd(b.start_date))).join('') : none('Nothing booked to go out.'), ['#/p-hirechecks', 'Deliveries & returns'])}
        ${card('Coming back in 30 days', cons.length, cons.length ? cons.map((c) => row(`<b>${esc(c.unit || '')}</b> ${esc(c.customer || '')}`, fd(c.end_date))).join('') : none('No fixed terms ending.'), ['#/p-availability', 'Hire fleet'])}
        ${card('Quotes waiting on the customer', quotes.length, quotes.length ? quotes.slice(0, 10).map((q) => row(`<a href="#/p-quotes?q=${q.id}"><b>${esc(q.ref || 'Quote')}</b></a> ${esc(q.customer || '')}`, q.sent_at ? 'sent ' + fd(q.sent_at) : '')).join('') : none('None waiting.'), ['#/p-quotes?div=hire', 'Quotes'])}
      </div>`;
  };

  // ---------- Fleet › Workshop & maintenance: four tabs over the existing pages ----------
  const WT = [['works', 'Works orders', 'p-workshop', 'Repairs and jobs on our kit'], ['defects', 'Defects reported', 'p-mguides', 'Sent in by customers from a unit’s maintenance guide'], ['compliance', 'Compliance calendar', 'p-compliance', 'MOT, ADR, tank tests – by date'], ['guides', 'Maintenance guides', 'p-mguides', 'What customers must do – daily checks and servicing']];
  X.routes['p-wm'] = async function (el) {
    const prm = new URLSearchParams(location.hash.split('?')[1] || ''), tab = WT.find((x) => x[0] === prm.get('tab')) || WT[0];
    el.innerHTML = `<div class="card" style="padding:10px 14px;margin-bottom:12px"><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><b style="font-size:18px;color:#082956">Workshop &amp; maintenance</b><span class="small muted">${esc(tab[3])}</span></div>
      <div role="tablist" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:8px;border-bottom:2px solid #E6E9EE">${WT.map((x) => `<a role="tab" aria-selected="${x === tab}" href="#/p-wm?tab=${x[0]}" style="text-decoration:none;padding:8px 14px;margin-bottom:-2px;font-weight:600;font-size:14px;color:${x === tab ? '#082956' : '#5B6472'};border-bottom:3px solid ${x === tab ? '#E3641D' : 'transparent'}">${x[1]}<span data-wmc="${x[0]}"></span></a>`).join('')}</div></div><div id="wm_body"></div>`;
    api('defect_reports?select=id&status=eq.New').then((r) => { const b = el.querySelector('[data-wmc="defects"]'); if (b && r.length) b.innerHTML = ` <span style="background:#B91C1C;color:#fff;border-radius:10px;padding:1px 7px;font-size:12px">${r.length}</span>`; }).catch(() => {});
    const body = el.querySelector('#wm_body'), fn = X.routes[tab[2]];
    if (!fn) { body.innerHTML = '<div class="card"><div class="hint">That page is not loaded.</div></div>'; return; }
    await fn(body);
  };
})();
