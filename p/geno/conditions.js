(function (root) {
  'use strict';
  const fields = [
    ['additionalCondition', 'additionalStatus'],
    ['condition3', 'condition3Status'],
    ['condition4', 'condition4Status']
  ];
  function additional(person) {
    return fields.map(([name, status]) => ({
      name: typeof person[name] === 'string' ? person[name].trim() : '',
      status: person[status] || ''
    })).filter(item => item.name && ['affected', 'carrier'].includes(item.status));
  }
  function label(person) {
    const primary = person.affectedStatus === 'affected' || (!person.affectedStatus && person.affected)
      ? (person.condition || 'affected, condition unspecified')
      : 'not marked affected';
    return (person.name || 'Unnamed') + ': 1 ' + primary + '; ' +
      additional(person).map((item, index) => (index + 2) + ' ' + item.name + ' (' + item.status + ')').join('; ');
  }
  function wrap(text, limit = 85) {
    const lines = [];
    let line = '';
    for (const word of String(text).split(/\s+/).filter(Boolean)) {
      if (line && (line.length + 1 + word.length) > limit) { lines.push(line); line = ''; }
      let rest = word;
      while (rest.length > limit) { lines.push(rest.slice(0, limit)); rest = rest.slice(limit); }
      line = line ? line + ' ' + rest : rest;
    }
    if (line) lines.push(line);
    return lines;
  }
  /* One shade per named condition across the whole family, so the same diagnosis always looks the same. */
  const SHADES = ['#0c1113', '#d98a2b', '#3a78b8', '#1f8f86', '#b4536b', '#74689f'], UNNAMED = '#8d979b';
  const isAffected = p => p.affectedStatus === 'affected' || (!p.affectedStatus && !!p.affected);
  const clean = v => typeof v === 'string' ? v.trim() : '';
  const same = v => clean(v).toLowerCase().replace(/\s+/g, ' ');
  function shades(people) {
    const key = new Map();
    const add = (name, status) => { const k = same(name); if (!key.has(k)) key.set(k, { name: clean(name), color: '', affected: false, carrier: false }); key.get(k)[status] = true; };
    for (const p of people) {
      if (isAffected(p)) add(p.condition, 'affected');
      for (const item of additional(p)) add(item.name, item.status);
    }
    let i = 0; for (const [k, v] of key) v.color = k ? SHADES[i++ % SHADES.length] : UNNAMED;
    return { list: [...key.values()], repeats: i > SHADES.length, of: name => key.get(same(name))?.color || UNNAMED };
  }
  root.genoConditions = { additional, label, fields, wrap, shades, isAffected };
  if (typeof module !== 'undefined') module.exports = root.genoConditions;
})(typeof window === 'undefined' ? globalThis : window);
