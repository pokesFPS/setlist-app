// Milestone 4: a picture of every screen, at 375 and 440 points.
await until(() => $('.gate'), 'door');
//- snap a-door-402
await enter(); await z(200);
//- snap a-empty-402
await S.take([sound(0), sound(1), sound(2), sound(3), sound(4), sound(5), sound(6)]); await ready(7); await looked(7);
P.play(S.state.current()); await until(() => t() > 0.1, 'plays'); S.playing.show(true); await z(600); fits('no heavy set, 402'); return said.join('\n');
//- snap playing-first-402
S.playing.show(false); await z(350); const p = S.state.current(), by = n => [...S.state.sounds.values()].find(s => s.title === n);
p.heavy = by('METAMORPHOSIS').id; p.times = 2; await S.state.savePlaylist(p);
await S.state.saveSound({ ...by('Montagem Coral'), times: 0 });
P.play(p, by('METAMORPHOSIS').id); await until(() => t() > 0.1, 'plays'); P.seek(70); await z(300);
//- size 375 812
area(); await z(250);
//- snap list-375
S.playing.show(true); await z(700);
fits('375x812'); return said.join('\n');
//- snap playing-375
//- size 375 667
area(); await z(300); fits('375x667'); return said.join('\n');
//- snap playing-375-low
//- size 440 956
area(); await z(300);
fits('440x956'); return said.join('\n');
//- snap playing-440
S.playing.show(false); await z(400);
//- snap list-440
//- size 402 874
area(); P.play(S.state.current(), [...S.state.sounds.values()].find(s => /never there/.test(s.title)).id);
await until(() => t() > 0.1, 'plays'); P.seek(30); S.playing.show(true); await z(700);
fits('long name, 402'); return said.join('\n');
//- snap playing-long-402
press('Options for this sound'); await z(500);
//- snap options-402
press('Close', $('.sheet')); await z(350);
S.trimSheet([...S.state.sounds.values()].find(s => /Montagem/.test(s.title)).id, S.state.current()); await z(600);
//- snap trim-402
press('Close', $('.sheet')); await z(350); S.playing.show(false); await z(350); press('Settings'); await z(500);
//- snap settings-402
press('Add from the share sheet'); await z(500);
//- snap shortcut-402
press('Close', $$('.sheet').at(-1)); await z(350); press('Close', $('.sheet')); await z(350); press('Options for this playlist'); await z(500);
//- snap playlist-402
press('Close', $('.sheet')); await z(350); await S.state.create('Legs'); press('Choose a playlist'); await z(500);
//- snap playlists-402
press('Close', $('.sheet')); await z(350); P.pause();
await S.take([sound(901), sound(902), sound(905)]); await until(() => $$('.rows li.failed').length === 2, 'two failures'); await control({ slow: 30000 });
await S.take([sound(3000)]); await z(300); $('.app').scrollTop = 9999; await z(200);
//- snap failures-402
return 'pictures taken';
