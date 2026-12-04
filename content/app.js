{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const KEY = 'fq-tom1-done';
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { done = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} };

  /* ---- copy buttons ---- */
  $$('.code .copy').forEach(btn => {
    btn.addEventListener('click', async () => {
      const code = btn.closest('.code').querySelector('pre').innerText;
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = 'Nusxalandi'; btn.classList.add('ok');
      } catch (e) {
        btn.textContent = 'Nusxalab bo‘lmadi';
      }
      setTimeout(() => { btn.textContent = 'Nusxa'; btn.classList.remove('ok'); }, 1600);
    });
  });

  /* ---- exercise progress ---- */
  const boxes = $$('.ex .done input');
  const total = boxes.length;
  const paint = () => {
    const per = {};
    boxes.forEach(b => {
      const ex = b.dataset.ex, ch = ex.split('.')[0];
      b.checked = !!done[ex];
      b.closest('.ex').classList.toggle('is-done', b.checked);
      per[ch] = (per[ch] || 0) + (b.checked ? 1 : 0);
    });
    let all = 0;
    $$('.prog').forEach(p => {
      const n = per[p.dataset.ch] || 0; all += n;
      p.textContent = n + '/' + p.dataset.total;
      p.classList.toggle('full', n > 0 && n === +p.dataset.total);
    });
    const a = $('#allProg'); if (a) a.textContent = all + '/' + total;
    const tp = $('#topProg'); if (tp) tp.textContent = all + '/' + total + ' mashq';
  };
  boxes.forEach(b => b.addEventListener('change', () => {
    if (b.checked) done[b.dataset.ex] = 1; else delete done[b.dataset.ex];
    save(); paint();
  }));
  const reset = $('#resetProg');
  if (reset) reset.addEventListener('click', () => {
    if (reset.dataset.arm) { done = {}; save(); paint(); reset.textContent = 'tozalash'; delete reset.dataset.arm; }
    else { reset.dataset.arm = '1'; reset.textContent = 'tasdiqlash uchun yana bosing'; setTimeout(() => { reset.textContent = 'tozalash'; delete reset.dataset.arm; }, 3000); }
  });
  paint();

  /* ---- drawer (narrow screens) ---- */
  const side = $('#side'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  const setDrawer = open => {
    side.classList.toggle('open', open);
    scrim.hidden = !open;
    if (menuBtn) menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  if (menuBtn) menuBtn.addEventListener('click', () => setDrawer(!side.classList.contains('open')));
  scrim.addEventListener('click', () => setDrawer(false));
  side.addEventListener('click', e => { if (e.target.closest('a') && window.innerWidth < 1100) setDrawer(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setDrawer(false); });

  /* ---- toc expand / active section ---- */
  $$('.tc-x').forEach(x => x.addEventListener('click', () => x.closest('.tc').classList.toggle('open')));
  const tcs = new Map($$('.tc').map(li => [li.dataset.ch, li]));
  const subLinks = new Map($$('.tc-s a').map(a => [a.getAttribute('href').slice(1), a]));
  let curCh = null, curSub = null;
  const setActive = (ch, sub) => {
    if (ch !== curCh) {
      if (curCh && tcs.get(curCh)) tcs.get(curCh).classList.remove('active');
      const li = tcs.get(ch);
      if (li) { li.classList.add('active'); li.classList.add('open'); }
      curCh = ch;
    }
    if (sub !== curSub) {
      if (curSub && subLinks.get(curSub)) subLinks.get(curSub).classList.remove('cur');
      const a = subLinks.get(sub);
      if (a) { a.classList.add('cur'); if (window.innerWidth >= 1100) a.scrollIntoView({ block: 'nearest' }); }
      curSub = sub;
    }
  };
  const heads = $$('.chapter .ch-body h2');
  const onScroll = () => {
    const y = 110;
    let best = null;
    for (const h of heads) { if (h.getBoundingClientRect().top - y <= 0) best = h; else break; }
    let ch = null;
    for (const c of $$('.chapter')) { if (c.getBoundingClientRect().top - y <= 0) ch = c.dataset.ch; }
    setActive(ch, best && best.closest('.chapter').dataset.ch === ch ? best.id : null);
  };
  let ticking = false;
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { onScroll(); ticking = false; }); } }, { passive: true });
  onScroll();

  /* ---- search ---- */
  const index = [];
  $$('.chapter').forEach(ch => {
    const chTitle = (ch.querySelector('.ch-h h1') || {}).textContent || '';
    const chNum = ch.dataset.ch;
    let cur = null;
    Array.from(ch.querySelector('.ch-body').children).forEach(el => {
      if (el.tagName === 'H2' || el.tagName === 'H3') {
        cur = { id: el.id, title: el.textContent.trim(), ch: chNum === '0' ? 'Kirish' : chNum + '-bob · ' + chTitle, text: '' };
        index.push(cur);
      } else if (cur) {
        cur.text += ' ' + el.textContent;
      }
    });
  });
  $$('.chapter .api').forEach(card => {
    const ch = card.closest('.chapter'), chNum = ch.dataset.ch;
    const chTitle = (ch.querySelector('.ch-h h1') || {}).textContent || '';
    const sig = card.querySelector('.api-sig').textContent.trim();
    index.push({ id: card.id, title: sig, ch: chNum + '-bob · ' + chTitle, text: card.querySelector('.api-b').textContent, api: true });
  });
  index.forEach(r => { r.lt = r.title.toLowerCase(); r.lx = r.text.toLowerCase(); });
  const q = $('#q'), results = $('#results');
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let timer = null;
  const run = () => {
    const v = q.value.trim().toLowerCase();
    if (v.length < 2) { results.hidden = true; results.innerHTML = ''; return; }
    const scored = [];
    for (const r of index) {
      let s = 0;
      if (r.lt.includes(v)) s += r.api ? 14 : 10;
      if (r.api && r.lt.replace(/^[\w.]*\./, '').startsWith(v)) s += 6;
      const at = r.lx.indexOf(v);
      if (at >= 0) s += 3;
      if (s) scored.push({ r, s, at });
    }
    scored.sort((a, b) => b.s - a.s);
    const top = scored.slice(0, 24);
    if (!top.length) { results.innerHTML = '<div class="none">Hech narsa topilmadi.</div>'; results.hidden = false; return; }
    results.innerHTML = top.map(({ r, at }) => {
      let snip = '';
      if (at >= 0) { const s = Math.max(0, at - 40); snip = (s ? '…' : '') + r.text.slice(s, s + 110).replace(/\s+/g, ' ').trim() + '…'; }
      return '<a href="#' + esc(r.id) + '">' + esc(r.title) + '<small>' + esc(r.ch) + (snip ? ' — ' + esc(snip) : '') + '</small></a>';
    }).join('');
    results.hidden = false;
  };
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 120); });
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; run(); } });
  results.addEventListener('click', e => { if (e.target.closest('a')) { results.hidden = true; } });
}
