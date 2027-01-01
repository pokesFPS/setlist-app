// A friend, from the invite to being turned off and on again. All in the made-up server and a throwaway browser.
await enter(); ok(S.api.me().owner, 'the owner is known'); await S.take([sound(7), sound(8)]); await ready(2); await S.keep.save();
ok((await S.api.backup()).data.sounds.length === 2, 'the owner has a backup');
press('Settings'); await z(450); press('Friends'); await until(() => /Nobody yet/.test(document.body.textContent), 'nobody yet'); await z(300);
press('Invite a friend'); above('asked for a name'); await z(400); above('and still'); access('asking'); return said.join('\n');
//- snap ask-402
//- size 375 667
area(); await z(200); above('on a small iPhone'); access('asking there'); return said.join('\n');
//- snap ask-375-low
//- size 402 874
area(); $('.sheet input').value = 'Sam'; press('Make an invite'); await until(() => $$('.sheet code').length, 'an invite'); await z(450);
const code = $('.sheet code').textContent; ok(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/.test(code), 'a passcode of their own'); access('a friend'); return said.join('\n');
//- snap friend-402
press('Close'); await z(350); await S.api.invite('Alex'); const f = await S.api.invite('Jordan'); await S.api.alter(f.id, { off: true });
press('Friends'); await until(() => /Jordan/.test(document.body.textContent), 'the list'); await z(450); access('friends'); return said.join('\n');
//- snap friends-402
press('Jordan'); await z(800); press('Remove Jordan'); await z(800); access('removing'); return said.join('\n');
//- snap remove-402
press('Remove Jordan'); await until(async () => (await S.api.friends()).people.length === 2, 'Jordan gone'); ok(true, 'a friend can be removed'); await z(800); press('Privacy and about'); await z(450); access('about'); return said.join('\n');
//- snap about-402
// The friend's phone: an empty app, and the passcode kept by this check.
const code = (await S.api.friends()).people.find(p => p.name === 'Sam').code; await emptied(); sessionStorage.setItem('code', code); return 'another phone';
//- reload
const code = sessionStorage.getItem('code'); await until(() => $('.gate'), 'door'); $('.gate').replaceWith(S.welcome(code, () => S.gate(code))); await z(200);
ok($('.welcome code').textContent === code, 'the first steps, with the passcode to copy'); ok($('.welcome code').offsetHeight < 30, 'on one line'); access('first steps'); return said.join('\n');
//- snap welcome-402
//- size 375 667
area(); await z(200); ok($('.welcome').scrollWidth <= innerWidth, 'fits a small iPhone'); ok($('.welcome code').offsetHeight < 30, 'on one line there too'); return said.join('\n');
//- snap welcome-375-low
//- size 402 874
area(); const code = sessionStorage.getItem('code'); press('Use it in the browser'); await until(() => $('.gate input'), 'the door');
$('.gate input').value = `Your passcode: ${code.toUpperCase()} It is only for you`; press('Open'); await until(() => !$('.gate'), 'in');
ok(S.api.me().name === 'Sam' && !S.api.me().owner, 'in, by name, with the whole message pasted'); await z(300);
ok(/Welcome, Sam/.test(document.body.innerText) && !$('.sheet'), 'greeted, and not offered the sounds of the owner'); return said.join('\n');
//- snap hello-402
await S.take([sound(9)]); await ready(1); await S.keep.save(); ok((await S.api.backup()).data.sounds.length === 1, 'a backup of their own');
press('Settings'); await z(450); ok(!/Friends/.test($('.sheet').innerText), 'no friends page for a friend'); press('Privacy and about'); await z(450);
press('Back up my list online'); await until(() => /Deleted/.test($('.toast')?.textContent), 'deleted'); ok(await S.api.backup() === null, 'what was online is gone');
await S.keep.save(); ok(await S.api.backup() === null, 'and stays gone'); press('Back up my list online'); await until(() => S.api.backup(), 'backed up again'); ok(true, 'until it is turned on again');
press('Close'); await z(800); press('Close'); await z(800);
const me = (await people('GET')).people.find(p => p.name === 'Sam'); await people('PATCH', { id: me.id, off: true });
await S.take([sound(8)]); await until(() => S.api.access.off, 'turned off'); await z(200); ok(/Adding has been turned off/.test(document.body.innerText) && !$('.gate'), 'turned off: said, and not locked out');
P.play(S.state.current()); await until(() => t() > 0.2, 'plays'); ok(true, 'what is there still plays'); P.pause(); return said.join('\n');
//- snap off-402
const me = (await people('GET')).people.find(p => p.name === 'Sam'); await people('PATCH', { id: me.id, off: false });
await S.fetcher.collect(S.state.current); await ready(2); ok(true, 'turned on again, the waiting link comes by itself');
await control({ full: true }); await S.take([sound(1)]); await until(() => S.api.access.full, 'the month is used up'); await z(300); ok(/allowance for new sounds is used up/.test(document.body.innerText) && !$('.rows li.failed'), 'the month is used up: said, and the link waits'); return said.join('\n');
//- snap month-402
await control({ full: false }); S.fetcher.wake(); await ready(3); await z(200); ok(!S.api.access.full && !/allowance/.test(document.body.innerText), 'room again, and it comes in');
await until(() => !S.state.progress.size, 'quiet'); S.offer(); ok(/new version/.test($('.toast')?.textContent), 'a new version is offered');
await S.api.invite('Nobody').then(() => 'let in', e => e.code).then(c => ok(c === 'owner', 'a friend cannot invite'));
const me = (await people('GET')).people.find(p => p.name === 'Sam'), again = (await people('POST', { name: 'Sam again' })).person; await people('PATCH', { id: me.id, off: true }); await S.api.check().catch(() => {}); ok(S.api.access.off, 'the first passcode is turned off');
press('Settings'); await z(600); press('Forget the passcode'); await until(() => $('.gate input'), 'the door'); $('.gate input').value = again.code; press('Open'); await until(() => !$('.gate'), 'in again');
await until(async () => (await S.api.backup())?.data.sounds.length === 3, 'backed up anew'); ok(!S.api.access.off && $$('.rows li').length === 3, 'a new passcode: same app, same sounds, and backed up under it');
ok((await fetch('/api/backup', { headers: { 'X-Key': 'test-test-test' } }).then(r => r.json())).backup.data.sounds.length === 2, 'the owner still has both sounds'); return said.join('\n');
