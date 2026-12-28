/* Interface behaviour. Every page reads fully without it: tabs show all their panels,
   the study list is unfiltered, and links are plain links. */
(() => {
  const root = document.documentElement, $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const base = root.dataset.root || '', single = root.hasAttribute('data-single');
  const slug = p => p.replace(/\/$/, '').replace(/\//g, '-') || 'home';
  const url = p => { const [path, hash] = p.split('#'); return single ? '#' + slug(path) + (hash ? '--' + hash : '') : (base + path || './') + (hash ? '#' + hash : ''); };

  /* Hero renders: cross-fade between scales, drift slightly with the pointer */
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function show(hero, k) {
    const all = $$('.pic > *', hero), next = all[k]; if (!next || next.classList.contains('on')) return;
    const swap = () => { all.forEach(x => x.classList.toggle('on', x === next)); film(hero); };
    if (next.dataset.src) { next.src = next.dataset.src; delete next.dataset.src; if (next.decode) return void next.decode().then(swap, swap); }
    swap();
  }
  /* The moving hero: large screens only, never with reduced motion or data saving, and always with a pause button */
  const wide = matchMedia('(min-width: 860px)');
  function film(hero) {
    const v = $('video[data-film]', hero); if (!v) return;
    let b = $('.filmstop', hero); const on = v.classList.contains('on');
    if (calm.matches || !wide.matches || (navigator.connection && navigator.connection.saveData)) { v.pause(); if (b) b.hidden = true; return; }
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'filmstop bar';
      b.addEventListener('click', () => { v.dataset.off = v.dataset.off ? '' : 1; film(hero); });
      hero.append(b);
    }
    if (on && !v.src) v.src = v.dataset.film;
    const go = on && !v.dataset.off; go ? v.play().catch(() => {}) : v.pause(); b.hidden = !on;
    b.setAttribute('aria-label', v.dataset.off ? 'Play background animation' : 'Pause background animation');
    b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + (v.dataset.off ? 'M8.500 6v12l9-6z' : 'M9 6.500v11m6-11v11') + '"/></svg>';
  }
  for (const q of [calm, wide]) q.addEventListener('change', () => $$('main:not([hidden]) .hero').forEach(film));
  if (!calm.matches && matchMedia('(hover:hover)').matches) addEventListener('pointermove', e => {
    const h = e.target.closest && e.target.closest('.hero'), p = h && $('.pic', h); if (!p) return;
    p.style.setProperty('--dx', (.5 - e.clientX / innerWidth) * 18 + 'px'); p.style.setProperty('--dy', (.5 - e.clientY / innerHeight) * 14 + 'px');
  }, { passive: true });

  /* Liquid edges: in Chromium, floating bars bend what passes beneath their rim. Elsewhere they stay frosted. */
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => b.brand === 'Chromium')) && !matchMedia('(prefers-reduced-transparency: reduce)').matches;
  let lid = 0;
  function liquid(el) {
    const w = el.offsetWidth, h = el.offsetHeight; if (!chromium || !w || el.dataset.lw === w + 'x' + h) return; el.dataset.lw = w + 'x' + h;
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h), r = Math.min(h / 2, 31), band = 17;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const qx = Math.abs(i + .5 - w / 2) - w / 2 + r, qy = Math.abs(j + .5 - h / 2) - h / 2 + r, ax = Math.max(qx, 0), ay = Math.max(qy, 0), l = Math.hypot(ax, ay), d = r - l - Math.min(Math.max(qx, qy), 0);
      let nx = 0, ny = 0; if (l > .001) { nx = ax / l; ny = ay / l; } else if (qx > qy) nx = 1; else ny = 1;
      const k = Math.pow(Math.max(0, 1 - d / band), 2.2), o = (j * w + i) * 4;
      im.data[o] = 128 - 127 * k * nx * Math.sign(i + .5 - w / 2); im.data[o + 1] = 128 - 127 * k * ny * Math.sign(j + .5 - h / 2); im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    const id = el.dataset.lid || (el.dataset.lid = 'liquid' + ++lid), old = document.getElementById(id); if (old) old.closest('svg').remove();
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feDisplacementMap in="b" in2="m" scale="58" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    el.style.backdropFilter = `url(#${id}) saturate(1.6)`;
  }

  /* Segmented controls and tab lists */
  function thumb(list) {
    const on = $('[aria-selected=true],[aria-pressed=true],[aria-current=page]', list);
    list.style.setProperty('--on', on ? 1 : 0);
    if (!on || !on.offsetWidth) return;
    for (const [k, v] of [['--x', on.offsetLeft], ['--y', on.offsetTop], ['--w', on.offsetWidth], ['--h', on.offsetHeight]]) list.style.setProperty(k, v + 'px');
  }
  function reveal(list, b) { if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }
  function initTabs(scope) {
    $$('[role=tablist]', scope).forEach(list => {
      if (list.dataset.live) return; list.dataset.live = 1;
      const tabs = $$('[role=tab]', list), panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
      const pick = (i, focus) => {
        tabs.forEach((t, n) => { t.setAttribute('aria-selected', n === i); t.tabIndex = n === i ? 0 : -1; });
        panels.forEach((p, n) => { if (p) p.hidden = n !== i; });
        thumb(list); reveal(list, tabs[i]);
        if (list.dataset.field !== undefined) show(list.closest('.hero'), +tabs[i].dataset.scale);
        if (focus) tabs[i].focus({ preventScroll: true });
      };
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => pick(i));
        t.addEventListener('keydown', e => {
          const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
          if (n === undefined) return; e.preventDefault(); pick((n + tabs.length) % tabs.length, true);
        });
      });
      pick(Math.max(0, tabs.findIndex(t => t.getAttribute('aria-selected') === 'true')));
    });
  }

  /* XIRA3 study finder: search, field and type work together */
  function initStudies(scope) {
    const box = $('[data-studies]', scope); if (!box || box.dataset.live) return; box.dataset.live = 1;
    const bar = $('.find', box), input = $('input', box), types = $('[data-types]', box), topics = $('[data-topics]', box), picks = $$('[data-topic]', box), groups = $$('[data-group]', box), rows = $$('[data-type]', box), count = $('[data-count]', box), none = $('[data-none]', box), clear = $('[data-reset]', box);
    const group = r => r.closest('[data-group]'), text = new Map(rows.map(r => [r, (r.textContent + ' ' + $('h3', group(r)).textContent).toLowerCase()]));
    let topic = 'all';
    const run = moved => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean), hits = { all: 0 }; let n = 0;
      rows.forEach(r => {
        const k = group(r).dataset.group, ok = (types.value === 'all' || r.dataset.type === types.value) && words.every(w => text.get(r).includes(w)), on = ok && (topic === 'all' || k === topic);
        if (ok) { hits.all++; hits[k] = (hits[k] || 0) + 1; } r.hidden = !on; n += on;
      });
      groups.forEach(g => { g.hidden = !$('[data-type]:not([hidden])', g); });
      picks.forEach(b => { const v = hits[b.dataset.topic] || 0; $('i', b).textContent = v; b.classList.toggle('empty', !v); b.setAttribute('aria-pressed', b.dataset.topic === topic); });
      topics.value = topic; clear.hidden = topic === 'all' && types.value === 'all' && !words.length;
      count.textContent = n === rows.length ? 'Showing all ' + n + ' studies' : 'Showing ' + n + ' of ' + rows.length + ' studies'; none.hidden = n > 0;
      // If the results moved out of sight, return to the top of the list.
      const first = groups.find(g => !g.hidden); groups.forEach(g => g.classList.toggle('first', g === first));
      if (moved && (first || none).getBoundingClientRect().top < bar.getBoundingClientRect().bottom) { bar.style.position = 'static'; const top = bar.getBoundingClientRect().top; bar.style.position = ''; scrollBy({ top: top - 88, behavior: 'instant' }); }
    };
    const pick = k => { topic = k; run(true); };
    box.pick = pick;
    picks.forEach(b => b.addEventListener('click', () => pick(b.dataset.topic === topic ? 'all' : b.dataset.topic)));
    topics.addEventListener('change', () => pick(topics.value)); types.addEventListener('change', () => run(true)); input.addEventListener('input', () => run(true));
    clear.addEventListener('click', () => { input.value = ''; types.value = 'all'; pick('all'); input.focus({ preventScroll: true }); });
    run();
  }
  /* A link to a field selects it. A link to one study opens it. */
  function arrive(el) {
    const box = el.closest('[data-studies]');
    if (box && el.dataset.group) { box.pick(el.dataset.group); return box.scrollIntoView(); }
    if (el.tagName === 'DETAILS') { if (box) box.pick('all'); el.open = true; }
    el.scrollIntoView();
  }

  /* Kuiper sharing sketch */
  function initShare(scope) {
    const box = $('[data-share]', scope); if (!box || box.dataset.live) return; box.dataset.live = 1;
    const sws = $$('input[type=checkbox]', box), out = $('[data-sees]', box);
    const run = () => {
      const on = sws.filter(s => s.checked);
      out.replaceChildren(...on.map(s => { const li = document.createElement('li'), b = document.createElement('b'), p = document.createElement('span'); b.textContent = s.dataset.name; p.textContent = s.dataset.value; li.append(b, p); return li; }));
      $('[data-empty]', box).hidden = on.length > 0;
      const t = $('input[type=radio]:checked', box); $('[data-until]', box).textContent = on.length ? 'Access ends after ' + t.value : 'No access granted';
    };
    box.addEventListener('change', run); run();
  }

  /* Kuiper core loop: real AES-256-GCM and SHA-256 on a made-up record, held in memory only */
  function initLoop(scope) {
    const box = $('[data-loop]', scope); if (!box || box.dataset.live) return; box.dataset.live = 1;
    const E = k => $('[data-' + k + ']', box), go = $('[data-do=next]', box), bad = $('[data-do=tamper]', box), again = $('[data-do=reset]', box), web = window.crypto && crypto.subtle;
    if (!web) { E('say').textContent = 'This sketch needs a secure connection.'; E('why').textContent = 'Open this page over https to run it.'; go.disabled = true; return; }
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''), sha = async d => hex(await crypto.subtle.digest('SHA-256', typeof d === 'string' ? new TextEncoder().encode(d) : d));
    const RECORD = [['Allergy', 'Penicillin'], ['Medicine', 'Metformin 500 mg, twice daily'], ['Last result', 'HbA1c 6.9 percent']];
    let key, iv, file, mark, chain, step, altered, busy = false, run = 0;
    const node = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
    async function add(type, text, data) {
      const prev = chain.length ? chain[chain.length - 1].hash : '0'.repeat(64), hash = await sha(prev + type + text + (data || ''));
      chain.push({ type, text, hash });
      const li = node('li'); li.append(node('b', '', type), node('span', 'soft', text), node('code', '', hash.slice(0, 10) + ' follows ' + prev.slice(0, 10))); E('chain').append(li);
    }
    const seen = (nodes, state) => { const c = E('clinic'); c.className = state || ''; c.replaceChildren(...nodes); };
    const cipher = () => { E('cipher').textContent = hex(file).slice(0, 224); };
    function say(n, h, why, label) { E('step').textContent = n; E('say').textContent = h; E('why').textContent = why; go.textContent = label; bad.disabled = altered || (step !== 2 && step !== 3); again.disabled = step === 0; again.hidden = step > 3; E('live').textContent = h + ' ' + why; }
    async function reset() {
      const r = ++run; step = 0; altered = false; chain = []; E('chain').replaceChildren(); seen([node('p', 'soft', 'Nothing yet.')]);
      const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']), v = crypto.getRandomValues(new Uint8Array(12)), f = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: v }, k, new TextEncoder().encode(JSON.stringify(RECORD))));
      if (r !== run) return; key = k; iv = v; file = f; mark = await sha(file); cipher(); await add('Write', 'Record fingerprint ' + mark.slice(0, 10), mark);
      say('Step 1 of 4', 'Tap the card at the clinic.', 'The card holds a key, not the record. Tapping it asks to open one.', 'Tap the card'); E('live').textContent = '';
    }
    async function read() {
      if (await sha(file) !== mark) {
        seen([node('b', '', 'Refused'), node('p', '', 'The stored file no longer matches its fingerprint. Nothing is shown, and the clinic is told why.')], 'stop'); await add('Refused', 'Fingerprint did not match');
        step = 9; return say('Integrity check', 'The change was caught.', 'One altered byte gives a completely different fingerprint, so a changed record can never pass as the original.', 'Start again');
      }
      const rec = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, file))), dl = node('dl', 'rows');
      rec.forEach(([k, v]) => { const d = node('div', 'k'); d.append(node('dt', '', k), node('dd', '', v)); dl.append(d); }); seen([dl], 'ok'); await add('Read', 'Sample Clinic opened the record');
      step = 3; say('Step 4 of 4', 'The record opens, and proves itself.', 'Its fingerprint matches the chain. The patient can see who read it, and can end access at any time.', 'Withdraw access');
    }
    async function next() {
      if (step === 0) { box.classList.remove('tapped'); void box.offsetWidth; box.classList.add('tapped'); step = 1; seen([node('p', 'soft', 'Sample Clinic is waiting for permission.')]); return say('Step 2 of 4', 'The patient is asked.', 'Sample Clinic wants to read allergies, medicines and the last result, for one day.', 'Allow for one day'); }
      if (step === 1) { step = 2; await add('Grant', 'Sample Clinic, three sections, one day'); seen([node('p', 'soft', 'Permission given. Ready to read.')]); return say('Step 3 of 4', 'Permission is on the chain.', 'Now read the record, or alter the stored file first and see what happens.', 'Read the record'); }
      if (step === 2) return read();
      if (step === 3) { step = 4; await add('Revoke', 'Sample Clinic’s access ended'); seen([node('p', 'soft', 'Access has ended. The record is closed.')]); return say('Done', 'Access is withdrawn.', 'The clinic can no longer open the record. The history of who saw it remains.', 'Start again'); }
      return reset();
    }
    const guard = f => async () => { if (busy) return; busy = true; try { await f(); } finally { busy = false; } };
    go.addEventListener('click', guard(next)); again.addEventListener('click', guard(async () => { await reset(); go.focus({ preventScroll: true }); }));
    bad.addEventListener('click', guard(async () => {
      file[7] ^= 1; altered = true; cipher(); seen([node('p', 'soft', 'Someone has changed one byte of the stored file.')]); step = 2;
      say('One byte altered', 'Will anyone notice?', 'The encrypted file has been changed behind everyone’s back. Try to read it.', 'Read the record'); go.focus({ preventScroll: true });
    }));
    guard(reset)();
  }

  /* Contact composer: builds an email draft, never claims to send it */
  function initCompose(scope) {
    const f = $('[data-compose]', scope); if (!f || f.dataset.live) return; f.dataset.live = 1;
    const to = 'support@terminalbio.com', note = $('[role=status]', f);
    const parts = () => { const d = new FormData(f); return { subject: d.get('topic') + (d.get('org') ? ', ' + d.get('org') : ''), body: (d.get('question') || '').trim() + (d.get('name') ? '\n\n' + d.get('name') : '') }; };
    const ready = () => { const p = parts(), ok = !!p.body; f.question.setAttribute('aria-invalid', !ok); if (!ok) { note.textContent = 'Write your question first.'; f.question.focus(); } return ok && p; };
    f.question.addEventListener('input', () => { if (f.question.value.trim()) { f.question.removeAttribute('aria-invalid'); note.textContent = ''; } });
    $('[data-gmail]', f).addEventListener('click', () => {
      const p = ready(); if (!p) return;
      open('https://mail.google.com/mail/?view=cm&fs=1&to=' + to + '&su=' + encodeURIComponent(p.subject) + '&body=' + encodeURIComponent(p.body), '_blank', 'noopener');
      note.textContent = 'Gmail opens in a new tab with this draft. Press Send there.';
    });
    f.addEventListener('submit', e => {
      e.preventDefault(); const p = ready(); if (!p) return;
      location.href = 'mailto:' + to + '?subject=' + encodeURIComponent(p.subject) + '&body=' + encodeURIComponent(p.body);
      note.textContent = 'Your email app should open with this draft. If it does not, copy the message and send it to ' + to + '.';
    });
    $('[data-copy]', f).addEventListener('click', async () => {
      const p = ready(); if (!p) return;
      try { await navigator.clipboard.writeText('To: ' + to + '\nSubject: ' + p.subject + '\n\n' + p.body); note.textContent = 'Message copied. Send it to ' + to + '.'; }
      catch { note.textContent = 'Copying is blocked here. Send your message to ' + to + '.'; }
    });
  }

  /* Sheets: menu and search */
  function sheet(id) {
    const d = document.getElementById(id); if (!d) return null;
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close],a')) d.close(); });
    $$('[data-open="' + id + '"]').forEach(b => b.addEventListener('click', () => d.showModal()));
    return d;
  }
  sheet('menu'); const finder = sheet('search');
  if (finder) {
    const input = $('input', finder), list = $('[data-results]', finder), all = window.TB_INDEX || [];
    const start = ['biocompute/', 'arcarupa/', 'xira3/', 'p/geno/', 'arcarupa/console/', 'kuiperhealth/', 'kuiperhealth/ecosystem/', 'contact/'];
    const run = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      const score = e => words.reduce((n, w) => n + (e.t.toLowerCase().includes(w) ? 3 : 0) + (e.t.toLowerCase().startsWith(w) ? 2 : 0), 0) + (e.k === 'Page' ? 1 : 0);
      const hits = words.length ? all.filter(e => words.every(w => (e.t + ' ' + e.d + ' ' + e.k).toLowerCase().includes(w))).sort((a, b) => score(b) - score(a)).slice(0, 12) : start.map(p => all.find(e => e.p === p)).filter(Boolean);
      list.replaceChildren(...hits.map(e => {
        const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), s = document.createElement('span'), k = document.createElement('small');
        a.href = url(e.p); b.textContent = e.t; s.textContent = e.d; k.textContent = e.k; a.append(b, k, s); li.append(a); return li;
      }));
      $('[data-nothing]', finder).hidden = hits.length > 0;
    };
    input.addEventListener('input', run);
    finder.addEventListener('close', () => { input.value = ''; });
    $$('[data-open=search]').forEach(b => b.addEventListener('click', run));
    list.addEventListener('keydown', e => { const a = $$('a', list), i = a.indexOf(document.activeElement), n = { ArrowDown: i + 1, ArrowUp: i - 1 }[e.key]; if (n === undefined) return; e.preventDefault(); (a[n] || input).focus(); });
    input.addEventListener('keydown', e => { const a = $('a', list); if (e.key === 'ArrowDown' && a) { e.preventDefault(); a.focus(); } if (e.key === 'Enter' && a) { e.preventDefault(); a.click(); } });
    addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!finder.open) { finder.showModal(); run(); } } });
  }

  function boot(main) {
    initTabs(main); initStudies(main); initShare(main); initLoop(main); initCompose(main);
    $$('.hero', main).forEach(film);
    requestAnimationFrame(() => { $$('.seg,.chips').forEach(thumb); $$('[data-liquid]').forEach(liquid); });
  }
  addEventListener('resize', () => { $$('.seg,.chips').forEach(thumb); $$('[data-liquid]').forEach(liquid); });
  document.fonts && document.fonts.ready.then(() => $$('.seg,.chips').forEach(thumb));

  if (single) {
    const mains = $$('main[data-page]');
    const go = first => {
      const [name, at] = location.hash.slice(1).split('--'), m = mains.find(x => x.dataset.page === name) || mains[0];
      mains.forEach(x => { x.hidden = x !== m; });
      const area = m.dataset.area;
      $$('.topnav a,.tabbar a').forEach(a => { if (a.getAttribute('href') === '#' + area) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (!first || at) scrollTo({ top: 0, behavior: 'instant' });
      boot(m);
      const el = at && $('#' + CSS.escape(at), m); if (el) arrive(el);
      else if (!first) { const h = $('h1', m); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    };
    addEventListener('hashchange', () => { if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => go()); else go(); });
    go(true);
  } else {
    boot($('main'));
    const open = () => { const el = location.hash && document.getElementById(location.hash.slice(1)); if (el && el.closest('[data-studies]')) arrive(el); };
    addEventListener('hashchange', open); open();
  }
})();
