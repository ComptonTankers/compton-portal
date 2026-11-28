/* PAGE ONE for every Compton document (sales quote, hire quote, hire agreement, invoice) – one shared portrait A4 layout.
   Header: Compton | Tanker Rent logos left, legal line right, orange rule. Orange document label, picture at the top over the
   swoosh emblem, title and key figures, then the "Straightforward buying / hire from Compton Tankers" band as the footer.
   window.CT.docCover(o, base) → '<div class="sheet">…</div>'   window.CT.docCoverCSS → the CSS it needs.
   o = { kind, label, facts:[[k,v]], boxes:[{title, rows:[[k,v]]}], photo, cutout, body } */
(function (W) {
  W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ico = (k, s) => `<span data-ico="${k}" style="display:inline-block;width:${s}px;height:${s}px;flex:none"></span>`;
  const SW = 794, SH = 1123;
  W.CT.docCoverCSS = `.dc{font-family:'Poppins',Arial,sans-serif;color:#082956}
    .dc .a{position:absolute}
    .dc .lg{font-size:10px;line-height:1.55;color:#6B7280;text-align:right}.dc .lg b{color:#082956;font-weight:700}
    .dc .lab{background:#E4611D;color:#fff;font-weight:700;font-size:22px;height:42px;display:inline-flex;align-items:center;padding:0 20px;white-space:nowrap}
    .dc .facts{display:grid;grid-template-columns:auto auto;gap:3px 16px;font-size:11px;text-align:right}.dc .facts dt{color:#82868C}.dc .facts dd{margin:0;font-weight:600}
    .dc .bx{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .dc .box{border:1px solid #E6E9EE;border-radius:8px;padding:10px 14px;background:#fff}
    .dc .box h4{margin:0 0 8px;font-size:13px;font-weight:700;border-bottom:2px solid #E4611D;display:inline-block;padding-bottom:2px}
    .dc .box dl{display:grid;grid-template-columns:82px 1fr;gap:3px 10px;margin:0;font-size:10.5px;line-height:1.45}.dc .box dt{color:#82868C}.dc .box dd{margin:0}
    .dc .ben{display:flex;gap:9px;align-items:flex-start}.dc .ben .bt{font-weight:700;font-size:11px;line-height:1.2}.dc .ben .bp{color:#6B7280;font-size:8.5px;line-height:1.35;margin-top:4px}`;

  W.CT.docCover = function (o, base) {
    const P = base + 'pack/brand-kit/', SALE = o.kind !== 'hire';
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`;
    const BEN = SALE
      ? ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to handover.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') + ben('terms', 'FLEXIBLE TERMS', 'Buy outright, rent to buy or hire.') + ben('export', 'UK OR WORLDWIDE EXPORT', 'We help arrange shipping and documents.')
      : ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to off-hire.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') + ben('terms', 'FLEXIBLE TERMS', 'Weekly, monthly or long-term hire.') + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Servicing, testing and breakdown support.');
    const dl = (rows) => `<dl>${rows.filter((r) => r[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
    const FT = 940;
    return `<div class="sheet dc">
      <img class="a" src="${P}bg_swoosh.png" style="right:-120px;top:300px;height:420px;mix-blend-mode:multiply">
      <div class="a" style="left:28px;top:16px;display:flex;align-items:center;gap:14px"><img src="${P}compton-logo.png" style="height:46px"><img src="${base}assets/tanker-rent-logo.png" style="height:34px;padding-left:14px;border-left:1px solid #D5DBE5"></div>
      <div class="a lg" style="right:28px;top:22px"><b>Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</div>
      <div class="a" style="left:28px;top:76px;width:${SW - 56}px;height:3px;background:#E4611D"></div>
      <div class="a" style="left:28px;top:94px;width:${SW - 56}px;display:flex;justify-content:space-between;align-items:flex-start">
        <div class="lab">${esc(o.label)}</div><dl class="facts">${(o.facts || []).filter((r) => r[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>
      <div class="a bx" style="left:28px;top:170px;width:${SW - 56}px">${(o.boxes || []).map((b) => `<div class="box"><h4>${esc(b.title)}</h4>${dl(b.rows)}</div>`).join('')}</div>
      ${o.photo ? `<div class="a" style="left:${(SW - 380) / 2}px;top:350px;width:380px;height:220px">${o.cutout
        ? `<img src="${o.photo}" style="width:100%;height:100%;object-fit:contain;object-position:center bottom">`
        : `<img src="${o.photo}" style="width:100%;height:100%;object-fit:cover;border-radius:10px">`}</div>` : ''}
      ${o.body ? `<div class="a" style="left:28px;top:590px;width:${SW - 56}px;height:${FT - 606}px;overflow:hidden">${o.body}</div>` : ''}
      <div class="a" style="left:28px;top:${FT}px;width:${SW - 56}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:28px;top:${FT + 16}px;width:${SW - 56}px"><div style="font-size:15px;font-weight:700">STRAIGHTFORWARD ${SALE ? 'BUYING' : 'HIRE'} FROM <span style="color:#E4611D">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${BEN}</div></div>
      <div class="a" style="left:0;bottom:12px;width:${SW}px;text-align:center;font-size:8px;color:#9AA1AC">Tanker Rent UK Ltd, trading as Compton Tankers · Registered in England No. 04432719 · VAT No. GB 801534565 · www.comptontankers.com</div>
    </div>`;
  };
})(window);
