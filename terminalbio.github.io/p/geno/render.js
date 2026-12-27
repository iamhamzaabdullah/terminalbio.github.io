/* Draws a pedigree as SVG. The workspace and the PDF report use this same drawing. */
(function (root) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', INK = '#0c1113', LINE = '#3c484d', SOFT = '#525c60', S = 20;
  const node = (tag, attrs = {}, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
  const roman = n => ['I', 'II', 'III', 'IV', 'V'][n] || String(n + 1);
  const clean = v => typeof v === 'string' ? v.trim() : '';
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const isLoss = p => ['miscarriage', 'termination'].includes(p.pregnancyOutcome);

  function wrap(text, limit, max) {
    const lines = genoConditions.wrap(text, limit);
    return lines.length > max ? [...lines.slice(0, max - 1), lines.slice(max - 1).join(' ').slice(0, limit - 1) + '…'] : lines;
  }
  /* The lines under a symbol: identifier, age, conditions as recorded, laboratory finding, annotations. */
  function labels(p) {
    const out = wrap(clean(p.name) || 'Unnamed', 16, 3).map(t => ({ t, name: true }));
    const add = (t, max = 2) => t && out.push(...wrap(t, 20, max).map(t => ({ t })));
    add(clean(p.age));
    if (genoConditions.isAffected(p)) add([clean(p.condition), clean(p.diagnosisAge)].filter(Boolean).join(', '), 3);
    for (const c of genoConditions.additional(p)) add(c.name + (c.status === 'carrier' ? ' (carrier)' : ''));
    add(clean(p.iscn));
    add([p.sexAtBirth === 'male' && p.sex !== 'male' ? 'AMAB' : p.sexAtBirth === 'female' && p.sex !== 'female' ? 'AFAB' : '', p.pregnancyOutcome === 'stillbirth' ? 'SB' : ''].filter(Boolean).join(' '));
    if (p.pregnancyOutcome && !['stillbirth', 'live-birth'].includes(p.pregnancyOutcome)) add({ ongoing: 'Ongoing pregnancy', miscarriage: 'Pregnancy loss', termination: 'Termination', unknown: 'Outcome unknown' }[p.pregnancyOutcome]);
    if (p.parentageType) add({ adoption: 'Adopted', 'donor-conception': 'Donor conception', 'assisted-reproduction': 'Assisted reproduction', other: 'Other parentage', unknown: 'Parentage unknown' }[p.parentageType]);
    if (p.twinType) add({ identical: 'Identical twin', fraternal: 'Fraternal twin', unknown: 'Twin, zygosity ?', multiple: 'Multiple birth' }[p.twinType]);
    return out;
  }
  function describe(p) {
    const c = genoConditions.additional(p).map(i => i.name + ', ' + i.status), hit = genoConditions.isAffected(p);
    return [clean(p.name) || 'Unnamed person', { male: 'male', female: 'female' }[p.sex] || 'symbol unspecified', hit ? 'affected' + (clean(p.condition) ? ', ' + clean(p.condition) : '') : p.affectedStatus === 'unaffected' ? 'unaffected' : 'status unknown', ...c, p.deceased ? 'deceased' : '', p.proband ? 'proband' : ''].filter(Boolean).join(', ');
  }
  const shape = (p, x, y, attrs) => isLoss(p) ? node('polygon', { points: `${x},${y - 19} ${x + 20},${y + 18} ${x - 20},${y + 18}`, 'stroke-linejoin': 'round', ...attrs })
    : p.sex === 'male' ? node('rect', { x: x - S, y: y - S, width: 40, height: 40, rx: 1.5, ...attrs })
    : p.sex === 'female' ? node('circle', { cx: x, cy: y, r: S, ...attrs })
    : node('polygon', { points: `${x},${y - 23} ${x + 23},${y} ${x},${y + 23} ${x - 23},${y}`, 'stroke-linejoin': 'round', ...attrs });

  /* target: an SVG group. Returns the drawn bounds and anything a reviewer should look at. */
  function draw(target, { people, relationships }, { selected = null, key = false, id = 'g' } = {}) {
    target.replaceChildren();
    if (!people.length) return { box: { x: 0, y: 0, w: 1, h: 1 }, warnings: [], pos: {} };
    const memo = new Map(people.map(p => [p.id, labels(p)])), { pos, tops, families, pairs, gen } = genoLayout.arrange(people, relationships, p => memo.get(p.id).length);
    const shades = genoConditions.shades(people), warnings = new Set(), defs = node('defs'), lines = node('g', { class: 'g-lines' }), folk = node('g', { class: 'g-people' }), by = new Map(people.map(p => [p.id, p]));
    target.append(defs, lines, folk);
    const line = (x1, y1, x2, y2, more = {}) => lines.append(node('line', { x1, y1, x2, y2, stroke: LINE, 'stroke-width': 1.75, 'stroke-linecap': 'round', ...more }));
    const path = (d, more = {}) => lines.append(node('path', { d, fill: 'none', stroke: LINE, 'stroke-width': 1.75, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...more }));
    const say = (t, x, y, more = {}, to = lines) => to.append(node('text', { x, y, 'text-anchor': 'middle', fill: SOFT, 'font-size': 12, stroke: '#f6f8f8', 'stroke-width': 4, 'stroke-linejoin': 'round', 'paint-order': 'stroke', ...more }, t));
    const hatch = colour => { const name = id + '-hatch-' + colour.slice(1); if (!defs.querySelector('#' + name)) { const p = node('pattern', { id: name, patternUnits: 'userSpaceOnUse', width: 6, height: 6 }); p.append(node('rect', { width: 6, height: 6, fill: '#fff' }), node('path', { d: 'M -1 1 L 1 -1 M 0 6 L 6 0 M 5 7 L 7 5', stroke: colour, 'stroke-width': 1.7 })); defs.append(p); } return `url(#${name})`; };
    const relation = (a, b) => relationships.find(r => (r.a === a && r.b === b) || (r.a === b && r.b === a));

    // Couples
    for (const [a, b] of pairs) {
      const p = pos[a], q = pos[b], r = relation(a, b), l = p.x < q.x ? p : q, m = p.x < q.x ? q : p;
      const between = people.some(o => o.id !== a && o.id !== b && pos[o.id].y === p.y && p.y === q.y && pos[o.id].x > l.x && pos[o.id].x < m.x);
      if (p.y !== q.y) warnings.add('Partners are drawn on different generation levels.');
      const run = shift => between ? path(`M ${l.x} ${l.y - 20} V ${l.y - 38 - shift} H ${m.x} V ${m.y - 20}`) : line(l.x, l.y + shift, m.x, m.y + shift);
      if (between) warnings.add('A couple is separated by another person, so their line runs above the row.');
      if (r?.consanguinity) { run(-3); run(3); } else run(0);
      const cx = (l.x + m.x) / 2, cy = between ? l.y - 38 : (l.y + m.y) / 2;
      if (r?.status === 'divorced') for (const d of [13, 20]) line(cx + d - 4, cy + 9, cx + d + 4, cy - 9);
      const words = [r && r.status !== 'unspecified' ? cap(r.status.replaceAll('-', ' ')) : '', r?.consanguinity ? 'Consanguineous' : ''].filter(Boolean);
      words.reverse().forEach((t, i) => say(t, cx, cy - 13 - i * 14, { 'font-size': 11 }));
    }

    // Parents to children
    for (const f of families) {
      const kids = f.children.map(c => by.get(c)), [a, b] = f.ids.map(i => pos[i]);
      if (f.assisted) {
        kids.forEach(child => {
          const end = pos[child.id], links = [{ id: child.parent1, role: child.parent1Role === 'donor' ? 'Donor' : 'Genetic' }, { id: child.parent2, role: child.parent2Role === 'donor' ? 'Donor' : 'Genetic' }];
          if (child.gestationalParent) { const same = links.find(k => k.id === child.gestationalParent); same ? same.role += ' + gestational' : links.push({ id: child.gestationalParent, role: 'Gestational' }); }
          const drawn = links.filter(k => k.id && pos[k.id] && pos[k.id].y < end.y);
          drawn.forEach((k, i) => {
            const from = pos[k.id], lane = end.y - 48 - i * 13, dir = end.x >= from.x ? 1 : -1, port = from.x + dir * 24, turn = from.x + dir * 60, into = end.x + (i - (drawn.length - 1) / 2) * 9;
            const route = [{ x: port, y: from.y }, { x: turn, y: from.y }, { x: turn, y: lane }, { x: into, y: lane }, { x: into, y: end.y - 24 }];
            if (genoRouting.crossesPerson(route, pos, [k.id, child.id])) warnings.add('An assisted-reproduction line crosses another person; adjust positions and verify the diagram.');
            path(`M ${port} ${from.y} H ${turn} V ${lane} H ${into} V ${end.y - 22}`);
            say(k.role, from.x + dir * 26, from.y - 9, { 'font-size': 11, 'text-anchor': dir > 0 ? 'start' : 'end' });
          });
        });
        warnings.add('Assisted-reproduction links use role labels; inspect every line and source against professional guidance.');
        continue;
      }
      const mid = f.mid, branch = f.branch, xs = kids.map(k => pos[k.id].x);
      if (b) line(mid, relation(...f.ids)?.consanguinity ? (a.y + b.y) / 2 + 3 : (a.y + b.y) / 2, mid, branch); else path(`M ${a.x + S} ${a.y} H ${mid} V ${branch}`);
      const twins = new Map(), done = new Set(), stems = [];
      for (const k of kids) { const t = clean(k.twinGroup); if (t) twins.has(t) ? twins.get(t).push(k) : twins.set(t, [k]); }
      for (const set of twins.values()) {
        if (set.length !== 2 || !set.every(t => t.twinType)) continue;
        const [p, q] = set.map(t => pos[t.id]), j = (p.x + q.x) / 2, top = branch + 2; stems.push(j);
        for (const o of [p, q]) line(j, top, o.x, o.y - S);
        if (set.every(t => t.twinType === 'identical')) line(j + (p.x - j) * .55, top + (p.y - S - top) * .55, j + (q.x - j) * .55, top + (q.y - S - top) * .55);
        set.forEach(t => done.add(t.id));
      }
      for (const k of kids) if (!done.has(k.id)) { stems.push(pos[k.id].x); line(pos[k.id].x, branch, pos[k.id].x, pos[k.id].y - S); }
      line(Math.min(mid, ...stems), branch, Math.max(mid, ...stems), branch);
      if (xs.length && kids.some(k => pos[k.id].y !== pos[kids[0].id].y)) warnings.add('Siblings are drawn on different generation levels.');
    }
    for (const c of people) for (const pid of new Set([c.adoptiveParent1, c.adoptiveParent2])) { const a = pos[pid], b = pos[c.id]; if (a && a.y < b.y) { const d = b.x >= a.x ? 1 : -1; path(`M ${a.x + d * 22} ${a.y} H ${a.x + d * 60} L ${b.x} ${b.y - 24}`, { 'stroke-dasharray': '1 6', 'stroke-width': 2.4 }); } }

    // People
    people.forEach((p, n) => {
      const { x, y } = pos[p.id], hit = genoConditions.isAffected(p), extras = genoConditions.additional(p), on = p.id === selected;
      const g = node('g', { class: 'g-person' + (on ? ' on' : ''), 'data-id': p.id, tabindex: 0, role: 'button', 'aria-label': describe(p), 'aria-pressed': on });
      g.append(node('rect', { x: x - 44, y: y - 38, width: 88, height: 74 + memo.get(p.id).length * 16, fill: 'none', 'pointer-events': 'all' }));
      g.append(node('rect', { class: 'g-halo', x: x - 33, y: y - 33, width: 66, height: 66, rx: 21, fill: 'none' }));
      const fill = hit ? shades.of(p.condition) : '#fff', attrs = { fill, stroke: INK, 'stroke-width': 1.9 };
      g.append(shape(p, x, y, attrs));
      if (extras.length) {
        const clip = node('clipPath', { id: `${id}-clip-${n}` }), total = extras.length + 1, extent = !isLoss(p) && !['male', 'female'].includes(p.sex) ? 23 : S, w = extent * 2 / total;
        clip.append(shape(p, x, y, {})); defs.append(clip);
        const inner = node('g', { 'clip-path': `url(#${id}-clip-${n})` });
        extras.forEach((c, i) => { const e = x - extent + w * (i + 1), colour = shades.of(c.name); inner.append(node('rect', { x: e, y: y - 25, width: w + 1, height: 50, fill: c.status === 'carrier' ? hatch(colour) : colour }), node('line', { x1: e, y1: y - 25, x2: e, y2: y + 25, stroke: hit || i ? '#fff' : INK, 'stroke-width': 1.5 })); });
        g.append(inner, shape(p, x, y, { ...attrs, fill: 'none' }));
      }
      const inside = extras.length ? { stroke: '#fff', 'stroke-width': 4, 'paint-order': 'stroke', fill: INK } : { fill: hit ? '#fff' : INK };
      const mark = t => g.append(node('text', { x, y: y + 6, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 600, ...inside }, t));
      const unknown = (p.affectedStatus || (p.affected ? 'affected' : 'unknown')) === 'unknown';
      if (p.pregnancyOutcome === 'ongoing') mark('P'); else if (!isLoss(p) && unknown) mark('?');
      if (p.pregnancyOutcome === 'termination') g.append(node('line', { x1: x - 25, y1: y + 25, x2: x + 25, y2: y - 25, stroke: INK, 'stroke-width': 1.9 }));
      if (p.familyHistory === 'unavailable') say('?', x + 15, y - 28, { 'font-size': 16, 'font-weight': 600, fill: INK }, g);
      if (p.parentageType === 'adoption') g.append(node('path', { d: `M ${x - 27} ${y - 28} h -6 v 56 h 6 M ${x + 27} ${y - 28} h 6 v 56 h -6`, fill: 'none', stroke: INK, 'stroke-width': 1.9 }));
      if (p.deceased) g.append(node('line', { x1: x - 27, y1: y + 27, x2: x + 27, y2: y - 27, stroke: INK, 'stroke-width': 1.9, 'stroke-linecap': 'round' }));
      if (p.proband) { const ax = x - (p.parentageType === 'adoption' ? 38 : 27), ay = y + 12; g.append(node('path', { d: `M ${ax - 18} ${ay + 12} L ${ax} ${ay} m -11 1 l 11 -1 l -6 9`, fill: 'none', stroke: INK, 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); say('P', ax - 22, ay + 25, { 'font-size': 13, 'font-weight': 600, fill: INK }, g); }
      memo.get(p.id).forEach((l, i) => say(l.t, x, y + 43 + i * 16, l.name ? { 'font-size': 14.5, 'font-weight': 520, fill: INK } : {}, g));
      folk.append(g);
    });

    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) { const a = pos[people[i].id], b = pos[people[j].id]; if (a.y === b.y && Math.abs(a.x - b.x) < 80) warnings.add('Symbols or labels may overlap. Adjust their positions.'); }
    if (people.some(p => genoConditions.isAffected(p) && !clean(p.condition))) warnings.add('Some affected people do not have a recorded condition.');
    if (shades.repeats) warnings.add('More than six conditions are recorded, so shades repeat. Rely on the labels under each symbol.');

    const all = Object.values(pos), last = Math.max(...people.map(p => memo.get(p.id).length * 16 + pos[p.id].y + 34));
    const box = { x: Math.min(...all.map(p => p.x)) - 118, y: Math.min(...all.map(p => p.y)) - 58 }; box.w = Math.max(...all.map(p => p.x)) + 72 - box.x; box.h = last + 14 - box.y;
    if (tops.length > 1 || people.length > 1) tops.forEach((y, i) => { if ([...gen.values()].includes(i)) say(roman(i), box.x + 18, y + 5, { 'font-size': 14, 'font-weight': 480 }, lines); });
    if (key && shades.list.length) {
      const g = node('g', { class: 'g-key' }); let x = box.x + 10, y = box.y + box.h + 22; box.w = Math.max(box.w, 520);
      for (const c of shades.list) for (const kind of ['affected', 'carrier']) {
        if (!c[kind]) continue; const t = (c.name || 'Affected, condition not recorded') + (kind === 'carrier' ? ', reported carrier' : ''), w = 34 + t.length * 6.6;
        if (x + w > box.x + box.w && x > box.x + 10) { x = box.x + 10; y += 24; }
        g.append(node('rect', { x, y: y - 11, width: 14, height: 14, rx: 2, fill: kind === 'carrier' ? hatch(c.color) : c.color, stroke: INK, 'stroke-width': 1.2 })); say(t, x + 21, y, { 'text-anchor': 'start', stroke: 'none' }, g); x += w;
      }
      target.append(g); box.h = y + 16 - box.y;
    }
    return { box, warnings: [...warnings], pos, shades };
  }
  root.genoRender = { draw, node, describe, shape, INK };
})(window);
