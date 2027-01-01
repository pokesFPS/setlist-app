// So that one phone cannot use up what everybody shares. Counted in the memory of the function, which forgets now and then:
// it slows down a fault or a leaked passcode, and is no exact account.
const HOUR = 3_600_000, seen = new Map<string, { n: number; until: number }>();
export const LIMITS = { sound: [700, HOUR], list: [40, HOUR], cover: [900, HOUR], inbox: [60, HOUR], share: [30, HOUR], other: [400, HOUR], wrong: [20, HOUR / 6], /** Looking up whether somebody who was turned off is welcome again. */ again: [60, HOUR] } as const;
export type Kind = keyof typeof LIMITS;

/** True when it is too much. */
export function over(kind: Kind, whose: string, now = Date.now()): boolean {
  const key = `${kind} ${whose}`, [most, time] = LIMITS[kind]; let s = seen.get(key);
  if (!s || s.until <= now) { if (seen.size > 5000) for (const [k, v] of seen) if (v.until <= now) seen.delete(k); seen.set(key, s = { n: 0, until: now + time }); }
  return ++s.n > most;
}
export const reset = () => seen.clear();
