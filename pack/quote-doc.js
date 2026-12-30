/* QUOTATION in the asset-pack style, portrait A4 – Poppins, navy and orange, cards with shadows, the cover swoosh,
   benefit band and contact footer from the sales pack.
   window.CT.quoteDoc(m, base) → full HTML document.  m = { q, kind:'sales'|'hire', who, lines, extras, unit, insp, print } */
(function (W) {
  W.CT = W.CT || {};
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const nl = (s) => esc(s).replace(/\n/g, '<br>');
  const AL = (s) => (W.CT.addrLines ? W.CT.addrLines(s) : esc(s || '').replace(/\n/g, '<br>')), COA = () => AL(W.CT.CO_ADDR || 'Compton’s Yard, Grovebury Road, Leighton Buzzard, Bedfordshire LU7 4TS');
  const gbp = (n) => '£' + Math.round(+n || 0).toLocaleString('en-GB');
  const gbp2 = (n) => '£' + (+n || 0).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fd = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  const ico = (k, s) => `<span data-ico="${k}" style="display:inline-block;width:${s}px;height:${s}px;flex:none"></span>`;
  const UK = '<svg viewBox="0 0 60 40" width="20" height="13"><rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="7"/></svg>';
  const ZA = '<svg viewBox="0 0 60 40" width="20" height="13"><rect width="60" height="20" fill="#DE3831"/><rect y="20" width="60" height="20" fill="#002395"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#fff" stroke-width="13"/><path d="M0 0L30 20H60M0 40L30 20" fill="none" stroke="#007A4D" stroke-width="8"/><path d="M0 4L20 20 0 36z" fill="#FFB612"/><path d="M0 8L14 20 0 32z" fill="#000"/></svg>';
  const C = { phone: '01525 371 707', mail: 'info@comptontankers.com', web: 'www.comptontankers.com' };
  const SHIP = [['Durban, South Africa', '£6,250'], ['Walvis Bay, Namibia', '£5,975'], ['Dar es Salaam, Tanzania', '£5,750'], ['Maputo, Mozambique', '£6,450'], ['Tema, Ghana', '£5,250'], ['Georgetown, Guyana', '£6,950'], ['Kingston, Jamaica', '£4,750'], ['Jebel Ali, UAE', '£3,850']];   // guide prices, as on the asset pack
  /* specification templates: the cards and lines every quote for this kind of unit shows, in this order.
     A line with no answer on the inspection shows "Available on request", so the page keeps the same shape. */
  const SPEC = {
    artic_petroleum: [
      ['VEHICLE', 'condition', ['Make', 'Model', 'Year of registration|Year', 'Chassis number (VIN)', 'Body type', 'Condition']],
      ['TANK &amp; EQUIPMENT', 'material', ['Tank material', 'Number of compartments', 'Tank insulation', 'API couplers', 'Vapour recovery', 'Control box (make / type)|Control box']],
      ['RUNNING GEAR', 'running', ['Axle layout', 'Suspension', 'Axle manufacturer', 'Brake type']],
      ['CERTIFICATES', 'certs', ['MOT expiry date=MOT', 'ADR expiry date=ADR', 'Safe loading pass expiry date=Safe loading pass', 'Tank test due date=Tank test', 'VTG plating expiry date=VTG plating']]],
    rigid_waste: [
      ['VEHICLE', 'condition', ['Make', 'Model', 'Year of registration|Year', 'Chassis number (VIN)', 'Body type', 'Condition', 'Mileage']],
      ['TANK &amp; EQUIPMENT', 'material', ['Vac pump make and model', 'Jetting pump make and model', 'Number of compartments', 'Compartment sizes (front to rear)', 'Tipping tank?|Tipping / discharge method', 'Rear door', 'Total plated capacity', 'Tank material']],   // worded exactly as the inspection asks
      ['RUNNING GEAR', 'running', ['Axle layout', 'Gearbox', 'Engine power', 'Emission class', 'Suspension', 'Tyre size', 'Tyre make(s)=Tyres']],
      ['CERTIFICATES &amp; PAPERWORK', 'certs', ['MOT expiry date=MOT', 'Tacho calibration due date=Tacho calibration', 'DVS star rating', 'V5C (logbook) present?=V5C logbook', 'Number of keys=Keys', 'Service history']]],
    rigid_combi: [   // combination (jet/vac) tankers – truck and body each get their own card
      ['VEHICLE', 'condition', ['Make', 'Model', 'Year of first registration|Year of registration|Year=Year', 'Chassis number (VIN)', 'Cab type', 'Axle layout+Rear steer / tag axle=Axle layout', 'Gearbox', 'Engine power+Emission class=Engine', 'Mileage', 'Condition']],
      ['BODY &amp; TANK', 'material', ['Body manufacturer', 'Body model', 'Body build year', 'Tank material', 'Sludge / waste compartment capacity=Waste capacity', 'Clean water capacity', 'Tipping / discharge method', 'Rear door', 'Loading boom (make)+Boom rotation and reach=Loading boom', 'Remote control']],
      ['VACUUM &amp; JETTING', 'jetting', ['Vac pump make and model=Vacuum pump', 'Vac pump type', 'Vacuum pump airflow=Vacuum airflow', 'Jetting pump make and model=Jetting pump', 'Jetting pressure+Jetting flow=Jetting output', 'Main hose reel (length / bore)=Main hose reel', 'Secondary hose reel (length / bore)=Second hose reel']],
      ['CERTIFICATES &amp; PAPERWORK', 'certs', ['MOT expiry date=MOT', 'Tacho calibration due date=Tacho calibration', 'DVS star rating', 'DVS permit (London)=DVS permit', 'V5C (logbook) present?=V5C logbook', 'Number of keys=Keys', 'Service history']]]
  };
  SPEC.artic_bitumen = [   // bitumen: heat, insulation and discharge are what the customer asks about first
    ['VEHICLE', 'condition', ['Make', 'Model', 'Year of registration|Year', 'Chassis number (VIN)', 'Axle layout', 'Condition']],
    ['TANK &amp; INSULATION', 'material', ['Total plated capacity|Water capacity=Capacity', 'Number of compartments=Compartments', 'Tank material', 'Material grade / specification=Material grade', 'Tank insulation=Insulation', 'Insulation thickness', 'Tank test pressure']],
    ['HEATING &amp; DISCHARGE', 'heat', ['Heating system', 'Burner make and model=Burner', 'Maximum product temperature=Max product temperature', 'Temperature gauges / control=Temperature control', 'Discharge method', 'Pump make and model=Pump', 'Heated pipework and valves=Heated pipework']],
    ['RUNNING GEAR &amp; CERTIFICATES', 'certs', ['Suspension', 'Brake type', 'ADR class / tank code=ADR tank code', 'MOT expiry date|MOT / annual test expiry date=MOT', 'ADR expiry date=ADR', 'Tank test due date=Tank test', 'VTG plating expiry date=VTG plating']]];
  SPEC.tractor_unit = [   // tractor units: the truck itself – engine and driveline, the cab, chassis and paperwork
    ['VEHICLE', 'condition', ['Make', 'Model', 'Year of registration|Year', 'Chassis number (VIN)', 'Mileage', 'Colour', 'Condition']],
    ['ENGINE &amp; DRIVELINE', 'running', ['Engine power', 'Engine capacity', 'Emission class', 'Gearbox', 'Axle layout', 'Suspension', 'Brake type', 'Wet kit fitted?=Wet kit']],
    ['CAB &amp; COMFORT', 'cab', ['Cab type=Cab', 'Bunks', 'Climate control / air con=Climate control', 'Fridge', 'Radio / sat nav', 'Sunroof / sunblind', 'Cruise control', 'Safety systems']],
    ['CHASSIS &amp; PAPERWORK', 'certs', ['Wheelbase', 'Fifth wheel', 'Plated weight (GVW / GTW)=Plated weight (GTW)', 'MOT expiry date|MOT / annual test expiry date=MOT', 'Tacho calibration due date=Tacho calibration', 'Service history', 'Warranty']]];
  SPEC.artic_water = [   // clean (drinking) water: approval and hygiene first, no ADR
    ['VEHICLE', 'condition', ['Make', 'Model', 'Year of registration|Year', 'Chassis number (VIN)', 'Axle layout', 'Condition']],
    ['TANK', 'material', ['Total plated capacity|Water capacity=Capacity', 'Number of compartments=Compartments', 'Tank material', 'Material grade / specification=Material grade', 'Internal finish', 'Baffles / surge plates=Baffles', 'Manways (number / size / type)=Manways']],
    ['APPROVAL &amp; DISCHARGE', 'tick', ['Water approval', 'Outlet valve / connection=Outlet', 'Pump make and model=Pump', 'Vent / breather', 'Sample valve', 'Cleaning (CIP / spray ball)=Cleaning']],
    ['RUNNING GEAR &amp; CERTIFICATES', 'certs', ['Suspension', 'Brake type', 'Axle manufacturer', 'MOT expiry date|MOT / annual test expiry date=MOT', 'Tank test due date=Tank test', 'VTG plating expiry date=VTG plating']]];
  const degC = (v) => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? String(v).trim() + '°C' : String(v || '')), mmOf = (v) => (/^\d+(\.\d+)?$/.test(String(v).trim()) ? String(v).trim() + ' mm' : String(v || ''));
  const isBit = (vt, txt) => vt === 'artic_bitumen' || /bitumen/i.test(txt || '');
  SPEC.rigid_recycler = SPEC.rigid_combi; SPEC.rigid_adr_waste = SPEC.rigid_waste;   // recyclers quote like combis, ADR waste like waste
  W.CT.quoteSpec = SPEC;   // the quote layout for each kind of unit – the Spec library asks its questions in this order
  /* a plain-English description of a unit, drafted from its inspection answers (used on quotes and as the starting point on the stock record) */
  W.CT.draftUnitDesc = function (rows, date, typeLabel) {
    const NA = /^(skipped|skip|n\/a|not available|none|-|available on request|on request)$/i;
    const ok = (rows || []).filter(([g, , v]) => !/^job$/i.test(g) && String(v ?? '').trim() && !NA.test(String(v).trim()));
    const pick = (re) => { const r = ok.find(([, l]) => re.test(l)); if (!r) return ''; const v = String(r[2]).trim().replace(/\s+/g, ' '); return /^[A-Z][A-Z\s-]{3,}$/.test(v) ? v.charAt(0) + v.slice(1).toLowerCase() : v; };
    const compRaw = pick(/compartment sizes/i), comps = compRaw ? compRaw.split('=')[0].split('/').map((x) => +String(x).replace(/[^\d.]/g, '')).filter((x) => x > 0) : [];
    const CU = /gal|\dg\b|\dg$/i.test(compRaw) ? ' gallons' : ' L';
    const compTotal = comps.reduce((t, x) => t + x, 0), capTxt = pick(/total plated capacity|^capacity/i) || (compTotal ? compTotal.toLocaleString('en-GB') + CU : '');
    const susp = pick(/^suspension/i), axle = pick(/axle layout/i), axm = pick(/axle manufacturer/i);
    const mk = pick(/^make$/i), md = pick(/^model$/i), yr = pick(/^year/i), body = pick(/body type/i) || typeLabel || '';
    const what = [yr, mk, md && !body.toLowerCase().includes(md.toLowerCase()) ? md : '', body.toLowerCase()].filter(Boolean).join(' ').replace(/\s+/g, ' ');
    const tm = pick(/tank material/i), tank = [tm ? (/^[aeiou]/i.test(tm) ? 'an ' : 'a ') + tm.toLowerCase() + ' tank' : '', capTxt ? capTxt + ' total' + (comps.length > 1 ? ' across ' + comps.length + ' compartments' : '') : ''].filter(Boolean).join(', ');
    const gear = [axle ? axle.toLowerCase() : '', axm, 'running gear'].filter(Boolean).join(' ') + (susp ? ' on ' + susp.toLowerCase() + ' suspension' : '') + (pick(/brake type/i) ? ' with ' + pick(/brake type/i).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase()) + (/brake/i.test(pick(/brake type/i)) ? '' : ' brakes') : '');
    const pump = pick(/vac pump make/i).replace(/\.$/, ''), eng = [pick(/engine power/i), pick(/emission class/i), pick(/^gearbox$/i) ? pick(/^gearbox$/i).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase()) + ' gearbox' : ''].filter(Boolean).join(', ');
    const cond = pick(/^condition$/i);
    const bodyMk = [pick(/body manufacturer/i), pick(/body model/i)].filter(Boolean).join(' '), bodyYr = pick(/body build year/i);
    const waste = pick(/sludge|waste compartment capacity/i), water = pick(/clean water capacity/i);
    const vac = [pump, pick(/vac pump type/i) ? pick(/vac pump type/i).toLowerCase() : ''].filter(Boolean).join(', '), cfm = pick(/vacuum pump airflow/i);
    const jet = pick(/jetting pump make/i), jp = pick(/jetting pressure/i), jf = pick(/jetting flow/i), r1 = pick(/main hose reel/i), r2 = pick(/secondary hose reel/i);
    const boom = pick(/loading boom/i), brr = pick(/boom rotation/i), rc = pick(/remote control/i);
    const combi = !!(water || jet);
    const combiTxt = combi ? [bodyMk ? bodyMk + ' body' + (bodyYr ? ' (' + bodyYr + ')' : '') + (waste || water ? ' carrying ' + [waste ? waste + ' waste' : '', water ? water + ' clean water' : ''].filter(Boolean).join(' and ') : '') + '.' : '',
      vac ? vac.charAt(0).toUpperCase() + vac.slice(1) + ' vacuum pump' + (cfm ? ' (' + cfm + ')' : '') + '.' : '',
      jet ? jet + ' jetting pump' + (jp || jf ? ' at ' + [jp, jf].filter(Boolean).join(' / ') : '') + (r1 || r2 ? ', with ' + [r1 ? r1 + ' main' : '', r2 ? r2 + ' secondary' : ''].filter(Boolean).join(' and ') + ' hose reels' : '') + '.' : '',
      boom ? boom + ' loading boom' + (brr ? ', ' + String(brr).replace(/\s*deg(rees?)?\b/i, '°') + ' rotation' : '') + (rc ? ', ' + rc.toLowerCase() + ' remote control' : '') + '.' : ''].filter(Boolean).join(' ') : '';
    const what2 = combi ? [yr, mk, md, 'combination (jet/vac) tanker'].filter(Boolean).join(' ') : what;
    if (pick(/^cab type/i) || /tractor/i.test([body, typeLabel].join(' '))) {   // tractor units: engine, cab and equipment
      const cab = pick(/^cab type/i), bunks = pick(/^bunks/i), list = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '');
      const lc = (v) => String(v).replace(/^[A-Z](?![A-Z])/, (c) => c.toLowerCase());
      const kit = [bunks === '2' ? 'two bunks' : '', /^(climate|air)/i.test(pick(/climate control/i)) ? lc(pick(/climate control/i)) : '', pick(/^fridge/i) ? lc(pick(/^fridge/i)) : '', pick(/radio/i) ? lc(pick(/radio/i)) : '', pick(/sunroof/i) ? lc(pick(/sunroof/i)) : '', /^y/i.test(pick(/cruise control/i)) ? 'cruise control' : ''].filter(Boolean);
      const md2 = md && mk && md.toLowerCase().startsWith(mk.toLowerCase()) ? md : [mk, md].filter(Boolean).join(' ');
      const w = [yr, md2, /tractor/i.test(md2) ? '' : 'tractor unit'].filter(Boolean).join(' ');
      const engT = [pick(/engine power/i), pick(/engine capacity/i), pick(/emission class/i), pick(/^gearbox$/i) ? lc(pick(/^gearbox$/i)) + ' gearbox' : ''].filter(Boolean).join(', ');
      const mil = pick(/^mileage/i), milT = mil ? (/^\d{4,}$/.test(mil.replace(/,/g, '')) ? (+mil.replace(/,/g, '')).toLocaleString('en-GB') : mil) + (/mile|km/i.test(mil) ? '' : ' miles') : '';
      return [w ? w.charAt(0).toUpperCase() + w.slice(1) + '.' : '', engT ? engT.charAt(0).toUpperCase() + engT.slice(1) + '.' : '',
        cab ? cab + ' cab' + (kit.length ? ' with ' + list(kit) : '') + '.' : kit.length ? 'Fitted with ' + list(kit) + '.' : '', pick(/safety systems/i) ? pick(/safety systems/i) + '.' : '',
        [pick(/fifth wheel/i) ? pick(/fifth wheel/i) + ' fifth wheel' : '', /^y/i.test(pick(/wet kit/i)) ? 'wet kit fitted' : ''].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase()) + ([pick(/fifth wheel/i), /^y/i.test(pick(/wet kit/i))].some(Boolean) ? '.' : ''),
        milT ? 'Showing ' + milT + '.' : '', axle || susp ? gear.charAt(0).toUpperCase() + gear.slice(1) + '.' : '',
        cond && !/^new$/i.test(cond) ? 'In ' + cond.replace(/^used\s*[–-]\s*(.*)$/i, '$1 used').toLowerCase() + ' condition' + (date ? ', inspected by Compton Tankers on ' + date : '') + '.' : date ? 'Inspected by Compton Tankers on ' + date + '.' : '', /^new$/i.test(cond) || !cond && !date ? '' : 'Sold as seen.'].filter(Boolean).join(' ');
    }
    if (pick(/^water approval/i) || /clean water|drinking water/i.test([body, typeLabel].join(' '))) {   // clean water: approval and hygiene first
      const ap = pick(/^water approval/i), gr = pick(/material grade/i), fin = pick(/^internal finish/i), out = pick(/^outlet valve/i), pp = pick(/^pump make/i), sv = pick(/^sample valve/i);
      const w = [/^new$/i.test(cond) && !/^\d{4}$/.test(yr) ? 'new' : yr, mk, md, /water/i.test(md) ? '' : 'clean water tanker'].filter(Boolean).join(' ').replace(/\s+/g, ' ');
      return [w.charAt(0).toUpperCase() + w.slice(1) + (capTxt ? ', ' + capTxt : '') + '.', ap && !/^not/i.test(ap) ? ap.replace(/approved$/i, 'approved for drinking water') + '.' : '',
        gr || tm ? (gr ? gr.split(';')[0].replace(/\s*barrel$/i, '') : tm) + ' tank' + (fin ? ' – internal finish ' + fin.charAt(0).toLowerCase() + fin.slice(1).replace(/;/g, ',') : '') + '.' : '', out ? 'Outlet: ' + out + (pp && !/^(none|no)\b/i.test(pp) ? '; ' + pp + ' pump' : '') + (/^y/i.test(sv) ? ', with sample valve' : '') + '.' : '',
        axle || susp ? gear.charAt(0).toUpperCase() + gear.slice(1) + '.' : '',
        cond && !/^new$/i.test(cond) ? 'In ' + cond.replace(/^used\s*[–-]\s*(.*)$/i, '$1 used').toLowerCase() + ' condition' + (date ? ', inspected by Compton Tankers on ' + date : '') + '.' : date ? 'Inspected by Compton Tankers on ' + date + '.' : '', /^new$/i.test(cond) || !cond && !date ? '' : 'Sold as seen.'].filter(Boolean).join(' ');
    }
    if (isBit('', [body, typeLabel].join(' ')) || pick(/^heating system/i)) {   // bitumen: the heat story first
      const heat = pick(/^heating system/i), burner = pick(/^burner make/i), maxT = degC(pick(/maximum product temperature/i)), th = mmOf(pick(/insulation thickness/i)), clad = pick(/^cladding/i), dis = pick(/^discharge method/i), pp = pick(/^pump make/i), hp = pick(/heated pipework/i);
      const w = [/^new$/i.test(cond) && !/^\d{4}$/.test(yr) ? 'new' : yr, mk, md, /bitumen/i.test(md) ? '' : 'bitumen tanker'].filter((x) => x && !/^new$/i.test(x) || x === 'new').join(' ').replace(/\s+/g, ' ');
      return [w.charAt(0).toUpperCase() + w.slice(1) + (tank ? ' with ' + tank : '') + '.', th || clad ? 'Insulated with ' + [th, clad ? clad.toLowerCase() + ' cladding' : ''].filter(Boolean).join(' under ') + '.' : '',
        heat && !/^none$/i.test(heat) ? 'Heated by ' + heat.toLowerCase() + (burner && !/^(none|no)\b/i.test(burner) ? ' (' + burner + ')' : '') + (maxT ? ', holding product at up to ' + maxT : '') + '.' : maxT ? 'Rated for product at up to ' + maxT + '.' : '',
        dis || pp ? (dis || 'Pump') + ' discharge' + (pp && !/^(none|no)\b/i.test(pp) ? ' – ' + pp : '') + (/^y/i.test(hp) ? ', with heated pipework and valves' : '') + '.' : '',
        axle || susp ? gear.charAt(0).toUpperCase() + gear.slice(1) + '.' : '',
        cond && !/^new$/i.test(cond) ? 'In ' + cond.replace(/^used\s*[–-]\s*(.*)$/i, '$1 used').toLowerCase() + ' condition' + (date ? ', inspected by Compton Tankers on ' + date : '') + '.' : date ? 'Inspected by Compton Tankers on ' + date + '.' : '', /^new$/i.test(cond) || !cond && !date ? '' : 'Sold as seen.'].filter(Boolean).join(' ');
    }
    return [what2 ? what2.charAt(0).toUpperCase() + what2.slice(1) + (!combi && tank ? ' with ' + tank : '') + '.' : '', combi ? combiTxt : pump ? pump + ' vacuum pump.' : '', eng ? eng.charAt(0).toUpperCase() + eng.slice(1) + '.' : '', pick(/^mileage/i) ? 'Showing ' + pick(/^mileage/i).replace(/^(\d{4,})$/, (m) => (+m).toLocaleString('en-GB')) + (/mile|km/i.test(pick(/^mileage/i)) ? '' : ' miles') + '.' : '', /^y/i.test(pick(/wet kit/i)) ? 'Wet kit fitted.' : '', axle || susp ? gear.charAt(0).toUpperCase() + gear.slice(1) + '.' : '',
      cond ? 'In ' + cond.replace(/^used\s*[–-]\s*(.*)$/i, '$1 used').toLowerCase() + ' condition' + (date ? ', inspected by Compton Tankers on ' + date : '') + '.' : date ? 'Inspected by Compton Tankers on ' + date + '.' : '', /^new$/i.test(cond) ? '' : 'Sold as seen.'].filter(Boolean).join(' ');
  };
  /* everything the quote's "About this unit" page shows, worked out once – also saved with the quote for the online quote page */
  W.CT.unitSpec = function (U, ins) {
    U = U || {};
    const NA = /^(skipped|skip|n\/a|not available|none|-|available on request|on request)$/i;
    const tidy = (v) => { v = String(v ?? '').trim().replace(/\s+/g, ' '); return /^[A-Z][A-Z\s-]{3,}$/.test(v) ? v.charAt(0) + v.slice(1).toLowerCase() : v; };
    // details only read from a manufacturer's spec (and the "From the spec" list) stay off quotes, so the documents keep their layout
    const SPECONLY = /^(material grade|shell thickness|end \/ dished end thickness|tank diameter|manways|baffles|valves and pipework|hose tubes|walkway|lighting and beacons|paint \/ finish|design code|certificates supplied|certificate \/ approval number|last tank test date|warranty)/i;
    const rowsAll = ins ? ins.rows.filter(([g, l]) => !/video|inspector|reg match|inspection date|registration \/ id|vehicle type|location/i.test(l) && !/^job$|walkaround|^from the spec$/i.test(g) && !SPECONLY.test(l)) : [];
    const rowsOk = rowsAll.filter(([, , v]) => String(v ?? '').trim() && !NA.test(String(v).trim())).map(([g, l, v]) => [g, l, /^\d{4,}$/.test(String(v).trim()) && /mileage|km|hours/i.test(l) ? (+v).toLocaleString('en-GB') : tidy(v)]);
    const pick = (re) => { const r = rowsOk.find(([, l]) => re.test(l)); return r ? String(r[2]) : ''; };
    const onReq = rowsAll.filter(([g, , v]) => /certificat|date/i.test(g) && /on request/i.test(String(v))).map(([, l]) => l.replace(/ (expiry|due) date$/i, '').replace(/ date$/i, ''));
    // compartments: "7,600 L / 7,600 L / … = 42,800 L"
    const compRaw = pick(/compartment sizes/i), comps = compRaw ? compRaw.split('=')[0].split('/').map((x) => +String(x).replace(/[^\d.]/g, '')).filter((x) => x > 0) : [];
    const CU = /gal|\dg\b|\dg$/i.test(compRaw) ? ' gallons' : ' L';   // sizes may be given in gallons ("3200g")
    const compTotal = comps.reduce((t, x) => t + x, 0), capTxt = pick(/total plated capacity|^capacity/i) || (compTotal ? compTotal.toLocaleString('en-GB') + CU : '');
    const nComp = pick(/number of compartments/i) || (comps.length ? String(comps.length) : '');
    const axle = [pick(/axle layout/i), pick(/axle manufacturer/i)].filter(Boolean).join(' · '), susp = pick(/^suspension/i), HLPUMP = pick(/vac pump make/i).split(/\s[-–]\s|,/)[0].replace(/\.$/, '');
    const wasteC = pick(/sludge|waste compartment capacity/i), waterC = pick(/clean water capacity/i), jetP = [pick(/jetting pressure/i), pick(/jetting flow/i)].filter(Boolean).join(' · ');
    const short = (v) => String(v || '').split(/\s[-–]\s|,|\(/)[0].trim(), deg = (v) => String(v || '').replace(/\s*deg(rees?)?\b/i, '°');
    const BIT = isBit(U.vtype, [U.type, U.title].join(' ')) || !!pick(/^heating system/i);
    const WAT = U.vtype === 'artic_water' || !!pick(/^water approval/i);
    const pickAny = (re) => { const r = ins && ins.rows.find(([, l, v]) => re.test(l) && String(v ?? '').trim() && !NA.test(String(v).trim())); return r ? tidy(r[2]) : ''; };   // spec-only details too
    const TRAC = U.vtype === 'tractor_unit' || /tractor/i.test([U.type, U.title].join(' '));
    const mil = pick(/^mileage/i), milT = mil ? (/^\d{4,}$/.test(mil.replace(/,/g, '')) ? (+mil.replace(/,/g, '')).toLocaleString('en-GB') : mil) + (/mile|km/i.test(mil) ? '' : ' miles') : '';
    const HL = TRAC ? [['running', pick(/engine power/i), 'Engine'], ['cab', pick(/^cab type/i), 'Cab'], ['condition', pick(/emission class/i), 'Emissions'], ['weights', pick(/axle layout/i), 'Axles'], ['year', milT, 'Mileage'], ['running', pick(/^gearbox$/i), 'Gearbox'], ['pump', /^y/i.test(pick(/wet kit/i)) ? 'Wet kit' : '', 'Fitted'], ['year', pick(/^year/i), 'Year']].filter((h) => h[1]).slice(0, 5)
      : WAT ? [['capacity', capTxt, nComp && nComp !== '1' ? nComp + ' compartments' : 'Capacity'], ['tick', pick(/^water approval/i).replace(/\s*approved$/i, ''), 'Drinking water approval'], ['material', (pickAny(/material grade/i) || pick(/tank material/i)).split(/[;,]/)[0].replace(/stainless steel/i, 'stainless').replace(/ barrel$/i, ''), 'Tank'],
        ['running', axle, susp ? susp + ' suspension' : 'Running gear'], ['year', pick(/^year/i), 'Year']].filter((h) => h[1]).slice(0, 5)
      : BIT ? [['capacity', capTxt, nComp && nComp !== '1' ? nComp + ' compartments' : 'Capacity'], ['heat', pick(/^heating system/i).split('(')[0].trim(), 'Heating'], ['adr', degC(pick(/maximum product temperature/i)), 'Max product temp'],
        ['material', (mmOf(pick(/insulation thickness/i)).match(/^[\d.]+\s*mm/) || [mmOf(pick(/insulation thickness/i))])[0] || pick(/^tank insulation/i), 'Insulation'], ['running', axle, susp ? susp + ' suspension' : 'Running gear'], ['year', pick(/^year/i), 'Year']].filter((h) => h[1]).slice(0, 5)
      : U.vtype === 'rigid_combi' || (waterC && pick(/jetting pump/i)) ? [['capacity', [wasteC ? wasteC.trim() + (waterC ? ' waste' : '') : '', waterC ? waterC.trim() + (wasteC ? ' water' : '') : ''].filter(Boolean).join(' + '), 'Tank capacity'],
        ['pump', pick(/vac pump make$|vac pump make \(?make/i) || short(pick(/vac pump make/i)).split(' ')[0], [pick(/vac pump type/i), pick(/vacuum pump airflow/i)].filter(Boolean).join(' · ') || 'Vacuum pump'],
        ['jetting', short(pick(/jetting pump make/i)), jetP || 'Jetting pump'],
        ['boom', short(pick(/loading boom/i)), pick(/boom rotation/i) ? deg(pick(/boom rotation/i)) + ' rotation' : 'Loading boom'],
        ['running', [pick(/axle layout/i), pick(/engine power/i)].filter(Boolean).join(' · '), 'Chassis']].filter((h) => h[1]).slice(0, 5): [['capacity', capTxt, 'Capacity'], ['compartments', nComp && nComp !== '1' ? nComp : '', 'Compartments'], ['material', pick(/tank material/i), 'Tank'], ['running', axle, susp ? susp + ' suspension' : 'Running gear'], ['pump', HLPUMP, 'Vac pump'], ['year', pick(/^year/i), 'Year'], ['condition', pick(/^condition$/i).replace(/^used\s*[–-]\s*/i, ''), 'Condition']].filter((h) => h[1]).slice(0, 5);
    // a written description: the one saved on the stock record, otherwise drafted from the inspection
    const autoLine = /inspected .* full report attached|sold as seen$/i.test(String(U.long || '').trim()) && String(U.long || '').length < 200;
    const draftDesc = () => W.CT.draftUnitDesc(ins ? ins.rows : [], ins ? ins.date : '', U.type);
    const desc0 = U.long && !autoLine ? U.long : draftDesc(), desc = U.hire ? desc0.replace(/\s*Sold as seen\.?/gi, '').trim() : desc0;   // hire units are not sold
    const MAP = [['VEHICLE', 'condition', /^vehicle$/i], ['TANK &amp; EQUIPMENT', 'material', /tank|equipment|pump|vacuum|jetting/i], ['RUNNING GEAR', 'running', /chassis|driveline|tyre|axle|brake|engine/i], ['CERTIFICATES', 'certs', /certificat|dates/i], ['WEIGHTS &amp; DIMENSIONS', 'dimensions', /weight|dimension/i], ['PAPERWORK &amp; KEYS', 'answers', /paperwork|keys|history/i]];
    const RG = /axle|suspension|brake|tyre|landing leg|gearbox|engine|mileage/i, whereG = (g, l) => (RG.test(l) ? 2 : MAP.findIndex(([, , re]) => re.test(g)));
    const ALWAYS = (g, l) => /certificat|dates/i.test(g) || /api coupler|vapour recovery|control box|tank insulation/i.test(l);   // listed even when blank, so the page keeps its shape
    const shown = rowsAll.filter(([g, l, v]) => !/compartment sizes/i.test(l) && (rowsOk.some((r) => r[0] === g && r[1] === l) || ALWAYS(g, l)))
      .map(([g, l, v]) => { const ok = rowsOk.find((r) => r[0] === g && r[1] === l); return [g, /certificat|dates/i.test(g) ? l.replace(/ (expiry|due) date$/i, '').replace(/ date$/i, '') : l, ok ? ok[2] : 'Available on request']; });
    const groups = MAP.map(([t, k], i) => ({ t, k, rows: shown.filter(([g, l]) => whereG(g, l) === i).sort((a, b) => (a[2] === 'Available on request') - (b[2] === 'Available on request')) }));
    shown.forEach((r) => { if (whereG(r[0], r[1]) < 0) groups[0].rows.push(r); });
    const TPL = SPEC[U.vtype];
    if (TPL) {   // the set template for this kind of unit replaces the inspection's own grouping
      const rowsT = ins ? ins.rows.filter(([g, l, v]) => !/^job$|walkaround/i.test(g) && String(v ?? '').trim() && !NA.test(String(v).trim()) && !/^not stated$/i.test(String(v).trim())).map(([g, l, v]) => [g, l, tidy(v)]) : [];   // the template may show spec-only details too
      const find1 = (alts) => { for (const a of alts.split('|')) { const r = rowsOk.find(([, l]) => l.toLowerCase() === a.toLowerCase()) || rowsT.find(([, l]) => l.toLowerCase() === a.toLowerCase()); if (r) return r[2]; } return ''; };
      const find = (alts) => alts.split('+').map((a) => { const v = find1(a); return /rear steer|tag axle/i.test(a) ? (/^y/i.test(v) ? 'rear steer' : '') : /rotation/i.test(a) && v ? String(v).replace(/\s*deg(rees?)?\b/i, '°') + ' rotation' : v; }).filter(Boolean).join(' · ');
      groups.length = 0; TPL.forEach(([t, k, lines]) => groups.push({ t, k, rows: lines.filter((x) => !(ins && ins.typical && /vin|chassis n|mileage|registration$/i.test(x.split('=')[0]) && !/year/i.test(x)) && !(/chassis number \(vin\)/i.test(x) && !find(x.split('=')[0]))).map((x) => { const [alts, shownAs] = x.split('='); let v = find(alts); if (v && /insulation thickness/i.test(alts)) v = mmOf(v); if (v && /weight/i.test(alts) && /^\d{3,}$/.test(String(v).replace(/,/g, ''))) v = (+String(v).replace(/,/g, '')).toLocaleString('en-GB') + ' kg'; if (v && /wheelbase/i.test(alts) && /^\d{3,}$/.test(String(v).replace(/,/g, ''))) v = (+String(v).replace(/,/g, '')).toLocaleString('en-GB') + ' mm'; if (v && /product temperature/i.test(alts)) v = degC(v); return ['', shownAs || alts.split('|')[0], v || 'Available on request']; }) }));
    }
    return { pick, BIT, desc, HL, comps, CU, compTotal, groups, has: !!(U.long || rowsOk.length), sub: ins && ins.typical ? 'Typical unit – the one supplied may differ in detail' : ins && ins.status === 'spec' ? 'To the manufacturer’s specification' : ins ? 'Inspected ' + ins.date + (ins.status === 'reviewed' ? ' · checked by Compton Tankers' : '') : '' };
  };
  const SW = 794, SH = 1123;   // A4 at 96 dpi
  const CSS = `@page{size:A4;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body{background:#fff}
    body{font-family:'Poppins',Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact;color:#0B2A66}
    :root{--dk:#0B2A66;--or:#E4611D;--grey:#6B7280;--line:#E3E7EE}
    .sheet{width:${SW}px;height:${SH}px;overflow:hidden;position:relative;break-after:page;background:#fff}.sheet:last-child{break-after:auto}
    .a{position:absolute}.rule{position:absolute;height:2px;background:var(--or);left:20px;width:${SW - 40}px;top:72px}
    .card{background:#fff;border:1px solid var(--line);border-radius:6px;box-shadow:0 2px 6px rgba(22,70,152,.08);padding:11px 16px;overflow:hidden}
    .hd{display:flex;align-items:center;gap:10px;margin-bottom:4px}.hd h3{font-size:14.5px;color:var(--dk);font-weight:700}.ul{width:52px;height:4px;background:var(--or);margin:0 0 6px}
    .kv{display:flex;justify-content:space-between;gap:12px;font-size:10.5px;line-height:1.3;padding:4px 0;border-bottom:1px solid #EEF0F4;break-inside:avoid}.kv:last-child{border:0}.kv span{color:var(--grey);flex:none}.kv b{color:var(--dk);font-weight:600;text-align:right}
    .p2 .kv{padding:3px 0}.sc{padding:12px 16px}.sc .kv{padding:5px 0;font-size:10.5px}.p2 ul.tm li{font-size:9.5px;line-height:1.4;padding:1px 0 1px 14px}.p2 ul.tm li:before{top:7px}.p2 .card{padding:10px 16px}
    .body{color:var(--grey);line-height:1.65}.pic{object-fit:cover;border-radius:10px;box-shadow:0 4px 14px rgba(8,41,86,.2);display:block;width:100%}
    .stack{position:absolute;left:20px;right:20px;display:flex;flex-direction:column;gap:10px}.stack>*{flex:none}.row{display:flex;gap:12px}.row>*{flex:1;min-width:0}
    table.li{width:100%;border-collapse:collapse;font-size:12.5px;color:var(--dk)}.li th{background:#0B2A66;color:#fff;font-weight:600;font-size:11px;padding:8px 10px;text-align:right}.li th:first-child{text-align:left;border-radius:5px 0 0 5px}.li th:last-child{border-radius:0 5px 5px 0}
    .li td{padding:10px;border-bottom:1px solid #EEF0F4;vertical-align:top;text-align:right;white-space:nowrap}.li td:first-child{text-align:left;white-space:normal}.li .d{color:#4B5563;font-size:11px;line-height:1.5;margin-top:4px;white-space:normal}
    .li tr.sub td{color:var(--or);font-weight:700;font-size:11px;letter-spacing:.4px;padding-top:12px;border-bottom:0}
    .ib{display:flex;gap:8px;min-width:0}.ib>div{flex:1 1 0!important;min-width:0}.tots{display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap}.tots div{border:1px solid var(--line);border-radius:6px;padding:6px 12px;text-align:right;white-space:nowrap}.tots span{display:block;font-size:8.5px;color:var(--grey);text-transform:uppercase;letter-spacing:.4px}.tots b{font-size:13px;color:var(--dk)}
    .tots .m{background:#0B2A66;border-color:#0B2A66}.tots .m span{color:#FDBA8C}.tots .m b{color:#fff;font-size:18px}.tots .m i{display:block;font-style:normal;font-size:8.5px;color:#CBD5E1}
    ul.tm{list-style:none}ul.tm li{font-size:10px;color:var(--dk);line-height:1.45;padding:2px 0 2px 14px;position:relative;break-inside:avoid}ul.tm li:before{content:'';position:absolute;left:2px;top:9px;width:5px;height:5px;border-radius:50%;background:var(--or)}
    .sig{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px 18px;margin-top:6px}.sig div{border-bottom:1px solid #94A3B8;height:44px;font-size:9px;color:var(--grey)}
    .cols{column-count:2;column-gap:26px}.cols .grp{break-inside:avoid;margin-bottom:12px}.cols .gh{font-size:10px;font-weight:700;color:var(--or);letter-spacing:.3px;margin-bottom:2px;text-transform:uppercase}
    .ben{display:flex;gap:9px;align-items:flex-start}.ben .bt{color:var(--dk);font-weight:700;font-size:11px;line-height:1.2}.ben .bp{color:var(--grey);font-size:8.5px;line-height:1.35;margin-top:4px}
    .h1{font-size:26px;font-weight:700;color:var(--dk);letter-spacing:-.3px;line-height:1.15}.or{font-size:10.5px;font-weight:700;color:var(--or);letter-spacing:.3px}
    @media screen{body{background:#e4e8ef}.sheet{margin:18px auto;box-shadow:0 4px 18px rgba(8,41,86,.18)}}@media print{.sheet{margin:0!important;box-shadow:none!important}}.cap .sheet{margin:0!important;box-shadow:none!important}`;


  /* Printing on a phone: phone browsers ignore the A4 page size, add their own margins and headers and split every page in two.
     So on a phone the document is turned into a real A4 PDF here instead (each page as a compact JPEG) and downloaded. */
  const PRINT_JS = `var CTPDF=null;function ctMob(){return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent)||(window.matchMedia&&matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<900);}
    function ctLib(u){return new Promise(function(r,j){var s=document.createElement('script');s.src=u;s.onload=r;s.onerror=function(){j(new Error('could not load '+u))};document.head.appendChild(s);});}
    function ctBar(){var b=document.getElementById('ct_dl');if(b)return b;b=document.createElement('div');b.id='ct_dl';b.style.cssText='position:fixed;left:0;right:0;bottom:0;z-index:99;background:#0B2A66;padding:12px 14px calc(12px + env(safe-area-inset-bottom));text-align:center;box-shadow:0 -4px 16px rgba(0,0,0,.25)';
      b.innerHTML='<button id="ct_dlb" disabled style="width:100%;max-width:420px;font:700 17px Poppins,Arial;color:#fff;background:#F15C16;border:0;border-radius:10px;padding:14px;opacity:.7">Preparing your PDF…</button><div id="ct_dlm" style="color:#cfd8ea;font:500 12px Poppins,Arial;margin-top:6px"></div>';document.body.appendChild(b);document.body.style.paddingBottom='110px';
      document.getElementById('ct_dlb').onclick=ctSave;return b;}
    async function ctBuild(){var m=function(t){var e=document.getElementById('ct_dlm');if(e)e.textContent=t;};
      if(!window.html2canvas)await ctLib('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');if(!window.jspdf)await ctLib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      document.body.classList.add('cap');
      /* a map drawn in SVG with a photo inside: turned into a plain picture first, so the photo comes through */
      var swap=[];for(const sv of [].slice.call(document.querySelectorAll('.sheet svg'))){var ims=sv.querySelectorAll('image');if(!ims.length)continue;
        for(const im of [].slice.call(ims)){var h=im.getAttribute('href')||im.getAttribute('xlink:href');if(h&&!/^data:/.test(h)){try{var bl=await (await fetch(h)).blob();var du=await new Promise(function(r){var fr=new FileReader();fr.onload=function(){r(fr.result)};fr.readAsDataURL(bl);});im.setAttribute('href',du);}catch(e){}}}
        var bx=sv.getBoundingClientRect(),cl=sv.cloneNode(true);cl.setAttribute('xmlns','http://www.w3.org/2000/svg');cl.setAttribute('width',bx.width);cl.setAttribute('height',bx.height);
        var img=new Image();img.style.cssText='display:block;width:'+bx.width+'px;height:'+bx.height+'px;border-radius:8px';await new Promise(function(r){img.onload=r;img.onerror=r;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(cl));});
        sv.parentNode.replaceChild(img,sv);swap.push([img,sv]);}
      var S=[].slice.call(document.querySelectorAll('.sheet')),pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
      for(var i=0;i<S.length;i++){m('Making your PDF… page '+(i+1)+' of '+S.length);var c=await window.html2canvas(S[i],{scale:1.6,backgroundColor:'#ffffff',useCORS:true,logging:false,windowWidth:820});if(i)pdf.addPage('a4');pdf.addImage(c.toDataURL('image/jpeg',0.8),'JPEG',0,0,210,297);}
      document.body.classList.remove('cap');swap.forEach(function(p){p[0].parentNode.replaceChild(p[1],p[0]);});
      var name=(document.title||'document').replace(/[^A-Za-z0-9 _-]+/g,' ').replace(/\\s+/g,' ').trim()+'.pdf',blob=pdf.output('blob');return {name:name,blob:blob,url:URL.createObjectURL(blob)};}
    /* the button: share sheet on a phone (Save to Files, WhatsApp, email…), otherwise a normal download, otherwise open the PDF */
    async function ctSave(){if(!CTPDF)return;var f=null;try{f=new File([CTPDF.blob],CTPDF.name,{type:'application/pdf'});}catch(e){}
      if(f&&navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:CTPDF.name});return;}catch(e){if(e&&e.name==='AbortError')return;}}
      var a=document.createElement('a');a.href=CTPDF.url;a.download=CTPDF.name;document.body.appendChild(a);a.click();a.remove();
      var mm=document.getElementById('ct_dlm');if(mm)mm.innerHTML='Nothing happened? <a href="'+CTPDF.url+'" target="_blank" style="color:#F15C16;font-weight:700">Open the PDF</a> and use Share → Save to Files.';}
    function ctPhone(){ctBar();var b=document.getElementById('ct_dlb');ctBuild().then(function(r){CTPDF=r;b.disabled=false;b.style.opacity=1;b.textContent='⬇ Download PDF';document.getElementById('ct_dlm').textContent=r.name+' · '+Math.max(1,Math.round(r.blob.size/1024/102.4)/10)+' MB';})
      .catch(function(e){b.textContent='Could not make the PDF';document.getElementById('ct_dlm').textContent=String(e.message||e);});}
    function ctPrint(){if(ctMob())return;window.print();}
    /* "Email with PDF attached": an email link can't carry a file, so the PDF is made here first. Phone: share sheet straight into Outlook/Mail with the PDF attached.
       Computer: the PDF is saved to Downloads and the email opens (to, subject, message filled in) ready to drag it in. */
    var CTMAIL=null;function ctMailTo(){return 'mailto:'+encodeURIComponent(CTMAIL.to||'')+'?subject='+encodeURIComponent(CTMAIL.subject||'')+'&body='+encodeURIComponent(CTMAIL.body||'');}
    function ctMailBar(M){CTMAIL=M;var st=document.createElement('style');st.textContent='@media print{#ct_dl{display:none!important}}';document.head.appendChild(st);ctBar();var b=document.getElementById('ct_dlb'),mm=document.getElementById('ct_dlm');b.textContent='Preparing the PDF for your email…';b.onclick=ctMailGo;
      ctBuild().then(function(r){CTPDF=r;b.disabled=false;b.style.opacity=1;b.textContent='✉ Email with PDF attached';mm.textContent=r.name+' · '+Math.max(1,Math.round(r.blob.size/1024/102.4)/10)+' MB'+(M.to?' · to '+M.to:'');})
      .catch(function(e){b.textContent='Could not make the PDF';mm.innerHTML=String(e.message||e)+' · <a href="'+ctMailTo()+'" style="color:#F15C16;font-weight:700">open the email anyway</a>';});}
    async function ctMailGo(){if(!CTPDF)return;var f=null,mm=document.getElementById('ct_dlm');try{f=new File([CTPDF.blob],CTPDF.name,{type:'application/pdf'});}catch(e){}
      var can=f&&navigator.canShare&&navigator.canShare({files:[f]});
      if(can&&ctMob()){try{await navigator.share({files:[f],title:CTMAIL.subject,text:CTMAIL.body});return;}catch(e){if(e&&e.name==='AbortError')return;}}
      var a=document.createElement('a');a.href=CTPDF.url;a.download=CTPDF.name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(function(){location.href=ctMailTo();},600);
      mm.innerHTML='<b style="color:#fff">'+CTPDF.name+'</b> is in your Downloads – drag it into the email (or Attach file → it is at the top of Recent). '+(can?'<a href="#" id="ct_sh" style="color:#F15C16;font-weight:700">Or share it instead</a> · ':'')+'<a href="'+ctMailTo()+'" style="color:#F15C16;font-weight:700">Open the email again</a>';
      var sh=document.getElementById('ct_sh');if(sh)sh.onclick=function(ev){ev.preventDefault();navigator.share({files:[f],title:CTMAIL.subject,text:CTMAIL.body}).catch(function(){});};}`;
  window.CT_PRINT_JS = PRINT_JS; // shared with the hire check reports (hirecheck.js)
  W.CT.quoteDoc = function (m, base) {
    const P = base + 'pack/brand-kit/', q = m.q, SALE = m.kind === 'sales', U = Object.assign({}, m.unit || {}, m.kind === 'sales' ? {} : { hire: true }), ins = m.insp || null, LINK = m.link || '';
    const FT = SH - 84;   // footer top
    const FOOT = `<div class="a" style="left:20px;top:${FT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${FT + 20}px;display:flex;gap:20px;align-items:center">${[['phone', C.phone + (SALE ? ', option 1' : ', option 2')], ['mail', C.mail], ['web', C.web]].map(([k, x]) => `<span style="display:flex;align-items:center;gap:7px">${ico(k, 22)}<span style="font-size:11.5px;font-weight:600;color:var(--dk)">${x}</span></span>`).join('')}</div>
      <div class="a" style="right:24px;top:${FT + 6}px;display:flex;flex-direction:column;gap:2px">${[[UK, 'Leighton Buzzard'], [UK, 'Ellesmere Port'], [ZA, 'Mpumalanga']].map(([f, x]) => `<div style="display:flex;align-items:center;gap:6px;font-size:9.5px;color:var(--dk)">${f}${x}</div>`).join('')}</div>
      <div class="a" style="left:0;top:${SH - 28}px;width:${SW}px;height:28px;background:#0F3A85;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:500;color:#fff;white-space:nowrap">${W.CT.divLine ? W.CT.divLine(SALE ? 'sales' : 'hire') : 'Compton Tankers · Tanker Hire · Tanker Sales · HGV Parking · Tanker Workshops'}</div>`;
    const HDR = `<div class="rule"></div><img class="a" src="${P}compton-logo.png" style="right:22px;top:12px;height:48px">`;
    const kv = (rows) => rows.filter((r) => r[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
    const card = (k, title, inner, style) => `<div class="card" style="${style || ''}"><div class="hd">${ico(k, 30)}<h3>${title}</h3></div><div class="ul"></div>${inner}</div>`;
    const head = (t, sub) => `<div class="a" style="left:24px;top:88px;width:${SW - 48}px"><div class="h1">${t}</div>${sub ? `<div class="or" style="margin-top:6px">${sub}</div>` : ''}</div>`;

    // ---- the numbers: a blank price shows nothing, and "show prices" off hides every price ----
    const SHOW = q.show_prices !== false, priced = (l) => SHOW && l.rate !== '' && l.rate != null && !isNaN(+l.rate);
    const isColl = (l) => /collect/i.test(l.desc || '') && !(l.rate !== '' && l.rate != null && +l.rate > 0);
    const collLine = m.extras.find(isColl), delLine = m.extras.find((l) => /deliver/i.test(l.desc || ''));
    // where the buyer takes the unit from – its own panel on page 2, not a line in the price table
    const HO = q.handover || (collLine ? { mode: 'yard', place: 'Compton’s Yard', address: collLine.notes || 'Grovebury Road, Leighton Buzzard LU7 4TS' } : delLine ? { mode: 'delivery', address: q.site || '' } : { mode: 'yard', place: 'Compton’s Yard', address: 'Grovebury Road, Leighton Buzzard LU7 4TS' });   // standard: collection from Compton's Yard
    const isDep = (l) => /deposit|security/i.test(l.desc || '');   // a deposit is not an extra – shown on its own
    const main = m.lines, dep = m.extras.filter((l) => l !== collLine && isDep(l)), ex = m.extras.filter((l) => l !== collLine && !isDep(l)), amt = (l) => (priced(l) ? (+l.qty || 0) * (+l.rate || 0) : 0);
    const once = ex.filter((l) => l.per !== 'week').reduce((s, l) => s + amt(l), 0), wkx = ex.filter((l) => l.per === 'week').reduce((s, l) => s + amt(l), 0);
    const hireWk = main.filter((l) => l.type === 'hire').reduce((s, l) => s + amt(l), 0), sale = main.filter((l) => l.type !== 'hire').reduce((s, l) => s + amt(l), 0);
    const depT = dep.reduce((s, l) => s + amt(l), 0);
    const totalEx = sale + once + wkx * 52 / 12, vat = totalEx * 0.2, anyPrice = [...main, ...ex, ...dep].some(priced), mainPriced = main.some(priced);
    const title = SALE ? (U.title || (main[0] || {}).desc || 'Your quotation') : (U.title || String((main[0] || {}).desc || 'Your hire quotation').split(' – ')[0]) + (main.length > 1 ? ' + ' + (main.length - 1) + ' more' : '');
    const sub1 = SALE ? [U.year, U.type].filter(Boolean).join(' ') : (main[0] && main[0].term ? 'Minimum term ' + main[0].term + ' months' : 'Hire quotation');
    const nU = main.reduce((s, l) => s + (+l.qty || 1), 0);
    const sub2 = SALE ? (U.capacity || '') : nU + ' unit' + (nU === 1 ? '' : 's') + (mainPriced ? ' · ' + gbp((hireWk + wkx) * 52 / 12) + ' a month' : '');
    const photos = (ins && ins.photos) || [], heroSrc = (ins && ins.cut) || U.cut || (photos[0] || {}).src || U.photo || '', heroCut = !!((ins && ins.cut) || U.cut);
    const BT = SH - 150;   // page 1: benefit band top
    // the other option on the same quotation (hire on a sales quote, purchase on a hire quote): its figures, for the cover and the comparison
    const AQ = m.alt && m.alt.q ? (() => { const A = m.alt, aq = A.q, sh = aq.show_prices !== false, pr = (l) => sh && l.rate !== '' && l.rate != null && !isNaN(+l.rate), am = (l) => (pr(l) ? (+l.qty || 0) * (+l.rate || 0) : 0), ls = A.lines || [], ex = A.extras || [];
      const hire = ls.filter((l) => l.type === 'hire').reduce((t, l) => t + am(l), 0), wkx2 = ex.filter((l) => l.per === 'week').reduce((t, l) => t + am(l), 0);
      return { sale: ls.filter((l) => l.type !== 'hire').reduce((t, l) => t + am(l), 0), hire, wk: hire + wkx2, once: ex.filter((l) => l.per !== 'week').reduce((t, l) => t + am(l), 0), term: (ls.find((l) => l.type === 'hire') || {}).term || '', ho: aq.handover, priced: ls.some(pr) }; })() : null;
    // availability: ready now, or ready from a date (a new build) – with the offer of a hire unit to cover the wait
    const OQ = (m.alt && m.alt.q) || {}, RF = q.ready_from || OQ.ready_from || null;   // a sale + hire quotation: the ready date belongs to the unit, so either quote's date shows on both
    const RD = RF ? new Date(RF) : null, LATER = !!(RD && RD > new Date(Date.now() + 7 * 864e5)), FUT = !!(RD && RF > new Date().toISOString().slice(0, 10)),   /* FUT: any day after today shows its date; LATER (over a week) also offers hire cover */ RN = String(q.ready_note || OQ.ready_note || '').trim();
    const readyTxt = RD ? (FUT ? 'Ready from ' + (RD.getDate() === 1 ? RD.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : fd(RF)) : 'Available now') : RN ? '' : '';
    const maintLine = (mq) => { const M = mq && mq.maintenance; if (!M || !M.status) return ''; const inc = /^included/i.test(M.status);
      return `<div style="margin-top:3px;font-size:9.5px;font-weight:700;color:${inc ? '#15803D' : 'var(--dk)'}">${inc ? '✓ Maintenance included' : 'Maintenance not included'}${M.note ? ` <span style="font-weight:400;color:var(--grey)">· ${esc(M.note)}</span>` : ''}</div>`; };
    const infoBox = (icon, title, sub, col) => `<div style="flex:none;min-width:0;background:#F4F7FC;border:1px solid var(--line);border-left:4px solid ${col || 'var(--or)'};border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico(icon, 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)"><b style="color:var(--dk);font-size:10.5px">${title}</b>${sub ? '<br>' + esc(sub) : ''}</div></div>`;
    const infoRow = (mq, hire, withAvail = true) => { const M = hire && mq && mq.maintenance && mq.maintenance.status ? mq.maintenance : null, inc = M && /^included/i.test(M.status);
      const a = withAvail && (readyTxt || RN) ? infoBox('calendar', esc(readyTxt || 'Availability'), RN) : '', b = M ? infoBox('workshop', inc ? '<span style="color:#15803D">✓ Maintenance included</span>' : 'Maintenance not included', M.note, inc ? '#16A34A' : '') : '';
      return a + b; };
    // the left of the price row: availability and maintenance boxes stacked above the collection / delivery box
    const leftCol = (mq, hire, withAvail, hb) => { const x = infoRow(mq, hire, withAvail);
      return x || hb ? `<div class="ib">${x}${hb || ''}</div>` : ''; };
    const availBox = !readyTxt && !RN ? '' : `<div style="flex:none;background:#F4F7FC;border:1px solid var(--line);border-left:4px solid var(--or);border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico('calendar', 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)"><b style="color:var(--dk);font-size:10.5px">${esc(readyTxt || 'Availability')}</b>${RN ? '<br>' + esc(RN) : ''}</div></div>`;
    const coverOffer = SALE && LATER && !(m.alt && m.alt.q && m.alt.kind === 'hire') ? `<div style="background:#0B2A66;border-radius:6px;padding:10px 16px;display:flex;gap:12px;align-items:center"><span style="background:#fff;border-radius:50%;padding:5px;display:inline-flex">${ico('fast', 28)}</span><div style="flex:1"><div style="font-size:12.5px;font-weight:700;color:#fff">NEED COVER WHILE WE BUILD YOUR NEW UNIT?</div><div style="font-size:10px;color:#DCE4F2;line-height:1.5">Hire one from our fleet of over 250 tankers until it is ready – short-term hire, no long tie-in. Ask us, or call ${C.phone}, option 2.</div></div></div>` : '';

    // ---- page 1: cover ----
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`;
    const p1 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
      ${m.alt && m.alt.q ? `<div class="a" style="left:40px;top:52px;height:44px;display:flex;color:#fff;font-weight:700;font-size:24px">
        <div style="background:var(--or);display:flex;align-items:center;padding:0 30px 0 22px;clip-path:polygon(0 0,100% 0,calc(100% - 16px) 100%,0 100%)">${SALE ? 'Sales' : 'Hire'}</div>
        <div style="background:#0B2A66;display:flex;align-items:center;padding:0 22px 0 30px;margin-left:-10px;clip-path:polygon(16px 0,100% 0,100% 100%,0 100%)">${SALE ? '&amp; hire quotation' : '&amp; sales quotation'}</div></div>`
        : `<div class="a" style="left:40px;top:52px;height:44px;background:var(--or);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;padding:0 22px">${SALE ? 'Sales quotation' : 'Hire quotation'}</div>`}
      <div class="a" style="left:42px;top:112px;width:440px;font-size:11px;color:var(--grey);font-weight:500;line-height:1.5">Prepared for <b style="color:var(--dk)">${esc(q.customer || '')}</b><br>${esc(q.ref || '')}${q.version > 1 ? ' v' + q.version : ''} · ${fd(q.quote_date)}</div>
      <div class="a" style="left:40px;top:172px;width:${SW - 80}px">
        <div id="c_t" style="font-size:40px;font-weight:700;color:var(--dk);letter-spacing:-.5px;line-height:1.1;max-width:${SW - 80}px">${esc(title)}</div>
        ${sub1 ? `<div style="font-size:19px;font-weight:700;color:var(--dk);margin-top:10px;text-transform:uppercase">${esc(sub1)}</div>` : ''}
        ${sub2 ? `<div style="font-size:17px;font-weight:700;color:var(--or);margin-top:4px;text-transform:uppercase">${esc(sub2)}</div>` : ''}
        <div style="display:flex;align-items:flex-end;gap:26px;margin-top:22px"><div>${mainPriced ? `<div style="font-size:52px;font-weight:700;color:var(--or);letter-spacing:-1px;line-height:1;white-space:nowrap">${SALE ? gbp(sale) : gbp(hireWk + wkx)}<span style="font-size:19px;color:var(--dk);font-weight:600;letter-spacing:0">${SALE ? ' + VAT' : ' per week + VAT'}</span></div>` : ''}
          ${AQ && AQ.priced && (SALE ? AQ.hire : AQ.sale) ? `<div style="font-size:26px;font-weight:700;color:#164698;letter-spacing:-.3px;line-height:1;white-space:nowrap;margin-top:10px"><span style="font-size:17px;color:var(--dk);font-weight:600;letter-spacing:0">${SALE ? 'or hire for ' : 'or buy for '}</span>${SALE ? gbp(AQ.hire) : gbp(AQ.sale)}<span style="font-size:15px;color:var(--dk);font-weight:600;letter-spacing:0">${SALE ? ' per week + VAT' + (AQ.term ? ' · min ' + AQ.term + ' months' : '') : ' + VAT'}</span></div>` : ''}</div>
          <div style="font-size:10.5px;color:var(--grey);line-height:1.6;padding-bottom:4px">${SALE && mainPriced && (once || wkx) ? `Plus ${gbp(once + wkx * 52 / 12)} of extras<br>` : ''}Valid until <b style="color:var(--dk)">${fd(q.valid_until)}</b>${readyTxt ? `<br><b style="color:var(--dk)">${esc(readyTxt)}</b>` : ''}${m.alt && m.alt.q ? `<br><b style="color:var(--or)">Buy or hire – both options on page 2</b>` : ''}</div></div>
        ${heroSrc ? `<div id="c_h" style="margin-top:26px;height:470px">${heroCut ? `<img src="${heroSrc}" style="width:100%;height:100%;object-fit:contain;object-position:center bottom">` : `<img class="pic" src="${heroSrc}" style="height:100%">`}</div>` : ''}</div>
      <div class="a" style="left:20px;top:${BT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${BT + 16}px;width:${SW - 48}px"><div style="font-size:15px;font-weight:700;color:var(--dk)">STRAIGHTFORWARD ${SALE ? 'BUYING' : 'HIRE'} FROM <span style="color:var(--or)">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${ben('contact', 'ONE POINT OF CONTACT', SALE ? 'One experienced contact from enquiry to handover.' : 'One experienced contact from enquiry to off-hire.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') +
          (SALE ? ben('terms', 'FLEXIBLE TERMS', 'Buy outright, rent to buy or hire.') + ben('export', 'UK OR WORLDWIDE EXPORT', 'We help arrange shipping and documents.') : ben('terms', 'FLEXIBLE TERMS', 'Short-term hire, long-term hire, rent to buy or outright purchase.') + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Maintenance, testing and breakdown support.'))}</div></div>
      <div class="a" style="left:0;top:${SH - 8}px;width:${SW}px;height:8px;background:var(--or)"></div></div>`;

    // ---- page 2: the quotation ----
    // the main unit's line carries the written description instead of the stock note ("New · Inspected … · Sold as seen")
    const MAIN = (m.lines || []).find((l) => l.stock_id || l.type === 'sale' || l.type === 'hire'), AUTO = /inspected .*report|sold as seen|^(new|used)\b.*·/i;
    const MDESC = (() => { try { return (U.long || ins) ? W.CT.unitSpec(U, ins).desc : ''; } catch (e) { return ''; } })();
    // on the quotation page the description is kept to its first sentence – the full written specification is on the next page
    const brief = (t) => { t = String(t || '').trim(); if (!t) return ''; let f = (t.match(/^.*?[.!?](?=\s|$)/) || [t])[0]; if (f.length > 120) f = f.slice(0, 117).replace(/[\s,;–-]+\S*$/, '') + '…'; return f + (f.length < t.length - 2 ? ' Full specification follows.' : ''); };
    const row = (l) => { const hire = l.type === 'hire', wk = hire || l.per === 'week', d = l === MAIN && MDESC && (!l.notes || AUTO.test(l.notes)) ? brief(MDESC) : brief(String(l.notes || '').split('\n')[0]), p = priced(l), qn = +l.qty || 1;
      return `<tr><td><b>${esc(l.desc || '')}</b>${d || (l.units && l.units.length) ? `<div class="d">${l.units && l.units.length ? 'Unit' + (l.units.length > 1 ? 's' : '') + ': ' + esc(l.units.join(', ')) + (d ? ' · ' : '') : ''}${esc(d)}</div>` : ''}</td><td>${p || qn > 1 || l.type !== 'charge' ? qn : ''}</td><td>${p ? gbp2(l.rate) + (wk ? '<div class="d">a week</div>' : '') : ''}</td>${SALE ? '' : `<td>${hire && l.term ? l.term + ' months' : ''}</td>`}<td>${p ? `<b>${gbp2(amt(l))}</b>${wk ? '<div class="d">a week</div>' : ''}` : ''}</td></tr>`; };
    const tots = !anyPrice ? '' : SALE ? `${sale ? `<div><span>Unit price</span><b>${gbp(sale)}</b></div>` : ''}${once || wkx ? `<div><span>Extras</span><b>${gbp(once + wkx * 52 / 12)}</b></div>` : ''}<div><span>Total ex VAT</span><b>${gbp(totalEx)}</b></div><div><span>VAT 20%</span><b>${gbp(vat)}</b></div><div class="m"><span>Total to pay</span><b>${gbp(totalEx + vat)}</b><i>including VAT</i></div>${depT ? `<div><span>Deposit</span><b>${gbp(depT)}</b></div>` : ''}`
      : `${hireWk ? `<div><span>Hire</span><b>${gbp(hireWk)} / wk</b></div>` : ''}${wkx ? `<div><span>Weekly extras</span><b>${gbp(wkx)} / wk</b></div>` : ''}${once ? `<div><span>One-off extras</span><b>${gbp(once)}</b></div>` : ''}${depT ? `<div><span>Deposit</span><b>${gbp(depT)}</b></div>` : ''}${hireWk + wkx ? `<div class="m"><span>Per month, ex VAT</span><b>${gbp((hireWk + wkx) * 52 / 12)}</b><i>${gbp(hireWk + wkx)} a week × 52 ÷ 12</i></div>` : ''}`;
    const hoBox = !HO ? '' : `<div style="flex:none;min-width:0;background:#F4F7FC;border:1px solid var(--line);border-left:4px solid var(--or);border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico('pin', 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)">${HO.mode === 'delivery'
        ? `<b style="color:var(--dk);font-size:10.5px">Delivery to your site</b><br>${esc(HO.address || q.site || 'Address to be confirmed')}`
        : `<b style="color:var(--dk);font-size:10.5px">Collection from ${esc(HO.place || 'Compton’s Yard')}</b><br>${esc(HO.address || '')}`}</div></div>`;
    const terms = String(q.terms || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const addr = String(q.customer_address || '').split('\n').filter(Boolean).map(esc).join(', ');
    const SIG = ['Name', 'Position', 'Signature', 'Date', 'Purchase order no.', SALE ? 'Collection / delivery date' : 'Required start date'];
    const accept = LINK
      ? `<div style="display:flex;gap:16px;align-items:stretch"><div style="flex:0 0 41%;background:#FFF4EE;border:1px solid #FBD5C0;border-radius:6px;padding:8px 12px">
           <div style="font-size:10.5px;font-weight:700;color:var(--dk)">Accept online – it takes a minute</div><div class="body" style="font-size:9px;line-height:1.45;margin:2px 0 7px">See every photo in high resolution and sign with your finger or mouse.</div>
           <a href="${esc(LINK)}" style="display:inline-block;background:var(--or);color:#fff;font-weight:700;font-size:10.5px;padding:6px 13px;border-radius:6px;text-decoration:none">Accept &amp; sign online →</a></div>
         <div style="flex:1"><div class="body" style="font-size:9px">Or sign and return this page by email.</div><div class="sig" style="gap:6px 14px;margin-top:2px">${SIG.map((x) => `<div style="height:42px">${x}</div>`).join('')}</div></div></div>`
      : `<div class="body" style="font-size:10px">Sign and return this page, or simply reply to this quote by email.</div><div class="sig">${SIG.map((x) => `<div>${x}</div>`).join('')}</div>`;
    // ---- the other way to take it: "Rather hire?" on a sales quote, "Rather buy?" on a hire quote (its own quote, linked, with its own terms) ----
    let pAlt = '', altCard = '', altTerms = '', altAccept = '';
    if (m.alt && m.alt.q) {
      const A = m.alt, aq = A.q, aSale = A.kind === 'sales', aSHOW = aq.show_prices !== false, ap = (l) => aSHOW && l.rate !== '' && l.rate != null && !isNaN(+l.rate), aamt = (l) => (ap(l) ? (+l.qty || 0) * (+l.rate || 0) : 0);
      const aMain = A.lines || [], aDep = (A.extras || []).filter(isDep), aEx = (A.extras || []).filter((l) => !isDep(l)), aOnce = aEx.filter((l) => l.per !== 'week').reduce((t, l) => t + aamt(l), 0), aWkx = aEx.filter((l) => l.per === 'week').reduce((t, l) => t + aamt(l), 0);
      const aHire = aMain.filter((l) => l.type === 'hire').reduce((t, l) => t + aamt(l), 0), aSaleT = aMain.filter((l) => l.type !== 'hire').reduce((t, l) => t + aamt(l), 0), aTot = aSaleT + aOnce + aWkx * 52 / 12;
      const arow = (l) => { const hire = l.type === 'hire', wk = hire || l.per === 'week', d = brief(String(l.notes || '').split('\n')[0]), pr = ap(l), qn = +l.qty || 1;
        return `<tr><td><b>${esc(l.desc || '')}</b>${d ? `<div class="d">${esc(d)}</div>` : ''}</td><td>${pr || qn > 1 || l.type !== 'charge' ? qn : ''}</td><td>${pr ? gbp2(l.rate) + (wk ? '<div class="d">a week</div>' : '') : ''}</td>${aSale ? '' : `<td>${hire && l.term ? l.term + ' months' : ''}</td>`}<td>${pr ? `<b>${gbp2(aamt(l))}</b>${wk ? '<div class="d">a week</div>' : ''}` : ''}</td></tr>`; };
      const atots = ![...aMain, ...aEx, ...aDep].some(ap) ? '' : aSale ? `${aSaleT ? `<div><span>Unit price</span><b>${gbp(aSaleT)}</b></div>` : ''}${aOnce || aWkx ? `<div><span>Extras</span><b>${gbp(aOnce + aWkx * 52 / 12)}</b></div>` : ''}<div><span>Total ex VAT</span><b>${gbp(aTot)}</b></div><div><span>VAT 20%</span><b>${gbp(aTot * 0.2)}</b></div><div class="m"><span>Total to pay</span><b>${gbp(aTot * 1.2)}</b><i>including VAT</i></div>${aDep.some(ap) ? `<div><span>Deposit</span><b>${gbp(aDep.reduce((t, l) => t + aamt(l), 0))}</b></div>` : ''}`
        : `${aHire ? `<div><span>Hire</span><b>${gbp(aHire)} / wk</b></div>` : ''}${aWkx ? `<div><span>Weekly extras</span><b>${gbp(aWkx)} / wk</b></div>` : ''}${aOnce ? `<div><span>One-off extras</span><b>${gbp(aOnce)}</b></div>` : ''}${aDep.some(ap) ? `<div><span>Deposit</span><b>${gbp(aDep.reduce((t, l) => t + aamt(l), 0))}</b></div>` : ''}${aHire + aWkx ? `<div class="m"><span>Per month, ex VAT</span><b>${gbp((aHire + aWkx) * 52 / 12)}</b><i>${gbp(aHire + aWkx)} a week × 52 ÷ 12</i></div>` : ''}`;
      const aTerms = String(aq.terms || '').split('\n').map((x) => x.trim()).filter(Boolean);
      const aHO = aq.handover, aHoBox = !aHO ? '' : `<div style="flex:none;min-width:0;background:#F4F7FC;border:1px solid var(--line);border-left:4px solid var(--or);border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico('pin', 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)">${aHO.mode === 'delivery' ? `<b style="color:var(--dk);font-size:10.5px">Delivery to your site</b><br>${esc(aHO.address || aq.site || 'Address to be confirmed')}` : `<b style="color:var(--dk);font-size:10.5px">Collection from ${esc(aHO.place || 'Compton’s Yard')}</b><br>${esc(aHO.address || '')}`}</div></div>`;
      const TT = aSale ? 'Rather buy?' : 'Rather hire?';
      altCard = card('tick', (aSale ? 'OR BUY IT OUTRIGHT' : 'OR HIRE IT INSTEAD') + ` <span style="color:var(--grey);font-size:10px;font-weight:500;letter-spacing:.2px">· ${esc((aq.ref || '') + (aq.version > 1 ? ' v' + aq.version : ''))} · VALID UNTIL ${fd(aq.valid_until).toUpperCase()}</span>`, `<div class="body" style="font-size:9.5px;margin:-2px 0 6px">${aSale ? 'The same unit, to buy outright' : 'The same unit, on hire'} – choose one option or the other. The photos and specification in this quotation apply to both.</div>` + `<table class="li"><tr><th>Description</th><th>Qty</th><th>${aSale ? 'Price' : 'Rate'}</th>${aSale ? '' : '<th>Min term</th>'}<th>Total</th></tr>${aMain.map(arow).join('')}${aEx.length ? `<tr class="sub"><td colspan="${aSale ? 4 : 5}">${aEx.some(ap) ? 'EXTRAS' : 'ALSO INCLUDED'}</td></tr>${aEx.map(arow).join('')}` : ''}${aDep.map(arow).join('')}</table><div style="margin-top:10px;display:flex;gap:12px;align-items:flex-end;justify-content:space-between;flex-direction:column;align-items:stretch">${leftCol(aq, !aSale, true, aHoBox)}${atots ? `<div class="tots" style="margin-top:0;align-self:flex-end">${atots}</div>` : ''}</div>`);
      altTerms = aTerms.length ? card('terms', aSale ? 'PURCHASE TERMS' : 'HIRE TERMS', `<ul class="tm" style="column-count:2;column-gap:22px">${aTerms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`) : '';
      altAccept = `<div class="body" style="font-size:10.5px"><b style="color:var(--dk)">To take the ${aSale ? 'purchase' : 'hire'} option instead (${esc(aq.ref || '')}):</b> ${A.link ? `Accept online and choose <b>${aSale ? 'Buy' : 'Hire'}</b> – <a href="${esc(A.link)}" style="color:var(--or);font-weight:700">accept &amp; sign this option online →</a><br>` : ''}Or tell us you would like the ${aSale ? 'purchase' : 'hire'} option (quote ${esc(aq.ref || '')}) and we will send the paperwork.</div>`;
    }
    const p2 = `<div class="sheet">${HDR}${head(altCard ? (SALE ? 'Your quotation – buy or hire' : 'Your quotation – hire or buy') : 'Your quotation', `${esc((q.ref || '') + (q.version > 1 ? ' v' + q.version : ''))} · ${fd(q.quote_date).toUpperCase()} · VALID UNTIL ${fd(q.valid_until).toUpperCase()}`)}
      <div class="stack p2" style="top:142px;height:${FT - 156}px">
        ${q.intro ? `<div class="body" style="font-size:11px">${esc(q.intro)}</div>` : ''}
        <div class="row">${card('contact', 'PREPARED FOR', kv([['Company', '<span style="font-weight:700">' + esc(q.customer || '') + '</span>'], ['Address', addr], ['Contact', esc(q.contact_name || '')], ['Email', esc(q.contact_email || '')], ['Phone', esc(q.contact_phone || '')]]))}
          ${card('answers', 'YOUR CONTACT', kv([['Name', esc(m.who)], ['Phone', C.phone + (SALE ? ', option 1' : ', option 2')], ['Email', C.mail], ['Company', 'Compton Tankers']]))}</div>
        ${card('tick', (SALE ? 'WHAT YOU ARE BUYING' : 'WHAT YOU ARE HIRING') + (altCard ? ` <span style="color:var(--or);font-size:11px;letter-spacing:.3px">· OR ${SALE ? 'HIRE' : 'BUY'} IT – SEE BELOW</span>` : ''), `<table class="li"><tr><th>Description</th><th>Qty</th><th>${SALE ? 'Price' : 'Rate'}</th>${SALE ? '' : '<th>Min term</th>'}<th>Total</th></tr>${main.map(row).join('')}${ex.length ? `<tr class="sub"><td colspan="${SALE ? 4 : 5}">${ex.some(priced) ? 'EXTRAS' : 'ALSO INCLUDED'}</td></tr>${ex.map(row).join('')}` : ''}${dep.map(row).join('')}</table><div style="margin-top:auto;padding-top:10px;display:flex;gap:12px;align-items:flex-end;justify-content:space-between;flex-direction:column;align-items:stretch">${leftCol(q, !SALE, true, hoBox)}${tots ? `<div class="tots" style="margin-top:0;align-self:flex-end">${tots}</div>` : ''}</div>`, altCard ? '' : 'flex:1 1 auto!important;display:flex;flex-direction:column;min-height:250px')}
        ${altCard}
        ${coverOffer}
        ${altCard ? '' : terms.length ? card('terms', 'TERMS', `<ul class="tm" style="column-count:2;column-gap:22px">${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}
        ${altCard ? '' : card('answers', 'TO ACCEPT', accept)}
      </div>${FOOT}</div>${altCard ? '' : `<template id="p2c"><div class="sheet">${HDR}${head('Your quotation – continued', `${esc((q.ref || '') + (q.version > 1 ? ' v' + q.version : ''))} · ${fd(q.quote_date).toUpperCase()} · VALID UNTIL ${fd(q.valid_until).toUpperCase()}`)}<div class="stack p2" style="top:142px;height:${FT - 156}px"></div>${FOOT}</div></template>`}`;

    // with a second option the terms of both and the acceptance go together on the next page
    // both options: one box each – hire in orange, purchase in blue – then one sign-by-email block with the option chosen
    const accBox = (hire, link, ref) => `<div style="flex:1;background:${hire ? '#FFF4EE' : '#EEF3FB'};border:1px solid ${hire ? '#FBD5C0' : '#C9D7EE'};border-radius:6px;padding:9px 12px">
        <div style="font-size:10.5px;font-weight:700;color:var(--dk)">${hire ? 'Hire it' : 'Buy it'} <span style="color:var(--grey);font-weight:500">· ${esc(ref || '')}</span></div><div class="body" style="font-size:9px;line-height:1.45;margin:2px 0 7px">${hire ? 'Accept the hire option online – see every photo and sign with your finger or mouse.' : 'Accept the purchase option online – see every photo and sign with your finger or mouse.'}</div>
        ${link ? `<a href="${esc(link)}" style="display:inline-block;background:${hire ? 'var(--or)' : '#164698'};color:#fff;font-weight:700;font-size:10.5px;padding:6px 13px;border-radius:6px;text-decoration:none">Accept &amp; sign for ${hire ? 'hire' : 'purchase'} online →</a>` : '<div class="body" style="font-size:9px">Reply by email to accept.</div>'}</div>`;
    const accept2 = !altCard ? '' : `<div style="display:flex;gap:12px">${accBox(!SALE, LINK, q.ref)}${accBox(SALE, m.alt.link, m.alt.q.ref)}</div>
      <div class="body" style="font-size:9px;margin-top:8px">Or sign and return this page by email – tick the option you are taking:&nbsp; <b style="color:var(--dk)">☐ Buy</b> &nbsp; <b style="color:var(--dk)">☐ Hire</b></div><div class="sig" style="gap:4px 14px;margin-top:2px">${SIG.map((x) => `<div style="height:34px">${x}</div>`).join('')}</div>`;
    // buy or hire at a glance – only figures that are on this quotation
    const G = !altCard ? null : (() => { const buy = SALE ? { p: sale, once, ho: HO } : { p: AQ.sale, once: AQ.once, ho: AQ.ho }, hr = SALE ? { rate: AQ.hire, wk: AQ.wk, term: AQ.term, once: AQ.once, ho: AQ.ho } : { rate: hireWk, wk: hireWk + wkx, term: (main.find((l) => l.type === 'hire') || {}).term, once, ho: HO };
      const where = (h) => (!h ? 'To be agreed' : h.mode === 'delivery' ? 'Delivered to your site' : 'Collect from ' + esc(h.place || 'Compton’s Yard'));
      return [['Price', buy.p ? gbp(buy.p) + ' + VAT' : 'On request', hr.rate ? gbp(hr.rate) + ' a week + VAT' : 'On request'], ['A month', '–', hr.wk ? gbp(hr.wk * 52 / 12) + ' + VAT' + (hr.wk !== hr.rate ? ' incl. weekly extras' : '') : '–'],
        ['Minimum term', '–', hr.term ? hr.term + ' months' : 'To be agreed'], ['One-off extras', buy.once ? gbp(buy.once) + ' + VAT' : 'None', hr.once ? gbp(hr.once) + ' + VAT' : 'None'], ['Handover', where(buy.ho), where(hr.ho)],
        ['Ownership', 'Yours once paid in full', 'Stays with Compton Tankers']]; })();
    // buy it or hire it: two cards – the price, the key terms and the reasons for each
    const glance = !G ? '' : (() => { const buy = SALE ? { p: sale, ho: HO } : { p: AQ.sale, ho: AQ.ho }, hr = SALE ? { rate: AQ.hire, wk: AQ.wk, term: AQ.term, ho: AQ.ho } : { rate: hireWk, wk: hireWk + wkx, term: (main.find((l) => l.type === 'hire') || {}).term, ho: HO };
      const NEW = ins && ins.status === 'spec', where = (h) => (!h ? '' : h.mode === 'delivery' ? 'delivered to your site' : 'collect from ' + esc(h.place || 'Compton’s Yard'));
      const hwm = hr.wk ? gbp(hr.wk * 52 / 12) : '', bp = buy.p ? gbp(buy.p) : '';
      const BUY = ['No contract and no minimum term – it works for you for as long as you keep it', 'Once it’s paid for, there are no more monthly payments',
        'No restrictions on where it works, what it carries or who drives it', 'A tangible asset on your balance sheet',
        'Capital allowances may let you offset the cost against tax – check with your accountant'];
      const HIRE = ['No big outlay – a fixed weekly cost that keeps your cash working in your business', hwm && bp ? `Up and running for ${hwm} a month instead of ${bp} up front` : 'Up and running without the up-front cost of buying',
        'Match your costs to the contract – hire for the job you have won, and stop paying when it finishes', 'A predictable cost that is easy to price into your own jobs',
        'Hire it now – if you decide you would rather own it, it is always for sale'];
      const box = (hire) => { const col = hire ? 'var(--or)' : '#164698', L = hire ? HIRE : BUY;
        const price = hire ? (hr.rate ? `${gbp(hr.rate)}<span style="font-size:10px;color:var(--dk);font-weight:600"> a week + VAT</span>` : 'Rate on request') : (buy.p ? `${gbp(buy.p)}<span style="font-size:10px;color:var(--dk);font-weight:600"> + VAT</span>` : 'Price on request');
        const sub = hire ? [hr.term ? 'minimum ' + hr.term + ' months' : '', hr.wk ? gbp(hr.wk * 52 / 12) + ' a month' + (hr.wk !== hr.rate ? ' with extras' : '') : '', where(hr.ho)].filter(Boolean).join(' · ') : ['paid once', where(buy.ho)].filter(Boolean).join(' · ');
        return `<div style="flex:1;border:1.5px solid ${col};border-radius:8px;overflow:hidden;display:flex;flex-direction:column"><div style="background:${col};color:#fff;padding:7px 14px;font-size:13px;font-weight:700;letter-spacing:.2px">${hire ? 'HIRE IT' : 'BUY IT'}</div>
          <div style="padding:9px 14px 11px"><div style="font-size:21px;font-weight:700;color:${col};line-height:1.1">${price}</div><div style="font-size:9.5px;color:var(--grey);margin-top:3px">${sub}</div>
          <ul style="list-style:none;margin-top:8px">${L.map((t) => `<li style="font-size:10px;color:var(--dk);line-height:1.45;padding:3px 0 3px 17px;position:relative"><span style="position:absolute;left:0;top:2px;color:${col};font-weight:700">✓</span>${esc(t)}</li>`).join('')}</ul></div></div>`; };
      return `<div class="card" style="padding:12px 16px"><div style="font-size:14.5px;font-weight:700;color:var(--dk);margin-bottom:9px">BUY IT OR HIRE IT? <span style="color:var(--grey);font-size:10px;font-weight:500">· the same unit, two ways to take it</span></div><div style="display:flex;gap:12px">${SALE ? box(false) + box(true) : box(true) + box(false)}</div></div>`; })();
    const nextSteps = !altCard ? '' : `<div class="card" data-opt="1" style="padding:12px 16px"><div style="font-size:12px;font-weight:700;color:var(--dk);margin-bottom:8px">WHAT HAPPENS NEXT</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">${[['1', 'Choose and accept', 'Accept the option you want online, or sign and return this page.'], ['2', 'We confirm', 'We send the paperwork – your invoice to buy, or your hire agreement.'], ['3', 'Handover', 'We arrange collection or delivery on the date that suits you.']].map(([n, t, d]) => `<div style="display:flex;gap:9px;align-items:flex-start"><span style="flex:none;width:24px;height:24px;border-radius:50%;background:var(--or);color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center">${n}</span><div><div style="font-size:10.5px;font-weight:700;color:var(--dk)">${t}</div><div class="body" style="font-size:9px;line-height:1.45">${d}</div></div></div>`).join('')}</div></div>`;
    if (altCard) pAlt = `<div class="sheet">${HDR}${head('Terms &amp; acceptance', `${esc(q.ref || '')} ${SALE ? 'TO BUY' : 'ON HIRE'} · OR ${esc(m.alt.q.ref || '')} ${SALE ? 'ON HIRE' : 'TO BUY'} – ONE OPTION OR THE OTHER`)}
      <div class="stack p2" style="top:142px;height:${FT - 156}px">
        ${terms.length ? card('terms', SALE ? 'PURCHASE TERMS' : 'HIRE TERMS', `<ul class="tm" style="column-count:2;column-gap:22px">${terms.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`) : ''}
        ${altTerms}
        ${glance}
        ${card('answers', 'TO ACCEPT', accept2)}
        ${nextSteps}
      </div>${FOOT}</div>`;
    // ---- sales: page 3 – the unit: description, highlights, compartment diagram and grouped specification ----
    let p3 = '', pph = '', p5 = '';
    const S = W.CT.unitSpec(U, ins), pick = S.pick, { HL, comps, CU, compTotal, desc, groups } = S;
    if (S.has) {
      const cards = groups.filter((g) => g.rows.length || g.note).map((g) => `<div class="card sc">${`<div class="hd">${ico(g.k, 26)}<h3 style="font-size:13px">${g.t}</h3></div><div class="ul"></div>`}${g.rows.map(([, l, v]) => `<div class="kv"><span>${esc(l)}</span><b${v === 'Available on request' ? ' style="color:var(--grey);font-weight:500;font-style:italic"' : ''}>${esc(v)}</b></div>`).join('')}${g.note ? `<div class="body" style="font-size:9.5px;margin-top:${g.rows.length ? 6 : 0}px">${esc(g.note)}</div>` : ''}</div>`).join('');
      const compBar = comps.length > 1 ? `<div class="card" style="padding:10px 16px"><div style="display:flex;justify-content:space-between;align-items:baseline"><div style="font-size:11px;font-weight:700;color:var(--dk)">COMPARTMENTS <span style="color:var(--grey);font-weight:500">front to rear</span></div><div style="font-size:11px;font-weight:700;color:var(--or)">${compTotal.toLocaleString('en-GB')}${CU} total</div></div>
          <div style="display:flex;gap:4px;margin-top:8px;height:46px;align-items:stretch">${comps.map((c, i) => `<div style="flex:${c} 1 0;background:${i % 2 ? '#164698' : '#0B2A66'};border-radius:${i === 0 ? '14px 4px 4px 14px' : i === comps.length - 1 ? '4px 14px 14px 4px' : '4px'};color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15"><span style="font-size:8px;color:#FDBA8C;font-weight:600">C${i + 1}</span><b style="font-size:11px">${c.toLocaleString('en-GB')}${CU === ' L' ? ' L' : ' gal'}</b></div>`).join('')}</div></div>` : '';
      const hl = HL.length ? `<div style="display:grid;grid-template-columns:repeat(${HL.length},1fr);gap:8px">${HL.map(([k, v, l]) => `<div style="background:#F4F7FC;border:1px solid var(--line);border-radius:8px;padding:9px 8px;display:flex;gap:8px;align-items:center">${ico(k, 30)}<div style="min-width:0"><div style="font-size:12.5px;font-weight:700;color:var(--dk);line-height:1.15">${esc(v)}</div><div style="font-size:8.5px;color:var(--grey);text-transform:uppercase;letter-spacing:.3px;margin-top:2px">${esc(l)}</div></div></div>`).join('')}</div>` : '';
      const sub = ins && ins.typical ? 'TYPICAL UNIT – THE ONE SUPPLIED MAY DIFFER IN DETAIL' : ins && ins.status === 'spec' ? 'TO THE MANUFACTURER’S SPECIFICATION' : ins ? 'INSPECTED ' + esc(ins.date).toUpperCase() + (ins.status === 'reviewed' ? ' · CHECKED BY COMPTON TANKERS' : '') : 'THE UNIT ON THIS QUOTATION';
      p3 = `<div class="sheet">${HDR}${head(esc(title), sub)}
        <div class="stack" style="top:150px;height:${FT - 162}px">
          ${card('material', 'ABOUT THIS UNIT', `<div class="body" style="font-size:11px">${nl(desc)}</div>`)}
          ${hl}${compBar}
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:stretch">${cards}</div>
        </div>${FOOT}</div>`;
    }
    // ---- sales: every photo at its own 4:3 shape (nothing trimmed), six to a page; a short last page gets bigger photos ----
    // hire quotes show just the four corner shots; sales quotes show every photo
    const PH = m.picked || SALE ? photos : (() => { const want = [/front.*driver/i, /front.*pass/i, /rear.*driver/i, /rear.*pass/i], got = want.map((re) => photos.find((x) => re.test(x.label || ''))).filter(Boolean); return (got.length ? got : photos).slice(0, 4); })();
    if (PH.length) {
      const photos = PH, per = 6, n = Math.ceil(photos.length / per);
      for (let k = 0; k < photos.length; k += per) {
        const set = photos.slice(k, k + per), w = set.length <= 2 ? 560 : set.length <= 4 ? 368 : 350, cols = set.length <= 2 ? 1 : 2;
        pph += `<div class="sheet">${HDR}${head('Photos', (ins && ins.typical ? 'TYPICAL UNIT · ' : '') + esc(title).toUpperCase() + (n > 1 ? ' · ' + (k / per + 1) + ' OF ' + n : ''))}
          ${LINK && k === 0 ? `<a class="a" href="${esc(LINK)}#photos" style="right:24px;top:100px;background:var(--or);color:#fff;font-weight:700;font-size:11px;padding:8px 14px;border-radius:6px;text-decoration:none">View every photo in high resolution →</a>` : ''}
          <div class="a" style="left:0;width:${SW}px;top:150px;display:grid;grid-template-columns:repeat(${cols},${w}px);justify-content:center;gap:10px 14px">${set.map((x) => `<figure style="margin:0"><img class="pic" src="${x.src}" style="width:${w}px;height:${Math.round(w * 3 / 4)}px;object-fit:cover"><figcaption style="font-size:9.5px;color:var(--grey);margin-top:3px">${esc(x.label || '')}</figcaption></figure>`).join('')}</div>${FOOT}</div>`;
      }
    }
    // the back page picture: a real photo (front first); with only cut-outs (a new build) the second cut-out, or the cover one – drawn on white, never in a box
    const BACK = (() => { const cs = (ins && ins.cuts) || [], c = (ins && ins.backCut) || cs.find((x) => x && x !== heroSrc); if (c) return { src: c, cut: true };   // the other cut-out – the opposite side to the cover
      const r = photos.find((x) => /rear/i.test(x.label || '')) || photos.find((x) => /front/i.test(x.label || '')) || photos[0]; if (r && r.src) return { src: r.src, cut: false };
      return heroCut && heroSrc ? { src: heroSrc, cut: true } : { src: '', cut: false }; })();
    // ---- hire: last page – on hire, ready to go; why hire from us, workshops, buying ----
    if (!SALE && (S.has || photos.length)) {
      const front = BACK.src;
      const h0 = main.find((l) => l.type === 'hire') || {}, isADR = /petrol|fuel|bitumen|adr/i.test([U.vtype, title].join(' '));
      const hd = [['Rate', priced(h0) ? gbp(h0.rate) + ' per week + VAT' : 'On request'], ['Minimum term', h0.term ? h0.term + ' months' : 'To be agreed'], ['Units', String(nU)], [HO && HO.mode === 'delivery' ? 'Delivery to' : 'Collection from', HO ? esc(HO.mode === 'delivery' ? (HO.address || q.site || 'Your site') : (HO.place || 'Compton’s Yard')) : 'To be agreed'], ['Quote valid until', fd(q.valid_until)]]; if (readyTxt) hd.splice(3, 0, ['Available', esc(readyTxt.replace(/^Ready from /, 'From '))]); if (q.maintenance && q.maintenance.status) hd.splice(2, 0, ['Maintenance', esc(q.maintenance.status)]);
      p5 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
        <div class="a" style="left:40px;top:60px;font-size:44px;font-weight:700;color:var(--dk);line-height:1.2;letter-spacing:-.6px">For hire.<br>${FUT ? esc(readyTxt.replace(/^Ready from /, 'Ready ')) + '.' : 'Ready to go.'}</div><div class="a" style="left:40px;top:182px;width:52px;height:5px;background:var(--or)"></div>
        <div class="a body" style="left:40px;top:208px;width:${front ? 390 : SW - 80}px;font-size:12px;line-height:1.65">${esc(`This ${title} is available for hire${FUT ? ' – ' + readyTxt.replace(/^Ready/, 'ready') : ''}. Every unit is inspected, photographed and documented before it goes out, so you know exactly what you are getting.`)}<br><br>Compton Tankers deals straight: quick answers, clear options, fair terms and one experienced point of contact from enquiry to off-hire.</div>
        ${BACK.src ? BACK.cut ? `<img class="a" src="${BACK.src}" style="left:430px;top:112px;width:340px;height:260px;object-fit:contain;object-position:center">` : `<img class="a pic" src="${BACK.src}" style="left:454px;top:128px;width:300px;height:225px">` : ''}
        <div class="stack" style="top:400px;height:${FT - 420}px;gap:18px;justify-content:space-between">
          <div class="card" style="padding:20px 24px"><div style="display:flex;align-items:center;gap:12px">${ico('terms', 44)}<div><div style="font-size:16px;font-weight:700;color:var(--dk)">WHY HIRE FROM COMPTON TANKERS</div><div style="font-size:9.5px;color:var(--grey)">Specialists in waste, industrial and fuel tanker hire.</div></div></div>
            <div style="display:flex;gap:30px;margin-top:16px"><div style="flex:1"><ul class="tm" style="font-size:11px;line-height:1.9">${['A hire fleet of over 250 waste, industrial and fuel tankers', 'Short-term hire, long-term hire, rent to buy or outright purchase', 'One experienced contact from enquiry to off-hire', 'Backed by our own specialist tanker workshops'].map((t) => `<li>${t}</li>`).join('')}</ul></div>
            <div style="width:270px"><div style="font-size:10px;font-weight:700;color:var(--or);margin-bottom:2px">THIS HIRE</div>${hd.map(([a, b]) => `<div class="kv" style="padding:5px 0;font-size:11px"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div></div>
          <div class="row">
            <div class="card" style="padding:20px 24px"><div style="display:flex;align-items:center;gap:12px">${ico('workshop', 50)}<div><div style="font-size:16px;font-weight:700;color:var(--dk);line-height:1.15">KEPT ON THE ROAD</div><div style="font-size:9.5px;color:var(--or);font-weight:600;margin-top:2px">COMPTON SPECIALIST WORKSHOPS</div></div></div>
              <div style="font-size:11.5px;line-height:1.6;color:var(--grey);margin-top:14px">Our specialist tanker workshops look after our hire fleet:</div>
              <ul class="tm" style="margin-top:8px;font-size:11px;line-height:1.9">${['Servicing and maintenance', 'Testing and certificate renewals', isADR ? 'ADR inspections and compliance' : 'Inspections and compliance work', 'Repairs and general tanker work'].map((t) => `<li>${t}</li>`).join('')}</ul></div>
            <div class="card" style="padding:20px 24px;background:#0B2A66;border-color:#0B2A66"><div style="display:flex;align-items:center;gap:12px"><span style="background:#fff;border-radius:50%;padding:7px;display:inline-flex">${ico('tick', 38)}</span><div><div style="font-size:16px;font-weight:700;color:#fff;line-height:1.15">PREFER TO BUY?</div><div style="font-size:9.5px;color:#FF8A4C;font-weight:600;margin-top:2px">USED TANKERS FOR SALE</div></div></div>
              <div style="font-size:11.5px;line-height:1.75;color:#DCE4F2;margin-top:14px">We also sell inspected used tankers, with UK delivery or worldwide export – or rent to buy and own it at the end of the hire.</div>
              <div style="font-size:13px;color:#fff;font-weight:700;margin-top:18px">Call ${C.phone}, option 1</div></div>
          </div>
        </div>${FOOT}</div>`;
    }
    // ---- sales: last page – for sale, ready to go; export and workshops ----
    if (SALE) {
      const dims = [['Length', pick(/^length/i)], ['Width', pick(/^width/i)], ['Height', pick(/^height/i)], ['Unladen weight', pick(/^unladen/i)], ['Plated weight', pick(/^plated weight|gvw|gtw/i)]].filter((r) => r[1]).map(([a, b]) => [a, esc(/weight/i.test(a) && /^\d{3,}$/.test(String(b).replace(/,/g, '')) ? (+String(b).replace(/,/g, '')).toLocaleString('en-GB') + ' kg' : /^(length|width|height)$/i.test(a) && /^\d{3,}$/.test(String(b).replace(/,/g, '')) ? (+String(b).replace(/,/g, '')).toLocaleString('en-GB') + ' mm' : b)]);
      const isADR = /petrol|fuel|bitumen|adr/i.test([U.type, title, U.long].join(' '));
      const front = BACK.src;
      p5 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
        <div class="a" style="left:40px;top:60px;font-size:44px;font-weight:700;color:var(--dk);line-height:1.2;letter-spacing:-.6px">For sale.<br>${FUT ? esc(readyTxt.replace(/^Ready from /, 'Ready ')) + '.' : 'Ready to go.'}</div><div class="a" style="left:40px;top:182px;width:52px;height:5px;background:var(--or)"></div>
        <div class="a body" style="left:40px;top:208px;width:${front ? 390 : SW - 80}px;font-size:12px;line-height:1.65">${esc(ins && ins.status === 'spec' ? `This ${title} is built to order${FUT ? ' – ' + readyTxt.replace(/^Ready/, 'ready') : ''}. It is quoted to the manufacturer’s specification, and we keep you updated through the build until it is ready to collect or deliver.` : `This ${title} is for sale${FUT ? ' – ' + readyTxt.replace(/^Ready/, 'ready') : ' now'}. It has been inspected, photographed and documented, so you know what you are buying before you visit.`)}<br><br>Compton Tankers deals straight: quick answers, clear options, fair terms and one experienced point of contact from enquiry to handover.</div>
        ${BACK.src ? BACK.cut ? `<img class="a" src="${BACK.src}" style="left:430px;top:112px;width:340px;height:260px;object-fit:contain;object-position:center">` : `<img class="a pic" src="${BACK.src}" style="left:454px;top:128px;width:300px;height:225px">` : ''}
        <div class="stack" style="top:400px;height:${FT - 420}px;gap:18px;justify-content:space-between">
          <div class="card" style="padding:20px 24px"><div style="display:flex;align-items:center;gap:12px">${ico('export', 44)}<div><div style="font-size:16px;font-weight:700;color:var(--dk)">UK SHIPPING OR WORLDWIDE EXPORT</div><div style="font-size:9.5px;color:var(--grey)">We support export to buyers worldwide – shipping, documents and loading.</div><div style="font-size:9px;color:var(--or);margin-top:2px;font-style:italic">Please use these as guide prices – shipping rates change regularly.</div></div></div>
            <div style="display:flex;gap:30px;margin-top:16px"><div style="width:230px"><div class="gh" style="font-size:10px;font-weight:700;color:var(--or);margin-bottom:2px">DIMENSIONS &amp; WEIGHT</div>${dims.length ? kv(dims) : '<div class="kv"><span>Details on request</span></div>'}</div>
            <div style="flex:1"><div style="font-size:10px;font-weight:700;color:var(--or);margin-bottom:2px">EXAMPLE SHIPPING COSTS</div>${SHIP.map(([a, b]) => `<div class="kv" style="padding:5px 0;font-size:11px"><span>${a}</span><b>from ${b}</b></div>`).join('')}</div></div></div>
          <div class="row">
            <div class="card" style="padding:20px 24px"><div style="display:flex;align-items:center;gap:12px">${ico('workshop', 50)}<div><div style="font-size:16px;font-weight:700;color:var(--dk);line-height:1.15">NEEDS WORK DOING?</div><div style="font-size:9.5px;color:var(--or);font-weight:600;margin-top:2px">COMPTON SPECIALIST WORKSHOPS</div></div></div>
              <div style="font-size:11.5px;line-height:1.6;color:var(--grey);margin-top:14px">Our specialist tanker workshops can assist with:</div>
              <ul class="tm" style="margin-top:8px;font-size:11px;line-height:1.9">${['Testing and recertifying expired certificates', isADR ? 'ADR inspections and compliance' : 'Inspections and compliance work', 'Resprays and repaints', 'Repairs and general tanker work'].map((t) => `<li>${t}</li>`).join('')}</ul><div style="font-size:10.5px;color:var(--grey);margin-top:12px">Ask us for a quote when you enquire.</div></div>
            <div class="card" style="padding:20px 24px;background:#0B2A66;border-color:#0B2A66"><div style="display:flex;align-items:center;gap:12px"><span style="background:#fff;border-radius:50%;padding:7px;display:inline-flex">${ico('fast', 38)}</span><div><div style="font-size:16px;font-weight:700;color:#fff;line-height:1.15">CONSIDERING TANKER HIRE?</div><div style="font-size:9.5px;color:#FF8A4C;font-weight:600;margin-top:2px">SHORT OR LONG TERM</div></div></div>
              <div style="font-size:11.5px;line-height:1.75;color:#DCE4F2;margin-top:14px">Our hire fleet has over 250 waste, industrial and fuel tankers ready to go – short-term hire, long-term hire or rent to buy.</div>
              <div style="font-size:13px;color:#fff;font-weight:700;margin-top:18px">Call ${C.phone}, option 2</div></div>
          </div>
        </div>${FOOT}</div>`;
    }

    return `<!doctype html><html><head><meta charset="utf-8"><title>${SALE ? 'Sales' : 'Hire'} quotation ${esc(q.ref || '')} – ${esc(q.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${p1}${p2}${pAlt}${p3}${pph}${p5}
      <script src="${base}pack/icons.js?v=5"><\/script><script>${PRINT_JS}
(function(){var I=window.PACK_ICONS||{};document.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k])e.innerHTML=I[k].svg;});
        (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){var t=document.getElementById('c_t');if(t){var f=40;while(t.offsetHeight>96&&f>26){f--;t.style.fontSize=f+'px';}}
        document.querySelectorAll('[data-opt]').forEach(function(e){var st=e.parentNode;if(st&&st.scrollHeight>st.clientHeight+2)e.remove();});
        /* page 2 too full (lots of extras or info boxes): To accept, then Terms if still needed, go on a continuation page – nothing is cut off */
        var st=document.querySelector('.stack.p2'),g=st&&st.querySelector('.card[style*="flex:1 1 auto"]'),T=document.getElementById('p2c');
        if(g&&T){var over=function(){return g.scrollHeight>g.clientHeight+2||st.scrollHeight>st.clientHeight+2;};
          if(over()){var cs=[].slice.call(st.children).filter(function(c){var x=c.querySelector('h3');return x&&/^(TERMS|TO ACCEPT)$/.test(x.textContent.trim());});
            if(cs.length){var w=document.createElement('div');w.innerHTML=T.innerHTML.trim();var sh=w.firstChild;st.closest('.sheet').after(sh);var ns=sh.querySelector('.stack');
              for(var i=cs.length-1;i>=0&&over();i--)ns.insertBefore(cs[i],ns.firstChild);
              sh.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k]&&!e.innerHTML)e.innerHTML=I[k].svg;});}}}
        var h=document.getElementById('c_h');if(h){var room=${SH - 150 - 16} - (h.getBoundingClientRect().top - h.closest('.sheet').getBoundingClientRect().top);if(room<h.offsetHeight&&room>200)h.style.height=room+'px';}
        ${m.print ? 'setTimeout(ctPrint,500);' : ''}${m.mail ? 'setTimeout(function(){ctMailBar('+JSON.stringify(m.mail).replace(/</g,'\\u003c')+');},300);' : 'if(ctMob())setTimeout(ctPhone,300);'}});})();<\/script></body></html>`;
  };

  /* ================= PARKING AGREEMENT – the quotation framework (cover, cards, navy/orange) for a licence to park =================
     a = park_agreements row + { site_name, site_location, terms, rules[], map: { plan, bays[] }, people[] }   o = { base, print, who } */
  /* HIRE AGREEMENT in the house style (same build as the quotation and the parking agreement): cover, the agreement,
     one page per unit, charges and signatures, then the Master Hire Agreement terms flowing over as many pages as needed.
     W.CT.hireAgreementDoc(a, { base, print }) → full HTML document. Every data point of the older layouts is kept. */
  W.CT.hireAgreementDoc = function (a, o) {
    o = Object.assign({ base: '', print: true }, o || {});
    const base = o.base, P = base + 'pack/brand-kit/', FT = SH - 84, U = (a.units || []).filter((u) => u && (u.unit || u.description));
    const wk = U.reduce((t, u) => t + (+u.weekly_rate || 0), 0), spot = /spot/i.test(a.hire_type || ''), mo = wk * 52 / 12;
    const ref = esc(a.ref || 'Draft'), YARD = 'Compton Tankers, Compton’s Yard, Grovebury Road, Leighton Buzzard, Bedfordshire LU7 4TS';
    const notice = W.CT.noticeText ? W.CT.noticeText(a) : (a.notice_days ? a.notice_days + ' days’ written notice' : 'N/A');
    const dep = W.CT.depText ? W.CT.depText(a) : (+a.deposit ? gbp2(a.deposit) : 'None');
    const term = a.min_term_months ? 'Minimum ' + a.min_term_months + ' month' + (+a.min_term_months === 1 ? '' : 's') : (spot ? 'Spot hire' : 'No minimum term');
    const LOGOS = (h) => `<img src="${P}compton-logo.png" alt="Compton Tankers" style="height:${h}px;width:auto;display:block">`;
    const HDR = `<div class="rule"></div><div class="a" style="right:22px;top:12px">${LOGOS(46)}</div>`;
    const FOOT = `<div class="a" style="left:20px;top:${FT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${FT + 20}px;display:flex;gap:20px;align-items:center">${[['phone', C.phone + ', option 2'], ['mail', C.mail], ['web', C.web]].map(([k, x]) => `<span style="display:flex;align-items:center;gap:7px">${ico(k, 22)}<span style="font-size:11.5px;font-weight:600;color:var(--dk)">${x}</span></span>`).join('')}</div>
      <div class="a" style="right:24px;top:${FT + 6}px;display:flex;flex-direction:column;gap:2px">${[[UK, 'Leighton Buzzard'], [UK, 'Ellesmere Port'], [ZA, 'Mpumalanga']].map(([f, x]) => `<div style="display:flex;align-items:center;gap:6px;font-size:9.5px;color:var(--dk)">${f}${x}</div>`).join('')}</div>
      <div class="a" style="left:0;top:${SH - 28}px;width:${SW}px;height:28px;background:#0F3A85;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:500;color:#fff;white-space:nowrap">${W.CT.divLine ? W.CT.divLine('hire') : 'Compton Tankers · Tanker Hire · Tanker Sales · HGV Parking · Tanker Workshops'}</div>`;
    const kv = (rows) => rows.filter((r) => r[1] != null && r[1] !== '').map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
    const card = (k, title, inner, style) => `<div class="card" style="${style || ''}"><div class="hd">${ico(k, 30)}<h3>${title}</h3></div><div class="ul"></div>${inner}</div>`;
    const head = (t, sub) => `<div class="a" style="left:24px;top:88px;width:${SW - 330}px"><div class="h1">${t}</div>${sub ? `<div class="or" style="margin-top:6px">${sub}</div>` : ''}</div>`;
    const box = (icon, title, sub) => `<div style="background:#F4F7FC;border:1px solid var(--line);border-left:4px solid var(--or);border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico(icon, 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)"><b style="color:var(--dk);font-size:10.5px">${title}</b>${sub ? '<br>' + sub : ''}</div></div>`;
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`, BT = SH - 150;
    const ccy = (v) => (v === '' || v == null || isNaN(+v) ? '' : (+v % 1 ? gbp2(v) : gbp(v)));
    const catOf = (u) => [u.code, u.category].filter(Boolean).join(' – ');
    // the key spec bar from the quotes, built from the unit's specification lines ("Label: value")
    const keyBar = (u) => {
      const it = (u.spec_sections || []).flatMap((x) => (x.items || []).filter(Boolean)).map((i) => { const m2 = /^([^:]{1,40}):\s*(.*)$/.exec(i); return m2 ? [m2[1].trim(), m2[2].trim()] : null; }).filter(Boolean);
      const get = (re) => (it.find(([l, v]) => re.test(l) && v && !/available on request|not available/i.test(v)) || [])[1] || '';
      const waste = get(/waste capacity|sludge/i), water = get(/clean water/i), out = [];
      const add = (k, v, l) => { if (v && out.length < 5) out.push([k, v, l]); };
      if (waste && water) add('capacity', waste + ' + ' + water, 'Waste + water'); else add('capacity', get(/total plated capacity|tank capacity|^capacity/i) || waste, 'Capacity');
      add('compartments', get(/number of compartments/i), 'Compartments');
      add('pump', get(/vacuum airflow/i) || get(/^vac(uum)? pump$|^pump make/i).split(/\s[-–]\s|,/)[0], 'Vacuum');
      add('jetting', get(/jetting output/i), 'Jetting');
      add('material', get(/tank material/i), 'Tank');
      add('running', get(/axle layout/i), 'Axles');
      add('condition', get(/^engine/i), 'Engine');
      add('year', get(/year/i), 'Year');
      return out.length ? `<div style="display:grid;grid-template-columns:repeat(${out.length},1fr);gap:8px">${out.map(([k, v, l]) => `<div style="background:#F4F7FC;border:1px solid var(--line);border-radius:8px;padding:9px 8px;display:flex;gap:8px;align-items:center">${ico(k, 30)}<div style="min-width:0"><div style="font-size:12.5px;font-weight:700;color:var(--dk);line-height:1.15">${esc(v)}</div><div style="font-size:8.5px;color:var(--grey);text-transform:uppercase;letter-spacing:.3px;margin-top:2px">${esc(l)}</div></div></div>`).join('')}</div>` : ''; };
    const brief = (t) => { t = String(t || '').trim().replace(/\s+/g, ' '); const ss = t.match(/[^.!?]+[.!?]+(\s|$)/g) || [t]; let o2 = ''; for (const x of ss) { if ((o2 + x).length > 240 && o2) break; o2 += x; } return o2.trim(); };

    // ---- page 1: cover ----
    const first = U[0] || {}, cats = [...new Set(U.map((u) => u.category).filter(Boolean))];
    const title = U.length === 1 ? (first.description || first.category || 'Equipment hire') : U.length + ' units on hire';
    const sub1 = U.length === 1 ? [first.category, first.unit].filter(Boolean).join(' · ') : cats.slice(0, 2).join(' · ') + (cats.length > 2 ? ' + more' : '');
    const sub2 = [a.hire_type, term].filter(Boolean).join(' · ');
    const hero = (U.find((u) => u.photo_url) || {}).photo_url || '';
    const glance = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:28px">${[
      ['calendar', 'Starts ' + (a.start_date ? fd(a.start_date) : 'on the agreed date'), a.initial_term_end ? 'Initial term to ' + fd(a.initial_term_end) : esc(term)],
      ['terms', 'Notice', esc(notice)],
      ['secure', 'Deposit / security', esc(dep)],
      ['pin', a.delivery_location ? 'Delivered to your site' : 'Collect from our yard', esc(a.delivery_location || 'Compton’s Yard, Leighton Buzzard')],
      ['workshop', 'Fleet number' + (U.length === 1 ? '' : 's'), esc(U.map((u) => u.unit).filter(Boolean).join(', ') || 'To be allocated')],
      ['contact', 'Questions?', C.phone + ', option 2 · ' + C.mail]].map(([i, t, s]) => box(i, t, s)).join('')}</div>`;
    const p1 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><div class="a" style="right:34px;top:30px">${LOGOS(58)}</div>
      <div class="a" style="left:40px;top:52px;height:44px;background:var(--or);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;padding:0 22px">Hire agreement</div>
      <div class="a" style="left:42px;top:112px;width:440px;font-size:11px;color:var(--grey);font-weight:500;line-height:1.5">Prepared for <b style="color:var(--dk)">${esc(a.customer || '')}</b><br>${ref}${a.start_date ? ' · starts ' + fd(a.start_date) : ''}</div>
      <div class="a" style="left:40px;top:172px;width:${SW - 80}px">
        <div id="c_t" style="font-size:40px;font-weight:700;color:var(--dk);letter-spacing:-.5px;line-height:1.1">${esc(title)}</div>
        ${sub1 ? `<div style="font-size:19px;font-weight:700;color:var(--dk);margin-top:10px;text-transform:uppercase">${esc(sub1)}</div>` : ''}
        ${sub2 ? `<div style="font-size:17px;font-weight:700;color:var(--or);margin-top:4px;text-transform:uppercase">${esc(sub2)}</div>` : ''}
        <div style="display:flex;align-items:flex-end;gap:26px;margin-top:22px"><div style="font-size:52px;font-weight:700;color:var(--or);letter-spacing:-1px;line-height:1;white-space:nowrap">${ccy(wk) || '£0'}<span style="font-size:19px;color:var(--dk);font-weight:600;letter-spacing:0"> per week + VAT</span></div>
          <div style="font-size:10.5px;color:var(--grey);line-height:1.6;padding-bottom:4px">${spot ? 'Spot hire – charged by the week, pro rata' : `<b style="color:var(--dk)">${gbp(mo)} a month</b> (× 52 ÷ 12)`}<br>Payment: ${esc(a.payment_terms || 'as agreed')}</div></div>
        ${glance + (() => {   // one cover for every agreement (the Sterling layout); a unit photo sits inside "About the equipment"
          const kb = U.length === 1 ? keyBar(first) : '';
          const txt = U.length === 1 ? (first.long_description || first.spec || '') : '';
          const hl = (U.length === 1 ? (first.spec_sections || []) : []).flatMap((x) => (x.items || []).filter(Boolean)).filter((i) => !/^(make|model|condition|chassis|cab type|body manufacturer|body model)\b/i.test(i) && !/available on request|not available/i.test(i)).slice(0, 8);
          const many = U.length > 1 ? `<table class="li cmp" style="margin-top:4px"><tr><th>Fleet no.</th><th style="text-align:left">Equipment</th><th>Per week</th></tr>${U.slice(0, 12).map((u) => `<tr><td style="white-space:nowrap"><b>${esc(u.unit || 'TBC')}</b></td><td style="text-align:left">${esc(u.description || u.category || '')}</td><td><b>${ccy(u.weekly_rate)}</b></td></tr>`).join('')}</table>${U.length > 12 ? `<div class="body" style="font-size:10px">+ ${U.length - 12} more – listed on page 2</div>` : ''}` : '';
          return (txt || kb || many) ? `${kb ? `<div style="margin-top:14px">${kb}</div>` : ''}<div class="card" style="margin-top:12px;padding:14px 18px"><div class="hd">${ico(U.length > 1 ? 'capacity' : 'tick', 30)}<h3>${U.length > 1 ? 'THE EQUIPMENT' : 'ABOUT THE EQUIPMENT'}</h3></div><div class="ul"></div><div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1;min-width:0">${txt ? `<div class="body" style="font-size:10.5px;color:var(--dk);line-height:1.6">${nl(txt)}</div>` : ''}${hl.length ? `<ul class="tm" style="column-count:2;column-gap:22px;margin-top:8px">${hl.map((i) => { const m2 = /^([^:]{1,40}):\s*(.*)$/.exec(i); return `<li>${m2 ? `<span style="color:var(--grey)">${esc(m2[1])}:</span> <b style="font-weight:600">${esc(m2[2])}</b>` : esc(i)}</li>`; }).join('')}</ul>` : ''}</div>${hero && U.length === 1 ? `<img src="${esc(hero)}" style="width:230px;height:165px;object-fit:cover;border-radius:8px;flex:none">` : ''}</div>${many}</div>` : ''; })()}</div>
      <div class="a" style="left:20px;top:${BT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${BT + 16}px;width:${SW - 48}px"><div style="font-size:15px;font-weight:700;color:var(--dk)">STRAIGHTFORWARD HIRE FROM <span style="color:var(--or)">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${ben('contact', 'ONE POINT OF CONTACT', 'One experienced contact from enquiry to off-hire.') + ben('fast', 'FAST RESPONSE', 'Clear availability, quick action, straight answers.') + ben('terms', 'FLEXIBLE TERMS', 'Short-term hire, long-term hire, rent to buy or outright purchase.') + ben('workshop', 'BACKED BY OUR WORKSHOPS', 'Maintenance, testing and breakdown support.')}</div></div>
      <div class="a" style="left:0;top:${SH - 8}px;width:${SW}px;height:8px;background:var(--or)"></div></div>`;

    // ---- page 2: the agreement ----
    const addr = AL(a.customer_address);
    const hirer = card('contact', 'HIRER – THE CUSTOMER', kv([['Company', '<b>' + esc(a.customer || '') + '</b>'], ['Company no.', esc(a.company_no || '')], ['Address', addr], ['Contact', esc(a.contact_name || '')], ['Phone', esc(a.contact_phone || '')], ['Email', esc(a.contact_email || '')], ['Invoices to', esc(a.invoice_email || a.contact_email || '')]]));
    const owner = card('secure', 'OWNER – COMPTON TANKERS', kv([['Company', '<b>Tanker Rent UK Ltd</b>'], ['Trading as', 'Compton Tankers'], ['Company no.', '04432719'], ['Address', COA()], ['Office', C.phone + ', option 2'], ['Your contact', a.our_contact_name ? '<b>' + esc(a.our_contact_name) + '</b>' : ''], ['Mobile', esc(a.our_contact_phone || '')], ['Email', esc(a.our_contact_email || C.mail)]]));
    const eq = card('capacity', 'EQUIPMENT ON HIRE', `<table class="li cmp"><tr><th>Fleet no.</th><th style="text-align:left">Equipment and key specification</th><th>Serial no.</th><th>Year / condition</th><th>Insurance value*</th><th>Per week</th></tr>
      ${U.map((u) => `<tr><td style="white-space:nowrap"><b>${esc(u.unit || 'TBC')}</b>${u.reg && u.reg !== u.unit ? `<div class="d">${esc(u.reg)}</div>` : ''}</td><td style="text-align:left;white-space:normal"><b>${esc(u.description || '')}</b>${catOf(u) ? `<div class="d">${esc(catOf(u))}</div>` : ''}${u.spec ? `<div class="d">${esc(u.spec)}</div>` : ''}</td>
        <td style="white-space:normal">${[u.chassis_no ? 'VIN ' + esc(u.chassis_no) : '', u.tank_serial ? 'Tank ' + esc(u.tank_serial) : ''].filter(Boolean).join('<div class="d"></div>') || '–'}</td><td>${esc([u.year, u.condition].filter(Boolean).join(' · ')) || '–'}</td><td>${ccy(u.replacement_value) || '–'}</td><td><b>${ccy(u.weekly_rate) || '–'}</b></td></tr>`).join('')}</table>${U.some((u) => +u.replacement_value) ? '<div style="margin-top:6px;font-size:10px;color:#6B7280">* Insurance (replacement) value – the amount the hirer must insure the equipment for throughout the hire.</div>' : ''}`);
    const period = card('calendar', 'HIRE PERIOD', kv([['Hire type', esc(a.hire_type || '')], ['Start date', a.start_date ? fd(a.start_date) : 'To be agreed'], ['Minimum term', a.min_term_months ? a.min_term_months + ' months' : 'None'], ['Initial term ends', a.initial_term_end ? fd(a.initial_term_end) : 'N/A'],
      ['After the initial term', a.rolls === false ? 'The hire ends and the equipment is returned' : 'Continues until notice is given'], ['Minimum return notice', esc(notice)], ['Delivery to', a.delivery_location ? AL(a.delivery_location) : 'N/A'], ['Collection / return', /compton.?s yard|LU7\s*4TS/i.test(a.collection_location || YARD) ? 'Compton’s Yard, LU7 4TS' : AL(a.collection_location)]]), 'flex:1');
    const rent = card('terms', 'RENTALS (EX VAT)', kv([['Contract weekly rate', '<b>' + (ccy(wk) || '£0') + '</b>'], ['Contract monthly rate', spot ? 'N/A – spot hire' : gbp2(mo) + ' <span style="color:var(--grey);font-weight:400">(weekly × 52 ÷ 12)</span>'], ['Deposit / security', esc(dep)], ['Delivery charge', gbp2(a.delivery_charge || 0)], ['Collection charge', gbp2(a.collection_charge || 0)], ['Payment terms', esc(a.payment_terms || '')]])
      + `<div class="tots"><div><span>Per week</span><b>${ccy(wk) || '£0'}</b></div>${+a.deposit ? `<div><span>Deposit</span><b>${gbp(a.deposit)}</b></div>` : ''}<div class="m"><span>${spot ? 'Per week, ex VAT' : 'Per month, ex VAT'}</span><b>${spot ? ccy(wk) || '£0' : gbp(mo)}</b>${spot ? '' : `<i>${ccy(wk)} a week × 52 ÷ 12</i>`}</div></div>`, 'flex:1');
    const p2 = `<div class="sheet">${HDR}${head('Your hire agreement', `${ref} · ${esc(String(a.hire_type || '').toUpperCase())}${a.start_date ? ' · STARTS ' + fd(a.start_date).toUpperCase() : ''}`)}
      <div class="stack p2" style="top:142px;height:${FT - 156}px" data-fitbox="1"><div class="row">${hirer}${owner}</div>${eq}<div class="row">${period}${rent}</div></div>${FOOT}</div>`;

    // ---- page 3+: one page per unit – photo, description, specification boxes ----
    const secIco = (t) => (/vehicle|chassis|truck/i.test(t) ? 'condition' : /tank|body|compart/i.test(t) ? 'material' : /vac|jet|pump/i.test(t) ? 'jetting' : /running|axle|brake|susp/i.test(t) ? 'running' : /cert|date|paper/i.test(t) ? 'certs' : /weight|dimen/i.test(t) ? 'weights' : 'tick');
    const unitPages = U.filter((u) => u.photo_url || (u.spec_sections && u.spec_sections.length)).map((u) => {
      const S = (u.spec_sections || []).filter((x) => x && (x.items || []).some(Boolean));
      return `<div class="sheet">${HDR}${head(esc(u.description || u.category || 'Your equipment'), `YOUR EQUIPMENT · ${esc(u.unit || '')}${u.category ? ' · ' + esc(String(u.category).toUpperCase()) : ''}`)}
        <div class="stack" style="top:142px;height:${FT - 156}px" data-fitbox="1">${u.photo_url ? `<img class="pic" src="${esc(u.photo_url)}" style="height:330px;object-fit:cover" data-opt="1">` : ''}
          ${keyBar(u)}
          ${S.length ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">${S.map((x) => card(secIco(x.title), esc(String(x.title).toUpperCase()), `<ul class="tm fitl">${x.items.filter(Boolean).map((i) => { const m2 = /^([^:]{1,40}):\s*(.*)$/.exec(i); return `<li>${m2 ? `<span style="color:var(--grey)">${esc(m2[1])}:</span> <b style="font-weight:600">${esc(m2[2])}</b>` : esc(i)}</li>`; }).join('')}</ul>`)).join('')}</div>` : ''}
        </div>${FOOT}</div>`; }).join('');

    // ---- charges, options, special terms and signatures ----
    const list = (L, empty) => { const R = (L || []).filter((r) => r && r.item); return R.length ? `<table class="li cmp"><tr><th style="text-align:left">Item</th><th>Charge (ex VAT)</th></tr>${R.map((r) => `<tr><td>${esc(r.item)}</td><td style="white-space:normal">${esc(r.charge || '')}</td></tr>`).join('')}</table>` : `<div class="body" style="font-size:10px">${empty}</div>`; };
    const special = `<table class="li cmp"><tr><th style="text-align:left">Term</th><th>Detail</th></tr><tr><td>The equipment may only be used in</td><td style="white-space:normal"><b>${esc(a.countries || 'United Kingdom')}</b></td></tr>${(a.special_terms || []).filter((r) => r && r.item).map((r) => `<tr><td>${esc(r.item)}</td><td style="white-space:normal">${esc(r.charge || '')}</td></tr>`).join('')}</table>`;
    const line = (l, v) => `<div style="border-bottom:1px solid #94A3B8;min-height:30px;display:flex;align-items:flex-end;justify-content:space-between;gap:8px;padding-bottom:2px"><span style="font-size:8.5px;color:var(--grey)">${l}</span><b style="font-size:10.5px;color:var(--dk);font-weight:600;text-align:right">${v || ''}</b></div>`;
    const dt = (s) => (s ? new Date(s).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');
    const LINK = o.link || (a.sign_token ? base + 'sign/#' + a.sign_token : ''), SIG = ['Name', 'Position', 'Signature', 'Date', 'Purchase order no.', 'Required start date'];
    const sigs = a.signed_at
      ? `<div style="display:flex;gap:16px;align-items:stretch"><div style="flex:0 0 41%;background:#EEF6EE;border:1px solid #BBDDBB;border-radius:6px;padding:8px 12px;font-size:9.5px;line-height:1.5;color:var(--dk)"><div style="font-size:10.5px;font-weight:700">✓ Signed online</div>Signed electronically by <b>${esc(a.signed_name || '')}</b>${a.signed_position ? ' (' + esc(a.signed_position) + ')' : ''} on ${dt(a.signed_at)} using the Compton Tankers e-signature link for agreement ${ref}. By signing, the Hirer agreed to this agreement and the Master Hire Agreement terms that follow.</div>
          <div style="flex:1"><div class="sig" style="gap:6px 14px;margin-top:0">${[['Name', esc(a.signed_name || '')], ['Position', esc(a.signed_position || '')], ['Signature', a.signature ? `<img src="${a.signature}" alt="Signature" style="max-height:36px;max-width:100%;display:block">` : ''], ['Date', a.signed_at ? new Date(a.signed_at).toLocaleDateString('en-GB') : ''], ['Purchase order no.', esc(a.signed_po || '')], ['Signed for', esc(a.customer || '')]].map(([l, v]) => `<div style="height:42px;display:flex;flex-direction:column;justify-content:space-between">${l}<b style="color:var(--dk);font-size:10.5px;font-weight:600">${v}</b></div>`).join('')}</div></div></div>`
      : `<div style="display:flex;gap:16px;align-items:stretch"><div style="flex:0 0 41%;background:#FFF4EE;border:1px solid #FBD5C0;border-radius:6px;padding:8px 12px">
           <div style="font-size:10.5px;font-weight:700;color:var(--dk)">Sign online – it takes a minute</div><div class="body" style="font-size:9px;line-height:1.45;margin:2px 0 7px">Read the agreement and sign with your finger or mouse. You get a signed copy straight away.</div>
           ${LINK ? `<a href="${esc(LINK)}" style="display:inline-block;background:var(--or);color:#fff;font-weight:700;font-size:10.5px;padding:6px 13px;border-radius:6px;text-decoration:none">Review &amp; sign online →</a>` : '<div class="body" style="font-size:9px"><b style="color:var(--dk)">Use the signing link we emailed you.</b></div>'}</div>
         <div style="flex:1"><div class="body" style="font-size:9px">Or sign and return this page by email.</div><div class="sig" style="gap:6px 14px;margin-top:2px">${SIG.map((x) => `<div style="height:42px">${x}</div>`).join('')}</div></div></div>
         <div class="body" style="font-size:9px;margin-top:8px">By signing, the Hirer agrees to this agreement and to the Tanker Rent UK Ltd Master Hire Agreement terms that follow.</div>`;
    const coSig = `<div style="display:flex;gap:16px;align-items:stretch"><div style="flex:0 0 41%;background:#EEF3FB;border:1px solid #C9D7EE;border-radius:6px;padding:8px 12px;font-size:9.5px;line-height:1.5;color:var(--dk)">${a.co_signed_at
        ? `<div style="font-size:10.5px;font-weight:700">✓ Signed by Compton Tankers</div>Signed for and on behalf of Tanker Rent UK Ltd (trading as Compton Tankers) by <b>${esc(a.co_signed_name || '')}</b>${a.co_signed_position ? ', ' + esc(a.co_signed_position) : ''}, on ${dt(a.co_signed_at)}.`
        : '<div style="font-size:10.5px;font-weight:700">For Tanker Rent UK Ltd</div>Signed by Compton Tankers when the agreement is issued to you.'}</div>
      <div style="flex:1"><div class="sig" style="gap:6px 14px;margin-top:0;grid-template-columns:1fr 1fr">${[['Name', esc(a.co_signed_name || '')], ['Position', esc(a.co_signed_position || '')], ['Signature', a.co_signature ? `<img src="${a.co_signature}" alt="Signature" style="max-height:36px;max-width:100%;display:block">` : ''], ['Date', a.co_signed_at ? new Date(a.co_signed_at).toLocaleDateString('en-GB') : '']].map(([l, v]) => `<div style="height:42px;display:flex;flex-direction:column;justify-content:space-between">${l}<b style="color:var(--dk);font-size:10.5px;font-weight:600">${v}</b></div>`).join('')}</div></div></div>`;
    // maintenance: who maintains the kit, the guidelines link and the 3-monthly inspection
    const cust = esc(a.customer || 'The Hirer'), GU = (a.units || []).find((u) => u && u.guide_token), GL = base + 'maintenance/' + (GU ? '#' + GU.guide_token : ''), mIncl = (a.options || []).some((r) => r && /mainten/i.test(r.item || '') && /included/i.test(r.charge || '') && !/not\s*included/i.test(r.charge || ''));
    const mrow = (k, l, v) => `<div style="display:flex;gap:9px;align-items:flex-start;padding:5px 0;border-bottom:1px solid #E6E9EE">${ico(k, 20)}<div style="flex:1;font-size:9.5px;line-height:1.4;color:var(--dk)"><div style="font-size:8px;font-weight:700;letter-spacing:.06em;color:var(--or);text-transform:uppercase">${l}</div>${v}</div></div>`;
    const maint = `<div style="margin-bottom:8px">${mrow('workshop', 'Maintenance', mIncl ? 'Carried out by <b>Compton Tankers</b> under the maintenance package. <b>' + cust + '</b> carries out the daily driver checks.' : '<b>' + cust + '</b> is responsible for maintaining the equipment throughout the hire.')}${mrow('certs', 'Guidelines', 'Follow ' + (GU ? 'the ' + esc(GU.unit) + ' <a href="' + GL + '" style="color:var(--or);font-weight:700">maintenance guide</a> – daily checks, due dates and defect reporting.' : 'the Compton Tankers <a href="' + GL + '" style="color:var(--or);font-weight:700">maintenance guidelines</a>.'))}${mrow('calendar', 'Inspection every 3 months', '<b>' + cust + '</b> submits a vehicle inspection with photos so we can see its condition and maintenance. We send the link when it is due.')}</div><div style="font-size:8px;font-weight:700;letter-spacing:.06em;color:var(--dk);text-transform:uppercase;margin:2px 0 4px">Add-ons</div>`;
    const pC = `<div class="sheet">${HDR}${head('Charges and signatures', `${ref} · ${esc(String(a.customer || '').toUpperCase())}`)}
      <div class="stack" style="top:142px;height:${FT - 156}px" data-fitbox="1"><div class="row">${card('terms', 'ADDITIONAL CHARGES', `<div class="fitl">${list(a.additional_charges, 'None.')}</div>`)}${card('workshop', 'MAINTENANCE AND ADD-ONS', `<div class="fitl">${maint}${list(a.options, 'None chosen.')}</div>`)}</div>
        ${card('pin', 'SPECIAL TERMS', `<div class="fitl">${special}</div>`)}${card('answers', 'TO ACCEPT', sigs)}${card('secure', 'SIGNED FOR COMPTON TANKERS', coSig)}</div>${FOOT}</div>`;

    // ---- the Master Hire Agreement terms: blocks poured into two columns, a new page whenever both are full ----
    const T = W.CT_TERMS, TB = T ? T.blocks.map((b) => (b.h ? `<h4>${esc(b.h)}</h4>` : `<p>${esc(b.p)}</p>`)) : [];
    const tSheet = (n) => `<div class="sheet tsheet">${HDR}${head('Master Hire Agreement', `COMPTON TANKERS · TERMS OF ${ref}${n ? ' · CONTINUED' : ''}`)}<div class="a tcols" style="left:24px;right:24px;top:142px;height:${FT - 156}px;display:flex;gap:22px"><div class="tcol"></div><div class="tcol"></div></div>${FOOT}</div>`;
    const termsPages = T ? `<div id="tpages">${tSheet(0)}</div><script type="application/json" id="tdata">${JSON.stringify(TB).replace(/</g, '\\u003c')}<\/script><template id="tsheet">${tSheet(1)}</template>` : '';

    return `<!doctype html><html><head><meta charset="utf-8"><title>Hire agreement ${ref} – ${esc(a.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${CSS}
      .fitl{font-size:10px}table.cmp{font-size:10.5px}table.cmp td{padding:5px 7px}table.cmp th{padding:5px 7px;font-size:9.5px}table.cmp .d{margin-top:2px;font-size:9.5px}
      .tcol{flex:1;min-width:0;overflow:hidden;font-family:Arial,sans-serif;font-size:7.6px;line-height:1.38;color:#1F2937;text-align:justify}.tcol h4{font-family:Poppins,Arial;color:var(--dk);font-size:9px;margin:7px 0 2px}.tcol h4:first-child{margin-top:0}.tcol p{margin:0 0 3.5px}</style></head><body>${p1}${p2}${pC}${termsPages}
      <script src="${base}pack/icons.js?v=5"><\/script><script>${PRINT_JS}
(function(){var I=window.PACK_ICONS||{};var ic=function(){document.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k]&&!e.innerHTML)e.innerHTML=I[k].svg;});};
  var pour=function(){var D=document.getElementById('tdata'),W=document.getElementById('tpages'),TP=document.getElementById('tsheet');if(!D||!W||!TP)return;var B=JSON.parse(D.textContent),cols=[].slice.call(W.querySelectorAll('.tcol')),ci=0,i=0,guard=0;
    var tmp=document.createElement('div');
    while(i<B.length&&guard++<5000){var c=cols[ci];tmp.innerHTML=B[i];var el=tmp.firstChild;c.appendChild(el);
      if(c.scrollHeight>c.clientHeight+1){
        if(c.childNodes.length>1){c.removeChild(el);if(el.tagName==='P'&&c.lastChild&&c.lastChild.tagName==='H4'&&c.childNodes.length>1){c.removeChild(c.lastChild);i--;}}else{i++;}
        ci++;if(ci>=cols.length){var t=document.createElement('div');t.innerHTML=TP.innerHTML.trim();var s=t.firstChild;W.appendChild(s);cols=cols.concat([].slice.call(s.querySelectorAll('.tcol')));}
        continue;}
      i++;}
    ic();};
  ic();(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){var t=document.getElementById('c_t');if(t){var f=40;while(t.offsetHeight>96&&f>26){f--;t.style.fontSize=f+'px';}}
    document.querySelectorAll('[data-fitbox]').forEach(function(b){var over=function(){return b.scrollHeight>b.clientHeight+2;};
      b.querySelectorAll('[data-opt]').forEach(function(e){if(over())e.remove();});
      var L=b.querySelectorAll('.fitl'),f=10;while(over()&&f>7&&L.length){f-=0.25;L.forEach(function(x){x.style.fontSize=f+'px';});}});
    pour();
    ${o.print ? 'setTimeout(ctPrint,500);' : ''}${o.mail ? 'setTimeout(function(){ctMailBar('+JSON.stringify(o.mail).replace(/</g,'\\u003c')+');},300);' : 'if(ctMob())setTimeout(ctPhone,300);'}});})();<\/script></body></html>`;
  };

  W.CT.parkAgreementDoc = function (a, o) {
    o = Object.assign({ base: '', print: true, who: '' }, o || {});
    const base = o.base, P = base + 'pack/brand-kit/', FT = SH - 84, sp = +a.spaces || 0, rate = +a.weekly_rate || 0, wk = sp * rate, mo = wk * 52 / 12;
    const FOOT = `<div class="a" style="left:20px;top:${FT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${FT + 20}px;display:flex;gap:20px;align-items:center">${[['phone', C.phone + ', option 4'], ['mail', C.mail], ['web', C.web]].map(([k, x]) => `<span style="display:flex;align-items:center;gap:7px">${ico(k, 22)}<span style="font-size:11.5px;font-weight:600;color:var(--dk)">${x}</span></span>`).join('')}</div>
      <div class="a" style="right:24px;top:${FT + 6}px;display:flex;flex-direction:column;gap:2px">${[[UK, 'Leighton Buzzard'], [UK, 'Ellesmere Port'], [ZA, 'Mpumalanga']].map(([f, x]) => `<div style="display:flex;align-items:center;gap:6px;font-size:9.5px;color:var(--dk)">${f}${x}</div>`).join('')}</div>
      <div class="a" style="left:0;top:${SH - 28}px;width:${SW}px;height:28px;background:#0F3A85;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:500;color:#fff;white-space:nowrap">${W.CT.divLine ? W.CT.divLine('parking') : 'Compton Tankers · Tanker Hire · Tanker Sales · HGV Parking · Tanker Workshops'}</div>`;
    const HDR = `<div class="rule"></div><img class="a" src="${P}compton-logo.png" style="right:22px;top:12px;height:48px">`;
    const kv = (rows) => rows.filter((r) => r[1]).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('');
    const card = (k, title, inner, style) => `<div class="card" style="${style || ''}"><div class="hd">${ico(k, 30)}<h3>${title}</h3></div><div class="ul"></div>${inner}</div>`;
    const head = (t, sub) => `<div class="a" style="left:24px;top:88px;width:${SW - 48}px"><div class="h1">${t}</div>${sub ? `<div class="or" style="margin-top:6px">${sub}</div>` : ''}</div>`;
    const box = (icon, title, sub, col) => `<div style="background:#F4F7FC;border:1px solid var(--line);border-left:4px solid ${col || 'var(--or)'};border-radius:6px;padding:7px 11px;display:flex;gap:9px;align-items:flex-start">${ico(icon, 24)}<div style="font-size:9.5px;line-height:1.45;color:var(--grey)"><b style="color:var(--dk);font-size:10.5px">${title}</b>${sub ? '<br>' + sub : ''}</div></div>`;
    const ref = esc(a.ref || ''), term = a.min_term_months ? a.min_term_months + ' month' + (a.min_term_months > 1 ? 's' : '') : 'No minimum term';
    const notice = a.notice_weeks != null ? a.notice_weeks + ' week' + (a.notice_weeks === 1 ? '' : 's') + '’ written notice, by either party' : 'As agreed';
    const SMALL = (b) => b.kind === 'Small bay' || (!b.kind && +b.l < 10), M = a.map || null, PL = (M && M.plan) || null, BAYS = (M && M.bays) || [], mine = BAYS.filter((b) => b.mine), codes = mine.map((b) => b.code).filter(Boolean).sort((x, y) => String(x).localeCompare(String(y), 'en', { numeric: true }));
    const SAFE = ((PL && PL.safety) || []), SK = W.CT.PARK_SAFE || {}, rules = Array.isArray(a.rules) ? a.rules.filter(Boolean) : [];
    const terms = String(a.terms || W.CT.PARK_TERMS || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const people = (a.people || []).filter((p) => p.name);
    const short = (c) => String(c || '').split(/\s+[-–]\s+/)[0];
    // ---- the site map: the yard, its safety points, every bay – this customer's bays in orange with their numbers, nobody else's named ----
    const mapSvg = (hMax, mode) => { if (!PL) return '';   /* mode 'cover': every bay, theirs in orange with their name, the rest blank · 'safety': no bays, only the gate and the safety points */
      const w = +PL.width_m || 140, h = +PL.height_m || 90, B = PL.boundary || [], pad = 3, pts = B.length > 2 ? B : [[0, 0], [w, h]];
      let x0 = Math.min(...pts.map((p) => p[0])) - pad, y0 = Math.min(...pts.map((p) => p[1])) - pad, x1 = Math.max(...pts.map((p) => p[0])) + pad, y1 = Math.max(...pts.map((p) => p[1])) + pad;
      const vw = x1 - x0, vh = y1 - y0, r = Math.max(1.3, vw / 58), fs = Math.max(1.4, vw / 62), bg = PL.bg;
      const bgUrl = bg && bg.url ? String(bg.url).replace(/^(assets\/parking-lb-satellite)\.png$/, '$1.jpg') : '';   // the JPEG copy keeps the PDF small
      let s = `<svg viewBox="${x0} ${y0} ${vw} ${vh}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" style="width:100%;height:${hMax}px;display:block;background:#1F2937;border-radius:8px"${mode === 'safety' ? ' data-shrink="1"' : ''}>`;
      if (bgUrl) s += `<image href="${esc(/^https?:|^data:/.test(bgUrl) ? bgUrl : base + bgUrl)}" x="${bg.x}" y="${bg.y}" width="${bg.w}" height="${bg.h}" opacity="${Math.min(0.8, bg.opacity ?? 0.8)}" preserveAspectRatio="none"/>`;
      if (B.length > 2) s += `<polygon points="${B.map((p) => p.join(',')).join(' ')}" fill="rgba(11,42,102,.18)" stroke="#E4611D" stroke-width="${vw / 260}"/>`;
      const FC = { building: ['rgba(22,70,152,.85)', '#fff'], nogo: ['rgba(248,113,113,.35)', '#F87171'], road: ['rgba(255,255,255,.10)', '#93B4F0'], area: ['rgba(250,204,21,.22)', '#FACC15'] };
      (PL.features || []).filter((f) => f.type === 'gate').forEach((f) => { /* safety plan: only the way in – no buildings, containers or other areas */ if (!f.pts || f.pts.length < 2) return; const pp = f.pts.map((p) => p.join(',')).join(' '), cx = f.pts.reduce((t, p) => t + p[0], 0) / f.pts.length, cy = f.pts.reduce((t, p) => t + p[1], 0) / f.pts.length;
        if (f.type === 'gate') { s += `<polyline points="${pp}" stroke="#22C55E" stroke-width="${vw / 110}" fill="none" stroke-linecap="round"/><text x="${cx}" y="${cy - fs * 1.1}" font-size="${fs * 1.2}" fill="#86EFAC" text-anchor="middle" font-weight="700" font-family="Poppins,Arial" paint-order="stroke" stroke="#000" stroke-width="${fs / 5}">${esc(f.label || 'Gate')}</text>`; return; }
        const c = FC[f.type] || FC.area; s += `<polygon points="${pp}" fill="${c[0]}" stroke="${c[1]}" stroke-width="${vw / 420}"/>`;
        if (f.label && !/^(wall|\?)$/i.test(f.label) && f.type !== 'nogo') s += `<text x="${cx}" y="${cy}" font-size="${fs * 0.72}" fill="#fff" text-anchor="middle" dominant-baseline="central" font-family="Poppins,Arial" paint-order="stroke" stroke="rgba(0,0,0,.7)" stroke-width="${fs / 6}">${esc(f.label)}</text>`; });
      if (mode === 'cover') BAYS.forEach((b) => { const m = b.mine; s += `<g transform="translate(${+b.x},${+b.y}) rotate(${+b.rot || 0})"><rect x="${-b.w / 2}" y="${-b.l / 2}" width="${+b.w}" height="${+b.l}" fill="${m ? '#E4611D' : 'rgba(255,255,255,.14)'}" stroke="${m ? '#fff' : 'rgba(255,255,255,.55)'}" stroke-width="${m ? 0.35 : 0.15}"/>`
        + (m && b.code ? `<text transform="rotate(${Math.abs((((+b.rot || 0) + 180) % 360 + 360) % 360 - 180) <= 90 ? -90 : 90})" font-size="${Math.min(b.w * 0.62, fs * 1.05)}" fill="#fff" font-weight="700" text-anchor="middle" dominant-baseline="central" font-family="Poppins,Arial">${esc(b.code)}</text>` : '') + '</g>'; });
      if (mode === 'cover') {   // their name on each group of their bays
        const G = []; mine.forEach((b) => { const g = G.find((x) => x.some((y) => Math.hypot(y.x - b.x, y.y - b.y) < 9)); if (g) g.push(b); else G.push([b]); });
        G.forEach((g) => { const cx = g.reduce((t, b) => t + +b.x, 0) / g.length, top = Math.min(...g.map((b) => +b.y)) - Math.max(...g.map((b) => Math.max(+b.l, +b.w))) / 2 - fs * 1.4, nm = 'Your spaces', tw = nm.length * fs * 0.78 + fs * 1.6;
          s += `<rect x="${cx - tw / 2}" y="${top - fs * 1.05}" width="${tw}" height="${fs * 2.1}" rx="${fs * 0.4}" fill="#fff" stroke="#E4611D" stroke-width="${fs / 8}"/><text x="${cx}" y="${top}" font-size="${fs * 1.3}" font-weight="700" fill="#E4611D" text-anchor="middle" dominant-baseline="central" font-family="Poppins,Arial">${esc(nm)}</text>`; });
      }
      if (mode !== 'cover') SAFE.forEach((p) => { s += W.CT.parkSafeSvg ? W.CT.parkSafeSvg(p, r, false) : `<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#DC2626" stroke="#fff" stroke-width="${r / 6}"/>`;
        s += `<text x="${+p.x + r * 1.2}" y="${+p.y - r * 0.8}" font-size="${fs * 0.95}" font-weight="700" fill="#fff" font-family="Poppins,Arial" paint-order="stroke" stroke="#000" stroke-width="${fs / 5}">${esc(short(p.code))}</text>`; });
      return s + '</svg>'; };
    const sIco = (k) => (W.CT.parkSafeIcon ? W.CT.parkSafeIcon(k, 16) : '');
    const legend = `<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:9.5px;color:var(--dk);margin-top:7px;align-items:center"><span style="display:flex;gap:5px;align-items:center"><i style="width:14px;height:3px;background:#22C55E;display:inline-block"></i>Gate</span>
      ${[...new Set(SAFE.map((p) => p.kind))].map((k) => `<span style="display:flex;gap:5px;align-items:center">${sIco(k)}${esc((SK[k] || ['Safety point'])[0])}</span>`).join('')}</div>`;

    // ---- page 1: cover ----
    const ben = (k, t, p) => `<div class="ben">${ico(k, 34)}<div><div class="bt">${t}</div><div class="bp">${p}</div></div></div>`, BT = SH - 150;
    const p1 = `<div class="sheet"><img class="a" src="${P}bg_swoosh.png" style="right:-150px;top:-240px;height:700px"><img class="a" src="${P}compton-logo.png" style="right:34px;top:30px;width:210px">
      <div class="a" style="left:40px;top:52px;height:44px;background:var(--or);color:#fff;font-weight:700;font-size:24px;display:flex;align-items:center;padding:0 22px">Parking agreement</div>
      <div class="a" style="left:42px;top:112px;width:440px;font-size:11px;color:var(--grey);font-weight:500;line-height:1.5">Prepared for <b style="color:var(--dk)">${esc(a.customer || '')}</b><br>${ref}${a.start_date ? ' · starts ' + fd(a.start_date) : ''}</div>
      <div class="a" style="left:40px;top:172px;width:${SW - 80}px">
        <div id="c_t" style="font-size:40px;font-weight:700;color:var(--dk);letter-spacing:-.5px;line-height:1.1">${sp} × ${esc(a.kind || 'HGV')} space${sp === 1 ? '' : 's'}</div>
        <div style="font-size:19px;font-weight:700;color:var(--dk);margin-top:10px;text-transform:uppercase">${esc(a.site_name || '')}${a.site_location ? ' · ' + esc(a.site_location) : ''}</div>
        <div style="font-size:17px;font-weight:700;color:var(--or);margin-top:4px;text-transform:uppercase">${esc(term)}${codes.length ? ' · bay' + (codes.length > 1 ? 's ' : ' ') + esc(codes.join(', ')) : ''}</div>
        <div style="display:flex;align-items:flex-end;gap:26px;margin-top:22px"><div style="font-size:52px;font-weight:700;color:var(--or);letter-spacing:-1px;line-height:1;white-space:nowrap">${gbp(wk)}<span style="font-size:19px;color:var(--dk);font-weight:600;letter-spacing:0"> per week + VAT</span></div>
          <div style="font-size:10.5px;color:var(--grey);line-height:1.6;padding-bottom:4px">${gbp2(rate)} per space per week<br><b style="color:var(--dk)">${gbp(mo)} a month</b> (× 52 ÷ 12)</div></div>
        ${PL ? `<div id="c_h" style="margin-top:22px;height:575px;display:flex;flex-direction:column"><div style="flex:1;min-height:0">${mapSvg(545, 'cover')}</div><div style="font-size:9.5px;color:var(--grey);margin-top:6px">${mine.length ? `<b style="color:var(--or)">■</b> Your bay${codes.length === 1 ? '' : 's'} at ${esc(a.site_name || 'the yard')}${codes.length ? ' (' + esc(codes.join(', ')) + ')' : ''} – the` : esc(a.site_name || 'The yard') + ' – the'} full site plan, with the fire points and assembly point, is on page 3.</div></div>` : ''}</div>
      <div class="a" style="left:20px;top:${BT}px;width:${SW - 40}px;height:1px;background:#E4E7EC"></div>
      <div class="a" style="left:24px;top:${BT + 16}px;width:${SW - 48}px"><div style="font-size:15px;font-weight:700;color:var(--dk)">SECURE PARKING FROM <span style="color:var(--or)">COMPTON TANKERS</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-top:12px">${ben('contact', 'ONE POINT OF CONTACT', 'One named contact for your account, drivers and invoices.') + ben('secure', '24/7 ACCESS', 'Open around the clock to your inducted drivers.') + ben('terms', 'FLEXIBLE TERMS', 'Weekly or monthly, from one space to a whole fleet.') + ben('fuel', 'FUEL &amp; WASH ON SITE', 'Refuel and use the wash bay before heading out.')}</div></div>
      <div class="a" style="left:0;top:${SH - 8}px;width:${SW}px;height:8px;background:var(--or)"></div></div>`;

    // ---- page 2: the agreement ----
    const addr = AL(a.customer_address);
    const lic = card('contact', 'LICENSEE – THE CUSTOMER', kv([['Company', '<b>' + esc(a.customer || '') + '</b>'], ['Company no.', esc(a.company_no || '')], ['Address', addr], ['Contact', esc(a.contact_name || '')], ['Phone', esc(a.contact_phone || '')], ['Email', esc(a.contact_email || '')]]));
    const lor = card('secure', 'LICENSOR – COMPTON TANKERS', kv([['Company', '<b>Compton Tankers</b>'], ['Legal entity', 'Tanker Rent UK Limited'], ['Address', COA()], ['Contact', esc(o.who || 'Compton Tankers')], ['Phone', C.phone + ', option 4'], ['Email', C.mail]]));
    const tots = `<div class="tots" style="margin-top:0"><div><span>Spaces</span><b>${sp}</b></div><div><span>Per space</span><b>${gbp2(rate)} / wk</b></div>${a.deposit ? `<div><span>Deposit</span><b>${gbp(a.deposit)}</b></div>` : ''}<div class="m"><span>Per month, ex VAT</span><b>${gbp(mo)}</b><i>${gbp2(wk)} a week × 52 ÷ 12</i></div></div>`;
    // spaces added or given up since the agreement was made – each one dated, with who agreed it
    const SC = (a.space_changes || []).filter((c) => c && c.to_spaces != null), SCH = !SC.length ? '' : `<div style="margin-top:8px;font-size:10px;font-weight:700;color:var(--or);letter-spacing:.3px">CHANGES TO YOUR SPACES</div><table class="li cmp" style="font-size:10.5px;margin-top:3px"><tr><th>From</th><th>Spaces</th><th>Rate</th><th>Per week</th><th>Agreed</th></tr>
      <tr><td>${a.start_date ? fd(a.start_date) : 'Start'}<div class="d">this agreement</div></td><td>${SC[0].from_spaces ?? ''}</td><td>${gbp2(SC[0].from_rate ?? rate)}</td><td>${gbp2((+SC[0].from_spaces || 0) * +(SC[0].from_rate ?? rate))}</td><td style="white-space:normal">${a.signed_at ? 'Signed ' + new Date(a.signed_at).toLocaleDateString('en-GB') : ''}</td></tr>
      ${SC.map((c) => `<tr><td>${fd(c.effective_date)}${c.applied ? '' : '<div class="d">coming</div>'}</td><td><b>${c.to_spaces}</b><div class="d">${c.to_spaces > c.from_spaces ? '+' : ''}${c.to_spaces - (c.from_spaces || 0)}</div></td><td>${gbp2(c.to_rate ?? c.from_rate ?? rate)}</td><td><b>${gbp2(c.to_spaces * +(c.to_rate ?? c.from_rate ?? rate))}</b></td><td style="white-space:normal">${esc([c.agreed_by, c.agreed_how].filter(Boolean).join(' · '))}</td></tr>`).join('')}</table>`;
    const parking = card('pin', 'YOUR PARKING', `<table class="li"><tr><th>Site and space type</th><th>Bays</th><th>Spaces</th><th>Rate</th><th>Per week</th></tr>
        <tr><td><b>${esc(a.site_name || '')}</b><div class="d">${esc(a.kind || '')} spaces${a.site_location ? ' · ' + esc(a.site_location) : ''}</div></td><td style="white-space:normal;max-width:150px">${esc(codes.join(', ') || a.bays || 'Allocated by us')}</td><td>${sp}</td><td>${gbp2(rate)}<div class="d">per space a week</div></td><td><b>${gbp2(wk)}</b><div class="d">a week</div></td></tr></table>
      ${SCH}<div style="margin-top:10px;display:flex;gap:10px;flex-direction:column;align-items:stretch"><div class="ib">${box('calendar', 'Starts ' + (a.start_date ? fd(a.start_date) : 'on the agreed date'), esc(term + (a.end_date ? ' · ends ' + fd(a.end_date) : ' · then rolling until notice is given')))}${box('terms', 'Billing: ' + esc(a.billing || 'Monthly in advance'), 'Notice: ' + esc(notice) + '. All prices exclude VAT.')}</div><div style="align-self:flex-end">${tots}</div></div>`);
    // how people get access – the steps, then what is collected for each person: their own details once they've done it, an example until then
    const step = (n, t, p) => `<div style="flex:1;min-width:0;background:#F4F7FC;border:1px solid var(--line);border-radius:6px;padding:6px 9px"><div style="display:flex;gap:6px;align-items:center"><span style="flex:none;width:18px;height:18px;border-radius:50%;background:var(--or);color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center">${n}</span><b style="font-size:10px;color:var(--dk);line-height:1.2">${t}</b></div><div style="font-size:8.8px;color:var(--grey);line-height:1.4;margin-top:3px">${p}</div></div>`;
    const veh = (L, f) => (L || []).map(f).filter(Boolean).join(', ');
    const pRow = (p, ex) => `<tr${ex ? ' style="color:#9CA3AF;font-style:italic"' : ''}><td><b style="color:inherit">${esc(p.name)}</b>${p.role ? `<div class="d">${esc(p.role)}</div>` : ''}</td><td>${esc(p.phone || '–')}</td><td style="white-space:normal">${esc(veh(p.work_vehicles, (v) => v.reg && (v.reg + (v.type ? ' (' + v.type + ')' : ''))) || '–')}</td><td style="white-space:normal">${esc(veh(p.personal_vehicles, (v) => v.reg && [v.reg, v.make, v.colour].filter(Boolean).join(' ')) || '–')}</td><td style="white-space:normal">${esc(veh(p.emergency, (c) => c.name && [c.name, c.relation ? '(' + c.relation + ')' : '', c.phone].filter(Boolean).join(' ')) || '–')}</td>
      <td>${ex ? 'e.g. ✓ Passed' : p.induction_passed_at ? '<b style="color:#15803D">✓ ' + new Date(p.induction_passed_at).toLocaleDateString('en-GB') + '</b>' : '<b style="color:var(--or)">Not done yet</b>'}</td></tr>`;
    const EX = [{ name: 'John Smith', role: 'HGV driver', phone: '07700 900123', work_vehicles: [{ reg: 'AB12 CDE', type: 'Tractor unit' }, { reg: 'C123456', type: 'Trailer' }], personal_vehicles: [{ reg: 'XY21 ZZZ', make: 'Ford Focus', colour: 'blue' }], emergency: [{ name: 'Jane Smith', relation: 'wife', phone: '07700 900456' }] }];
    const access = card('induct', 'SITE ACCESS – HOW YOUR PEOPLE GET IN', `<div class="body" style="font-size:9.8px;line-height:1.5;color:var(--dk)">Only people who have passed the Compton Tankers online site induction may enter the yard – drivers, staff and anyone else from ${esc(a.customer || 'your company')}.</div>
      <div style="display:flex;gap:6px;margin-top:6px">${step(1, 'You sign', 'Sign this agreement online.')}${step(2, 'We send one link', 'One induction link for your company – pass it to everyone who will use the yard.')}${step(3, 'Each person does it', 'About 5 minutes on a phone: their details and vehicles, the site rules and site plan, and a few questions.')}${step(4, 'They can come and go', 'Once passed, their registered mobile opens the gate out of hours. No need to report on arrival.')}</div>
      <div data-opt="1"><div style="margin-top:7px;font-size:9.5px;font-weight:700;color:var(--or);letter-spacing:.3px">${people.length ? 'YOUR REGISTERED PEOPLE' : 'WHAT WE COLLECT FOR EACH PERSON – EXAMPLE'}</div>
      <table class="li cmp" style="margin-top:3px;font-size:9.5px"><tr style="white-space:nowrap"><th>Name and role</th><th>Mobile (gate)</th><th>Company vehicles</th><th>Personal vehicle</th><th>Emergency contact</th><th>Induction</th></tr>${people.length ? people.map((p) => pRow(p)).join('') : EX.map((p) => pRow(p, true)).join('')}</table></div>`);
    const p2 = `<div class="sheet">${HDR}${head('Your parking agreement', `${ref} · ${esc(String(a.site_name || '').toUpperCase())} · ${a.start_date ? 'STARTS ' + fd(a.start_date).toUpperCase() : ''}`)}
      <div class="stack p2" style="top:142px;height:${FT - 156}px" data-fitbox="1"><div class="row">${lic}${lor}</div>${parking}${access}</div>${FOOT}</div>`;

    // ---- page 3: the site plan and safety ----
    const keyList = SAFE.length ? `<div style="columns:2;column-gap:18px;margin-top:6px">${SAFE.map((p) => `<div style="break-inside:avoid;display:flex;gap:6px;align-items:flex-start;font-size:9.5px;line-height:1.35;padding:2px 0;color:var(--dk)">${sIco(p.kind)}<span><b>${esc(short(p.code))}</b> ${esc((SK[p.kind] || ['Safety point'])[0])}${/\s[-–]\s/.test(p.code || '') ? ' – ' + esc(String(p.code).split(/\s+[-–]\s+/).slice(1).join(' – ')) : ''}${p.label ? ' – ' + esc(p.label) : ''}</span></div>`).join('')}</div>` : '';
    const hasAsm = SAFE.some((p) => p.kind === 'assembly'), asm = SAFE.filter((p) => p.kind === 'assembly').map((p) => short(p.code) + (p.label ? ' (' + p.label + ')' : '')).join(', ');
    const emerg = card('fire', 'IN AN EMERGENCY', `<ul class="tm">${[`<b>Fire:</b> raise the alarm, call <b>999</b>, then go straight to the <b>fire assembly point</b>${hasAsm ? ' <b>' + esc(asm) + '</b> on the map' : ' (signposted on site)'}. Never go back for vehicles or belongings.`,
        'Use a fire extinguisher only if it is safe and you have been shown how.', '<b>Spills and leaks:</b> use the spill kit, stop it reaching the drains and report it straight away.',
        '<b>Accidents, injuries, near misses and damage:</b> call Compton Tankers on ' + C.phone + ' straight away. In an emergency call 999 first.'].map((x) => `<li>${x}</li>`).join('')}</ul>`, 'flex:1');
    const brief = card('map', 'YOUR DRIVERS MUST KNOW THIS', `<ul class="tm">${[`Park only in <b>your bay${codes.length === 1 ? '' : 's'}${codes.length ? ' (' + esc(codes.join(', ')) + ')' : ''}</b>, reversed in. Never in another company’s bay, on a roadway, in front of the gate, the wash bay or a fire point.`,
        'Where the fire extinguishers, fire assembly point and first aid are – shown on this plan.', 'The site rules on the next page. Every driver also sees this plan in their induction.',
        `${esc(a.customer || 'The Licensee')} must brief every driver on this page before their first visit, and keep the induction list up to date.`].map((x) => `<li>${x}</li>`).join('')}</ul>`, 'flex:1');
    const p3 = !PL ? '' : `<div class="sheet">${HDR}${head('Site plan and safety', `${esc(String(a.site_name || '').toUpperCase())} · FIRE AND SAFETY POINTS · THE GATE`)}
      <div class="stack" style="top:142px;height:${FT - 156}px" data-fitbox="1"><div class="card" style="padding:10px 12px">${mapSvg(500, 'safety')}${legend}${keyList}</div><div class="row">${brief}${emerg}</div></div>${FOOT}</div>`;

    // ---- page 4: site access, induction and the site rules – part of the agreement ----
    const accessT = [`Only people who have passed the Compton Tankers site induction may enter the Site. This applies to every driver, member of staff and visitor from the Licensee.`,
      `The Licensee must make sure each person completes the induction before their first visit, follows the site rules below and has been shown the site plan in this agreement – where to park, the fire points, the fire assembly point and the first aid point.`,
      `Vehicles may only be parked in the bay${codes.length === 1 ? '' : 's'} allocated to the Licensee${codes.length ? ' (' + esc(codes.join(', ')) + ')' : ''}. Compton Tankers may move the allocation on notice.`,
      'Out-of-hours gate access is given only to the registered mobile numbers of inducted people. The Licensee must tell Compton Tankers straight away when someone leaves, so their access can be removed.',
      'Anyone who has not been inducted, or who breaks the site rules, may be refused entry or removed from the Site. Serious or repeated breaches may end this agreement (see the terms).',
      'Compton Tankers may change the site rules or the site plan for safety, security or operational reasons. It will give the Licensee written notice of any change, and the changed rules apply from the date given in the notice. The Licensee must pass the change on to its drivers.'];
    const p4 = `<div class="sheet">${HDR}${head('Site access and site rules', 'THESE FORM PART OF THIS AGREEMENT')}
      <div class="stack" style="top:142px;height:${FT - 156}px" data-fitbox="1">${card('induct', 'SITE ACCESS AND INDUCTION', `<ul class="tm fitl">${accessT.map((x) => `<li>${x}</li>`).join('')}</ul>`)}
        ${rules.length ? card('tick', 'SITE RULES', `<div class="body" style="font-size:9.5px;margin:-2px 0 6px">The same rules every driver reads and is tested on in the induction.</div><ul class="tm fitl" style="column-count:2;column-gap:22px">${rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`, 'flex:1 1 auto') : ''}</div>${FOOT}</div>`;

    // ---- page 5: terms and signatures ----
    const sig = a.signed_at
      ? `<div style="display:flex;gap:16px;align-items:flex-start"><div style="flex:1"><div style="font-size:10px;color:var(--grey)">For ${esc(a.customer || 'the Licensee')}</div>${a.signature ? `<img src="${a.signature}" style="max-height:52px;max-width:220px;display:block;margin:4px 0">` : ''}<div style="font-size:11px;font-weight:700;color:var(--dk)">${esc(a.signed_name || '')}${a.signed_position ? ', ' + esc(a.signed_position) : ''}</div><div style="font-size:9.5px;color:var(--grey)">${new Date(a.signed_at).toLocaleString('en-GB', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></div>
         <div style="flex:1.2;background:#EEF6EE;border:1px solid #BBDDBB;border-radius:6px;padding:8px 12px;font-size:9.5px;line-height:1.5;color:var(--dk)">Signed electronically by <b>${esc(a.signed_name || '')}</b> using the Compton Tankers e-signature link for agreement ${ref}. By signing, the Licensee agreed to this agreement, the site rules and the terms.</div></div>`
      : `<div class="body" style="font-size:10px">Sign online with the link we sent you, or sign and return this page by email.</div><div class="sig">${['Name', 'Position', 'Signature', 'Date', 'For Compton Tankers', 'Date'].map((x) => `<div>${x}</div>`).join('')}</div>`;
    const tm = terms.map((t) => { const m2 = /^([^.]{2,40})\.\s+(.*)$/.exec(t); return `<li>${m2 ? '<b>' + esc(m2[1]) + '.</b> ' + esc(m2[2]) : esc(t)}</li>`; }).join('');
    const p5 = `<div class="sheet">${HDR}${head('Terms of the agreement', `${ref} · ${esc(String(a.customer || '').toUpperCase())}`)}
      <div class="stack" style="top:142px;height:${FT - 156}px" data-fitbox="1">${card('terms', 'TERMS', `<ol class="tm fitl" style="column-count:2;column-gap:22px;list-style:none;counter-reset:t">${tm}</ol>`, 'flex:1 1 auto')}
        ${card('tick', 'SIGNATURES', sig)}<div style="font-size:8px;color:var(--grey);text-align:center;line-height:1.4">Compton Tankers is a trading name of Tanker Rent UK Limited · Registered in England and Wales No. 04432719 · VAT No. GB 801534565 · Compton’s Yard, Grovebury Road, Leighton Buzzard LU7 4TS</div></div>${FOOT}</div>`;

    return `<!doctype html><html><head><meta charset="utf-8"><title>Parking agreement ${ref} – ${esc(a.customer || '')}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet"><style>${CSS}
      .fitl{font-size:10px}table.cmp td{padding:4px 7px}table.cmp th{padding:5px 7px;font-size:10px}table.cmp .d{display:inline;margin:0 0 0 4px}ul.tm.fitl li{font-size:1em}ol.tm{list-style:none;counter-reset:t}ol.tm li{counter-increment:t;position:relative;color:var(--dk);line-height:1.45;padding:2px 0 2px 18px;break-inside:avoid;font-size:1em}ol.tm li:before{content:counter(t) '.';position:absolute;left:0;top:2px;color:var(--or);font-weight:700}</style></head><body>${p1}${p2}${p3}${p4}${p5}
      <script src="${base}pack/icons.js?v=5"><\/script><script>${PRINT_JS}
(function(){var I=window.PACK_ICONS||{};document.querySelectorAll('[data-ico]').forEach(function(e){var k=e.getAttribute('data-ico');if(I[k])e.innerHTML=I[k].svg;});
        (document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(function(){var t=document.getElementById('c_t');if(t){var f=40;while(t.offsetHeight>96&&f>26){f--;t.style.fontSize=f+'px';}}
        document.querySelectorAll('[data-fitbox]').forEach(function(b){var over=function(){return b.scrollHeight>b.clientHeight+2;};
          var S=b.querySelector('svg[data-shrink]');while(S&&over()&&parseFloat(S.style.height)>330){S.style.height=(parseFloat(S.style.height)-10)+'px';}
          b.querySelectorAll('[data-opt]').forEach(function(e){if(over())e.remove();});
          var L=b.querySelectorAll('.fitl'),f=10;while(b.scrollHeight>b.clientHeight+2&&f>7&&L.length){f-=0.25;L.forEach(function(x){x.style.fontSize=f+'px';});}});
        ${o.print ? 'setTimeout(ctPrint,500);' : ''}if(ctMob())setTimeout(ctPhone,300);});})();<\/script></body></html>`;
  };
})(window);
