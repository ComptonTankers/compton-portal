/* QUOTATION in the asset-pack style, portrait A4 – Poppins, navy and orange, cards with shadows, the cover swoosh,
   benefit band and contact footer from the sales pack.
   window.CT.quoteDoc(m, base) → full HTML document.  m = { q, kind:'sales'|'hire', who, lines, extras, unit, insp, print } */
(function (W) {
  W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nl = (s) => esc(s).replace(/\n/g, '<br>');
  const gbp = (n) => '£' + Math.round(+n || 0).toLocaleString('en-GB');
  const gbp2 = (n) => '£' + (+n || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const ico = (k, s) => `<span data-ico="${k}" style="display:inline-block;width:${s}px;height:${s}px;flex:none"></span>`;
  const UK = '<svg viewBox="0 0 60 40" width="20" height="13"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="7"/></svg>';
  const ZA = '<svg viewBox="0 0 60 40" width="20" height="13"><rect width="60" height="20" fill="#DE3831"/><rect y="20" width="60" height="20" fill="#002395"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#fff" stroke-width="13"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#007A4D" stroke-width="8"/><path d="M0 4L20 20 0 36z" fill="#FFB612"/><path d="M0 8L14 20 0 32z" fill="#000"/></svg>';
  const C = { phone: '01525 371 707', mail: 'info@comptontankers.com', web: 'www.comptontankers.com' };
  const SHIP = [['Durban, South Africa', '£6,250'], ['Walvis Bay, Namibia', '£5,975'], ['Dar es Salaam, Tanzania', '£5,750'], ['Maputo, Mozambique', '£6,450'], ['Tema, Ghana', '£5,250'], ['Georgetown, Guyana', '£6,950'], ['Kingston, Jamaica', '£4,750'], ['Jebel Ali, UAE', '£3,850']];   // guide prices, as on the asset pack
  const SW = 794, SH = 1123;   // A4 at 96 dpi
  const CSS = `@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body{background:#fff}
    body{font-family:'Poppins',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#0B2A66}
    :root{--dk:#0B2A66;--or:#E4611D;--grey:#6B7280;--line:#E3E7EE}
    .sheet{width:${SW}px;height:${SH}px;overflow:hidden;position:relative;break-after:page;background:#fff}.sheet:last-child{break-after:auto}
    .a{position:absolute}.rule{position:absolute;height:2px;background:var(--or);left:20px;width:${SW - 40}px;top:72px}
    .card{background:#fff;border:1px solid var(--line);border-radius:6px;box-shadow:0 2px 6px rgba(22,70,152,.08);padding:11px 16px;overflow:hidden}
    .hd{display:flex;align-items:center;gap:10px;margin-bottom:4px}.hd h3{font-size:14.5px;color:var(--dk);font-weight:700}.ul{width:52px;height:4px;background:var(--or);margin:0 0 6px}
    .kv{display:flex;justify-content:space-between;gap:12px;font-size:10.5px;line-height:1.3;padding:4px 0;border-bottom:1px solid #EEF0F4;break-inside:avoid}.kv:last-child{border:0}.kv span{color:var(--grey);flex:none}.kv b{color:var(--dk);font-weight:600;text-align:right}
    .body{color:var(--grey);line-height:1.65}.pic{object-fit:cover;border-radius:10px;box-shadow:0 4px 14px rgba(8,41,86,.2);display:block;width:100%}
    .stack{position:absolute;left:20px;right:20px;display:flex;flex-direction:column;gap:10px}.stack>*{flex:none}.row{display:flex;gap:12px}.row>*{flex:1;min-width:0}
    table.li{width:100%;border-collapse:collapse;font-size:10.5px}.li th{background:#0B2A66;color:#fff;font-weight:600;font-size:9.5px;padding:7px 8px;text-align:right}.li th:first-child{text-align:left;border-radius:5px 0 0 5px}.li th:last-child{border-radius:0 5px 5px 0}
    .li td{padding:8px;border-bottom:1px solid #EEF0F4;vertical-align:top;text-align:right;white-space:nowrap}.li td:first-child{text-align:left;white-space:normal}.li .d{color:var(--grey);font-size:9.5px;line-height:1.5;margin-top:3px;white-space:normal}
    .li tr.sub td{color:var(--or);font-weight:700;font-size:9.5px;letter-spacing:.4px;padding-top:12px;border-bottom:0}
    .tots{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}.tots div{border:1px solid var(--line);border-radius:6px;padding:6px 12px;text-align:right;white-space:nowrap}.tots span{display:block;font-size:8.5px;color:var(--grey);text-transform:uppercase;letter-spacing:.4px}.tots b{font-size:13px;color:var(--dk)}
    .tots .m{background:#0B2A66;border-color:#0B2A66}.tots .m span{color:#FDBA8C}.tots .m b{color:#fff;font-size:18px}.tots .m i{display:block;font-style:normal;font-size:8.5px;color:#CBD5E1}
    ul.tm{list-style:none}ul.tm li{font-size:10px;color:var(--dk);line-height:1.45;padding:2px 0 2px 14px;position:relative;break-inside:avoid}ul.tm li:before{content:'';position:absolute;left:2px;top:9px;width:5px;height:5px;border-radius:50%;background:var(--or)}
    .sig{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px 18px;margin-top:6px}.sig div{border-bottom:1px solid #94A3B8;height:24px;font-size:9px;color:var(--grey)}
    .cols{column-count:2;column-gap:26px}.cols .grp{break-inside:avoid;margin-bottom:12px}.cols .gh{font-size:10px;font-weight:700;color:var(--or);letter-spacing:.3px;margin-bottom:2px;text-transform:uppercase}
    .ben{display:flex;gap:9px;align-items:flex-start}.ben .bt{color:var(--dk);font-weight:700;font-size:11px;line-height:1.2}.ben .bp{color:var(--grey);font-size:8.5px;line-height:1.35;margin-top:4px}
    .h1{font-size:26px;font-weight:700;color:var(--dk);letter-spacing:-.3px;line-height:1.15}.or{font-size:10.5px;font-weight:700;color:var(--or);letter-spacing:.3px}
    @media screen{body{background:#e4e8ef}.sheet{margin:18px auto;box-shadow:0 4px 18px rgba(8,41,86,.18)}}@media print{.sheet{margin:0!important;box-shadow:none!important}}`;

  W.CT.quoteDoc = function (m, base) {
    const P = base + 'pack/brand-kit/', q = m.q, SALE = m.kind === 'sales', U = m.unit || {}, ins = m.insp || null, LINK = m.link || '';
    const FT = SH - 84;   // footer top
    const FOOT = `<div class="a" style="left:20px;top:${FT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${FT + 14}px;display:flex;gap:20px;align-items:center">${[['phone', C.phone + (SALE ? ', option 1' : ', option 2')], ['mail', C.mail], ['web', C.web]].map(([k, x]) => `<span style="display:flex;align-items:center;gap:7px">${ico(k, 22)}<span style="font-size:11.5px;font-weight:600;color:var(--dk)">${x}</span></span>`).join('')}</div>
      <div class="a" style="right:24px;top:${FT + 6}px;display:flex;flex-direction:column;gap:2px">${[[UK, 'Leighton Buzzard'], [UK, 'Ellesmere Port'], [ZA, 'Mpumalanga']].map(([f, x]) => `<div style="display:flex;align-items:center;gap:6px;font-size:9.5px;color:var(--dk)">${f}${x}</div>`).join('')}</div>
      <div class="a" style="left:0;top:${SH - 28}px;width:${SW}px;height:28px;background:#0F3A85;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:500;color:#fff;white-space:nowrap">${W.CT.divLine ? W.CT.divLine(SALE ? 'sales' : 'hire') : 'Compton Tankers · Tanker Hire · Tanker Sales · HGV Parking · Tanker Workshops'}</div>
      <div class="a" style="left:24px;top:${FT + 40}px;font-size:8.5px;color:var(--grey)">Tanker Rent UK Ltd, trading as Compton Tankers · Registered in England No. 04432719</div>`;
    const HDR = `<div class="rule"></div><img class="a" src="${P}compton-logo.png" style="right:22px;top:12px;height:48px">`;
    const kv = (rows) => rows.filter((r) => r[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
    const card = (k, title, inner, style) => `<div class="card" style="${style || ''}"><div class="hd">${ico(k, 30)}<h3>${title}</h3></div><div class="ul"></div>${inner}</div>`;
    const head = (t, sub) => `<div class="a" style="left:24px;top:88px;width:${SW - 48}px"><div class="h1">${t}</div>${sub ? `<div class="or" style="margin-top:6px">${sub}</div>` : ''}</div>`;

    // ---- the numbers: a blank price shows nothing, and "show prices" off hides every price ----
    const SHOW = q.show_prices !== false, priced = (l) => SHOW && l.rate !== '' && l.rate != null && !isNaN(+l.rate);
    const main = m.lines, ex = m.extras, amt = (l) => (priced(l) ? (+l.qty || 0) * (+l.rate || 0) : 0);
    const once = ex.filter((l) => l.per !== 'week').reduce((s, l) => s + amt(l), 0), wkx = ex.filter((l) => l.per === 'week').reduce((s, l) => s + amt(l), 0);
    const hireWk = main.filter((l) => l.type === 'hire').reduce((s, l) => s + amt(l), 0), sale = main.filter((l) => l.type !== 'hire').reduce((s, l) => s + amt(l), 0);
    const totalEx = sale + once + wkx * 52 / 12, vat = totalEx * 0.2, anyPrice = [...main, ...ex].some(priced), mainPriced = main.some(priced);
    const title = SALE ? (U.title || (main[0] || {}).desc || 'Your quotation') : ((main[0] || {}).desc || 'Your hire quotation') + (main.length > 1 ? ' + ' + (main.length - 1) + ' more' : '');
    const sub1 = SALE ? [U.year, U.type].filter(Boolean).join(' ') : (main[0] && main[0].term ? 'Minimum term ' + main[0].term + ' months' : 'Hire quotation');
    const nU = main.reduce((s, l) => s + (+l.qty || 1), 0);
    const sub2 = SALE ? (U.capacity || '') : nU + ' unit' + (nU === 1 ? '' : 's') + (mainPriced ? ' · ' + gbp((hireWk + wkx) * 52 / 12) + ' a month' : '');
    const photos = (ins && ins.photos) || [], heroSrc = (ins && ins.cut) || U.cut || (photos[0] || {}).src || U.photo || '', heroCut = !!((ins && ins.cut) || U.cut);
    const BT = SH - 150;   // page 1: benefit band top

    // ---- page 1: cover ----
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`;
    const p1 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
      <div class="a" style="left:40px;top:52px;height:44px;background:var(--or);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;padding:0 22px">${SALE ? 'Sales quotation' : 'Hire quotation'}</div>
      <div class="a" style="left:42px;top:112px;width:440px;font-size:11px;color:var(--grey);font-weight:500;line-height:1.5">Prepared for <b style="color:var(--dk)">${esc(q.customer || '')}</b><br>${esc(q.ref || '')}${q.version > 1 ? ' v' + q.version : ''} · ${fd(q.quote_date)}</div>
      <div class="a" style="left:40px;top:172px;width:${SW - 80}px">
        <div id="c_t" style="font-size:40px;font-weight:700;color:var(--dk);letter-spacing:-.5px;line-height:1.1;max-width:${SW - 80}px">${esc(title)}</div>
        ${sub1 ? `<div style="font-size:19px;font-weight:700;color:var(--dk);margin-top:10px;text-transform:uppercase">${esc(sub1)}</div>` : ''}
        ${sub2 ? `<div style="font-size:17px;font-weight:700;color:var(--or);margin-top:4px;text-transform:uppercase">${esc(sub2)}</div>` : ''}
        <div style="display:flex;align-items:flex-end;gap:26px;margin-top:22px">${mainPriced ? `<div style="font-size:52px;font-weight:700;color:var(--or);letter-spacing:-1px;line-height:1;white-space:nowrap">${SALE ? gbp(sale) : gbp(hireWk + wkx)}<span style="font-size:19px;color:var(--dk);font-weight:600;letter-spacing:0">${SALE ? ' + VAT' : ' per week + VAT'}</span></div>` : ''}
          <div style="font-size:10.5px;color:var(--grey);line-height:1.6;padding-bottom:4px">${SALE && mainPriced && (once || wkx) ? `Plus ${gbp(once + wkx * 52 / 12)} of extras<br>` : ''}Valid until <b style="color:var(--dk)">${fd(q.valid_until)}</b></div></div>
        ${heroSrc ? `<div id="c_h" style="margin-top:26px;height:470px">${heroCut ? `<img src="${heroSrc}" style="width:100%;height:100%;object-fit:contain;object-position:center bottom">` : `<img class="pic" src="${heroSrc}" style="height:100%">`}</div>` : ''}</div>
      <div class="a" style="left:20px;top:${BT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${BT + 16}px;width:${SW - 48}px"><div style="font-size:15px;font-weight:700;color:var(--dk)">STRAIGHTFORWARD ${SALE ? 'BUYING' : 'HIRE'} FROM <span style="color:var(--or)">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${ben('contact', 'ONE POINT OF CONTACT', SALE ? 'One experienced contact from enquiry to handover.' : 'One experienced contact from enquiry to off-hire.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') +
          (SALE ? ben('terms', 'FLEXIBLE TERMS', 'Buy outright, rent to buy or hire.') + ben('export', 'UK OR WORLDWIDE EXPORT', 'We help arrange shipping and documents.') : ben('terms', 'FLEXIBLE TERMS', 'Short-term hire, long-term hire, rent to buy or outright purchase.') + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Maintenance, testing and breakdown support.'))}</div></div>
      <div class="a" style="left:0;top:${SH - 8}px;width:${SW}px;height:8px;background:var(--or)"></div></div>`;

    // ---- page 2: the quotation ----
    const row = (l) => { const hire = l.type === 'hire', wk = hire || l.per === 'week', d = String(l.notes || '').split('\n')[0], p = priced(l), qn = +l.qty || 1;
      return `<tr><td><b>${esc(l.desc || '')}</b>${d ? `<div class="d">${esc(d)}</div>` : ''}${l.units && l.units.length ? `<div class="d">Units: ${esc(l.units.join(', '))}</div>` : ''}</td><td>${p || qn > 1 || l.type !== 'charge' ? qn : ''}</td><td>${p ? gbp2(l.rate) + (wk ? '<div class="d">a week</div>' : '') : ''}</td>${SALE ? '' : `<td>${hire && l.term ? l.term + ' months' : ''}</td>`}<td>${p ? `<b>${gbp2(amt(l))}</b>${wk ? '<div class="d">a week</div>' : ''}` : ''}</td></tr>`; };
    const tots = !anyPrice ? '' : SALE ? `${sale ? `<div><span>Unit price</span><b>${gbp(sale)}</b></div>` : ''}${once || wkx ? `<div><span>Extras</span><b>${gbp(once + wkx * 52 / 12)}</b></div>` : ''}<div><span>Total ex VAT</span><b>${gbp(totalEx)}</b></div><div><span>VAT 20%</span><b>${gbp(vat)}</b></div><div class="m"><span>Total to pay</span><b>${gbp(totalEx + vat)}</b><i>including VAT</i></div>`
      : `${hireWk ? `<div><span>Hire</span><b>${gbp(hireWk)} / wk</b></div>` : ''}${wkx ? `<div><span>Weekly extras</span><b>${gbp(wkx)} / wk</b></div>` : ''}${once ? `<div><span>One-off extras</span><b>${gbp(once)}</b></div>` : ''}${hireWk + wkx ? `<div class="m"><span>Per month, ex VAT</span><b>${gbp((hireWk + wkx) * 52 / 12)}</b><i>${gbp(hireWk + wkx)} a week × 52 ÷ 12</i></div>` : ''}`;
    const terms = String(q.terms || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const addr = String(q.customer_address || '').split('\n').filter(Boolean).map(esc).join(', ');
    const accept = LINK
      ? `<div style="display:flex;gap:18px;align-items:stretch;margin-top:2px"><div style="flex:0 0 44%;background:#FFF4EE;border:1px solid #FBD5C0;border-radius:6px;padding:10px 12px">
           <div style="font-size:11px;font-weight:700;color:var(--dk)">Accept online – it takes a minute</div><div class="body" style="font-size:9.5px;line-height:1.5;margin:3px 0 8px">Review the quote, see every photo in high resolution, and sign with your finger or mouse.</div>
           <a href="${esc(LINK)}" style="display:inline-block;background:var(--or);color:#fff;font-weight:700;font-size:11px;padding:7px 14px;border-radius:6px;text-decoration:none">Accept &amp; sign online →</a>
           <div style="font-size:7.5px;color:var(--grey);margin-top:6px;word-break:break-all">${esc(LINK)}</div></div>
         <div style="flex:1"><div class="body" style="font-size:9.5px">Or sign and return this page by email.</div><div class="sig" style="grid-template-columns:1fr 1fr">${['Name', 'Signature', 'Position', 'Date', 'Purchase order no.', SALE ? 'Collection / delivery date' : 'Required start date'].map((x) => `<div>${x}</div>`).join('')}</div></div></div>`
      : `<div class="body" style="font-size:10px">Sign and return this page, or simply reply to this quote by email.</div><div class="sig"><div>Name</div><div>Signature</div><div>Date</div><div>Position</div><div>Purchase order no.</div><div>${SALE ? 'Collection / delivery date' : 'Required start date'}</div></div>`;
    const p2 = `<div class="sheet">${HDR}${head('Your quotation', `${esc((q.ref || '') + (q.version > 1 ? ' v' + q.version : ''))} · ${fd(q.quote_date).toUpperCase()} · VALID UNTIL ${fd(q.valid_until).toUpperCase()}`)}
      <div class="stack" style="top:150px;height:${FT - 166}px">
        ${q.intro ? `<div class="body" style="font-size:11px">${esc(q.intro)}</div>` : ''}
        <div class="row">${card('contact', 'PREPARED FOR', kv([['Company', '<span style="font-weight:700">' + esc(q.customer || '') + '</span>'], ['Address', addr], ['Contact', esc(q.contact_name || '')], ['Email', esc(q.contact_email || '')], ['Phone', esc(q.contact_phone || '')], ['Site / delivery', esc(q.site || '')]]))}
          ${card('answers', 'YOUR CONTACT', kv([['Name', esc(m.who)], ['Phone', C.phone + (SALE ? ', option 1' : ', option 2')], ['Email', C.mail], ['Company', 'Tanker Rent UK Ltd<br>trading as Compton Tankers']]))}</div>
        ${card('tick', SALE ? 'WHAT YOU ARE BUYING' : 'WHAT YOU ARE HIRING', `<table class="li"><tr><th>Description</th><th>Qty</th><th>${SALE ? 'Price' : 'Rate'}</th>${SALE ? '' : '<th>Min term</th>'}<th>Total</th></tr>${main.map(row).join('')}${ex.length ? `<tr class="sub"><td colspan="${SALE ? 4 : 5}">${ex.some(priced) ? 'EXTRAS' : 'ALSO INCLUDED'}</td></tr>${ex.map(row).join('')}` : ''}</table>${tots ? `<div class="tots" style="margin-top:auto;padding-top:10px">${tots}</div>` : ''}`, 'flex:1 1 auto!important;display:flex;flex-direction:column;min-height:250px')}
        ${terms.length ? card('terms', 'TERMS', `<ul class="tm" style="column-count:2;column-gap:22px">${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}
        ${card('answers', 'TO ACCEPT', accept)}
      </div>${FOOT}</div>`;

    // ---- sales: page 3 the unit and its full specification (key details and inspection report in one) ----
    let p3 = '', pph = '', p5 = '';
    const rowsOk = ins ? ins.rows.filter(([, l, v]) => !/^(skipped|skip|n\/a|not available|none|-)$/i.test(String(v).trim()) && !/video|inspector|reg match|inspection date/i.test(l)) : [];
    const pick = (re) => { const r = rowsOk.find(([, l]) => re.test(l)); return r ? String(r[2]) : ''; };
    if (SALE && (U.long || rowsOk.length)) {
      const groups = []; rowsOk.forEach(([g, l, v]) => { let G = groups.find((x) => x.g.toLowerCase() === String(g).toLowerCase()); if (!G) { G = { g, rows: [] }; groups.push(G); } G.rows.push([l, /^\d{4,}$/.test(String(v)) && /mileage|km|hours/i.test(l) ? (+v).toLocaleString('en-GB') : v]); });
      const pages = []; let cur = [], n = 0, cap = 62; groups.forEach((G) => { const sz = G.rows.length + 2; if (n + sz > cap && cur.length) { pages.push(cur); cur = []; n = 0; cap = 84; } cur.push(G); n += sz; }); if (cur.length) pages.push(cur);
      const spec = (pg) => `<div class="cols" style="column-fill:auto;height:100%">${pg.map((G) => `<div class="grp"><div class="gh">${esc(G.g)}</div>${G.rows.map(([l, v]) => `<div class="kv"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>`).join('')}</div>`;
      const sub = ins ? 'INSPECTED ' + esc(ins.date).toUpperCase() + (ins.status === 'reviewed' ? ' · CHECKED BY COMPTON TANKERS' : '') : 'THE UNIT ON THIS QUOTATION';
      p3 = `<div class="sheet">${HDR}${head(esc(title), sub)}
        <div class="stack" style="top:156px;height:${FT - 172}px">
          ${card('material', 'ABOUT THIS UNIT', `<div class="body" style="font-size:11px">${nl(U.long || 'Full specification below.')}</div>`)}
          ${pages.length ? card('condition', 'SPECIFICATION &amp; INSPECTION', spec(pages[0]), 'flex:1 1 auto!important') : ''}
        </div>${FOOT}</div>` +
        pages.slice(1).map((pg) => `<div class="sheet">${HDR}${head('Specification continued', esc(title).toUpperCase())}<div class="stack" style="top:156px;height:${FT - 172}px">${card('condition', 'SPECIFICATION &amp; INSPECTION', spec(pg), 'flex:1 1 auto!important')}</div>${FOOT}</div>`).join('');
    }
    // ---- sales: every photo, six to a page, with the high-resolution link ----
    if (SALE && photos.length) {
      const per = 6, n = Math.ceil(photos.length / per);
      for (let k = 0; k < photos.length; k += per) {
        const set = photos.slice(k, k + per), h = set.length > 4 ? 248 : set.length > 2 ? 300 : 360;
        pph += `<div class="sheet">${HDR}${head('Photos', esc(title).toUpperCase() + (n > 1 ? ' · ' + (k / per + 1) + ' OF ' + n : ''))}
          ${LINK && k === 0 ? `<a class="a" href="${esc(LINK)}#photos" style="right:24px;top:100px;background:var(--or);color:#fff;font-weight:700;font-size:11px;padding:8px 14px;border-radius:6px;text-decoration:none">View every photo in high resolution →</a>` : ''}
          <div class="a" style="left:20px;top:156px;width:${SW - 40}px;display:grid;grid-template-columns:1fr 1fr;gap:14px 12px">${set.map((x) => `<figure style="margin:0"><img class="pic" src="${x.src}" style="height:${h}px"><figcaption style="font-size:9.5px;color:var(--grey);margin-top:4px">${esc(x.label || '')}</figcaption></figure>`).join('')}</div>${FOOT}</div>`;
      }
    }
    // ---- sales: last page – for sale, ready to go; export and workshops ----
    if (SALE) {
      const dims = [['Length', pick(/^length/i)], ['Width', pick(/^width/i)], ['Height', pick(/^height/i)], ['Unladen weight', pick(/^unladen/i)], ['Plated weight', pick(/^plated weight|gvw|gtw/i)]].filter((r) => r[1]).map(([a, b]) => [a, esc(b)]);
      const isADR = /petrol|fuel|bitumen|adr/i.test([U.type, title, U.long].join(' '));
      const front = (photos.find((x) => /front/i.test(x.label || '')) || photos[0] || {}).src || '';
      p5 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
        <div class="a" style="left:40px;top:60px;font-size:44px;font-weight:700;color:var(--dk);line-height:1.2;letter-spacing:-.6px">For sale.<br>Ready to go.</div><div class="a" style="left:40px;top:182px;width:52px;height:5px;background:var(--or)"></div>
        <div class="a body" style="left:40px;top:204px;width:${front ? 380 : SW - 80}px;font-size:11px">${esc(`This ${title} is for sale now. It has been inspected, photographed and documented, so you know what you are buying before you visit.`)}<br><br>Compton Tankers deals straight: quick answers, clear options, fair terms and one experienced point of contact from enquiry to handover.</div>
        ${front ? `<img class="a pic" src="${front}" style="left:448px;top:140px;width:306px;height:200px">` : ''}
        <div class="stack" style="top:390px;height:${FT - 406}px">
          <div class="card" style="padding:14px 18px"><div style="display:flex;align-items:center;gap:12px">${ico('export', 44)}<div><div style="font-size:16px;font-weight:700;color:var(--dk)">UK SHIPPING OR WORLDWIDE EXPORT</div><div style="font-size:9.5px;color:var(--grey)">We support export to buyers worldwide – shipping, documents and loading.</div><div style="font-size:9px;color:var(--or);margin-top:2px;font-style:italic">Please use these as guide prices – shipping rates change regularly.</div></div></div>
            <div style="display:flex;gap:26px;margin-top:10px"><div style="width:230px"><div class="gh" style="font-size:10px;font-weight:700;color:var(--or);margin-bottom:2px">DIMENSIONS &amp; WEIGHT</div>${dims.length ? kv(dims) : '<div class="kv"><span>Details on request</span></div>'}</div>
            <div style="flex:1"><div style="font-size:10px;font-weight:700;color:var(--or);margin-bottom:2px">EXAMPLE SHIPPING COSTS</div>${SHIP.map(([a, b]) => `<div class="kv" style="padding:3px 0"><span>${a}</span><b>from ${b}</b></div>`).join('')}</div></div></div>
          <div class="row">
            <div class="card" style="padding:14px 18px"><div style="display:flex;align-items:center;gap:12px">${ico('workshop', 50)}<div><div style="font-size:16px;font-weight:700;color:var(--dk);line-height:1.15">NEEDS WORK DOING?</div><div style="font-size:9.5px;color:var(--or);font-weight:600;margin-top:2px">COMPTON SPECIALIST WORKSHOPS</div></div></div>
              <div style="font-size:10.5px;line-height:1.55;color:var(--grey);margin-top:8px">Our specialist tanker workshops can assist with:</div>
              <ul class="tm" style="margin-top:4px">${['Testing and recertifying expired certificates', isADR ? 'ADR inspections and compliance' : 'Inspections and compliance work', 'Resprays and repaints', 'Repairs and general tanker work'].map((t) => `<li>${t}</li>`).join('')}</ul><div style="font-size:9.5px;color:var(--grey);margin-top:6px">Ask us for a quote when you enquire.</div></div>
            <div class="card" style="padding:14px 18px;background:#0B2A66;border-color:#0B2A66"><div style="display:flex;align-items:center;gap:12px"><span style="background:#fff;border-radius:50%;padding:7px;display:inline-flex">${ico('fast', 38)}</span><div><div style="font-size:16px;font-weight:700;color:#fff;line-height:1.15">CONSIDERING TANKER HIRE?</div><div style="font-size:9.5px;color:#FF8A4C;font-weight:600;margin-top:2px">SHORT OR LONG TERM</div></div></div>
              <div style="font-size:10.5px;line-height:1.6;color:#DCE4F2;margin-top:8px">Our hire fleet has over 250 waste, industrial and fuel tankers ready to go – short-term hire, long-term hire or rent to buy.</div>
              <div style="font-size:11px;color:#fff;font-weight:600;margin-top:10px">Call ${C.phone}, option 2</div></div>
          </div>
        </div>${FOOT}</div>`;
    }

    return `<!doctype html><html><head><meta charset="utf-8"><title>${SALE ? 'Sales' : 'Hire'} quotation ${esc(q.ref || '')} – ${esc(q.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${p1}${p2}${p3}${pph}${p5}
      <script src="${base}pack/icons.js"><\/script><script>(function(){var I=window.PACK_ICONS||{};document.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k])e.innerHTML=I[k].svg;});
        (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){var t=document.getElementById('c_t');if(t){var f=40;while(t.offsetHeight>96&&f>26){f--;t.style.fontSize=f+'px';}}
        var h=document.getElementById('c_h');if(h){var room=${SH - 150 - 16} - (h.getBoundingClientRect().top - h.closest('.sheet').getBoundingClientRect().top);if(room<h.offsetHeight&&room>200)h.style.height=room+'px';}
        ${m.print ? 'setTimeout(function(){window.print()},500);' : ''}});})();<\/script></body></html>`;
  };
})(window);
