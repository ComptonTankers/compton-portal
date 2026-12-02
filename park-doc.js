/* PARKING documents – the parking agreement (licence to park) and the parking quote, in the same style as the hire
   agreement: both logos, rounded boxes with orange-underlined headings, navy tables. Used by the portal (print / PDF)
   and by the tenant's signing page (park/index.html).
   window.CT.parkDoc(a, o)       a = park_agreements row (+ site_name, site_location, terms, people[])
   window.CT.parkQuoteDoc(q, o)  q = quotes row with division 'parking' and lines of type 'parking'
   window.CT.PARK_TERMS          the starting terms, used until you save your own in Parking → Agreement & induction setup */
(function () {
  const W = window; W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const gbp = (n) => (n == null || n === '' || isNaN(+n) ? '–' : '£' + (+n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const fd = (s) => (s ? new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '–');
  const fdt = (s) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
  const nl = (s) => esc(s).replace(/\n/g, '<br>');

  W.CT.PARK_TERMS = [
    'Licence only. This agreement gives the Licensee permission to park the agreed number of vehicles in the agreed type of space at the Site. It is a licence, not a lease or tenancy, and gives no right to occupy any particular part of the Site. The Licensor may allocate or move bays at any time.',
    'Use. Spaces may be used only for parking the Licensee’s road-legal vehicles and trailers. No repairs, servicing, washing, refuelling, de-gassing, loading or unloading of goods, storage of goods or waste, or living or sleeping in vehicles on the Site without the Licensor’s written permission.',
    'Charges. The Licensee pays the weekly charge per space shown in this agreement, plus VAT, for every space for the whole period of the agreement, whether or not the space is used. Invoices are raised as shown under Billing and are payable within the time stated on the invoice. The Licensor may charge interest on late payments under the Late Payment of Commercial Debts (Interest) Act 1998.',
    'Term and notice. The agreement starts on the start date and runs for at least the minimum term. After that it continues until either party gives the notice shown in this agreement in writing. Charges continue to the end of the notice period.',
    'Rate changes. The Licensor may change the charges after the minimum term by giving at least 4 weeks’ written notice.',
    'Site rules and induction. Every driver must complete the Compton Tankers site induction before parking on the Site and must follow the site rules, the speed limit and any instructions from Compton Tankers staff. The Licensee must keep the vehicle registrations and driver contact details held by the Licensor up to date.',
    'Access. Access is through the main gate during the Site’s opening hours, or as agreed with the Licensor. The Licensee must keep any keys, fobs or codes secure and must not give them to anyone else.',
    'Risk and insurance. Vehicles, trailers, loads and property are left on the Site entirely at the Licensee’s own risk. The Licensor is not responsible for loss, theft or damage except where caused by its own negligence. The Licensee must hold motor insurance for every vehicle and public liability insurance, and show proof on request.',
    'Damage, spills and waste. The Licensee is responsible for any damage to the Site, its surfaces, fences, gates or other users’ property caused by the Licensee, its drivers or visitors, and for any spill, leak or contamination from its vehicles, including the cost of clean-up. Nothing may be dumped or left on the Site.',
    'Health and safety. The Licensee must make sure its drivers work safely, wear hi-vis clothing when out of their cab, and report any accident, near miss, spill or damage to Compton Tankers straight away.',
    'Ending the agreement. The Licensor may end this agreement immediately by written notice if the Licensee fails to pay within 14 days of the due date, breaks this agreement or the site rules seriously or repeatedly, or becomes insolvent. When the agreement ends the Licensee must remove all vehicles and property. Anything left more than 7 days after the end may be removed and the cost charged to the Licensee.',
    'Deposit. Any deposit is held against unpaid charges and damage and is returned, less any amounts owed, after the agreement ends and the spaces are cleared.',
    'General. This agreement is the whole agreement between the parties about parking at the Site. It is governed by the law of England and Wales.'
  ].join('\n');

  const CSS = `@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap');@page{size:A4;margin:12mm 14mm 14mm}
    body{font-family:Poppins,Arial,sans-serif;color:#082956;font-size:9pt;margin:0}
    .ph{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #F15C16;padding-bottom:8px;margin-bottom:12px}.ph img{height:46px}.ph .r{color:#82868C;font-size:8.5pt;text-align:right;line-height:1.5}
    .pt{margin:4px 0 12px;display:flex;justify-content:space-between;align-items:flex-end;gap:16px}.eyb{color:#F15C16;font-weight:700;text-transform:uppercase;letter-spacing:1px;font-size:8.5pt}.pt h1{font-size:21pt;margin:2px 0 0;line-height:1.15}
    .facts{display:grid;grid-template-columns:auto auto;gap:2px 14px;text-align:right;white-space:nowrap;margin:0}.facts dt{color:#82868C}.facts dd{margin:0;font-weight:600}
    .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}.box{border:1px solid #E6E9EE;border-radius:8px;padding:10px 14px;margin-bottom:10px;break-inside:avoid;page-break-inside:avoid}
    .box h4{margin:0 0 6px;font-size:11pt;border-bottom:2px solid #F15C16;display:inline-block;padding-bottom:2px}
    dl.kv{display:grid;grid-template-columns:118px 1fr;gap:3px 10px;margin:4px 0 0}dl.kv dt{color:#82868C}dl.kv dd{margin:0}
    table{width:100%;border-collapse:collapse}tr{page-break-inside:avoid}.tw{border:1px solid #D5DBE5;border-radius:8px;overflow:hidden;margin:6px 0 4px}
    .tb th{background:#082956;color:#fff;font-weight:600;font-size:8.5pt;padding:8px 6px;text-align:center}.tb th:first-child{text-align:left}
    .tb td{border-top:1px solid #D5DBE5;padding:8px 6px;text-align:center;vertical-align:top}.tb td:first-child{text-align:left}.tb td+td{border-left:1px solid #D5DBE5}.m{color:#82868C;font-size:7.5pt}
    .tots{display:flex;gap:10px;justify-content:flex-end;margin-top:10px}.tots .t{border:1px solid #D5DBE5;border-radius:8px;padding:6px 14px;text-align:right}.tots span{display:block;font-size:7.5pt;color:#82868C;text-transform:uppercase;letter-spacing:.5px}.tots b{font-size:11pt}
    .tots .main{background:#082956;color:#fff;border-color:#082956}.tots .main span{color:#FDBA8C}.tots .main b{font-size:15pt}.tots .main i{display:block;font-style:normal;font-size:7.5pt;color:#CBD5E1}
    ol.terms{margin:4px 0 0;padding-left:18px}ol.terms li{margin:4px 0;line-height:1.5;font-size:8.3pt}ul{margin:4px 0 0;padding-left:18px}li{margin:3px 0;line-height:1.5}
    .sig{display:grid;grid-template-columns:1fr 1fr;gap:12px}.sig .s{border:1px solid #E6E9EE;border-radius:8px;padding:10px 12px}.sig .ln{border-bottom:1px solid #94A3B8;min-height:30px;margin:4px 0 8px;font-size:9pt;display:flex;align-items:flex-end}.sig .lb{font-size:7.5pt;color:#82868C}
    .esig{background:#EEF6EE;border:1px solid #BBDDBB;border-radius:8px;padding:8px 12px;font-size:8pt;margin-top:8px}
    .cta{background:#F15C16;color:#fff;border-radius:8px;padding:9px 14px;display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px;font-weight:600}.cta span{font-weight:400;font-size:8.5pt}
    .ft{margin-top:14px;border-top:1px solid #E6E9EE;padding-top:6px;color:#82868C;font-size:7.5pt;text-align:center}`;
  const SCREEN = '@media screen{body{max-width:820px;margin:20px auto;padding:20px;background:#fff}}';
  const head = (base) => `<div class="ph"><span style="display:flex;align-items:center;gap:14px"><img src="${base}assets/compton-logo.png" alt="Compton Tankers"><img src="${base}assets/tanker-rent-logo.png" alt="Tanker Rent UK" style="height:36px;width:auto;padding-left:14px;border-left:1px solid #D5DBE5"></span><span class="r"><b style="color:#082956">Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</span></div>`;
  const FROM = (who) => `<div class="box"><h4>Licensor</h4><dl class="kv"><dt>Company</dt><dd><b>Tanker Rent UK Ltd</b> (No. 04432719), trading as Compton Tankers</dd><dt>Address</dt><dd>Compton’s Yard, Grovebury Road<br>Leighton Buzzard<br>Bedfordshire LU7 4TS</dd><dt>Contact</dt><dd>${esc(who || 'Compton Tankers')} · 01525 371 707<br>info@comptontankers.com</dd></dl></div>`;
  const FOOT = '<div class="ft">Tanker Rent UK Ltd · trading as Compton Tankers · Registered in England No. 04432719 · Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS</div>';
  const printJs = (o) => (o.print ? '<script>window.onload=function(){setTimeout(function(){window.print()},600)}<\/script>' : '');
  const weekly = (a) => (+a.spaces || 0) * (+a.weekly_rate || 0);

  W.CT.parkDoc = function (a, o) {
    o = Object.assign({ base: '', print: true }, o || {});
    const terms = String(a.terms || W.CT.PARK_TERMS).split('\n').map((x) => x.trim()).filter(Boolean);
    const wk = weekly(a), people = (a.people || []).filter((p) => p.name || (p.work_vehicles || []).length);
    const regs = [].concat(...people.map((p) => (p.work_vehicles || []).map((v) => v.reg))).filter(Boolean);
    const term = a.min_term_months ? a.min_term_months + ' month' + (a.min_term_months > 1 ? 's' : '') : 'None';
    return `<!doctype html><html><head><meta charset="utf-8"><title>Parking agreement ${esc(a.ref || '')} – ${esc(a.customer || '')}</title><style>${CSS}${SCREEN}</style></head><body>
      ${head(o.base)}
      <div class="pt"><div><div class="eyb">Parking agreement ${esc(a.ref || '')}</div><h1>${esc(a.customer || '')}</h1></div>
        <dl class="facts"><dt>Site</dt><dd>${esc(a.site_name || '')}</dd><dt>Start date</dt><dd>${fd(a.start_date)}</dd><dt>Minimum term</dt><dd>${esc(term)}</dd></dl></div>
      <div class="two"><div class="box"><h4>Licensee</h4><dl class="kv"><dt>Company</dt><dd><b>${esc(a.customer || '')}</b>${a.company_no ? ' (No. ' + esc(a.company_no) + ')' : ''}</dd>${a.customer_address ? `<dt>Address</dt><dd>${nl(a.customer_address)}</dd>` : ''}${a.contact_name ? `<dt>Contact</dt><dd>${esc(a.contact_name)}</dd>` : ''}${a.contact_phone ? `<dt>Phone</dt><dd>${esc(a.contact_phone)}</dd>` : ''}${a.contact_email ? `<dt>Email</dt><dd>${esc(a.contact_email)}</dd>` : ''}</dl></div>
        ${FROM(o.who)}</div>
      <div class="box"><h4>1. Parking</h4><div class="tw"><table class="tb"><tr><th>Site</th><th>Space type</th><th>Spaces</th><th>£ per space per week</th><th>£ per week</th></tr>
        <tr><td><b>${esc(a.site_name || '')}</b><div class="m">${esc(a.site_location || '')}</div>${a.bays ? `<div class="m">Bays: ${esc(a.bays)}</div>` : ''}</td><td>${esc(a.kind || '')}</td><td>${+a.spaces || 0}</td><td>${gbp(a.weekly_rate)}</td><td><b>${gbp(wk)}</b></td></tr></table></div>
        <div class="tots"><div class="t"><span>A month (×52÷12)</span><b>${gbp(wk * 52 / 12)}</b></div>${a.deposit ? `<div class="t"><span>Deposit</span><b>${gbp(a.deposit)}</b></div>` : ''}<div class="t main"><span>Weekly charge · ex VAT</span><b>${gbp(wk)}</b><i>plus VAT at the standard rate</i></div></div></div>
      <div class="box"><h4>2. Term, notice and billing</h4><dl class="kv"><dt>Start date</dt><dd>${fd(a.start_date)}</dd><dt>Minimum term</dt><dd>${esc(term)}</dd><dt>End date</dt><dd>${a.end_date ? fd(a.end_date) : 'Rolling – continues until notice is given'}</dd><dt>Notice</dt><dd>${a.notice_weeks != null ? a.notice_weeks + ' week' + (a.notice_weeks === 1 ? '' : 's') + ' in writing, by either party' : '–'}</dd><dt>Billing</dt><dd>${esc(a.billing || 'Monthly in advance')}</dd></dl></div>
      ${people.length ? `<div class="box"><h4>3. Drivers and vehicles</h4><div class="m" style="margin-bottom:4px">As registered with Compton Tankers. Every driver completes the site induction before parking. Keep these up to date.</div><ul>${people.map((p) => `<li><b>${esc(p.name || '')}</b>${(p.work_vehicles || []).length ? ' – ' + (p.work_vehicles || []).map((v) => esc(v.reg) + (v.type ? ' (' + esc(v.type) + ')' : '')).join(', ') : ''}</li>`).join('')}</ul>${regs.length ? '' : ''}</div>` : ''}
      <div class="box"><h4>${people.length ? 4 : 3}. Terms</h4><ol class="terms">${terms.map((t) => { const m = /^([^.]{2,40})\.\s+(.*)$/.exec(t); return `<li>${m ? '<b>' + esc(m[1]) + '.</b> ' + esc(m[2]) : esc(t)}</li>`; }).join('')}</ol></div>
      <div class="box"><h4>${people.length ? 5 : 4}. Signatures</h4>
        <div class="sig"><div class="s"><b>For ${esc(a.customer || 'the Licensee')}</b><div class="ln">${a.signature ? `<img src="${a.signature}" alt="Signature" style="max-height:60px;max-width:100%">` : ''}</div><div class="lb">Signature</div>
          <div class="ln">${esc(a.signed_name || '')}${a.signed_position ? ', ' + esc(a.signed_position) : ''}</div><div class="lb">Name and position</div><div class="ln">${a.signed_at ? new Date(a.signed_at).toLocaleDateString('en-GB') : ''}</div><div class="lb">Date</div></div>
          <div class="s"><b>For Tanker Rent UK Ltd</b><div class="ln"></div><div class="lb">Signature</div><div class="ln">${esc(o.who || '')}</div><div class="lb">Name and position</div><div class="ln"></div><div class="lb">Date</div></div></div>
        ${a.signed_at ? `<div class="esig">Signed electronically by <b>${esc(a.signed_name)}</b>${a.signed_position ? ' (' + esc(a.signed_position) + ')' : ''} on ${fdt(a.signed_at)} using the Compton Tankers e-signature link for agreement ${esc(a.ref || '')}. By signing, the Licensee agreed to this agreement and its terms.</div>` : ''}</div>
      <div class="cta">Questions about this agreement? <span>Call 01525 371 707 · info@comptontankers.com</span></div>
      ${FOOT}${printJs(o)}</body></html>`;
  };

  W.CT.parkQuoteDoc = function (q, o) {
    o = Object.assign({ base: '', print: true, who: '' }, o || {});
    const L = (q.lines || []), park = L.filter((l) => l.type === 'parking'), ex = L.filter((l) => l.type !== 'parking');
    const wk = park.reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0), one = ex.reduce((t, l) => t + (+l.qty || 0) * (+l.rate || 0), 0);
    const terms = String(q.terms || '').split('\n').filter((x) => x.trim());
    return `<!doctype html><html><head><meta charset="utf-8"><title>Parking quote ${esc(q.ref || '')} – ${esc(q.customer || '')}</title><style>${CSS}${SCREEN}</style></head><body>
      ${head(o.base)}
      <div class="pt"><div><div class="eyb">Parking quotation ${esc(q.ref || '')}${q.version > 1 ? ' v' + q.version : ''}</div><h1>${esc(q.customer || '')}</h1></div>
        <dl class="facts"><dt>Quote date</dt><dd>${fd(q.quote_date)}</dd><dt>Valid until</dt><dd>${fd(q.valid_until)}</dd><dt>Prepared by</dt><dd>${esc(o.who || 'Compton Tankers')}</dd></dl></div>
      <div class="two"><div class="box"><h4>Prepared for</h4><dl class="kv"><dt>Company</dt><dd><b>${esc(q.customer || '')}</b></dd>${q.customer_address ? `<dt>Address</dt><dd>${nl(q.customer_address)}</dd>` : ''}${q.contact_name ? `<dt>Contact</dt><dd>${esc([q.contact_name, q.contact_phone].filter(Boolean).join(' · '))}</dd>` : ''}${q.contact_email ? `<dt>Email</dt><dd>${esc(q.contact_email)}</dd>` : ''}</dl></div>
        ${FROM(o.who).replace('<h4>Licensor</h4>', '<h4>From</h4>')}</div>
      <p style="line-height:1.6;margin:0 0 10px">${esc(q.intro || '')}</p>
      <div class="box"><h4>1. Parking</h4><div class="tw"><table class="tb"><tr><th>Site and space type</th><th>Spaces</th><th>£ per space per week</th><th>Minimum term</th><th>£ per week</th></tr>
        ${park.map((l) => `<tr><td><b>${esc(l.desc || '')}</b>${l.notes ? `<div class="m">${nl(l.notes)}</div>` : ''}</td><td>${+l.qty || 0}</td><td>${gbp(l.rate)}</td><td>${l.term ? l.term + ' months' : '–'}</td><td><b>${gbp((+l.qty || 0) * (+l.rate || 0))}</b></td></tr>`).join('')}</table></div>
        ${ex.length ? `<div class="tw"><table class="tb"><tr><th>Extras</th><th>Qty</th><th>Price</th><th>Total</th></tr>${ex.map((l) => `<tr><td>${esc(l.desc || '')}</td><td>${+l.qty || 1}</td><td>${gbp(l.rate)}</td><td><b>${gbp((+l.qty || 1) * (+l.rate || 0))}</b></td></tr>`).join('')}</table></div>` : ''}
        <div class="tots"><div class="t"><span>A month (×52÷12)</span><b>${gbp(wk * 52 / 12)}</b></div>${one ? `<div class="t"><span>Extras (one-off)</span><b>${gbp(one)}</b></div>` : ''}<div class="t main"><span>Parking per week · ex VAT</span><b>${gbp(wk)}</b><i>plus VAT</i></div></div></div>
      ${terms.length ? `<div class="box"><h4>2. Terms</h4><ul>${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      <div class="box"><h4>${terms.length ? 3 : 2}. Next steps</h4><div>To go ahead, reply to this quote by email. We will send you the parking agreement to sign online and a short site induction for each of your drivers.</div></div>
      <div class="cta">Questions about this quote? <span>Call ${esc(o.who || 'us')} on 01525 371 707 · info@comptontankers.com</span></div>
      ${FOOT}${printJs(o)}</body></html>`;
  };
})();
