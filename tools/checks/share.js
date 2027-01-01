// A playlist from the owner to a friend and back: sent straight, and as a link. Two phones, one after the other, in one throwaway browser.
await enter(); await S.take([sound(7), sound(8), sound(9), sound(901)]); await ready(3); await until(() => $('.rows li.failed'), 'one fails', 20000);
const p = S.state.current(), s = [...S.state.sounds.values()].find(s => s.title === 'Short two'); await S.state.saveSound({ ...s, title: 'Mine', start: 1, end: 3, trim: true, times: 3 }); p.heavy = s.id; p.times = 2; p.atDrop = true; p.lead = 4; await S.state.savePlaylist(p); await S.keep.save();
const sam = await S.api.invite('Sam'); sessionStorage.setItem('code', sam.code); await S.api.invite('Alex'); const jo = await S.api.invite('Jordan'); await S.api.alter(jo.id, { off: true });
press('Options for this playlist'); await z(450); access('options'); press('Share playlist'); await until(() => /Send it to/.test($$('.sheet').at(-1).textContent), 'the friends'); await z(450);
const box = $$('.sheet').at(-1); ok(/^3 sounds/.test(box.querySelector('.body p').textContent) && /1 sound that never arrived here is left out/.test(box.textContent), 'says what goes along, and what does not'); ok(!/Jordan/.test(box.textContent), 'nobody who is turned off'); access('sharing'); return said.join('\n');
//- snap share-402
//- size 375 667
area(); await z(200); access('sharing on a small iPhone'); return said.join('\n');
//- snap share-375-low
//- size 402 874
area(); press('Sam'); await until(() => /Sent\./.test($('.sheet').textContent), 'sent'); ok(true, 'sent to Sam with one tap'); press('Make a link'); await until(() => $('.sheet code'), 'a link'); access('the link');
const link = $('.sheet code').textContent; ok(new RegExp(`^${location.origin}/#playlist=[a-z2-9]{16}$`).test(link), 'a link'); sessionStorage.setItem('link', link);
let shown = ''; Object.defineProperty(navigator, 'share', { configurable: true, value: async x => { shown = x.text; } }); press('Send the link'); await z(50); ok(shown.includes(link) && S.fetcher.linksIn(shown).join() === link, 'the message as a whole can be pasted'); return said.join('\n');
//- snap shared-402
await emptied(); return 'another phone';
//- reload
await until(() => $('.gate'), 'door'); $('.gate input').value = sessionStorage.getItem('code'); press('Open'); await until(() => !$('.gate'), 'in');
await until(() => $('.gift') && !$('.gift').hidden, 'something was sent'); await z(200); ok(!$('.sheet'), 'it waits, and opens nothing by itself'); ok(/Gym/.test($('.gift').textContent) && /Shared with you, 3 sounds/.test($('.gift').textContent), 'with its name and size'); access('a present'); return said.join('\n');
//- snap gift-402
$('.gift').click(); await until(() => $$('.pick').length === 3, 'the songs'); await z(450); ok(/Mine/.test($('.songs').textContent) && /New playlist “Gym 2”/.test($('.into').textContent), 'by the names given to them, and not mixed with the Gym that is here'); access('looking at it'); return said.join('\n');
//- snap look-402
press('Close'); await until(() => !$('.sheet'), 'closed'); ok(!$('.gift').hidden, 'closed without an answer, it stays'); $('.gift').click(); await until(() => $$('.pick').length === 3, 'again');
press('Add 3 songs'); await ready(3); const p = S.state.current(), m = [...S.state.sounds.values()].find(s => s.title === 'Mine');
ok(p.name === 'Gym 2' && p.times === 2 && p.atDrop && p.lead === 4 && p.heavy === m.id && !p.from, 'the playlist with its options'); ok(m.start === 1 && m.end === 3 && m.trim && m.times === 3, 'and the start, end and repeats of a sound'); ok($('.gift').hidden && !(await S.api.inbox()).shares.length, 'and it no longer waits'); await until(() => !$('.sheet'), 'closed');
// The same again through the link, into a playlist that is here.
await S.take([sessionStorage.getItem('link')]); await until(() => $$('.pick').length === 3, 'through the link'); ok(/Already on this iPhone/.test($('.songs').textContent), 'says what is here already');
const into = $('.into select'), gym = S.state.playlists.find(x => x.name === 'Gym'); into.value = gym.id; into.dispatchEvent(new Event('change')); press('Add 3 songs'); await until(() => gym.order.length === 3, 'put in'); ok(gym.times === 1 && !gym.atDrop && !gym.heavy && !gym.from, 'the options of a playlist that was here stay');
await until(() => !$('.sheet'), 'closed'); S.state.show(p.id); await z(100); p.name = 'Push day'; await S.state.savePlaylist(p); press('Options for this playlist'); await z(450); press('Share playlist'); await z(900); ok(!/Send it to|Alex/.test($$('.sheet').at(-1).textContent), 'a friend shares with a link, and sees no other friends');
press('Make a link'); await until(() => $('.sheet code'), 'a link of their own'); sessionStorage.setItem('back', $('.sheet code').textContent); await emptied(); return said.join('\n');
//- reload
await enter(); await until(() => $('.sheet'), 'the backup is offered'); press('Get everything back'); await ready(3); await z(500); location.hash = new URL(sessionStorage.getItem('back')).hash;
await until(() => $$('.pick').length === 3, 'opened by its address'); await z(450); ok(/From Sam on/.test($('.sheet').innerText) && !location.hash, 'says who it is from, and the address is clean again'); return said.join('\n');
//- snap from-402
press('Close'); await until(() => !$('.sheet'), 'closed'); await S.take([`${location.origin}/#playlist=${'a'.repeat(16)}`]); await until(() => /no longer shared/.test($('.sheet')?.textContent), 'one that has ended'); ok(!/Try again|\.\./.test($('.sheet').textContent), 'one that has ended says so'); press('Close'); await until(() => !$('.sheet'), 'closed');
document.body.append(S.handedOn(sessionStorage.getItem('link'), () => {})); await z(200); ok($('.welcome').scrollWidth <= innerWidth, 'the page in Safari fits'); access('the page in Safari'); return said.join('\n');
//- snap safari-402
//- size 375 667
area(); await z(200); ok($('.welcome').scrollWidth <= innerWidth, 'and on a small iPhone'); access('the page there'); return said.join('\n');
//- snap safari-375-low
