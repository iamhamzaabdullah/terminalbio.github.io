const {test} = require('node:test');
const assert = require('node:assert/strict');
const {arrange, generations, depths} = require('../p/geno/layout.js');
const P = (id, sex, parent1 = '', parent2 = '', more = {}) => ({id, sex, name: id, parent1, parent2, ...more});

test('partners who marry in share a row, and lines never skip a generation', () => {
  const people = [P('gf','male'),P('gm','female'),P('dad','male','gf','gm'),P('mum','female'),P('child','female','dad','mum'),P('husband','male')];
  const gen = generations(people, [{a:'child',b:'husband'}]);
  assert.deepEqual(people.map(p => gen.get(p.id)), [0,0,1,1,2,2]);
  assert.equal(depths(people).get('husband'), 0);
});

test('an uncle and niece keep their own generations', () => {
  const people = [P('g','male'),P('h','female'),P('u','male','g','h'),P('s','female','g','h'),P('x','male'),P('n','female','s','x'),P('c','male','u','n')];
  const gen = generations(people, [{a:'u',b:'n'}]);
  assert.equal(gen.get('u'), 1); assert.equal(gen.get('n'), 2); assert.equal(gen.get('c'), 3);
});

test('couples stand together, siblings keep their order and nobody overlaps', () => {
  const people = [P('a','male'),P('b','female'),P('c','male'),P('d','female'),P('k1','female','a','b'),P('k2','male','a','b'),P('m1','female','c','d'),P('m2','male','c','d'),P('z1','female','k2','m1'),P('z2','male','k2','m1'),P('z3','female','k2','m1')];
  const {pos, gen} = arrange(people, []);
  assert.ok(Math.abs(pos.k2.x - pos.m1.x) < 140); assert.ok(pos.z1.x < pos.z2.x && pos.z2.x < pos.z3.x);
  for (const p of people) for (const q of people) if (p !== q && gen.get(p.id) === gen.get(q.id)) assert.ok(Math.abs(pos[p.id].x - pos[q.id].x) > 100);
});

test('circular or missing links do not hang the drawing', () => {
  const people = [P('a','male','b'),P('b','female','a'),P('c','male','missing')];
  assert.equal(Object.keys(arrange(people, [{a:'a',b:'gone'}]).pos).length, 3);
});
