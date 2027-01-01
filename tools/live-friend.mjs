// SITE=https://your-project.vercel.app node --env-file=.env.local tools/live-friend.mjs   a friend on the real site, once after a deploy that touches friends.
// Makes a test friend, tries what a friend does, and takes that friend away again. Of the owner's data it reads only the counts.
const site = process.env.SITE?.replace(/\/$/, ''), OWNER = process.env.SETLIST_KEY;
if (!site || !OWNER) { console.error('Say which site: SITE=https://your-project.vercel.app, and SETLIST_KEY from .env.local.'); process.exit(1); }
const ask = (path, method, key, body) => fetch(`${site}/api/${path}`, { method, headers: { 'X-Key': key, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
const json = async r => ({ status: r.status, ...await r.json() }), wait = ms => new Promise(ok => setTimeout(ok, ms));
let bad = 0; const ok = (v, what) => { if (!v) bad++; console.log(`  ${v ? 'ok' : 'NOT SO:'} ${what}`); };
const mine = async () => { const b = (await json(await ask('backup', 'GET', OWNER))).backup; return b ? `${b.at} ${b.data.sounds.length} ${b.data.playlists.length}` : 'none'; };

const before = await mine(), me = await json(await ask('me', 'GET', OWNER)); ok(me.owner, 'the owner is known');
const made = await json(await ask('people', 'POST', OWNER, { name: `Test ${Date.now() % 100000}` })); ok(made.status === 200, 'a test friend is invited');
if (made.person) {
  const { id, code } = made.person;
  try {
    const sound = async (link, what) => { const t = Date.now(), r = await ask('sound', 'POST', code, { link }), data = await r.arrayBuffer(), size = data.byteLength; if (!r.ok) console.log(`  ${new TextDecoder().decode(data).slice(0, 300)}`); ok(r.ok && size > 50000, `${what}: ${Math.round(size / 1000)} KB in ${((Date.now() - t) / 1000).toFixed(1)} s`); };
    const [who, guess, own, none] = await Promise.all([ask('me', 'GET', code).then(json), ask('me', 'GET', `${code.slice(0, -1)}${code.endsWith('a') ? 'b' : 'a'}`), ask('people', 'GET', code), ask('backup', 'GET', code).then(json)]);
    ok(who.name.startsWith('Test') && !who.owner, 'the friend gets in, by name'); ok(guess.status === 401, 'one letter wrong: refused'); ok(own.status === 403, 'a friend does not see the friends'); ok(none.backup === null, 'nor the backup of the owner');
    await Promise.all([sound('https://www.tiktok.com/music/original-sound-7710620979734645536', 'TikTok sound'), sound('https://soundcloud.com/forss/flickermood', 'SoundCloud song')]);
    const sent = await (await fetch(`${site}/api/inbox`, { method: 'POST', body: JSON.stringify({ key: code, link: 'https://soundcloud.com/forss/flickermood' }) })).text(); ok(sent === 'Added', 'the Shortcut of a friend');
    ok((await json(await ask('inbox', 'GET', code))).links.length === 1, 'arrives in the inbox of the friend');
    // As large as a real one, and more than once: the store treats files of over 1 KB differently.
    const big = n => ({ install: 'test', data: { sounds: Array.from({ length: n }, (_, i) => ({ id: `sc:${i}`, link: `https://soundcloud.com/made/up-${i}`, title: `Made up ${i}`, artist: 'nobody', seconds: 180 })), playlists: [] } });
    const saved = []; for (const n of [100, 101, 102]) saved.push((await ask('backup', 'PUT', code, big(n))).status);
    ok(saved.join() === '200,200,200' && (await json(await ask('backup', 'GET', code))).backup.data.sounds.length === 102, `a large backup, saved three times: ${saved}`);
    for (let i = 0; i < 12; i++) await fetch(`${site}/api/inbox`, { method: 'POST', body: JSON.stringify({ key: code, link: `https://soundcloud.com/made/up-${i}` }) });
    const waiting = (await json(await ask('inbox', 'GET', code))).links.map(l => l.id), cleared = (await ask('inbox', 'DELETE', code, { ids: waiting })).status; ok(waiting.length === 13 && cleared === 200 && !(await json(await ask('inbox', 'GET', code))).links.length, `a full inbox of ${waiting.length} links is emptied`);
    // A playlist from the friend as a link. It goes with the friend.
    const playlist = { name: 'Made up', times: 2, atDrop: false, sounds: big(100).data.sounds.map(s => ({ ...s, start: 5 })) }, given = await json(await ask('share', 'POST', code, { playlist }));
    const opened = await json(await ask('list', 'POST', code, { link: `${site}/#playlist=${given.id}` })); ok(given.status === 200 && opened.tracks?.length === 100 && opened.tracks[0].start === 5 && opened.shared.by === who.name, 'a playlist shared by link opens, with its starts');
    ok((await ask('list', 'POST', 'nope', { link: `${site}/#playlist=${given.id}` })).status === 401, 'not without a passcode'); ok((await ask('share', 'POST', code, { playlist, to: id })).status === 403, 'a friend cannot send to others');
    await ask('people', 'PATCH', OWNER, { id, off: true }); const t = Date.now(); let status = 0;
    while ((status = (await ask('me', 'GET', code)).status) !== 403 && Date.now() - t < 75000) await wait(5000);
    ok(status === 403, `turned off within ${Math.round((Date.now() - t) / 1000)} s`);
  } finally {
    ok((await ask('people', 'DELETE', OWNER, { id })).ok, 'the test friend is taken away again');
  }
}
ok(await mine() === before, 'the backup of the owner is as it was');
const { people, used, room } = await json(await ask('people', 'GET', OWNER)); console.log(`  ${people.length} friends, ${Math.round(used / 1e6)} MB of ${room / 1e9} GB counted`);
console.log(bad ? `${bad} WRONG` : 'DONE');
