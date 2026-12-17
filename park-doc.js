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
    'Changing the number of spaces. The parties may agree in writing (an email is enough) to add or remove spaces. The new number of spaces and weekly charge apply from the date agreed, and everything else in this agreement stays the same. Spaces can only be given up by giving the notice shown in this agreement, and not before the end of the minimum term unless the Licensor agrees.',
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
    
    .ft{margin-top:6px;border-top:1px solid #E6E9EE;padding-top:6px;color:#82868C;font-size:7.5pt;text-align:center}`;
  const SCREEN = '@media screen{body{max-width:820px;margin:20px auto;padding:20px;background:#fff}}';
  const head = (base) => `<div class="ph"><span style="display:flex;align-items:center;gap:14px"><img src="${base}assets/compton-logo.png" alt="Compton Tankers"></span><span class="r"><b style="color:#082956">Compton Tankers</b><br>01525 371 707 · info@comptontankers.com</span></div>`;
  const FROM = (who) => `<div class="box"><h4>Licensor</h4><dl class="kv"><dt>Company</dt><dd><b>Compton Tankers</b></dd><dt>Address</dt><dd>${W.CT.addrLines ? W.CT.addrLines(W.CT.CO_ADDR) : 'Compton’s Yard<br>Grovebury Road<br>Leighton Buzzard<br>Bedfordshire<br>LU7 4TS'}</dd><dt>Contact</dt><dd>${esc(who || 'Compton Tankers')} · 01525 371 707<br>info@comptontankers.com</dd></dl></div>`;
  const FOOT = (what) => W.CT.docFoot ? W.CT.docFoot('parking', { what }) : '<div class="ft">Compton Tankers · Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS · 01525 371 707 · www.comptontankers.com</div>';
  // the company standard document template (same as the quotes, hire and parking agreements and invoices)
  W.CT.docStd = { CSS, SCREEN, head, FOOT };
  const printJs = (o) => (o.print ? '<script>window.onload=function(){setTimeout(function(){window.print()},600)}<\/script>' : '');
  const weekly = (a) => (+a.spaces || 0) * (+a.weekly_rate || 0);

  // ---------- site safety points (yard map + induction) ----------
  W.CT.PARK_SAFE = { fire: ['Fire extinguisher', '#DC2626'], firepoint: ['Fire point', '#DC2626'], assembly: ['Fire assembly point', '#16A34A'], firstaid: ['First aid kit', '#16A34A'], alarm: ['Fire alarm call point', '#DC2626'], spill: ['Spill kit', '#CA8A04'], aed: ['Defibrillator', '#16A34A'], office: ['Site reception / office', '#164698'] };
  const glyph = (k) => ({ firepoint: 'M0.02 -0.52 C0.3 -0.2 0.42 0 0.34 0.22 A0.36 0.36 0 0 1 -0.34 0.22 C-0.4 0.02 -0.26 -0.12 -0.14 -0.22 C-0.1 -0.04 0 0.02 0.04 0.02 C0.12 -0.14 0.08 -0.34 0.02 -0.52z', fire: 'M-0.18 -0.5 h0.36 v0.12 h-0.36z M-0.26 -0.36 q0.26 -0.08 0.52 0 v0.82 q-0.26 0.08 -0.52 0z', firstaid: 'M-0.14 -0.5 h0.28 v0.36 h0.36 v0.28 h-0.36 v0.36 h-0.28 v-0.36 h-0.36 v-0.28 h0.36z', aed: 'M0 0.45 L-0.45 0 A0.24 0.24 0 0 1 0 -0.3 A0.24 0.24 0 0 1 0.45 0z', alarm: 'M-0.08 -0.5 h0.16 v0.62 h-0.16z M-0.08 0.26 h0.16 v0.16 h-0.16z', spill: 'M0 -0.5 Q0.42 0.05 0.3 0.25 A0.32 0.32 0 0 1 -0.3 0.25 Q-0.42 0.05 0 -0.5z', office: 'M-0.4 -0.1 L0 -0.48 L0.4 -0.1 V0.42 H-0.4z' }[k]);
  // a marker centred at (o.x, o.y) in map metres, r = radius in metres
  W.CT.parkSafeSvg = function (o, r, on) {
    const S = W.CT.PARK_SAFE[o.kind] || ['Safety point', '#DC2626'], c = S[1], x = +o.x || 0, y = +o.y || 0, g = glyph(o.kind);
    const inner = o.kind === 'assembly'
      ? `<g transform="translate(${x} ${y}) scale(${r})"><circle r="0.13" cy="-0.28" fill="#fff"/><path d="M-0.12 -0.12 h0.24 v0.3 h-0.24z" fill="#fff"/><path d="M-0.55 0.42 h1.1" stroke="#fff" stroke-width="0.09"/><path d="M-0.5 -0.05 l-0.12 0.12 l0.12 0.12 M0.5 -0.05 l0.12 0.12 l-0.12 0.12" stroke="#fff" stroke-width="0.08" fill="none"/></g>`
      : `<g transform="translate(${x} ${y}) scale(${r})"><path d="${g || ''}" fill="#fff"/></g>`;
    return `<circle cx="${x}" cy="${y}" r="${r * 1.12}" fill="#fff" opacity=".95"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${on ? '#F15C16' : '#fff'}" stroke-width="${r * (on ? 0.28 : 0.14)}"/>${inner}`;
  };
  W.CT.parkSafeIcon = (k, px) => `<svg width="${px}" height="${px}" viewBox="-1.2 -1.2 2.4 2.4" style="vertical-align:-3px">${W.CT.parkSafeSvg({ kind: k, x: 0, y: 0 }, 1)}</svg>`;
  // the whole site map for the induction: photo, boundary, buildings and areas, gate, safety points numbered with a key
  W.CT.parkSiteSvg = function (plan, base, opt) {
    opt = opt || {}; const P = plan || {}, w = +P.width_m || 140, h = +P.height_m || 90, bg = P.bg, F = P.features || [], SP = (P.safety || []).filter((o) => !opt.only || o.kind === opt.only);
    const B = P.boundary || [], pad = 2, all = B.length > 2 ? B : [[0, 0], [w, h]];
    let x0 = Math.min(...all.map((p) => p[0])) - pad, y0 = Math.min(...all.map((p) => p[1])) - pad, x1 = Math.max(...all.map((p) => p[0])) + pad, y1 = Math.max(...all.map((p) => p[1])) + pad;
    SP.forEach((o) => { x0 = Math.min(x0, o.x - 4); y0 = Math.min(y0, o.y - 4); x1 = Math.max(x1, o.x + 4); y1 = Math.max(y1, o.y + 4); });
    if (opt.focus) { const f = SP.find((o) => o.code === opt.focus); if (f) { const half = opt.zoom || 28; x0 = f.x - half; x1 = f.x + half; y0 = f.y - half * 0.7; y1 = f.y + half * 0.7; } }
    const vw = x1 - x0, vh = y1 - y0, r = Math.max(opt.focus ? 1.4 : 2.2, vw / 30), fs = Math.max(opt.focus ? 1.2 : 1.8, vw / 45);
    const FC = { building: ['#164698', '#fff'], nogo: ['rgba(248,113,113,.35)', '#F87171'], road: ['rgba(255,255,255,.12)', '#93B4F0'], area: ['rgba(250,204,21,.18)', '#FACC15'] };
    let s = `<svg viewBox="${x0} ${y0} ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#1F2937;border-radius:10px" role="img" aria-label="Site map">`;
    if (bg && bg.url) s += `<image href="${esc(/^https?:|^data:/.test(bg.url) ? bg.url : (base || '') + bg.url)}" x="${bg.x}" y="${bg.y}" width="${bg.w}" height="${bg.h}" opacity="${bg.opacity ?? 0.8}" preserveAspectRatio="none"/>`;
    if (B.length > 2) s += `<polygon points="${B.map((p) => p.join(',')).join(' ')}" fill="rgba(255,255,255,.05)" stroke="#F15C16" stroke-width="${vw / 250}"/>`;
    F.forEach((f) => { if (!f.pts || f.pts.length < 2) return; const pts = f.pts.map((p) => p.join(',')).join(' '), cx = f.pts.reduce((t, p) => t + p[0], 0) / f.pts.length, cy = f.pts.reduce((t, p) => t + p[1], 0) / f.pts.length;
      if (f.type === 'gate') { s += `<polyline points="${pts}" stroke="#22C55E" stroke-width="${vw / 120}" fill="none" stroke-linecap="round"/><text x="${cx}" y="${cy - fs}" font-size="${fs * 1.1}" fill="#86EFAC" text-anchor="middle" font-weight="700" font-family="Poppins,Arial">${esc(f.label || 'Gate')}</text>`; return; }
      const c = FC[f.type] || FC.area; s += `<polygon points="${pts}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${vw / 400}"/>`;
      if (f.label && f.label !== '?' && f.label !== 'Wall' && f.type !== 'nogo') s += `<text x="${cx}" y="${cy}" font-size="${fs * 0.75}" fill="#fff" text-anchor="middle" dominant-baseline="central" font-family="Poppins,Arial" paint-order="stroke" stroke="rgba(0,0,0,.6)" stroke-width="${fs / 6}">${esc(f.label)}</text>`; });
    SP.forEach((o, i) => { const hi = opt.hi && o.code === opt.hi, rr = hi ? r * 1.5 : r;
      if (hi) s += `<circle cx="${o.x}" cy="${o.y}" r="${rr * 2.2}" fill="none" stroke="#F15C16" stroke-width="${rr / 3}"><animate attributeName="r" values="${rr * 1.6};${rr * 2.6};${rr * 1.6}" dur="1.6s" repeatCount="indefinite"/></circle>`;
      s += `<g opacity="${opt.hi && !hi ? 0.45 : 1}">` + W.CT.parkSafeSvg(o, rr, hi) + `<text x="${o.x + rr * 1.25}" y="${o.y - rr * 0.9}" font-size="${hi ? fs * 1.4 : fs}" font-weight="700" fill="#fff" font-family="Poppins,Arial" paint-order="stroke" stroke="#000" stroke-width="${fs / 5}">${esc(o.code || String(i + 1))}</text></g>`; });
    s += '</svg>';
    const key = opt.nokey || !SP.length ? '' : `<ol style="margin:10px 0 0;padding-left:22px;line-height:1.8">${SP.map((o) => `<li>${W.CT.parkSafeIcon(o.kind, 18)} <b>${o.code ? esc(o.code) + ' ' : ''}${esc((W.CT.PARK_SAFE[o.kind] || ['Safety point'])[0])}</b>${o.label ? ' – ' + esc(o.label) : ''}</li>`).join('')}</ol>`;
    return s + key;
  };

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
      <div class="two"><div class="box"><h4>Licensee</h4><dl class="kv"><dt>Company</dt><dd><b>${esc(a.customer || '')}</b>${a.company_no ? ' (No. ' + esc(a.company_no) + ')' : ''}</dd>${a.customer_address ? `<dt>Address</dt><dd>${W.CT.addrLines ? W.CT.addrLines(a.customer_address) : nl(a.customer_address)}</dd>` : ''}${a.contact_name ? `<dt>Contact</dt><dd>${esc(a.contact_name)}</dd>` : ''}${a.contact_phone ? `<dt>Phone</dt><dd>${esc(a.contact_phone)}</dd>` : ''}${a.contact_email ? `<dt>Email</dt><dd>${esc(a.contact_email)}</dd>` : ''}</dl></div>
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
          <div class="s"><b>For Compton Tankers</b><div class="ln"></div><div class="lb">Signature</div><div class="ln">${esc(o.who || '')}</div><div class="lb">Name and position</div><div class="ln"></div><div class="lb">Date</div></div></div>
        ${a.signed_at ? `<div class="esig">Signed electronically by <b>${esc(a.signed_name)}</b>${a.signed_position ? ' (' + esc(a.signed_position) + ')' : ''} on ${fdt(a.signed_at)} using the Compton Tankers e-signature link for agreement ${esc(a.ref || '')}. By signing, the Licensee agreed to this agreement and its terms.</div>` : ''}</div>
      ${FOOT('agreement')}${printJs(o)}</body></html>`;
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
      <div class="two"><div class="box"><h4>Prepared for</h4><dl class="kv"><dt>Company</dt><dd><b>${esc(q.customer || '')}</b></dd>${q.customer_address ? `<dt>Address</dt><dd>${W.CT.addrLines ? W.CT.addrLines(q.customer_address) : nl(q.customer_address)}</dd>` : ''}${q.contact_name ? `<dt>Contact</dt><dd>${esc([q.contact_name, q.contact_phone].filter(Boolean).join(' · '))}</dd>` : ''}${q.contact_email ? `<dt>Email</dt><dd>${esc(q.contact_email)}</dd>` : ''}</dl></div>
        ${FROM(o.who).replace('<h4>Licensor</h4>', '<h4>From</h4>')}</div>
      <p style="line-height:1.6;margin:0 0 10px">${esc(q.intro || '')}</p>
      <div class="box"><h4>1. Parking</h4><div class="tw"><table class="tb"><tr><th>Site and space type</th><th>Spaces</th><th>£ per space per week</th><th>Minimum term</th><th>£ per week</th></tr>
        ${park.map((l) => `<tr><td><b>${esc(l.desc || '')}</b>${l.notes ? `<div class="m">${nl(l.notes)}</div>` : ''}</td><td>${+l.qty || 0}</td><td>${gbp(l.rate)}</td><td>${l.term ? l.term + ' months' : '–'}</td><td><b>${gbp((+l.qty || 0) * (+l.rate || 0))}</b></td></tr>`).join('')}</table></div>
        ${ex.length ? `<div class="tw"><table class="tb"><tr><th>Extras</th><th>Qty</th><th>Price</th><th>Total</th></tr>${ex.map((l) => `<tr><td>${esc(l.desc || '')}</td><td>${+l.qty || 1}</td><td>${gbp(l.rate)}</td><td><b>${gbp((+l.qty || 1) * (+l.rate || 0))}</b></td></tr>`).join('')}</table></div>` : ''}
        <div class="tots"><div class="t"><span>A month (×52÷12)</span><b>${gbp(wk * 52 / 12)}</b></div>${one ? `<div class="t"><span>Extras (one-off)</span><b>${gbp(one)}</b></div>` : ''}<div class="t main"><span>Parking per week · ex VAT</span><b>${gbp(wk)}</b><i>plus VAT</i></div></div></div>
      ${terms.length ? `<div class="box"><h4>2. Terms</h4><ul>${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      <div class="box"><h4>${terms.length ? 3 : 2}. Next steps</h4><div>To go ahead, reply to this quote by email. We will send you the parking agreement to sign online and a short site induction for each of your drivers.</div></div>
      ${FOOT('quote')}${printJs(o)}</body></html>`;
  };
})();
