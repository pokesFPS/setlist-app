import { expect, test } from 'vitest';
import { after, beforeDrop, loopsItself, partOf, timesOf, type Playlist, type Sound } from '../src/data';
import { Order } from '../src/order';
import { dice } from './fakes';

const run = (o: Order, n: number) => Array.from({ length: n }, () => o.next()).join('');
const abc = () => new Order(['a', 'b', 'c', 'd']);

test('in order, and round again', () => { const o = abc(); expect(o.peek(6).join('')).toBe('abcdab'); expect(run(o, 6)).toBe('abcdab'); });
test('looking ahead changes nothing', () => { const o = new Order(['a', 'b', 'c', 'd'], true, dice()); const p = o.peek(7); expect(run(o, 7)).toBe(p.join('')); });
test('a tap goes on from there', () => { const o = abc(); o.next(); o.jump('c'); expect(o.now).toBe('c'); expect(run(o, 2)).toBe('da'); });
test('back, and forward again', () => { const o = abc(); run(o, 3); expect(o.previous()).toBe('b'); expect(o.previous()).toBe('a'); expect(o.previous()).toBe('d'); expect(o.next()).toBe('a'); });
test('the heavy set comes in between', () => { const o = abc(); run(o, 2); o.interject('a'); expect(o.now).toBe('a'); expect(run(o, 2)).toBe('cd'); });
test('the heavy set is not played twice in a row', () => { const o = abc(); run(o, 1); o.interject('b'); expect(o.next()).toBe('c'); });
test('back after the heavy set', () => { const o = abc(); run(o, 2); o.interject('d'); expect(o.previous()).toBe('b'); expect(o.next()).toBe('c'); });
test('the heavy set before anything else', () => { const o = abc(); o.interject('c'); expect(o.now).toBe('c'); expect(run(o, 2)).toBe('ab'); });

test('shuffle: nothing again until all have played', () => {
  for (let seed = 1; seed < 60; seed++) {
    const ids = 'abcdefg'.split(''), o = new Order(ids, true, dice(seed)), all = run(o, 70);
    for (let i = 0; i < 70; i += 7) expect(new Set(all.slice(i, i + 7)).size).toBe(7);
    expect(all).not.toMatch(/(.)\1/);
  }
});
test('shuffle: one that is tapped, or the heavy set, has had its turn', () => {
  for (let seed = 1; seed < 40; seed++) {
    const o = new Order('abcdefg'.split(''), true, dice(seed)), got = [o.next(), o.next()], left = o.peek(5);
    o.jump(left[3]!); got.push(o.now); o.interject(left[4]!); got.push(o.now); for (let i = 0; i < 3; i++) got.push(o.next());
    expect(new Set(got).size).toBe(7);
  }
});
test('shuffle on and off keeps what plays', () => { const o = abc(); run(o, 2); o.setShuffle(true); expect(o.now).toBe('b'); expect([...o.peek(3)].sort().join('')).toBe('acd'); o.setShuffle(false); expect(run(o, 2)).toBe('cd'); });
test('shuffle: new songs come in during the round', () => {
  for (let seed = 1; seed < 30; seed++) { const o = new Order(['a', 'b', 'c'], true, dice(seed)); o.next(); o.update(['a', 'b', 'c', 'x', 'y']); expect(new Set([o.now, ...o.peek(4)]).size).toBe(5); }
});
test('dragging and deleting while it plays', () => {
  const o = abc(); run(o, 2); o.update(['d', 'b', 'a', 'c']); expect(run(o, 2)).toBe('ac');
  const p = abc(); run(p, 2); p.update(['a', 'c', 'd']); expect(p.now).toBe('b'); expect(p.next()).toBe('c');
  const q = abc(); run(q, 1); q.update(['b', 'c', 'd']); expect(q.next()).toBe('b');
});
test('one sound, and none', () => { expect(run(new Order(['a'], true), 3)).toBe('aaa'); expect(new Order([]).next()).toBeNull(); expect(new Order([], true).peek(4)).toEqual([]); const o = new Order(['a']); o.next(); o.update([]); expect(o.next()).toBeNull(); });

const s = (x: Partial<Sound> = {}) => ({ id: 'a', seconds: 60, ...x }) as Sound, p = (x: Partial<Playlist> = {}) => ({ times: 1, atDrop: false, ...x }) as Playlist;
test('short ones follow the playlist, songs play once, a choice by hand beats both', () => {
  expect(timesOf(s(), p({ times: 3 }))).toBe(3); expect(timesOf(s({ seconds: 90 }), p({ times: 3 }))).toBe(1); expect(timesOf(s({ seconds: 200, times: 0 }), p())).toBe(0); expect(timesOf(s({ times: 2 }), p({ times: 0 }))).toBe(2);
});
test('once, twice, three times, until skipped', () => {
  const plays = (t: 0 | 1 | 2 | 3) => { let n = 1; while (n < 50 && after(t, n) === 'again') n++; return n; };
  expect([1, 2, 3, 0].map(t => plays(t as 0))).toEqual([1, 2, 3, 50]);
});
test('trims are off until asked for', () => {
  expect(partOf(s({ drop: 20 }), p())).toEqual({ start: 0 }); expect(partOf(s({ drop: 20 }), p({ atDrop: true }))).toEqual({ start: 17, end: undefined });
  expect(partOf(s({ drop: 20, trim: false }), p({ atDrop: true }))).toEqual({ start: 0 }); expect(partOf(s({ drop: 20, start: 10, end: 30, trim: true }), p())).toEqual({ start: 10, end: 30 });
});
test('starts before the drop, as long as the playlist says', () => {
  const at = (drop: number, lead?: number) => partOf(s({ drop }), p({ atDrop: true, lead })).start; expect([at(20), at(20, 0), at(20, 4), at(20, 15), at(2), at(2, 15)]).toEqual([17, 20, 16, 5, 0, 0]); expect(beforeDrop(14.73)).toBe(11.73);
  // A start chosen by hand is taken as it is, whatever the playlist says.
  expect(partOf(s({ drop: 20, start: 12.3, trim: true }), p({ atDrop: true, lead: 4 })).start).toBe(12.3); expect(partOf(s({ start: 12.3, trim: true }), p()).start).toBe(12.3);
});
test('trims that make no sense play the whole sound', () => { expect(partOf(s({ start: 59.5, trim: true }))).toEqual({ start: 0, end: undefined }); expect(partOf(s({ start: 10, end: 10.2, trim: true })).end).toBeUndefined(); expect(partOf(s({ end: 60, trim: true })).end).toBeUndefined(); });
test('only a whole sound is looped by the phone', () => { expect(loopsItself(0, { start: 0 })).toBe(true); expect(loopsItself(0, { start: 3 })).toBe(false); expect(loopsItself(2, { start: 0 })).toBe(false); });
