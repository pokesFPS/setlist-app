// Milestone 5: a link through the inbox, a backup, and an empty app that gets everything back.
await enter(); const send = link => fetch('/api/inbox', { method: 'POST', body: JSON.stringify({ key: 'test-test-test', link }) }).then(r => r.text());
ok(await send(`Look ${sound(7)}`) === 'Added', 'sent as the Shortcut does'); await send(sound(901)); const left = () => S.api.inbox().then(x => x.links.length);
// The app asks by itself as it opens, and being asked a second time meanwhile does nothing.
await until(async () => { await S.fetcher.collect(S.state.current); return $$('.rows li').length === 2; }, 'both are collected'); await ready(1); await until(async () => await left() === 1, 'the inbox is emptied of what is stored'); ok(true, 'a stored sound leaves the inbox'); const f = Date.now(); await until(() => $('.rows li.failed'), 'the other failed', 20000); ok(true, `the other failed after ${Date.now() - f} ms`); await S.fetcher.collect(S.state.current); await z(300); ok($$('.rows li').length === 2, 'one that failed waits, and comes in only once'); ok(await left() === 1, 'and stays in the inbox');
await S.take([sound(8), sound(9)]); await ready(3); const p = S.state.current(), s = [...S.state.sounds.values()].find(s => s.title === 'Short two'); await S.state.saveSound({ ...s, title: 'Mine', start: 1, end: 3, trim: true, times: 3 }); p.heavy = s.id; p.times = 2; await S.state.savePlaylist(p); await S.keep.save(); const b = await S.api.backup(); ok(b.data.sounds.length === 4 && !JSON.stringify(b).includes('thumb'), 'backed up, without pictures or audio'); return said.join('\n');
//- wait 50
const dbs = indexedDB.deleteDatabase('setlist'); localStorage.clear(); return 'the app is emptied';
//- reload
await enter(); await until(() => /4 sounds/.test($('.sheet')?.textContent ?? ''), 'it offers what was there'); ok(true, 'an empty app offers the backup by itself'); await z(400); return said.join('\n');
//- snap back-402
await S.take([sound(1)]); await ready(1); await S.keep.save(); ok((await S.api.backup()).data.sounds.length === 4, 'a new sound does not write over the earlier backup');
press('Get everything back'); await ready(4); const q = S.state.current(), m = [...S.state.sounds.values()].find(s => s.title === 'Mine'); ok(m.start === 1 && m.end === 3 && m.trim && m.times === 3, 'name, trim and loop are back'); ok(q.heavy === m.id && q.times === 2 && S.state.playlists.length === 1, 'so is the playlist'); await S.keep.save(); ok((await S.api.backup()).data.sounds.length === 5, 'and from now on this app is backed up'); return said.join('\n');
