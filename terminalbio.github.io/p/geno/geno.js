/* geno workspace: state, history, panels and the map. Drawing is in render.js, placement in layout.js. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
  const app = $('app'), canvas = $('canvas'), view = $('view'), form = $('form'), file = $('file');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width:1000px)');
  const TEXT = ['name', 'sex', 'affectedStatus', 'iscn', 'notes', 'condition', 'age', 'diagnosis', 'testResults', 'ancestry', 'pregnancy', 'source', 'sexAtBirth', 'genderIdentity', 'parentageContext', 'twinContext', 'parentageType', 'twinType', 'twinGroup', 'pregnancyOutcome', 'layoutOffset', 'conditionCategory', 'cancerSite', 'diagnosisAge', 'geneVariant', 'otherConditions', 'parent1Role', 'parent2Role', 'additionalCondition', 'additionalStatus', 'condition3', 'condition3Status', 'condition4', 'condition4Status', 'familyHistory'];
  const LINKS = ['parent1', 'parent2', 'adoptiveParent1', 'adoptiveParent2', 'gestationalParent'], FLAGS = ['deceased', 'proband'];
  const STATUSES = ['unspecified', 'married', 'not-married', 'separated', 'divorced'], META = ['author', 'date', 'source'];
  const blank = () => ({ people: [], relationships: [], record: { author: '', date: '', source: '' } });
  let state = blank(), selected = null, partner = '', dirty = false, drawn = null;

  const get = id => state.people.find(p => p.id === id);
  const label = p => (p && p.name && p.name.trim()) || 'Unnamed person';
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

  /* ---------- History ---------- */
  let past = [], future = [], last = '';
  const snap = () => JSON.stringify(state);
  // Call before a change. Typing in one field counts as one step.
  function mark(tag = '') { if (!tag || tag !== last) { past.push(snap()); if (past.length > 200) past.shift(); } last = tag; future = []; dirty = true; }
  function step(from, to) {
    if (!from.length) return; to.push(snap()); state = JSON.parse(from.pop()); last = ''; dirty = true;
    if (!get(selected)) selected = null; showRecord(); refresh();
  }
  const undo = () => step(past, future), redo = () => step(future, past);

  /* ---------- Messages ---------- */
  let timer;
  function toast(text, canUndo) {
    const t = $('toast'), b = t.querySelector('button'); t.hidden = true; void t.offsetWidth;
    t.querySelector('span').textContent = text; b.hidden = !canUndo; t.hidden = false; clearTimeout(timer); timer = setTimeout(() => { t.hidden = true; }, canUndo ? 8000 : 5000);
  }
  $('toast').querySelector('button').onclick = () => { $('toast').hidden = true; undo(); };
  function ask(title, text, yes) {
    return new Promise(done => { const d = $('ask'); $('ask-title').textContent = title; $('ask-text').textContent = text; $('ask-yes').textContent = yes; d.returnValue = ''; d.addEventListener('close', () => done(d.returnValue === 'yes'), { once: true }); d.showModal(); });
  }
  /* The dialog stays open until the work succeeds, so a mistyped passphrase can be corrected. */
  function passphrase(mode, work) {
    return new Promise(done => {
      const save = mode === 'save', d = $('security-dialog'), f = $('security-form'), a = $('security-password'), b = $('security-confirm'), err = $('security-error'), go = $('security-submit'), show = $('security-show');
      $('security-title').textContent = save ? 'Protect your backup' : 'Open an encrypted backup';
      $('security-help').textContent = save ? 'Use at least 12 characters. If you lose the passphrase, the backup cannot be recovered.' : 'Enter the passphrase used when this backup was saved.';
      go.textContent = save ? 'Save backup' : 'Open backup'; $('confirm-label').hidden = !save; b.required = save; a.minLength = save ? 12 : 1; a.autocomplete = save ? 'new-password' : 'current-password';
      a.value = b.value = err.textContent = ''; show.checked = false; a.type = b.type = 'password';
      show.onchange = () => { a.type = b.type = show.checked ? 'text' : 'password'; };
      let result = null;
      f.onsubmit = async e => {
        e.preventDefault(); if (go.disabled) return;
        if (save && a.value !== b.value) { err.textContent = 'The two passphrases do not match.'; b.focus(); return; }
        const was = go.textContent; go.disabled = true; go.textContent = save ? 'Encrypting' : 'Opening'; err.textContent = '';
        try { result = await work(a.value); d.close(); }
        catch (x) { err.textContent = save ? 'The backup could not be encrypted. ' + x.message : 'That passphrase did not open this file. Check it and try again.'; a.focus(); a.select(); }
        finally { go.disabled = false; go.textContent = was; }
      };
      $('security-cancel').onclick = () => d.close();
      d.addEventListener('close', () => { a.value = b.value = ''; done(result); }, { once: true }); d.showModal();
    });
  }

  /* ---------- Map view ---------- */
  let zoom = 1, x = 0, y = 0, follow = true;
  const LOW = .08, HIGH = 4;
  function place(glide) {
    view.classList.toggle('glide', !!glide && !calm.matches); view.style.transform = `translate(${x}px,${y}px) scale(${zoom})`;
    $('zoom-reset').textContent = Math.round(zoom * 100) + '%'; $('zoom-reset').setAttribute('aria-label', `Zoom ${Math.round(zoom * 100)} percent. Reset to 100 percent`);
    $('zoom-out').disabled = zoom <= LOW + .001; $('zoom-in').disabled = zoom >= HIGH - .001;
  }
  function room() {
    const w = canvas.clientWidth, h = canvas.clientHeight, l = !$('people-panel').hidden, r = !$('details-panel').hidden;
    if (narrow.matches) { const sheet = l || r ? (l ? $('people-panel') : $('details-panel')).offsetHeight + 14 : 84; return { l: 12, t: 84, w: w - 24, h: Math.max(120, h - 84 - sheet) }; }
    const a = l ? 352 : 24, b = r ? 420 : 24; return { l: a, t: 92, w: w - a - b, h: h - 92 - 92 };
  }
  function fit(glide = true) {
    follow = true; if (!drawn || !state.people.length) return; const r = room(), b = drawn.box;
    zoom = Math.max(LOW, Math.min(1.35, r.w / b.w, r.h / b.h)); x = r.l + (r.w - b.w * zoom) / 2 - b.x * zoom; y = r.t + (r.h - b.h * zoom) / 2 - b.y * zoom; place(glide);
  }
  function zoomTo(z, cx, cy, glide) { const r = room(); cx ??= r.l + r.w / 2; cy ??= r.t + r.h / 2; z = Math.max(LOW, Math.min(HIGH, z)); x = cx - (cx - x) * z / zoom; y = cy - (cy - y) * z / zoom; zoom = z; follow = false; place(glide); }
  function reveal(id) {
    const p = drawn && drawn.pos[id]; if (!p) return; const r = room(), px = p.x * zoom + x, py = p.y * zoom + y, m = 60;
    const dx = Math.max(r.l + m - px, 0) + Math.min(r.l + r.w - m - px, 0), dy = Math.max(r.t + m - py, 0) + Math.min(r.t + r.h - m - py, 0);
    if (dx || dy) { x += dx; y += dy; place(true); }
  }
  $('zoom-in').onclick = () => zoomTo(zoom * 1.25, null, null, true); $('zoom-out').onclick = () => zoomTo(zoom / 1.25, null, null, true);
  $('zoom-reset').onclick = () => zoomTo(1, null, null, true); $('fit').onclick = () => fit();
  canvas.addEventListener('wheel', e => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoomTo(zoom * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * .01), e.clientX, e.clientY); else { const k = e.deltaMode === 1 ? 18 : 1; x -= (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * k; y -= (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * k; follow = false; place(); } }, { passive: false });

  /* One finger pans or slides a person sideways; two fingers zoom. */
  const touches = new Map(); let act = null;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button) return; touches.set(e.pointerId, e);
    if (touches.size === 2) { const [a, b] = [...touches.values()]; act = { pinch: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: zoom }; return; }
    const g = e.target.closest('.g-person'); act = { x: e.clientX, y: e.clientY, px: x, py: y, id: g && g.dataset.id, moved: false, from: g ? Number(get(g.dataset.id).layoutOffset) || 0 : 0 };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!touches.has(e.pointerId) || !act) return; touches.set(e.pointerId, e);
    if (act.pinch) { if (touches.size < 2) return; const [a, b] = [...touches.values()]; zoomTo(act.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / act.pinch, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); return; }
    const dx = e.clientX - act.x, dy = e.clientY - act.y;
    if (!act.moved) { if (Math.hypot(dx, dy) < 6) return; act.moved = true; if (act.id) mark(); else canvas.classList.add('is-panning'); }
    if (act.id) { get(act.id).layoutOffset = String(Math.max(-300, Math.min(300, Math.round((act.from + dx / zoom) / 5) * 5))); if (act.id === selected) form.elements.layoutOffset.value = get(act.id).layoutOffset; paint(); }
    else { x = act.px + dx; y = act.py + dy; follow = false; place(); }
  });
  function release(e) {
    if (!touches.delete(e.pointerId)) return; canvas.classList.remove('is-panning'); const a = act; act = null;
    if (!a || a.pinch || e.type === 'pointercancel') return;
    if (a.moved) { if (a.id) refresh(); return; }
    if (a.id) choose(a.id); else if (selected || narrow.matches) { selected = null; show('details', false); if (narrow.matches) show('people', false); refresh(); }
  }
  canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('keydown', e => {
    const g = e.target.closest('.g-person');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(g.dataset.id); form.elements.name.focus(); return; }
    const d = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (d) { e.preventDefault(); x += d[0]; y += d[1]; follow = false; place(); }
  });
  view.addEventListener('click', e => { const g = e.target.closest('.g-person'); if (g && !e.detail) choose(g.dataset.id); }); // assistive technology

  /* ---------- Panels ---------- */
  function show(name, on) {
    const el = $(name + '-panel'); if (el.hidden === !on) return; el.hidden = !on;
    if (on && narrow.matches) { const other = $((name === 'people' ? 'details' : 'people') + '-panel'); other.hidden = true; }
    app.classList.toggle('l', !$('people-panel').hidden); app.classList.toggle('r', !$('details-panel').hidden); $('open-people').setAttribute('aria-expanded', !$('people-panel').hidden);
    if (on) all('.seg', el).forEach(thumb); if (follow) fit();
  }
  $('open-people').onclick = () => { const on = $('people-panel').hidden; show('people', on); if (on) $('people-panel').querySelector('[aria-selected=true]').focus(); };
  function closeDetails() { selected = null; show('details', false); refresh(); }
  $('people-panel').querySelector('[data-hide]').onclick = () => { show('people', false); $('open-people').focus(); };
  $('details-panel').querySelector('[data-hide]').onclick = () => { const id = selected; closeDetails(); focusPerson(id); };
  const focusPerson = id => { const g = id && view.querySelector(`[data-id="${CSS.escape(id)}"]`); (g || canvas).focus({ preventScroll: true }); };
  function thumb(list) { const on = list.querySelector('[aria-selected=true]'); if (!on || !on.offsetWidth) return; list.style.setProperty('--on', 1); for (const [k, v] of [['--x', on.offsetLeft], ['--y', on.offsetTop], ['--w', on.offsetWidth], ['--h', on.offsetHeight]]) list.style.setProperty(k, v + 'px'); }
  function tab(id, focus) { const t = $(id), list = t.parentElement; all('[role=tab]', list).forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $(o.getAttribute('aria-controls')).hidden = !on; }); thumb(list); t.closest('.gpanel').querySelector('.gbody').scrollTop = 0; if (focus) t.focus(); }
  all('[role=tab]', app).forEach((t, i, every) => {
    t.onclick = () => tab(t.id);
    t.onkeydown = e => { const set = all('[role=tab]', t.parentElement), n = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (n) { e.preventDefault(); tab(set[(set.indexOf(t) + n + set.length) % set.length].id, true); } };
  });
  function choose(id) { selected = id; $('toast').hidden = true; const p = state.relationships.find(r => r.a === id || r.b === id); partner = p ? (p.a === id ? p.b : p.a) : ''; show('details', true); refresh(); if (!follow) reveal(id); }

  /* ---------- Painting ---------- */
  function paint() {
    const focus = document.activeElement?.closest?.('.g-person')?.dataset.id;
    drawn = genoRender.draw(view, state, { selected, id: 'map' });
    if (focus) focusPerson(focus);
  }
  const icon = p => { const s = genoRender.node('svg', { viewBox: '6 6 88 88', 'aria-hidden': 'true' }), hit = genoConditions.isAffected(p); s.append(genoRender.shape(p, 50, 50, { fill: hit ? drawn.shades.of(p.condition) : '#fff', stroke: genoRender.INK, 'stroke-width': 3.4 })); s.setAttribute('viewBox', '24 24 52 52'); return s; };
  const roman = n => ['I', 'II', 'III', 'IV', 'V'][n] || n + 1;
  function side() {
    const { people, relationships, record } = state;
    $('count').textContent = people.length ? people.length + (people.length === 1 ? ' person' : ' people') : '';
    const rows = genoLayout.generations(people, relationships);
    $('people').replaceChildren(...[...people].sort((a, b) => rows.get(a.id) - rows.get(b.id) || drawn.pos[a.id].x - drawn.pos[b.id].x).map(p => {
      const li = make('li'), b = make('button'); b.type = 'button'; if (p.id === selected) b.setAttribute('aria-current', 'true');
      b.append(icon(p), make('b', label(p)), make('small', p.proband ? 'Proband' : 'Generation ' + roman(rows.get(p.id)))); b.onclick = () => { choose(p.id); reveal(p.id); }; li.append(b); return li;
    }));
    $('couples').hidden = !relationships.length;
    $('relationships').replaceChildren(...relationships.map(r => { const li = make('li'), b = make('button'); b.type = 'button'; b.append(make('b', label(get(r.a)) + ' and ' + label(get(r.b))), make('small', r.status === 'unspecified' ? '' : r.status.replaceAll('-', ' '))); b.onclick = () => { choose(r.a); partner = r.b; refresh(); tab('pt-family'); }; li.append(b); return li; }));
    const list = (drawn.shades?.list || []); $('condition-key').hidden = !list.length;
    $('condition-list').replaceChildren(...list.flatMap(c => ['affected', 'carrier'].filter(k => c[k]).map(k => { const li = make('li'), s = genoRender.node('svg', { viewBox: '0 0 20 20', 'aria-hidden': 'true' }); s.append(genoRender.node('rect', { x: 1, y: 1, width: 18, height: 18, rx: 4, fill: k === 'carrier' ? '#fff' : c.color, stroke: k === 'carrier' ? c.color : 'none', 'stroke-width': 1.6 })); if (k === 'carrier') s.append(genoRender.node('path', { d: 'M4 12 12 4M5 17 17 5M11 17l6-6', stroke: c.color, 'stroke-width': 1.6 })); li.append(s, make('span', (c.name || 'Affected, condition not recorded') + (k === 'carrier' ? ', reported carrier' : ''))); return li; })));
    $('conditions').replaceChildren(...list.filter(c => c.name).map(c => new Option(c.name)));
    const review = genoReview(people, relationships, record), notes = people.length ? review.notes : [];
    $('review-summary').replaceChildren(...(people.length ? review.summary : []).map(t => make('p', t)));
    $('review-findings').replaceChildren(...(notes.length ? notes : [people.length ? 'Nothing was flagged. This does not confirm that the pedigree is complete or correct.' : 'Notes appear here once the family has people in it.']).map(t => {
      const li = make('li'), who = people.find(p => p.name && t.startsWith(p.name.trim() + ': ')); if (!who) { li.textContent = t; return li; }
      const b = make('button', label(who)); b.type = 'button'; b.onclick = () => choose(who.id); li.append(b, document.createTextNode(t.slice(who.name.trim().length))); return li;
    }));
    $('diagram-warning').textContent = drawn.warnings.join(' '); $('diagram-warning').hidden = !drawn.warnings.length;
    $('flags').hidden = !drawn.warnings.length; $('open-people').setAttribute('aria-label', 'Family panel' + (drawn.warnings.length ? ', the diagram needs review' : ''));
    $('unsaved').hidden = !dirty || !people.length; $('backup').title = dirty && people.length ? 'You have changes that are not backed up' : '';
    $('undo').disabled = !past.length; $('redo').disabled = !future.length; $('empty').hidden = !!people.length;
  }
  function above(id) { const out = new Set(), stack = [id]; while (stack.length) { const p = get(stack.pop()); for (const q of p ? [p.parent1, p.parent2] : []) if (q && !out.has(q)) { out.add(q); stack.push(q); } } return out; }
  function fill() {
    const p = get(selected); if (!p) return; $('who').textContent = label(p);
    const list = (el, none, people, value) => { el.replaceChildren(new Option(none, ''), ...people.map(q => new Option(label(q), q.id))); el.value = value || ''; };
    for (const k of TEXT) form.elements[k].value = p[k] || (k === 'affectedStatus' ? (p.affected ? 'affected' : 'unknown') : k === 'sex' ? 'unknown' : '');
    for (const k of FLAGS) form.elements[k].checked = !!p[k];
    const others = state.people.filter(q => q.id !== p.id && !above(q.id).has(p.id)); for (const k of LINKS) list(form.elements[k], 'Not recorded', others, p[k]);
    if (!get(partner) || partner === p.id) partner = '';
    list($('partner'), 'None recorded', state.people.filter(q => q.id !== p.id), partner);
    const r = relation(p.id, partner); $('couple-more').hidden = !r; $('relationship-status').value = r?.status || 'unspecified'; $('relationship-consanguinity').checked = !!r?.consanguinity;
    const kin = siblings(p), mate = p.twinGroup && kin.find(q => (q.twinGroup || '').trim() === p.twinGroup.trim()); list($('twin-of'), kin.length ? 'Not linked' : 'No siblings recorded', kin, mate && mate.id); $('twin-of').disabled = !kin.length;
  }
  const key = p => [p.parent1, p.parent2].filter(Boolean).sort().join('|');
  const siblings = p => key(p) ? state.people.filter(q => q.id !== p.id && key(q) === key(p)) : [];
  const relation = (a, b) => b ? state.relationships.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a)) : null;
  function refresh() { paint(); side(); fill(); if (!selected) show('details', false); if (follow) fit(); }

  /* ---------- Changes ---------- */
  const rowsUsed = () => { const v = [...genoLayout.generations(state.people, state.relationships).values()], d = [...genoLayout.depths(state.people).values()]; return Math.max(0, ...v, ...d) + 1; };
  /* Applies a change and takes it back if the family would grow past five generations. */
  function change(work, tag) {
    const before = snap(), used = rowsUsed(), error = $('error'); error.textContent = '';
    work(); if (rowsUsed() > Math.max(genoLayout.LIMIT, used)) { state = JSON.parse(before); const t = 'geno draws up to five generations, so this change was not made.'; error.textContent = t; if ($('details-panel').hidden) toast(t); refresh(); return false; }
    const now = snap(); if (now === before) return true; state = JSON.parse(before); mark(tag); state = JSON.parse(now); return true;
  }
  const person = more => { let n = state.people.length + 1; while (state.people.some(p => p.name === 'Person ' + n)) n++; const p = { id: crypto.randomUUID(), name: 'Person ' + n, sex: 'unknown', affectedStatus: 'unknown', parent1: '', parent2: '', iscn: '', notes: '', ...more }; state.people.push(p); return p; };
  const opposite = p => ({ male: 'female', female: 'male' }[p.sex] || 'unknown');
  function giveParents(p) { // fills only the missing ones
    if (!p.parent1) p.parent1 = person({ sex: get(p.parent2) ? opposite(get(p.parent2)) : 'male' }).id;
    if (!p.parent2) p.parent2 = person({ sex: get(p.parent1) ? opposite(get(p.parent1)) : 'female' }).id;
  }
  function mateOf(p) {
    if (get(partner) && partner !== p.id) return get(partner);
    const r = state.relationships.find(r => r.a === p.id || r.b === p.id); if (r) return get(r.a === p.id ? r.b : r.a);
    const kid = state.people.find(c => (c.parent1 === p.id || c.parent2 === p.id) && !genoLayout.assisted(c)); return kid && get(kid.parent1 === p.id ? kid.parent2 : kid.parent1);
  }
  const ADD = {
    parents: p => { if (p.parent1 && p.parent2) { toast('Both genetic parents are already recorded.'); return null; } giveParents(p); return p.id; },
    partner: p => { const m = person({ sex: opposite(p) }); state.relationships.push({ a: p.id, b: m.id, status: 'unspecified', consanguinity: false }); partner = m.id; return m.id; },
    sibling: p => { giveParents(p); return person({ parent1: p.parent1, parent2: p.parent2 }).id; },
    child: p => { const m = mateOf(p) || person({ sex: opposite(p) }); const [a, b] = m.sex === 'male' ? [m, p] : [p, m]; return person({ parent1: a.id, parent2: b.id }).id; },
  };
  all('[data-add]').forEach(b => { b.onclick = () => {
    const p = get(selected), count = state.people.length; let id = null; if (!p) return;
    if (!change(() => { id = ADD[b.dataset.add](p); }) || !id) return;
    const n = state.people.length - count; choose(id); tab('pt-person'); if (n > 1) toast(b.dataset.add === 'parents' ? 'Added both parents.' : `Added ${n} people, so the lines connect.`, true);
  }; });
  function addPerson(more) { let id; if (!change(() => { id = person(more).id; })) return; choose(id); tab('pt-person'); if (!narrow.matches) { form.elements.name.focus(); form.elements.name.select(); } }
  $('add').onclick = () => addPerson(state.people.length ? {} : { proband: true });

  form.onsubmit = e => e.preventDefault();
  form.addEventListener('input', e => {
    const p = get(selected), el = e.target, k = el.name; if (!p || !k) return;
    if (LINKS.includes(k)) {
      const twin = { parent1: 'parent2', parent2: 'parent1', adoptiveParent1: 'adoptiveParent2', adoptiveParent2: 'adoptiveParent1' }[k];
      if (el.value && twin && p[twin] === el.value) { $('error').textContent = 'Choose two different parents.'; el.value = p[k] || ''; return; }
    }
    const ok = change(() => { const q = get(selected); if (FLAGS.includes(k)) q[k] = el.checked; else { q[k] = el.value; if (k === 'affectedStatus') q.affected = el.value === 'affected'; } }, k + p.id);
    if (!ok) return;
    paint(); side(); $('who').textContent = label(get(selected)); if (LINKS.includes(k) || k.startsWith('twin')) fill(); if (follow) fit();
  });
  form.addEventListener('change', () => { last = ''; });
  $('recentre').onclick = () => { change(() => { get(selected).layoutOffset = ''; }); refresh(); };
  $('partner').onchange = e => {
    const id = e.target.value; const had = relation(selected, id); partner = id; if (!id || had) return fill();
    if (!change(() => { state.relationships.push({ a: selected, b: id, status: 'unspecified', consanguinity: false }); })) partner = ''; refresh();
  };
  const couple = () => { if (!relation(selected, partner)) return; change(() => { const r = relation(selected, partner); r.status = $('relationship-status').value; r.consanguinity = $('relationship-consanguinity').checked; }); refresh(); };
  $('relationship-status').onchange = $('relationship-consanguinity').onchange = couple;
  $('relationship-remove').onclick = () => { const id = partner; change(() => { state.relationships = state.relationships.filter(r => r !== relation(selected, id)); }); partner = ''; refresh(); toast('Relationship removed.', true); };
  $('twin-of').onchange = e => {
    const id = e.target.value; change(() => {
      const p = get(selected), q = get(id), old = (p.twinGroup || '').trim();
      if (old) for (const o of state.people) if (o !== p && (o.twinGroup || '').trim() === old && !(q && o === q)) { o.twinGroup = ''; o.twinType = ''; }
      if (!q) { p.twinGroup = ''; p.twinType = ''; return; }
      let n = 1; while (state.people.some(o => o.twinGroup === 'T' + n)) n++; p.twinGroup = q.twinGroup = 'T' + n; p.twinType = q.twinType = p.twinType || q.twinType || 'unknown';
    }); refresh();
  };
  $('remove').onclick = () => {
    const id = selected, name = label(get(id));
    change(() => { state.people = state.people.filter(p => p.id !== id); state.relationships = state.relationships.filter(r => r.a !== id && r.b !== id); for (const p of state.people) for (const k of LINKS) if (p[k] === id) { p[k] = ''; if (k === 'parent1' || k === 'parent2') p[k + 'Role'] = ''; } });
    closeDetails(); canvas.focus(); toast(`${name} was removed.`, true);
  };
  META.forEach(k => $('record-' + k).addEventListener('input', e => { mark('record-' + k); state.record[k] = e.target.value; side(); }));
  const showRecord = () => META.forEach(k => { $('record-' + k).value = typeof state.record[k] === 'string' ? state.record[k] : ''; });

  /* ---------- Files ---------- */
  function validate(data) {
    if (!data || data.format !== 'geno-pedigree' || ![1, 2].includes(data.version) || !Array.isArray(data.people)) throw Error('Invalid file');
    const ids = new Set();
    for (const p of data.people) { if (!p || typeof p.id !== 'string' || !p.id || typeof p.name !== 'string' || ids.has(p.id)) throw Error('Invalid person'); ids.add(p.id); }
    const by = new Map(data.people.map(p => [p.id, p]));
    const level = (id, path) => { if (path.has(id)) throw Error('Circular parent links'); const p = by.get(id); if (!p) throw Error('Missing parent'); const next = new Set(path).add(id), up = [p.parent1, p.parent2].filter(Boolean); if (new Set(up).size !== up.length) throw Error('Duplicate parent'); return up.length ? 1 + Math.max(...up.map(q => level(q, next))) : 0; };
    for (const id of ids) if (level(id, new Set()) > 4) throw Error('More than five generations');
    if (data.relationships !== undefined && !Array.isArray(data.relationships)) throw Error('Invalid relationships');
    for (const r of data.relationships || []) if (!r || !ids.has(r.a) || !ids.has(r.b) || r.a === r.b || !STATUSES.includes(r.status)) throw Error('Invalid relationship');
    for (const p of data.people) { // the interface expects text in these fields
      for (const k of TEXT) if (p[k] !== undefined && typeof p[k] !== 'string') p[k] = typeof p[k] === 'number' ? String(p[k]) : '';
      for (const k of LINKS) if (p[k] && (typeof p[k] !== 'string' || !ids.has(p[k]))) p[k] = '';
    }
    return data;
  }
  function load(data, clean) {
    if (state.people.length) past.push(snap()); else past = []; future = []; last = '';
    state = { people: data.people, relationships: data.relationships || [], record: { ...blank().record, ...(data.record && typeof data.record === 'object' ? data.record : {}) } };
    dirty = !clean; selected = null; partner = ''; showRecord(); openApp(); show('details', false); if (!narrow.matches) show('people', true); refresh(); fit(false);
  }
  const replaceOk = async () => !state.people.length || !dirty || ask('Replace this pedigree?', 'It has changes that are not in a backup. You can still undo this until you close the tab.', 'Replace');
  $('load').onclick = () => file.click();
  file.onchange = async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    try {
      if (f.size > 21000000) throw Error('File too large');
      let raw = JSON.parse(await f.text());
      if (raw && raw.format === 'geno-encrypted') { const locked = raw; raw = await passphrase('open', pass => genoCrypto.decrypt(locked, pass)); if (raw === null) return; }
      const data = validate(raw); if (!await replaceOk()) return; load(data, true);
    } catch { openApp(); toast('This file could not be opened. Check that it is a geno backup. Your current pedigree has not changed.'); }
  };
  $('backup').onclick = async () => {
    if (!state.people.length) return toast('Add at least one person first.');
    const data = { format: 'geno-pedigree', version: 2, people: state.people, relationships: state.relationships, record: state.record };
    const out = await passphrase('save', pass => genoCrypto.encrypt(data, pass)); if (!out) return;
    const a = make('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: 'application/json' })); a.download = 'geno-pedigree.geno'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    dirty = false; side(); toast('Encrypted backup saved to your downloads.');
  };
  $('save').onclick = async () => {
    if (!state.people.length) return toast('Add at least one person first.');
    const b = $('save'), t = b.querySelector('span'); b.disabled = true; t.textContent = 'Preparing';
    try { await genoExportPDF(state, drawn.warnings, genoReview(state.people, state.relationships, state.record)); toast('PDF report saved. It is not encrypted, so store it with care.'); }
    catch (e) { toast('The PDF could not be made. ' + e.message); } finally { b.disabled = false; t.textContent = 'Save PDF'; }
  };

  /* An invented family, for learning the workspace */
  function example() {
    const p = (id, name, sex, more = {}) => ({ id, name, sex, affectedStatus: 'unaffected', parent1: '', parent2: '', iscn: '', notes: '', ...more }), kid = (a, b) => ({ parent1: a, parent2: b }), ill = (condition, diagnosisAge) => ({ affectedStatus: 'affected', affected: true, condition, diagnosisAge, conditionCategory: 'cancer' });
    return { people: [
      p('1', 'I-1', 'male', { age: 'Died at 81', deceased: true }), p('2', 'I-2', 'female', { age: 'Died at 52', deceased: true, ...ill('Ovarian cancer', '49') }), p('3', 'I-3', 'male', { age: '84 years' }), p('4', 'I-4', 'female', { age: '80 years' }),
      p('5', 'II-1', 'female', { ...kid('1', '2'), age: '63 years', ...ill('Breast cancer', '44') }), p('6', 'II-2', 'male', { age: '65 years' }), p('7', 'II-3', 'female', { ...kid('1', '2'), age: '58 years', ...ill('Breast cancer', '41'), additionalCondition: 'Ovarian cancer', additionalStatus: 'affected' }), p('8', 'II-4', 'male', { ...kid('3', '4'), age: '61 years' }), p('9', 'II-5', 'female', { ...kid('3', '4'), age: '57 years' }),
      p('10', 'III-1', 'male', { ...kid('6', '5'), age: '38 years' }), p('11', 'III-2', 'female', { ...kid('8', '7'), proband: true, age: '34 years', affectedStatus: 'unknown' }), p('12', 'III-3', 'male', { age: '36 years', affectedStatus: 'unknown' }), p('13', 'III-4', 'female', { ...kid('8', '7'), age: '31 years', twinType: 'fraternal', twinGroup: 'T1' }), p('14', 'III-5', 'male', { ...kid('8', '7'), age: '31 years', twinType: 'fraternal', twinGroup: 'T1' }),
      p('15', 'IV-1', 'unknown', { ...kid('12', '11'), affectedStatus: 'unknown', pregnancyOutcome: 'ongoing' })],
    relationships: [{ a: '6', b: '5', status: 'divorced', consanguinity: false }, { a: '8', b: '7', status: 'married', consanguinity: false }], record: { author: 'Example', date: '', source: 'Invented family for demonstration' } };
  }

  /* ---------- Overview and workspace ---------- */
  function setApp(on) {
    document.body.classList.toggle('in-app', on); app.hidden = !on; document.title = on ? 'geno workspace | terminalbio' : 'geno | terminalbio';
    const start = document.querySelector('main [data-start=new]'); start.textContent = state.people.length ? 'Return to your pedigree' : 'Start a pedigree';
    if (on) { all('.seg', app).forEach(thumb); refresh(); fit(false); }
  }
  function openApp() { if (!app.hidden) return; history.pushState({ geno: 1 }, '', '#workspace'); setApp(true); }
  addEventListener('popstate', () => setApp(location.hash === '#workspace'));
  $('overview').onclick = () => { if (history.state && history.state.geno) history.back(); else { history.replaceState(null, '', location.pathname + location.search); setApp(false); scrollTo(0, 0); } };
  all('[data-start]').forEach(b => { b.onclick = async () => {
    const kind = b.dataset.start; if (kind === 'open') return file.click();
    if (kind === 'example') { if (await replaceOk()) { load(example(), true); toast('This family is invented. Try selecting someone.'); } return; }
    openApp(); if (!state.people.length) addPerson({ proband: true });
  }; });

  addEventListener('keydown', e => {
    if (app.hidden || document.querySelector('dialog[open]')) return; const typing = e.target.closest?.('input:not([type=checkbox],[type=radio]),textarea,select'), mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); redo(); return; }
    if (e.key === 'Escape') { if (!$('details-panel').hidden) { const id = selected; closeDetails(); focusPerson(id); } else if (!$('people-panel').hidden) { show('people', false); $('open-people').focus(); } return; }
    if (typing || mod || e.altKey) return; const run = { '+': 'zoom-in', '=': 'zoom-in', '-': 'zoom-out', 0: 'fit' }[e.key]; if (run) { e.preventDefault(); $(run).click(); }
  });
  $('undo').onclick = undo; $('redo').onclick = redo;
  addEventListener('beforeunload', e => { if (dirty && state.people.length) { e.preventDefault(); e.returnValue = ''; } });
  new ResizeObserver(() => { if (!app.hidden && follow) fit(false); }).observe(canvas);
  narrow.addEventListener('change', () => { if (narrow.matches && !$('details-panel').hidden) show('people', false); });
  document.fonts?.ready.then(() => all('.seg', app).forEach(thumb));
  if (location.hash === '#workspace') setApp(true);
})();
