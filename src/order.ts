// What plays after what. Knows the next ones early, so that their files can be ready before they are needed.

export class Order {
  now: string | null = null;
  private back: string[] = [];
  /** With shuffle, whole rounds of everybody in a new order each time, so that nothing repeats until all have played. */
  private ahead: string[] = [];
  /** Where the list goes on from, which is not the sound of the heavy set when that was called in between. */
  private anchor: string | null = null;

  constructor(private ids: string[], private shuffled = false, private random: () => number = Math.random) {}

  get list(): readonly string[] { return this.ids; }
  get shuffle() { return this.shuffled; }

  private mix(ids: readonly string[]): string[] {
    const a = [...ids];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    return a;
  }
  private fill(n: number) {
    while (this.ids.length && this.ahead.length < n) {
      const last = this.ahead.at(-1);
      if (!this.shuffled) { this.ahead.push(this.following(last ?? this.anchor)); continue; }
      const round = this.mix(this.ids);
      if (round.length > 1 && round[0] === (last ?? this.now)) round.push(round.shift()!);
      this.ahead.push(...round);
    }
  }
  private following(id: string | null): string { return this.ids[(id === null ? 0 : this.ids.indexOf(id) + 1) % this.ids.length]!; }
  private take(id: string) { const i = this.ahead.indexOf(id); if (i >= 0) this.ahead.splice(i, 1); }
  private go(id: string) { if (this.now !== null) { this.back.push(this.now); if (this.back.length > 200) this.back.shift(); } this.now = id; }

  /** The next `n`, without going there. */
  peek(n: number): string[] { this.fill(n); return this.ahead.slice(0, n); }

  next(): string | null {
    this.fill(1);
    const id = this.ahead.shift() ?? null;
    if (id !== null) { this.go(id); this.anchor = id; }
    return id;
  }

  previous(): string | null {
    let id = this.back.pop();
    while (id !== undefined && !this.ids.includes(id)) id = this.back.pop();
    if (id === undefined) {
      if (this.shuffled || !this.ids.length) return this.now;
      id = this.ids[((this.now === null ? 0 : this.ids.indexOf(this.now)) - 1 + this.ids.length) % this.ids.length]!;
    }
    if (!this.shuffled) this.ahead = [];
    else if (this.now !== null && this.now !== id && this.ids.includes(this.now)) this.ahead.unshift(this.now);
    this.now = this.anchor = id;
    return id;
  }

  /** One was chosen by hand. */
  jump(id: string) {
    if (!this.ids.includes(id)) return;
    if (this.shuffled) { this.fill(1); this.take(id); } else this.ahead = [];
    if (id !== this.now) this.go(id);
    this.anchor = id;
  }

  /** The sound for the heavy set plays at once, and the playlist goes on afterwards where it was. */
  interject(id: string) {
    this.fill(2);
    if (this.shuffled || this.ahead[0] === id) this.take(id);
    if (id !== this.now) this.go(id);
  }

  setShuffle(on: boolean) {
    if (on === this.shuffled) return;
    this.shuffled = on;
    this.ahead = on ? this.mix(this.ids.filter(id => id !== this.now)) : [];
    if (this.now !== null && this.ids.includes(this.now)) this.anchor = this.now;
  }

  /** The list has changed. What plays goes on, even when it is no longer in there. */
  update(ids: string[]) {
    const was = this.ids, has = new Set(ids), had = new Set(was);
    if (was.length === ids.length && was.every((id, i) => id === ids[i])) return;
    if (this.anchor !== null && !has.has(this.anchor)) {
      // Go on behind the nearest one before it that is still there.
      let i = was.indexOf(this.anchor);
      while (i >= 0 && !has.has(was[i]!)) i--;
      this.anchor = i >= 0 ? was[i]! : null;
    }
    this.ids = [...ids];
    if (!this.shuffled) { this.ahead = []; return; }
    this.ahead = this.ahead.filter(id => has.has(id));
    // New ones get a place somewhere in this round. Without a round there is nothing to add them to yet.
    if (this.ahead.length || this.now !== null) for (const id of ids) if (!had.has(id) && id !== this.now) this.ahead.splice(Math.floor(this.random() * (Math.min(this.ahead.length, ids.length) + 1)), 0, id);
  }
}
