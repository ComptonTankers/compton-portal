/* SIGNED! – when a customer signs a hire agreement, a quote or a parking agreement online, everyone who works that
   area gets a pop-up they can't miss (wherever they are in the portal), with the next steps for it. It checks when the
   portal opens and every minute and a half. "Got it" stops it showing again on this computer; anything signed in the last
   7 days and not yet started also stays as a green banner on My dashboard. */
(function () {
  const X = window.CT;
  const KEY = 'ct.signed.seen', DAYS = 7;
  const seen = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  const markSeen = (ids) => { try { const s = new Set(seen()); ids.forEach((i) => s.add(i)); localStorage.setItem(KEY, JSON.stringify([...s].slice(-300))); } catch (e) {} };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const enc = encodeURIComponent;
  const when = (s) => { const d = new Date(s), t = new Date(), y = new Date(Date.now() - 864e5); const hm = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === t.toDateString() ? 'today at ' + hm : d.toDateString() === y.toDateString() ? 'yesterday at ' + hm : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' at ' + hm; };
  const gbp = (n) => '£' + Math.round(+n || 0).toLocaleString('en-GB');

  function areas() { const me = X.me || {}; return me.role === 'admin' || !me.areas || !me.areas.length ? ['hire', 'sales', 'parking'] : me.areas; }

  async function fetchSigned() {
    const since = new Date(Date.now() - DAYS * 864e5).toISOString(), A = areas(), api = X.api, out = [];
    const safe = (p) => p.catch(() => []);
    const [ags, qs, pks] = await Promise.all([
      A.includes('hire') ? safe(api('hire_agreements?select=id,ref,customer,status,signed_at,signed_name,signed_po,deposit,start_date,units,our_contact_name&signed_at=gte.' + since + '&order=signed_at.desc')) : [],
      A.includes('hire') || A.includes('sales') ? safe(api('quotes?select=id,ref,version,customer,division,signed_at,signed_name,totals&signed_at=gte.' + since + '&order=signed_at.desc')) : [],
      A.includes('parking') ? safe(api('park_agreements?select=id,ref,customer,status,signed_at,signed_name&signed_at=gte.' + since + '&order=signed_at.desc')) : []]);
    let deps = [], jobs = [];
    if (ags.length) { const refs = ags.map((a) => a.ref); [deps, jobs] = await Promise.all([
      safe(api('invoices?select=id,number,reference,status,amount_due,xero_invoice_id&or=(' + refs.map((r) => 'reference.ilike.' + enc(r) + '*').join(',') + ')')),
      safe(api('jobs?select=id,ref,reg,status,insp_type,agreement_id&status=neq.cancelled&agreement_id=in.(' + ags.map((a) => a.id).join(',') + ')'))]); }
    const st = deps.filter((i) => i.xero_invoice_id && !['PAID', 'VOIDED', 'DELETED'].includes(i.status));   // up to date from Xero before we say what's next
    if (st.length && X.invoices && X.invoices.call) await Promise.race([Promise.all(st.map((i) => X.invoices.call('refresh', { id: i.id }).then((r) => { const n = (r.invoices || [])[0]; if (n && !n.error) Object.assign(i, n); }).catch(() => {}))), new Promise((ok) => setTimeout(ok, 6000))]);
    ags.forEach((a) => out.push({ id: 'ha' + a.id + '@' + a.signed_at, kind: 'Hire agreement', ref: a.ref, customer: a.customer, by: a.signed_name, at: a.signed_at, started: a.status !== 'Signed',
      units: (a.units || []).map((u) => u.unit).filter(Boolean), open: '#/p-contract?ref=' + enc(a.ref), a, dep: deps.find((i) => /deposit/i.test(i.reference || '') && String(i.reference || '').toUpperCase().startsWith(a.ref.toUpperCase())), jobs: jobs.filter((j) => j.agreement_id === a.id) }));
    qs.filter((q) => (q.division === 'sales' ? A.includes('sales') : A.includes('hire'))).forEach((q) => out.push({ id: 'q' + q.id + '@' + q.signed_at, kind: (q.division === 'sales' ? 'Sales' : 'Hire') + ' quote', ref: q.ref + (q.version > 1 ? ' v' + q.version : ''), customer: q.customer, by: q.signed_name, at: q.signed_at, open: '#/p-quotes?q=' + q.id, q }));
    pks.forEach((p) => out.push({ id: 'pk' + p.id + '@' + p.signed_at, kind: 'Parking agreement', ref: p.ref, customer: p.customer, by: p.signed_name, at: p.signed_at, started: p.status !== 'Signed', open: '#/p-parkagreements?a=' + p.id, p }));
    return out.sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  // what to do next, per thing signed
  function steps(s) {
    if (s.a) { const a = s.a, L = [];
      L.push(+a.deposit > 0 ? (s.dep ? (s.dep.status === 'PAID' || +s.dep.amount_due === 0 ? ['✓', 'Deposit ' + gbp(a.deposit) + ' paid', ''] : (/draft/i.test(s.dep.status || '') ? ['!', 'Deposit invoice ' + (s.dep.number || '') + ' is still a draft in Xero – approve and send it (' + gbp(a.deposit) + ')', '#/p-contract?ref=' + enc(a.ref)] : ['•', 'Deposit invoice ' + (s.dep.number || '') + ' sent – waiting for ' + gbp(s.dep.amount_due != null ? s.dep.amount_due : a.deposit), '#/p-contract?ref=' + enc(a.ref)])) : ['!', 'Raise the deposit invoice – ' + gbp(a.deposit), '#/p-agreements?a=' + a.id]) : ['✓', 'No deposit on this one', '']);
      const pre = s.jobs.filter((j) => j.insp_type === 'prehire');
      L.push(pre.length ? ['•', 'Pre-hire inspection booked for ' + pre.map((j) => j.reg).join(', ') + ' – send the link to the yard', '#/p-stock?fj=' + pre[0].id] : ['!', 'Book the pre-hire inspection', '#/p-stock']);
      L.push(['•', 'Book delivery or collection' + (a.start_date ? ' for ' + new Date(a.start_date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''), '#/p-deliveries']);
      L.push(s.started ? ['✓', 'Hire started', ''] : ['!', 'Start the hire on the day it goes out – that starts billing and the 3-monthly inspections', '#/p-agreements?a=' + a.id]);
      if (a.signed_po) L.push(['•', 'Their PO: ' + a.signed_po, '']);
      return L; }
    if (s.q) return [['!', 'Turn it into a ' + (s.q.division === 'sales' ? 'sale – raise the deposit or invoice' : 'hire agreement'), s.open]];
    if (s.p) return [['!', 'Send the site induction link to their drivers and set up their gate access', s.open]];
    return [];
  }

  let shown = false;
  function popup(list) {
    if (shown || !list.length) return; shown = true;
    const ov = document.createElement('div'); ov.id = 'signed_pop';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(8,41,86,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;animation:sgIn .25s ease-out';
    ov.innerHTML = `<style>@keyframes sgIn{from{opacity:0}to{opacity:1}}@keyframes sgPop{0%{transform:scale(.85)}70%{transform:scale(1.04)}100%{transform:scale(1)}}#signed_pop .sgc{animation:sgPop .35s ease-out}</style>
      <div class="sgc" style="background:#fff;border-radius:18px;max-width:640px;width:100%;max-height:90vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.35)">
        <div style="background:linear-gradient(135deg,#15803D,#16A34A);color:#fff;padding:20px 24px;border-radius:18px 18px 0 0;display:flex;gap:16px;align-items:center">
          <div style="width:62px;height:62px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex:none"><svg viewBox="0 0 24 24" width="38" height="38"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#16A34A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
          <div><div style="font-size:26px;font-weight:800;line-height:1.1">${list.length === 1 ? 'Signed!' : list.length + ' signed!'}</div><div style="opacity:.95">${list.length === 1 ? esc(list[0].customer) + ' has signed ' + esc(list[0].ref) : 'Customers have signed online'}</div></div></div>
        <div style="padding:8px 24px 4px">${list.map((s) => `<div style="padding:14px 0;border-bottom:1px solid #EEF0F4">
          <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><div><span style="font-size:19px;font-weight:800;color:#082956">${esc(s.ref)}</span> <span style="background:#ECFDF3;color:#15803D;font-weight:700;border-radius:999px;padding:2px 10px;font-size:12px">${esc(s.kind)} signed</span></div><span class="small muted">${esc(when(s.at))}</span></div>
          <div style="margin-top:2px"><b>${esc(s.customer)}</b>${s.by ? ' · signed by ' + esc(s.by) : ''}${s.units && s.units.length ? ' · ' + esc(s.units.join(', ')) : ''}</div>
          <div style="margin-top:8px;background:#F7F9FC;border-radius:10px;padding:8px 12px"><div class="small" style="font-weight:800;color:#082956;margin-bottom:4px">NEXT STEPS</div>${steps(s).map(([ic, tx, ln]) => `<div style="display:flex;gap:8px;padding:3px 0;font-size:14px"><span style="width:18px;text-align:center;font-weight:800;color:${ic === '✓' ? '#15803D' : ic === '!' ? '#F15C16' : '#164698'}">${ic}</span><span style="flex:1">${ln ? `<a href="${ln}" data-sgo="1">${esc(tx)}</a>` : esc(tx)}</span></div>`).join('')}</div>
          <div style="margin-top:10px"><a href="${s.open}" data-sgo="1" class="pri2" style="display:inline-block;text-decoration:none;padding:9px 16px;border-radius:10px;background:#F15C16;color:#fff;font-weight:700">Open ${s.a ? 'the contract' : esc(s.kind.toLowerCase())} ›</a></div></div>`).join('')}</div>
        <div style="padding:14px 24px 20px;display:flex;justify-content:flex-end"><button id="sg_ok" style="padding:10px 22px;border-radius:10px;background:#082956;color:#fff;font-weight:700;border:0;cursor:pointer">Got it</button></div></div>`;
    document.body.appendChild(ov);
    const close = () => { markSeen(list.map((s) => s.id)); ov.remove(); shown = false; document.title = document.title.replace(/^✅ Signed! – /, ''); };
    ov.querySelector('#sg_ok').onclick = close;
    ov.querySelectorAll('[data-sgo]').forEach((a) => a.addEventListener('click', close));
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    if (!/^✅/.test(document.title)) document.title = '✅ Signed! – ' + document.title;
  }

  async function check() {
    if (!X.me || !X.api || document.getElementById('signed_pop')) return;
    try { const all = await fetchSigned(), s = new Set(seen()); X.signedRecent = all; popup(all.filter((x) => !s.has(x.id))); } catch (e) { /* try again next time */ }
  }
  // green banner for My dashboard: signed in the last 7 days and not started yet
  X.signedBanner = async function (host) {
    if (!host) return; let all = X.signedRecent; if (!all) { try { all = await fetchSigned(); } catch (e) { all = []; } }
    const L = all.filter((s) => !s.started); if (!L.length) { host.innerHTML = ''; return; }
    host.innerHTML = `<div style="background:linear-gradient(135deg,#15803D,#16A34A);color:#fff;border-radius:14px;padding:14px 18px;margin-bottom:14px;display:flex;gap:14px;align-items:center;flex-wrap:wrap">
      <div style="width:44px;height:44px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex:none"><svg viewBox="0 0 24 24" width="28" height="28"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="#16A34A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
      <div style="flex:1;min-width:220px"><div style="font-size:18px;font-weight:800">Signed – ready to action</div>${L.map((s) => `<div style="margin-top:2px"><a href="${s.open}" style="color:#fff;font-weight:700;text-decoration:underline">${esc(s.ref)}</a> · ${esc(s.customer)} · ${esc(s.kind)} · signed ${esc(when(s.at))}</div>`).join('')}</div>
      <button id="sg_again" style="background:#fff;color:#15803D;border:0;border-radius:10px;padding:8px 14px;font-weight:700;cursor:pointer">Next steps</button></div>`;
    host.querySelector('#sg_again').onclick = () => { shown = false; popup(L); };
  };
  // start once signed in: a quick look every few seconds until the portal knows who you are, then every 90 seconds
  const boot = setInterval(() => { if (X.me) { clearInterval(boot); setTimeout(check, 1500); setInterval(check, 90e3); } }, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
