// Where a sound starts, and popups that can be swiped away.
await enter(); await S.take([sound(1), sound(7), sound(8)]); await ready(3); await looked(3);
const p = S.state.current(), song = () => [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral');
P.play(p, song().id); await until(() => t() > 0.1, 'plays'); P.seek(6); await until(() => t() > 6, 'further on'); press('Options for Montagem Coral'); await z(500);
const line = $$('.sheet .line').find(b => /Always start at/.test(b.textContent)); ok(/0:06/.test(line.textContent), `the moment it is at is offered: ${line.querySelector('b').textContent}`); access('options'); return said.join('\n');
//- snap start-options-402
const p = S.state.current(), song = () => [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral');
press('Always start at'); await until(() => song().start > 5.9 && song().trim, 'kept'); await until(() => /Starts at 0:06/.test($('.toast').textContent), 'said'); P.play(p, song().id); await until(() => t() > 0.1 && !P.audio.paused, 'plays'); ok(t() >= 5.9 && t() < 7.5, `starts there from now on, at ${t().toFixed(1)}`);
press('Undo'); await until(() => song().start === undefined, 'undone'); ok(!song().trim, 'and it can be undone'); await z(400);
press('Options for Montagem Coral'); await z(500); press('Choose where it starts'); await z(700); P.seek(9); await until(() => /Start here, 0:09/.test($('.row.here .main').textContent), 'follows the sound'); press('Start here');
ok(song().start >= 9 && song().start < 10.5, `“Start here” at ${song().start}`); ok($('[role=switch]').getAttribute('aria-checked') === 'true', 'and only that part plays');
let was = song().start; press('Start later'); ok(Math.abs(song().start - was - 0.1) < 0.011, 'a tap is a tenth of a second'); await until(() => t() >= song().start - 0.1 && t() < song().start + 1, 'heard from there'); ok(true, 'and is heard at once');
was = song().start; const plus = $('[aria-label="Start later"]'), ev = type => plus.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 3 })); ev('pointerdown'); await z(1500); ev('pointerup'); plus.click();
ok(song().start - was > 1, `held, it goes on: ${(song().start - was).toFixed(1)} s further`); const held = song().start; await z(300); ok(song().start === held, 'and stops when let go');
access('where it starts'); return said.join('\n');
//- snap start-402
//- size 375 667
area(); await z(300); access('where it starts, small'); return said.join('\n');
//- snap start-375-low
//- size 402 874
area(); const song = () => [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral');
press('3 s before the drop'); ok(Math.abs(song().start - (song().drop - 3)) < 0.011, 'three seconds before the drop'); press('Use all of it'); await z(50); ok(song().start === undefined && song().trim === undefined, 'all of it again'); press('Close'); await z(600);
press('Options for this playlist'); await z(500); ok(!/Seconds before/.test($('.sheet').innerText), 'no seconds while it is off'); press('Start before the drop'); await z(100); ok(/Seconds before the drop/.test($('.sheet').innerText), 'seconds to choose'); access('playlist'); return said.join('\n');
//- snap start-playlist-402
$$('[aria-label="Seconds before the drop"] button').find(b => b.textContent === '8').click(); await z(50); press('Close'); await z(600);
const p = S.state.current(), song = () => [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral'); ok(p.lead === 8, 'kept for the playlist');
P.play(p, song().id); await until(() => t() > 0.1 && !P.audio.paused, 'plays'); ok(Math.abs(t() - (song().drop - 8)) < 0.7, `starts 8 s before the drop, at ${t().toFixed(1)}`);
S.trimSheet(song().id, p); await z(500); press('Use all of it'); await z(50); press('Close'); await z(500); P.play(p, song().id); await until(() => t() > 0.05 && !P.audio.paused, 'plays'); ok(t() < 1.5, 'all of it is all of it, in such a playlist too'); P.pause();
// As version 1.0 left it: the drop itself as the start
await S.state.saveSound({ ...song(), start: song().drop, trim: true }); const open = indexedDB.open('setlist'), db = await new Promise(yes => { open.onsuccess = () => yes(open.result); }), x = db.transaction('kv', 'readwrite'); x.objectStore('kv').put(false, 'led'); await new Promise(yes => { x.oncomplete = yes; }); db.close(); return said.join('\n');
//- reload
await until(() => S.state.sounds.size === 3 && document.body.dataset.ready, 'opened again'); const song = [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral'); ok(Math.abs(song.start - (song.drop - 3)) < 0.011, 'a start at the drop from version 1.0 comes 3 s earlier'); return said.join('\n');
//- reload
await until(() => S.state.sounds.size === 3 && document.body.dataset.ready, 'opened again'); const song = [...S.state.sounds.values()].find(s => s.title === 'Montagem Coral'); ok(Math.abs(song.start - (song.drop - 3)) < 0.011, 'only once');
// Popups
await S.api.check(); await S.take([sound(7)]); await z(400); await until(() => !$('.toast').classList.contains('on'), 'quiet');
const toast = $('.toast'), on = () => toast.classList.contains('on'), fire = (type, x, y, el = toast) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 8, clientX: x, clientY: y, button: 0 }));
const swipe = async (x, y, el) => { fire('pointerdown', 200, 700, el); for (let i = 1; i <= 8; i++) { fire('pointermove', 200 + x * i / 8, 700 + y * i / 8, el); await z(16); } fire('pointerup', 200 + x, 700 + y, el); };
const takeOff = async n => { const k = $$('.rows li').length; press(`Options for ${n}`); await z(500); press('Remove from Gym'); await until(() => on() && $$('.rows li').length === k - 1, 'taken off'); await z(300); };
await takeOff('Short one'); await swipe(12, 0); await z(50); ok(on(), 'a small movement leaves it there'); await swipe(-130, 0); ok(!on(), 'swiped away to the left'); await z(300); ok($$('.rows li').length === 2 && !toast.style.transform, 'and the sound stays off the list');
await takeOff('Short two'); await swipe(0, 110, toast.querySelector('button')); ok(!on(), 'or down, also from the button'); ok($$('.rows li').length === 1, 'without undoing'); await z(300);
await takeOff('Montagem Coral'); press('Undo'); await z(100); ok($$('.rows li').length === 1 && !on(), 'undo still works');
const a = performance.now(); await takeOff('Montagem Coral'); await until(() => !on(), 'it goes by itself', 7000); ok(performance.now() - a < 6500, 'and it goes by itself after about 5 s'); return said.join('\n');
