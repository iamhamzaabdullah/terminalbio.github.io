/* Places a family on the page: which generation each person sits in, the order across a row, and where lines branch.
   It only arranges what was entered. It never infers a relationship. */
(function (root) {
  'use strict';
  const SLOT = 134, GAP = 146, LIMIT = 5;

  const assisted = c => ['donor-conception', 'assisted-reproduction'].includes(c.parentageType) || c.parent1Role === 'donor' || c.parent2Role === 'donor' || !!c.gestationalParent;
  const index = people => new Map(people.map(p => [p.id, p]));
  const parents = (p, by) => [...new Set([p.parent1, p.parent2])].filter(id => id && id !== p.id && by.has(id));

  /* Longest chain of genetic parents above each person. This is what a saved file is checked against. */
  function depths(people) {
    const by = index(people), done = new Map();
    const walk = (id, path) => {
      if (path.has(id)) return 0;
      if (done.has(id)) return done.get(id);
      const next = new Set(path).add(id), up = parents(by.get(id), by), d = up.length ? 1 + Math.max(...up.map(x => walk(x, next))) : 0;
      done.set(id, d); return d;
    };
    for (const p of people) walk(p.id, new Set());
    return done;
  }

  /* Siblings and partners share a row, so someone who marries in sits beside their partner.
     A pairing that would contradict a parent link (an uncle and niece, for example) keeps its own rows. */
  function generations(people, relationships = []) {
    const by = index(people), up = new Map(people.map(p => [p.id, p.id])), edges = [];
    const find = x => { while (up.get(x) !== x) x = up.get(x); return x; };
    const reaches = (from, to) => {
      const next = new Map(); for (const [a, b] of edges) { const k = find(a); next.has(k) ? next.get(k).push(find(b)) : next.set(k, [find(b)]); }
      const seen = new Set(), stack = [...(next.get(from) || [])];
      while (stack.length) { const v = stack.pop(); if (v === to) return true; if (seen.has(v)) continue; seen.add(v); stack.push(...(next.get(v) || [])); }
      return false;
    };
    const join = (a, b) => { const x = find(a), y = find(b); if (x === y) return true; if (reaches(x, y) || reaches(y, x)) return false; up.set(x, y); return true; };
    const link = (a, b) => { const x = find(a), y = find(b); if (x !== y && !reaches(y, x)) edges.push([a, b]); };
    for (const p of people) for (const id of parents(p, by)) link(id, p.id);
    const kids = new Map();
    for (const p of people) if (!assisted(p)) for (const id of parents(p, by)) kids.has(id) ? kids.get(id).push(p.id) : kids.set(id, [p.id]);
    for (const list of kids.values()) for (const id of list.slice(1)) join(list[0], id);
    for (const p of people) if (!assisted(p)) { const [a, b] = parents(p, by); if (b) join(a, b); }
    for (const r of relationships) if (by.has(r.a) && by.has(r.b)) join(r.a, r.b);
    for (const p of people) for (const id of [p.adoptiveParent1, p.adoptiveParent2, p.gestationalParent]) if (id && id !== p.id && by.has(id)) link(id, p.id);

    const nodes = [...new Set(people.map(p => find(p.id)))], above = new Map(nodes.map(n => [n, new Set()])), below = new Map(nodes.map(n => [n, new Set()]));
    for (const [a, b] of edges) { const x = find(a), y = find(b); if (x !== y) { above.get(y).add(x); below.get(x).add(y); } }
    const level = new Map(), climb = (n, path) => { if (level.has(n)) return level.get(n); if (path.has(n)) return 0; path.add(n); let d = 0; for (const a of above.get(n)) d = Math.max(d, 1 + climb(a, path)); path.delete(n); level.set(n, d); return d; };
    nodes.forEach(n => climb(n, new Set()));
    // Let founders drop to just above their children, so no line skips a row.
    for (const n of [...nodes].sort((a, b) => level.get(b) - level.get(a))) if (below.get(n).size) level.set(n, Math.max(level.get(n), Math.min(...[...below.get(n)].map(k => level.get(k))) - 1));
    return new Map(people.map(p => [p.id, level.get(find(p.id))]));
  }

  function family(people, relationships) {
    const by = index(people), gen = generations(people, relationships), families = new Map(), pairs = new Map();
    const pair = (a, b) => pairs.set([a, b].sort().join('|'), [a, b]);
    for (const p of people) {
      const ids = parents(p, by); if (!ids.length) continue;
      const key = [...ids].sort().join('|');
      if (!families.has(key)) families.set(key, { key, ids, children: [], assisted: false });
      const f = families.get(key); f.children.push(p.id); if (assisted(p)) f.assisted = true;
    }
    for (const f of families.values()) if (f.ids.length === 2 && !f.assisted) pair(...f.ids);
    for (const r of relationships) if (by.has(r.a) && by.has(r.b)) pair(r.a, r.b);
    return { by, gen, families: [...families.values()], pairs: [...pairs.values()] };
  }

  /* Partners sit side by side. Someone with several partners goes between the first two. */
  function clusters(people, fam) {
    const near = new Map(people.map(p => [p.id, []]));
    for (const [a, b] of fam.pairs) if (fam.gen.get(a) === fam.gen.get(b)) { near.get(a).push(b); near.get(b).push(a); }
    const used = new Set(), rows = [];
    for (const start of [...people].sort((a, b) => near.get(b.id).length - near.get(a.id).length)) {
      if (used.has(start.id)) continue; used.add(start.id);
      const list = [start.id];
      const grow = (id, side) => near.get(id).forEach((n, i) => { if (used.has(n)) return; used.add(n); const s = side || (i % 2 ? 'left' : 'right'); s === 'left' ? list.unshift(n) : list.push(n); grow(n, s); });
      grow(start.id, '');
      if (list.length === 2 && fam.by.get(list[0]).sex !== 'male' && fam.by.get(list[1]).sex === 'male') list.reverse();
      const g = fam.gen.get(start.id); (rows[g] ??= []).push(list);
    }
    for (let i = 0; i < rows.length; i++) rows[i] ??= [];
    return rows;
  }

  /* Pull every block towards its parents and children while keeping the minimum spacing. */
  function assign(rows, fam) {
    const x = {}, up = new Map(), down = new Map();
    for (const f of fam.families) { for (const c of f.children) up.has(c) ? up.get(c).push(f) : up.set(c, [f]); for (const id of f.ids) down.has(id) ? down.get(id).push(f) : down.set(id, [f]); }
    const mid = f => f.ids.reduce((s, id) => s + x[id], 0) / f.ids.length, kids = f => f.children.reduce((s, id) => s + x[id], 0) / f.children.length;
    rows.forEach(row => { let at = 0; const w = row.reduce((s, b) => s + (b.length - 1) * SLOT + GAP, -GAP); row.forEach(b => { b.forEach((id, i) => { x[id] = at + i * SLOT - w / 2; }); at += (b.length - 1) * SLOT + GAP; }); });
    const settle = (row, useUp, useDown) => {
      const want = [], base = []; let run = 0;
      row.forEach((b, i) => {
        base.push(run); run += (b.length - 1) * SLOT + GAP;
        let s = 0, n = 0;
        b.forEach((id, k) => {
          if (useUp) for (const f of up.get(id) || []) { s += (mid(f) + (x[id] - kids(f)) - k * SLOT); n++; }
          if (useDown) for (const f of down.get(id) || []) { const w = 1 / f.ids.length; s += w * (x[b[0]] + kids(f) - mid(f)); n += w; }
        });
        want.push((n ? s / n : x[b[0]]) - base[i]);
      });
      const pools = []; // isotonic fit keeps the order and the gaps
      for (const v of want) { pools.push([v, 1]); while (pools.length > 1 && pools[pools.length - 2][0] > pools[pools.length - 1][0]) { const [b, m] = pools.pop(), [a, n] = pools.pop(); pools.push([(a * n + b * m) / (n + m), n + m]); } }
      let i = 0; for (const [v, n] of pools) for (let k = 0; k < n; k++, i++) row[i].forEach((id, j) => { x[id] = v + base[i] + j * SLOT; });
    };
    for (let t = 0; t < 7; t++) { for (let r = 1; r < rows.length; r++) settle(rows[r], true, false); for (let r = rows.length - 2; r >= 0; r--) settle(rows[r], false, true); }
    return x;
  }

  function cost(rows, fam, rank) {
    const x = assign(rows, fam), spans = []; let c = 0;
    for (const f of fam.families) {
      const m = f.ids.reduce((s, id) => s + x[id], 0) / f.ids.length, xs = f.children.map(id => x[id]);
      spans.push([fam.gen.get(f.children[0]), Math.min(m, ...xs), Math.max(m, ...xs)]);
      for (const v of xs) c += Math.abs(v - m) * .02;
      for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1]) c += 3;
      if (f.ids.length === 2) c += Math.abs(x[f.ids[0]] - x[f.ids[1]]) * .03;
    }
    for (let i = 0; i < spans.length; i++) for (let j = i + 1; j < spans.length; j++) if (spans[i][0] === spans[j][0]) { const o = Math.min(spans[i][2], spans[j][2]) - Math.max(spans[i][1], spans[j][1]); if (o > -20) c += 30 + Math.max(0, o) * .15; }
    rows.forEach(row => row.forEach((b, i) => { if (i && rank.get(row[i - 1][0]) > rank.get(b[0])) c += .4; }));
    for (const [a, b] of fam.pairs) if (x[a] > x[b] ? fam.by.get(b).sex === 'female' && fam.by.get(a).sex === 'male' : fam.by.get(a).sex === 'female' && fam.by.get(b).sex === 'male') c += 1;
    return c;
  }

  let memo = { key: '', rows: null };
  function order(people, fam) {
    const key = JSON.stringify([people.map(p => [p.id, p.sex, fam.gen.get(p.id)]), fam.families.map(f => [f.ids, f.children]), fam.pairs]);
    if (memo.key === key) return memo.rows;
    const rows = clusters(people, fam), rank = new Map(people.map((p, i) => [p.id, i]));
    rows.forEach(r => r.sort((a, b) => Math.min(...a.map(i => rank.get(i))) - Math.min(...b.map(i => rank.get(i)))));
    // Start each row under its parents, then improve by swapping neighbours.
    for (let r = 1; r < rows.length; r++) {
      const place = new Map(); rows[r - 1].flat().forEach((id, i) => place.set(id, i));
      const at = b => { const v = b.flatMap(id => parents(fam.by.get(id), fam.by).filter(q => place.has(q)).map(q => place.get(q))); return v.length ? v.reduce((s, k) => s + k, 0) / v.length : null; };
      const score = new Map(rows[r].map(b => [b, at(b)])); rows[r].sort((a, b) => score.get(a) === null || score.get(b) === null ? 0 : score.get(a) - score.get(b));
    }
    let best = cost(rows, fam, rank), better = true, budget = people.length > 90 ? 400 : 4000;
    const attempt = (go, back) => { if (budget-- < 0) return; go(); const c = cost(rows, fam, rank); if (c < best - 1e-6) { best = c; better = true; } else back(); };
    while (better && budget > 0) {
      better = false;
      for (const row of rows) for (let i = 0; i < row.length; i++) {
        if (row[i].length > 1) attempt(() => row[i].reverse(), () => row[i].reverse());
        for (const step of [1, 2, 3]) if (i + step < row.length) { const j = i + step; const move = (a, b) => row.splice(b, 0, row.splice(a, 1)[0]); attempt(() => move(i, j), () => move(j, i)); attempt(() => move(j, i), () => move(i, j)); }
      }
    }
    memo = { key, rows }; return rows;
  }

  /* lines(person) is how many label lines sit under a symbol; it sets the height of each row. */
  function arrange(people, relationships = [], lines = () => 1) {
    const fam = family(people, relationships), rows = order(people, fam), x = assign(rows, fam), pos = {}, tops = [];
    for (const p of people) { const nudge = Number(p.layoutOffset); pos[p.id] = { x: x[p.id] + (Number.isFinite(nudge) ? Math.max(-300, Math.min(300, nudge)) : 0), y: 0 }; }
    const spans = fam.families.filter(f => !f.assisted).map(f => { const m = f.ids.length === 2 ? (pos[f.ids[0]].x + pos[f.ids[1]].x) / 2 : pos[f.ids[0]].x + 58, xs = f.children.map(id => pos[id].x); f.mid = m; return { f, row: Math.min(...f.children.map(id => fam.gen.get(id))), a: Math.min(m, ...xs), b: Math.max(m, ...xs), lane: 0 }; }).sort((p, q) => p.a - q.a);
    const lanes = rows.map(() => 1);
    spans.forEach((s, i) => { const busy = new Set(spans.slice(0, i).filter(o => o.row === s.row && o.b > s.a - 14 && o.a < s.b + 14).map(o => o.lane)); while (busy.has(s.lane)) s.lane++; lanes[s.row] = Math.max(lanes[s.row], s.lane + 1); });
    const twin = rows.map(row => row.flat().some(id => (fam.by.get(id).twinGroup || '').trim()) ? 26 : 0); // room for the twin branch
    let y = 0;
    rows.forEach((row, r) => { if (r) y += 40 + Math.max(1, ...rows[r - 1].flat().map(id => lines(fam.by.get(id)))) * 16 + 74 + twin[r] + lanes[r] * 14; tops[r] = y; row.flat().forEach(id => { pos[id].y = y; }); });
    spans.forEach(s => { s.f.branch = tops[s.row] - 44 - twin[s.row] - s.lane * 14; });
    return { pos, tops, gen: fam.gen, families: fam.families, pairs: fam.pairs };
  }

  root.genoLayout = { arrange, generations, depths, assisted, LIMIT };
  if (typeof module !== 'undefined') module.exports = root.genoLayout;
})(typeof window === 'undefined' ? globalThis : window);
