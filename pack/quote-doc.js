/* QUOTATION in the asset-pack style – landscape 1000 × 750 sheets, Poppins, navy and orange, cards with shadows,
   the cover swoosh, benefit band and contact footer from the sales pack.
   window.CT.quoteDoc(m, base) → full HTML document.  m = { q, t, kind:'sales'|'hire', who, lines, extras, unit, insp, legal } */
(function (W) {
  W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nl = (s) => esc(s).replace(/\n/g, '<br>');
  const gbp = (n) => '£' + Math.round(+n || 0).toLocaleString('en-GB');
  const gbp2 = (n) => '£' + (+n || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const ico = (k, s) => `<div data-ico="${k}" style="width:${s}px;height:${s}px;flex:none"></div>`;
  const UK = '<svg viewBox="0 0 60 40" width="22" height="15"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="7"/></svg>';
  const ZA = '<svg viewBox="0 0 60 40" width="22" height="15"><rect width="60" height="20" fill="#DE3831"/><rect y="20" width="60" height="20" fill="#002395"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#fff" stroke-width="13"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#007A4D" stroke-width="8"/><path d="M0 4L20 20 0 36z" fill="#FFB612"/><path d="M0 8L14 20 0 32z" fill="#000"/></svg>';
  const CONTACT = { phone: '01525 371 707', mail: 'info@comptontankers.com', web: 'www.comptontankers.com' };
  const CSS = `@page{size:1000px 750px;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body{background:#fff}
    body{font-family:'Poppins',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#0B2A66}
    :root{--navy:#164698;--dk:#0B2A66;--or:#E4611D;--grey:#6B7280;--line:#E3E7EE}
    .sheet{width:1000px;height:750px;overflow:hidden;position:relative;break-after:page;background:#fff}.sheet:last-child{break-after:auto}
    .a{position:absolute}.rule{position:absolute;height:2px;background:var(--or);left:20px;width:960px;top:72px}
    .card{position:absolute;background:#fff;border:1px solid var(--line);border-radius:6px;box-shadow:0 2px 6px rgba(22,70,152,.08);padding:14px 18px;overflow:hidden}
    .u{background:var(--or)}.hd{display:flex;align-items:center;gap:10px;margin-bottom:6px}.hd h3{font-size:15px;color:var(--dk);font-weight:700}.ul{width:52px;height:4px;background:var(--or);margin:0 0 6px}
    .kv{display:flex;justify-content:space-between;gap:10px;font-size:10.5px;line-height:1.3;padding:4px 0;border-bottom:1px solid #EEF0F4}.kv:last-child{border:0}.kv span{color:var(--grey);flex:none}.kv b{color:var(--dk);font-weight:600;text-align:right}
    .body{color:var(--grey);line-height:1.6}.band{position:absolute;display:flex;gap:10px}.band .bt{color:var(--dk);font-weight:700;font-size:12px;line-height:1.2}.band .bp{color:var(--grey);font-size:9px;line-height:1.35;margin-top:6px}
    .pic{position:absolute;object-fit:cover;border-radius:10px;box-shadow:0 4px 14px rgba(8,41,86,.22)}
    table.li{width:100%;border-collapse:collapse;font-size:10.5px}.li th{background:#0B2A66;color:#fff;font-weight:600;font-size:9.5px;padding:7px 8px;text-align:right}.li th:first-child{text-align:left;border-radius:5px 0 0 5px}.li th:last-child{border-radius:0 5px 5px 0}
    .li td{padding:7px 8px;border-bottom:1px solid #EEF0F4;vertical-align:top;text-align:right;white-space:nowrap}.li td:first-child{text-align:left;white-space:normal}.li td .d{color:var(--grey);font-size:9.5px;line-height:1.45;margin-top:2px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    .li tr.sub td{color:var(--or);font-weight:700;font-size:9.5px;letter-spacing:.4px;padding-top:10px;border-bottom:0}.tag{display:inline-block;background:#FDE7DB;color:#B8470F;border-radius:4px;font-size:8px;font-weight:700;letter-spacing:.4px;padding:1px 5px;margin-right:6px;vertical-align:1px}
    .tots{display:flex;gap:6px;justify-content:flex-end;margin-top:8px}.tots div{border:1px solid var(--line);border-radius:6px;padding:5px 10px;text-align:right;white-space:nowrap}.tots span{display:block;font-size:8.5px;color:var(--grey);text-transform:uppercase;letter-spacing:.4px}.tots b{font-size:12px;color:var(--dk)}
    .tots .m{background:#0B2A66;border-color:#0B2A66}.tots .m span{color:#FDBA8C}.tots .m b{color:#fff;font-size:16px}.tots .m i{display:block;font-style:normal;font-size:8.5px;color:#CBD5E1}
    ul.tm{list-style:none}ul.tm li{font-size:9.5px;color:var(--dk);line-height:1.45;padding:3px 0 3px 14px;position:relative}ul.tm li:before{content:'';position:absolute;left:2px;top:9px;width:5px;height:5px;border-radius:50%;background:var(--or)}
    .sig{display:grid;grid-template-columns:1fr 1fr;gap:16px 18px;margin-top:10px}.sig div{border-bottom:1px solid #94A3B8;height:26px;font-size:8.5px;color:var(--grey)}
    .cols{column-count:3;column-gap:22px}.cols .grp{break-inside:avoid;margin-bottom:10px}.cols .gh{font-size:10px;font-weight:700;color:var(--or);letter-spacing:.3px;margin-bottom:2px;text-transform:uppercase}
    .flow .card{position:relative!important;left:auto!important;top:auto!important;width:auto!important;height:auto!important;flex:none}.flow .card:last-child{flex:1}@media screen{body{background:#e4e8ef}.sheet{margin:18px auto;box-shadow:0 4px 18px rgba(8,41,86,.18)}}@media screen and (max-width:1060px){.sheet{zoom:.6}}
    @media print{.sheet{margin:0!important;box-shadow:none!important}}`;

  W.CT.quoteDoc = function (m, base) {
    const P = base + 'pack/brand-kit/', q = m.q, t = m.t, SALE = m.kind === 'sales', U = m.unit || {}, ins = m.insp || null;
    const legal = `<img class="a" src="${base}assets/tanker-rent-logo.png" style="right:36px;top:%TOP%px;height:34px">`;
    const FOOT = `<div class="a" style="left:20px;top:648px;width:960px;height:1px;background:#E4E7EC"></div><div class="a" style="left:20px;top:712px;width:960px;height:1px;background:#E4E7EC"></div>` +
      [['phone', CONTACT.phone, 30], ['mail', CONTACT.mail, 222], ['web', CONTACT.web, 478]].map(([k, x, l]) => `<div class="a" style="left:${l}px;top:668px;display:flex;align-items:center;gap:10px">${ico(k, 28)}<span style="font-size:14px;font-weight:600;color:var(--dk)">${x}</span></div>`).join('') +
      `<div class="a" style="left:770px;top:654px;display:flex;flex-direction:column;gap:3px">${[[UK, 'Leighton Buzzard'], [UK, 'Ellesmere Port'], [ZA, 'Mpumalanga']].map(([f, x]) => `<div style="display:flex;align-items:center;gap:7px;font-size:11px;color:var(--dk)">${f}${x}</div>`).join('')}</div>` +
      `<div class="a" style="left:0;top:716px;width:1000px;height:34px;background:#0F3A85;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:500;color:#FF8A4C;white-space:nowrap">Tanker Rent UK Ltd, trading as Compton Tankers · Registered in England No. 04432719 · Tanker hire · Sales · Specialist workshops</div>`;
    const HDR = `<div class="rule"></div><img class="a" src="${P}compton-logo.png" style="right:24px;top:12px;height:50px"><img class="a" src="${base}assets/tanker-rent-logo.png" style="right:205px;top:20px;height:34px;padding-right:14px;border-right:1px solid #D5DBE5">`;
    const ben = (k, tt, p, x, y) => `<div class="band" style="left:${x}px;top:${y}px;width:170px">${ico(k, 40)}<div style="width:112px"><div class="bt">${tt}</div><div class="bp">${p}</div></div></div>`;
    const BAND = (y) => `<div class="a" style="left:20px;top:${y - 14}px;width:960px;height:1px;background:#E4E7EC"></div><div class="a" style="left:20px;top:${y}px;width:250px;font-size:19px;font-weight:700;color:var(--dk);line-height:1.24">STRAIGHTFORWARD ${SALE ? 'BUYING' : 'HIRE'} FROM <span style="color:var(--or)">COMPTON TANKERS</span></div>` +
      [283, 469, 645, 821].map((x) => `<div class="a" style="left:${x}px;top:${y - 6}px;width:1px;height:88px;background:#E3E7EE"></div>`).join('') +
      ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to handover.', 296, y - 2) + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.', 482, y - 2) +
      (SALE ? ben('terms', 'FLEXIBLE TERMS', 'Buy outright, rent to buy or hire.', 658, y - 2) + ben('export', 'UK SHIPPING OR WORLDWIDE EXPORT', 'We help arrange shipping and documents.', 834, y - 2)
        : ben('terms', 'FLEXIBLE TERMS', 'Weekly, monthly or long-term hire.', 658, y - 2) + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Maintenance, testing and breakdown support.', 834, y - 2));
    const kv = (rows) => rows.filter((r) => r[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
    const card = (k, title, inner, x, y, w, h) => `<div class="card" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"><div class="hd">${ico(k, 32)}<h3>${title}</h3></div><div class="ul"></div>${inner}</div>`;

    // ---- the numbers ----
    const main = m.lines, ex = m.extras, once = ex.filter((l) => l.per !== 'week').reduce((s, l) => s + (+l.qty || 0) * (+l.rate || 0), 0), wkx = ex.filter((l) => l.per === 'week').reduce((s, l) => s + (+l.qty || 0) * (+l.rate || 0), 0);
    const hireWk = main.filter((l) => l.type === 'hire').reduce((s, l) => s + (+l.qty || 0) * (+l.rate || 0), 0), sale = main.filter((l) => l.type !== 'hire').reduce((s, l) => s + (+l.qty || 0) * (+l.rate || 0), 0);
    const totalEx = SALE ? sale + once + wkx * 52 / 12 : null;
    const headline = SALE ? `${gbp(sale)}<span style="font-size:20px;color:var(--dk);font-weight:600;letter-spacing:0"> + VAT</span>` : `${gbp(hireWk + wkx)}<span style="font-size:20px;color:var(--dk);font-weight:600;letter-spacing:0"> per week + VAT</span>`;
    const title = SALE ? (U.title || (main[0] || {}).desc || 'Your quotation') : ((main[0] || {}).desc || 'Your hire quotation') + (main.length > 1 ? ' + ' + (main.length - 1) + ' more' : '');
    const sub1 = SALE ? [U.year, U.type].filter(Boolean).join(' ').toUpperCase() : (main[0] && main[0].term ? 'MINIMUM TERM ' + main[0].term + ' MONTHS' : 'HIRE QUOTATION');
    const sub2 = SALE ? (U.capacity || '').toUpperCase() : main.reduce((s, l) => s + (+l.qty || 1), 0) + ' UNIT' + (main.reduce((s, l) => s + (+l.qty || 1), 0) === 1 ? '' : 'S') + ' · ' + gbp((hireWk + wkx) * 52 / 12) + ' A MONTH';
    const heroSrc = (ins && (ins.cut || (ins.photos[0] || {}).src)) || U.photo || '';
    const hero = heroSrc ? (ins && ins.cut ? `<img class="a" src="${heroSrc}" style="left:420px;top:225px;width:560px;height:375px;object-fit:contain;object-position:center bottom">` : `<img class="a pic" src="${heroSrc}" style="left:440px;top:236px;width:530px;height:350px">`) : '';

    // ---- page 1: cover ----
    const p1 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-118px;top:-236px;height:760px"><img class="a" src="${P}compton-logo.png" style="right:36px;top:26px;width:240px">${legal.replace('%TOP%', 108)}
      <div class="a" style="left:48px;top:56px;height:46px;background:var(--or);color:#fff;font-weight:700;font-size:26px;display:flex;align-items:center;padding:0 22px">${SALE ? 'Sales quotation' : 'Hire quotation'}</div>
      <div class="a" style="left:52px;top:116px;font-size:12px;color:var(--grey);font-weight:500">Prepared for <b style="color:var(--dk)">${esc(q.customer || '')}</b> · ${esc(q.ref || '')}${q.version > 1 ? ' v' + q.version : ''} · ${fd(q.quote_date)}</div>
      <div class="a" id="c_t" style="left:52px;top:146px;font-size:42px;font-weight:700;color:var(--dk);letter-spacing:-.5px;white-space:nowrap">${esc(title)}</div>
      <div class="a" id="c_s1" style="left:52px;top:202px;width:370px;font-size:20px;font-weight:700;color:var(--dk);line-height:1.2">${esc(sub1)}</div>
      <div class="a" id="c_s2" style="left:52px;top:252px;width:370px;font-size:18px;font-weight:700;color:var(--or);line-height:1.2">${esc(sub2)}</div>
      <div class="a" id="c_p" style="left:52px;top:300px;font-size:48px;font-weight:700;color:var(--or);letter-spacing:-1px;line-height:1">${headline}</div>
      <div class="a" id="c_v" style="left:52px;top:366px;width:360px;font-size:11px;color:var(--grey);line-height:1.6">${SALE && (once || wkx) ? `Plus ${gbp(once + wkx * 52 / 12)} of extras – see the quotation overleaf.<br>` : ''}Valid until <b style="color:var(--dk)">${fd(q.valid_until)}</b>. Prices exclude VAT.</div>
      ${hero}${BAND(620)}</div>`;

    // ---- page 2: the quotation ----
    const row = (l) => { const hire = l.type === 'hire', wk = hire || l.per === 'week', tot = (+l.qty || 0) * (+l.rate || 0);
      return `<tr><td><b>${esc(l.desc || '')}</b>${l.notes ? `<div class="d">${esc(String(l.notes).split('\n')[0])}</div>` : ''}${l.units && l.units.length ? `<div class="d">Units: ${esc(l.units.join(', '))}</div>` : ''}</td><td>${+l.qty || 1}</td><td>${gbp2(l.rate)}${wk ? '<div class="d">a week</div>' : ''}</td>${SALE ? '' : `<td>${hire && l.term ? l.term + ' months' : ''}</td>`}<td><b>${gbp2(tot)}</b>${wk ? '<div class="d">a week</div>' : ''}</td></tr>`; };
    const vat = SALE ? totalEx * 0.2 : 0;
    const tots = SALE ? `<div><span>Unit price</span><b>${gbp(sale)}</b></div>${once || wkx ? `<div><span>Extras</span><b>${gbp(once + wkx * 52 / 12)}</b></div>` : ''}<div><span>VAT 20%</span><b>${gbp(vat)}</b></div><div class="m"><span>Total to pay</span><b>${gbp(totalEx + vat)}</b><i>${gbp(totalEx)} + VAT</i></div>`
      : `<div><span>Hire</span><b>${gbp(hireWk)} / wk</b></div>${wkx ? `<div><span>Weekly extras</span><b>${gbp(wkx)} / wk</b></div>` : ''}${once ? `<div><span>One-off extras</span><b>${gbp(once)}</b></div>` : ''}<div class="m"><span>Per month, ex VAT</span><b>${gbp((hireWk + wkx) * 52 / 12)}</b><i>${gbp(hireWk + wkx)} a week × 52 ÷ 12</i></div>`;
    const terms = String(q.terms || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const addr = String(q.customer_address || '').split('\n').filter(Boolean).join(', ');
    const p2 = `<div class="sheet">${HDR}
      <div class="a" style="left:28px;top:86px;font-size:27px;font-weight:700;color:var(--dk);letter-spacing:-.3px">YOUR QUOTATION</div>
      <div class="a" style="left:28px;top:124px;font-size:10.5px;font-weight:700;color:var(--or);letter-spacing:.3px">${esc((q.ref || '') + (q.version > 1 ? ' V' + q.version : ''))} · ${fd(q.quote_date).toUpperCase()} · VALID UNTIL ${fd(q.valid_until).toUpperCase()}</div>
      <div class="a body" style="left:28px;top:146px;width:600px;font-size:11px">${esc(q.intro || '')}</div>
      ${card('contact', 'PREPARED FOR', kv([['Company', '<span style="font-weight:700">' + esc(q.customer || '') + '</span>'], ['Address', esc(addr)], ['Contact', esc(q.contact_name || '')], ['Email', esc(q.contact_email || '')], ['Phone', esc(q.contact_phone || '')], ['Site / delivery', esc(q.site || '')]]), 35, 188, 300, 196)}
      ${card('answers', 'YOUR CONTACT', kv([['Name', esc(m.who)], ['Phone', CONTACT.phone], ['Email', CONTACT.mail], ['Company', 'Tanker Rent UK Ltd t/a Compton Tankers']]), 35, 394, 300, 162)}
      <div class="a flow" style="left:352px;top:188px;width:613px;height:448px;display:flex;flex-direction:column;gap:12px">${card('tick', SALE ? 'WHAT YOU ARE BUYING' : 'WHAT YOU ARE HIRING', `<table class="li"><tr><th>Description</th><th>Qty</th><th>${SALE ? 'Price' : 'Rate'}</th>${SALE ? '' : '<th>Min term</th>'}<th>Total</th></tr>${main.map(row).join('')}${ex.length ? `<tr class="sub"><td colspan="${SALE ? 4 : 5}">EXTRAS</td></tr>${ex.map(row).join('')}` : ''}</table><div class="tots">${tots}</div>`, 352, 188, 613, 292)}
      ${card('terms', 'TERMS', `<ul class="tm" style="column-count:2;column-gap:20px">${terms.slice(0, 8).map((x) => `<li style="break-inside:avoid">${esc(x)}</li>`).join('')}</ul>`, 352, 492, 613, 144).replace(/<div class="hd">[\s\S]*?<\/div><div class="ul"><\/div>/, '<div style="font-size:12px;font-weight:700;color:var(--dk);margin-bottom:4px">TERMS</div>')}</div>
      <div class="card" style="left:35px;top:568px;width:300px;height:68px;padding:8px 14px"><div style="font-size:11px;font-weight:700;color:var(--dk)">TO ACCEPT <span style="font-weight:400;color:var(--grey);font-size:9px">– sign and return, or reply by email</span></div><div class="sig" style="grid-template-columns:1fr 1fr;margin-top:4px;gap:6px 10px"><div style="height:20px">Name / signature</div><div style="height:20px">Date / PO no.</div></div></div>
      ${FOOT}</div>`;
    // terms that did not fit in the box go on the unit page; keep the box to the first lines
    const moreTerms = terms.length > 8;

    // ---- page 3: the unit (sales) ----
    let p3 = '';
    if (SALE && (U.long || ins)) {
      const pics = ins ? ins.photos.slice(0, 4) : [];
      const pick = (re) => { const r = ins ? ins.rows.find(([, l]) => re.test(l)) : null; return r ? esc(r[2]) : ''; };
      const keys = [['Make', pick(/^make$/i)], ['Model', pick(/^model$/i)], ['Year', pick(/^year/i)], ['Chassis / VIN', pick(/chassis|vin/i)], ['Mileage', pick(/^mileage/i)], ['Condition', pick(/^condition$/i)], ['Capacity', pick(/capacity/i)], ['Compartments', pick(/number of compartments/i)], ['MOT expiry', pick(/mot expiry/i)], ['Tank test', pick(/tank test/i)]];
      p3 = `<div class="sheet">${HDR}
        <div class="a" style="left:28px;top:86px;width:600px;font-size:26px;font-weight:700;color:var(--dk);line-height:1.15;letter-spacing:-.3px">${esc(title)}</div>
        <div class="a" style="left:28px;top:124px;font-size:10.5px;font-weight:700;color:var(--or);letter-spacing:.3px">${ins ? 'INSPECTED ' + esc(ins.date).toUpperCase() + (ins.status === 'reviewed' ? ' · CHECKED BY COMPTON TANKERS' : '') : 'THE UNIT ON THIS QUOTATION'}</div>
        ${card('material', 'ABOUT THIS UNIT', `<div class="body" style="font-size:11px;max-height:150px;overflow:hidden">${nl(U.long || 'Full details in the inspection report that follows.')}</div>`, 35, 150, 380, 212)}
        ${card('condition', 'KEY DETAILS', kv(keys), 35, 374, 380, 262)}
        ${pics.length ? pics.map((x, i) => `<img class="a pic" src="${x.src}" style="left:${432 + (pics.length > 1 ? (i % 2) * 272 : 0)}px;top:${150 + (pics.length > 2 ? Math.floor(i / 2) * 248 : 0)}px;width:${pics.length > 1 ? 262 : 534}px;height:${pics.length > 2 ? 238 : 486}px">`).join('') : card('terms', 'FULL TERMS', `<ul class="tm">${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 432, 150, 533, 486)}
        ${FOOT}</div>`;
    }
    // ---- inspection report pages ----
    let pr = '';
    if (SALE && ins && ins.rows.length) {
      const groups = []; ins.rows.forEach(([g, l, v]) => { let G = groups[groups.length - 1]; if (!G || G.g !== g) { G = { g, rows: [] }; groups.push(G); } G.rows.push([l, v]); });
      const pages = []; let cur = [], n = 0; groups.forEach((G) => { const sz = G.rows.length + 2; if (n + sz > 66 && cur.length) { pages.push(cur); cur = []; n = 0; } cur.push(G); n += sz; }); if (cur.length) pages.push(cur);
      pr = pages.map((pg, i) => `<div class="sheet">${HDR}<div class="a" style="left:35px;top:90px;font-size:26px;font-weight:700;color:var(--dk)">Inspection report <span style="font-size:14px;color:var(--grey);font-weight:500">${esc(title)}${pages.length > 1 ? ' · ' + (i + 1) + ' of ' + pages.length : ''}</span></div><div class="a u" style="left:35px;top:130px;width:52px;height:5px"></div>
        <div class="a cols" style="left:35px;top:146px;width:930px;height:490px;overflow:hidden">${pg.map((G) => `<div class="grp"><div class="gh">${esc(G.g)}</div>${G.rows.map(([l, v]) => `<div class="kv"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>`).join('')}</div>${FOOT}</div>`).join('');
      const more = ins.photos.slice(4);
      if (more.length) pr += `<div class="sheet">${HDR}<div class="a" style="left:35px;top:90px;font-size:26px;font-weight:700;color:var(--dk)">Photos <span style="font-size:14px;color:var(--grey);font-weight:500">${esc(title)}</span></div><div class="a u" style="left:35px;top:130px;width:52px;height:5px"></div>
        ${more.slice(0, 6).map((x, i) => `<div class="a" style="left:${20 + (i % 3) * 326}px;top:${150 + Math.floor(i / 3) * 250}px;width:308px"><div style="width:308px;height:220px;background:#eef1f5;border-radius:6px;overflow:hidden"><img src="${x.src}" style="width:100%;height:100%;object-fit:cover;display:block"></div><div style="font-size:11px;color:var(--grey);margin-top:5px">${esc(x.label || '')}</div></div>`).join('')}${FOOT}</div>`;
    }
    // full terms on their own when they did not fit
    const pt = moreTerms ? `<div class="sheet">${HDR}<div class="a" style="left:35px;top:90px;font-size:26px;font-weight:700;color:var(--dk)">Terms of this quotation</div><div class="a u" style="left:35px;top:130px;width:52px;height:5px"></div>
      <div class="a" style="left:35px;top:150px;width:900px"><ul class="tm" style="column-count:2;column-gap:30px">${terms.map((x) => `<li style="font-size:11px;break-inside:avoid">${esc(x)}</li>`).join('')}</ul></div>${FOOT}</div>` : '';

    return `<!doctype html><html><head><meta charset="utf-8"><title>${SALE ? 'Sales' : 'Hire'} quotation ${esc(q.ref || '')} – ${esc(q.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${p1}${p2}${p3}${pr}${pt}
      <script src="${base}pack/icons.js"><\/script><script>(function(){var I=window.PACK_ICONS||{};document.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k])e.innerHTML=I[k].svg;});
        (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){var t=document.getElementById('c_t'),W=${heroSrc ? 370 : 560};if(t){var f=42;while(t.offsetWidth>W&&f>30){f--;t.style.fontSize=f+'px';}if(t.offsetWidth>W){t.style.whiteSpace='normal';t.style.width=W+'px';t.style.lineHeight='1.08';while(t.offsetHeight>100&&f>22){f--;t.style.fontSize=f+'px';}var sh=t.offsetHeight-42;if(sh>0){['c_s1','c_s2','c_p','c_v'].forEach(function(id){var e=document.getElementById(id);if(e)e.style.top=(parseInt(e.style.top)+sh)+'px';});}}}});
        ${m.print ? "(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){setTimeout(function(){window.print()},500)});" : ''}})();<\/script></body></html>`;
  };
})(window);
