// Milestone 1: three sounds, the next by itself, skip, pause, and again without a connection.
await until(() => document.body.dataset.ready, 'opening'); $('.gate') || await until(() => $('.gate'), 'door');
$('.gate input').value = 'wrong'; press('Open'); await until(() => /not a passcode/.test($('.gate').textContent), 'a wrong passcode is refused'); await enter();
await S.take([sound(7), sound(8), sound(9)]); await ready(3); const began = performance.now();
ok($$('.rows li.ready').length === 3, 'three rows');
press('Play the playlist'); await until(() => !P.audio.paused && t() > 0.3, 'playing'); ok(title() === 'Short one', 'the first plays');
ok(navigator.mediaSession.metadata.title === 'Short one', 'Lock Screen has the title');
let end = 0, gap = 0; P.audio.addEventListener('ended', () => { end = performance.now(); }); P.audio.addEventListener('playing', () => { if (end) gap = performance.now() - end; });
await until(() => title() === 'Short two' && t() > 0.2, 'the next by itself', 9000); ok(gap < 500, `silence between two: ${Math.round(gap)} ms`);
P.next(); await until(() => title() === 'Short three' && t() > 0.1, 'skip'); ok(true, 'skip');
P.previous(); await until(() => title() === 'Short two' && t() > 0.1, 'back'); ok(true, 'back');
P.seek(1.5); await z(200); P.pause(); await z(400); const was = t(); ok(P.audio.paused && was > 1.4, 'paused'); await z(300); ok(t() === was, 'stays'); P.resume(); await until(() => t() > was + 0.2, 'goes on where it was'); ok(title() === 'Short two', 'same sound goes on');
await until(() => title() === 'Short one' && t() > 0.2, 'round again from the last', 14000); ok(true, 'round again');
P.pause(); await S.take([sound(8)]); await until(() => /already in Gym/.test($('.toast').textContent), 'said'); ok($$('.rows li').length === 3, 'the same sound twice is found');
await until(async () => (await navigator.serviceWorker?.ready) || !navigator.serviceWorker, 'service worker', 4000); said.push(`  service worker: ${!!navigator.serviceWorker?.controller || !!(await navigator.serviceWorker?.getRegistration())}`);
await z(300); return said.join('\n');
//- wait 300
await control({ dead: true }).catch(() => {}); return 'server is gone';
//- reload
await until(() => document.body.dataset.ready, 'opening without a server', 5000); ok(Number(document.body.dataset.ready) < 1000, `open in ${document.body.dataset.ready} ms without a server`);
ok($$('.rows li.ready').length === 3, 'three rows'); await until(() => P.now(), 'the last sound is there'); P.resume(); await until(() => t() > 0.3, 'plays without a server'); ok(true, 'plays without a server'); P.pause();
await S.take([sound(3)]); await z(700); ok(S.fetcher.waiting().length === 1, 'a new link waits'); return said.join('\n');
//- wait 100
fetch('/api/control', { method: 'POST', body: '{"dead":false}' }); S.fetcher.wake(); await ready(4); ok(true, 'the link came by itself once there was a connection'); return said.join('\n');
