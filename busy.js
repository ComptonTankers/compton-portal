/* BUSY INDICATOR – shows that the app is working whenever something takes a moment.
   - a thin moving bar across the top of the page and a "Working…" pill with a spinning wheel (bottom right)
   - the button you just pressed gets a small spinner and can't be pressed twice while its work runs
   Nothing shows for quick jobs (under ~0.35 s), so normal clicks don't flicker. Works for every page because it watches the app's own requests. */
(function () {
  if (window.__ctBusy) return; window.__ctBusy = true;
  const css = `
  #ctb-bar{position:fixed;left:0;top:0;height:3px;width:100%;z-index:9999;pointer-events:none;opacity:0;transition:opacity .2s;overflow:hidden}
  #ctb-bar.on{opacity:1}#ctb-bar i{position:absolute;top:0;height:100%;width:35%;background:linear-gradient(90deg,transparent,#E4611D,#164698,transparent);animation:ctb-slide 1.1s ease-in-out infinite}
  @keyframes ctb-slide{0%{left:-35%}100%{left:100%}}
  #ctb-pill{position:fixed;right:16px;bottom:16px;z-index:9999;display:flex;align-items:center;gap:8px;background:#0B2A66;color:#fff;font:600 13px/1 Barlow,system-ui,sans-serif;padding:9px 14px 9px 10px;border-radius:999px;box-shadow:0 6px 20px rgba(11,42,102,.3);opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s;pointer-events:none}
  #ctb-pill.on{opacity:1;transform:none}
  .ctb-spin{width:16px;height:16px;border-radius:50%;border:2.5px solid rgba(255,255,255,.3);border-top-color:#E4611D;animation:ctb-rot .8s linear infinite;flex:none}
  @keyframes ctb-rot{to{transform:rotate(360deg)}}
  .ctb-busy{position:relative;pointer-events:none;opacity:.75}
  .ctb-busy::after{content:'';display:inline-block;width:.85em;height:.85em;margin-left:.45em;vertical-align:-.12em;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:ctb-rot .7s linear infinite}
  .empty.ctb-load::before{content:'';display:inline-block;width:14px;height:14px;margin-right:8px;vertical-align:-2px;border-radius:50%;border:2.5px solid #CBD5E1;border-top-color:#164698;animation:ctb-rot .8s linear infinite}`;
  const add = () => {
    if (document.getElementById('ctb-bar')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const bar = document.createElement('div'); bar.id = 'ctb-bar'; bar.innerHTML = '<i></i>';
    const pill = document.createElement('div'); pill.id = 'ctb-pill'; pill.innerHTML = '<span class="ctb-spin"></span><span id="ctb-txt">Working…</span>';
    document.body.appendChild(bar); document.body.appendChild(pill);
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);

  // which requests count: our own database/storage/functions calls (not map tiles, fonts or other pages)
  const mine = (u) => { try { const h = new URL(u, location.href).hostname; return /supabase\.co$/.test(h) || /nominatim\.openstreetmap\.org$/.test(h) || h === location.hostname; } catch (e) { return false; } };
  let pending = 0, timer = null, lastBtn = null, lastAt = 0, started = 0;
  const btnJobs = new Map();
  const show = () => {
    const bar = document.getElementById('ctb-bar'), pill = document.getElementById('ctb-pill'); if (!bar) return;
    const on = pending > 0;
    if (on && !timer && !bar.classList.contains('on')) timer = setTimeout(() => { timer = null; if (pending > 0) { bar.classList.add('on'); pill.classList.add('on'); started = Date.now(); slow(); } }, 350);
    if (!on) { clearTimeout(timer); timer = null; bar.classList.remove('on'); pill.classList.remove('on'); const t = document.getElementById('ctb-txt'); if (t) t.textContent = 'Working…'; }
  };
  // long jobs (reading a spec, making photos, uploading) get a reassuring message
  const slow = () => { setTimeout(() => { const t = document.getElementById('ctb-txt'); if (t && pending > 0 && Date.now() - started >= 7900) t.textContent = 'Still working – this one can take a little while…'; }, 8000); };

  // remember the button (or link styled as a button) that was just pressed
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button, .btn, a.button, input[type=submit]'); if (b) { lastBtn = b; lastAt = Date.now(); } }, true);

  const of = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (!mine(url) || /\/auth\/v1\/token/.test(url)) return of(input, init);
    pending++; show();
    // a write (save, upload, delete…) or any request right after pressing a button: mark that button as busy
    let btn = null;
    if (lastBtn && Date.now() - lastAt < 400 && document.contains(lastBtn)) { btn = lastBtn; btnJobs.set(btn, (btnJobs.get(btn) || 0) + 1); btn.classList.add('ctb-busy'); }
    const done = () => { pending = Math.max(0, pending - 1); show();
      if (btn) { const n = (btnJobs.get(btn) || 1) - 1; if (n <= 0) { btnJobs.delete(btn); btn.classList.remove('ctb-busy'); } else btnJobs.set(btn, n); } };
    void method;
    return of(input, init).then((r) => { done(); return r; }, (er) => { done(); throw er; });
  };

  // "Loading…" placeholders get a spinning wheel too
  const mark = (root) => { (root.querySelectorAll ? root.querySelectorAll('.empty') : []).forEach((el) => { if (/^\s*Loading/i.test(el.textContent || '')) el.classList.add('ctb-load'); }); };
  const mo = new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.classList && n.classList.contains('empty')) mark(n.parentNode || n); else mark(n); } }); });
  const startMo = () => { mark(document); mo.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) startMo(); else document.addEventListener('DOMContentLoaded', startMo);
})();
