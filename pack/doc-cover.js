/* PAGE ONE for every Compton document (sales quote, hire quote, hire agreement, invoice) – one shared portrait A4 layout.
   Header: Compton | Tanker Rent logos left, legal line right, orange rule. Orange document label, picture at the top over the
   swoosh emblem, title and key figures, then the "Straightforward buying / hire from Compton Tankers" band as the footer.
   window.CT.docCover(o, base) → '<div class="sheet">…</div>'   window.CT.docCoverCSS → the CSS it needs.
   o = { kind:'sales'|'hire', label, meta, photo, cutout, title, sub1, sub2, big, bigNote, side:{title, rows:[[k,v]]}, note } */
(function (W) {
  W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ico = (k, s) => `<span data-ico="${k}" style="display:inline-block;width:${s}px;height:${s}px;flex:none"></span>`;
  const SW = 794, SH = 1123;
  W.CT.docCoverCSS = `.dc{font-family:'Poppins',Arial,sans-serif;color:#0B2A66}
    .dc .a{position:absolute}
    .dc .lg{font-size:10px;line-height:1.55;color:#6B7280;text-align:right}.dc .lg b{color:#0B2A66;font-weight:700}
    .dc .lab{background:#E4611D;color:#fff;font-weight:700;font-size:22px;height:42px;display:flex;align-items:center;padding:0 20px;white-space:nowrap}
    .dc .meta{font-size:10.5px;color:#6B7280;line-height:1.55}.dc .meta b{color:#0B2A66}
    .dc .ttl{font-size:34px;font-weight:700;letter-spacing:-.4px;line-height:1.12}
    .dc .s1{font-size:16px;font-weight:700;text-transform:uppercase;margin-top:8px}.dc .s2{font-size:15px;font-weight:700;color:#E4611D;text-transform:uppercase;margin-top:2px}
    .dc .big{font-size:46px;font-weight:700;color:#E4611D;letter-spacing:-1px;line-height:1;white-space:nowrap}.dc .big small{font-size:17px;color:#0B2A66;font-weight:600;letter-spacing:0}
    .dc .bn{font-size:10.5px;color:#6B7280;line-height:1.6;margin-top:8px}.dc .bn b{color:#0B2A66}
    .dc .sd{border:1px solid #E3E7EE;border-radius:6px;box-shadow:0 2px 6px rgba(22,70,152,.08);padding:10px 14px}
    .dc .sd h3{font-size:12px;font-weight:700;letter-spacing:.3px}.dc .sd .ul{width:44px;height:3px;background:#E4611D;margin:4px 0 4px}
    .dc .sd .kv{display:flex;justify-content:space-between;gap:12px;font-size:10px;padding:3px 0;border-bottom:1px solid #EEF0F4}.dc .sd .kv:last-child{border:0}.dc .sd .kv span{color:#6B7280;flex:none}.dc .sd .kv b{font-weight:600;text-align:right}
    .dc .ben{display:flex;gap:9px;align-items:flex-start}.dc .ben .bt{font-weight:700;font-size:11px;line-height:1.2}.dc .ben .bp{color:#6B7280;font-size:8.5px;line-height:1.35;margin-top:4px}`;

  W.CT.docCover = function (o, base) {
    const P = base + 'pack/brand-kit/', SALE = o.kind !== 'hire';
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`;
    const BEN = SALE
      ? ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to handover.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') + ben('terms', 'FLEXIBLE TERMS', 'Buy outright, rent to buy or hire.') + ben('export', 'UK OR WORLDWIDE EXPORT', 'We help arrange shipping and documents.')
      : ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to off-hire.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') + ben('terms', 'FLEXIBLE TERMS', 'Weekly, monthly or long-term hire.') + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Servicing, testing and breakdown support.');
    const side = o.side && o.side.rows ? o.side.rows.filter((r) => r[1]) : [];
    const PH_T = 150, PH_H = 400, FT = 940;   // picture top/height, footer band top
    return `<div class="sheet dc">
      <img class="a" src="${P}bg_swoosh.png" style="right:-170px;top:40px;height:640px">
      <div class="a" style="left:28px;top:16px;display:flex;align-items:center;gap:14px"><img src="${P}compton-logo.png" style="height:46px"><img src="${base}assets/tanker-rent-logo.png" style="height:34px;padding-left:14px;border-left:1px solid #D5DBE5"></div>
      <div class="a lg" style="right:28px;top:22px"><b>Tanker Rent UK Ltd</b>, trading as Compton Tankers<br>01525 371 707 · info@comptontankers.com</div>
      <div class="a" style="left:28px;top:76px;width:${SW - 56}px;height:3px;background:#E4611D"></div>
      <div class="a lab" style="left:28px;top:94px">${esc(o.label)}</div>
      <div class="a meta" style="right:28px;top:96px;text-align:right">${o.meta || ''}</div>
      ${o.photo ? `<div class="a" style="left:28px;top:${PH_T}px;width:${SW - 56}px;height:${PH_H}px">${o.cutout
        ? `<img src="${o.photo}" style="width:100%;height:100%;object-fit:contain;object-position:center bottom">`
        : `<img src="${o.photo}" style="width:100%;height:100%;object-fit:cover;border-radius:10px;box-shadow:0 4px 14px rgba(8,41,86,.2)">`}</div>` : ''}
      <div class="a" style="left:28px;top:${PH_T + PH_H + 22}px;width:${SW - 56}px">
        <div class="ttl dc_t">${esc(o.title)}</div>${o.sub1 ? `<div class="s1">${esc(o.sub1)}</div>` : ''}${o.sub2 ? `<div class="s2">${esc(o.sub2)}</div>` : ''}
        <div style="display:flex;gap:24px;margin-top:18px;align-items:flex-start">
          <div style="flex:1;min-width:0">${o.big ? `<div class="big">${o.big}</div>` : ''}${o.bigNote ? `<div class="bn">${o.bigNote}</div>` : ''}</div>
          ${side.length ? `<div class="sd" style="width:330px;flex:none"><h3>${esc(o.side.title || '')}</h3><div class="ul"></div>${side.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>` : ''}
        </div></div>
      <div class="a" style="left:28px;top:${FT}px;width:${SW - 56}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:28px;top:${FT + 16}px;width:${SW - 56}px"><div style="font-size:15px;font-weight:700">STRAIGHTFORWARD ${SALE ? 'BUYING' : 'HIRE'} FROM <span style="color:#E4611D">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${BEN}</div></div>
      <div class="a" style="left:0;bottom:12px;width:${SW}px;text-align:center;font-size:8px;color:#9AA1AC">Tanker Rent UK Ltd, trading as Compton Tankers · Registered in England No. 04432719 · VAT No. GB 801534565 · www.comptontankers.com</div>
    </div>`;
  };
})(window);
