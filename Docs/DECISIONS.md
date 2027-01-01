# Decisions

Small things decided while building, and why. "The plan" is the description it was built from, which is not in this repository.

## Server
- **Loudness: kept for sounds up to 125 s, left out for longer ones.** ffmpeg fits in the function (Chromium and ffmpeg together are about 145 MB of 250). With AAC a song of 214 s took 9.2 s on Vercel, so the output is MP3 at 160 kbps from LAME's fast setting. The rule is 3 s, and longer songs are handed over as SoundCloud made them. To change it: `LONGEST` in `server/level.ts`.
- Target −9 LUFS, at most +12 dB, with a limiter at −1 dB. Within 1 dB nothing is touched, so nothing is encoded twice for no gain. The first test sound came at −2 LUFS and a SoundCloud song at −12, which is a large difference in headphones.
- **Store: Vercel Blob, private, in yul1.** Hobby has 1 GB and 2,000 writes a month, never charges, and blocks Blob for 30 days if that is used up. So the inbox is one file (opening the app costs no write), and a backup waits 20 s for more changes and is skipped when nothing changed. It asked for no card.
- Writes are conditional (`ifMatch`), so two links sent at the same moment both arrive. Blob marks the tag of a file over about 1 KB as weak (`W/`), as it comes compressed, and refuses a write with that tag. So the mark is taken off.
- **The backup of an emptied app cannot be written over by accident.** Each installation has an id. Another one gets a refusal until it has been chosen "Get everything back" or "Start new instead". The earlier one is then kept once more as `backup-before`.
- The Shortcut sends the passcode in the JSON body, not in the address, so that it is in no log. The answer is plain text, so the Shortcut needs two actions only.
- `/api/cover` also allows SoundCloud's picture host. The plan said TikTok only, but it was written before SoundCloud.
- A sound page without any of TikTok's own data counts as "TikTok is checking", not as "not available in Canada".
- The caption is offered as a name only when the video was made within 15 minutes before the sound. Otherwise it is somebody else's video.

## App
- Links whose sound is not known yet are rows like any other, with the state "waiting". That makes resuming, no signal and restoring the same thing.
- Files are read ahead: up to 10 sounds or 60 MB. The test site had all of them in memory, which 500 songs do not allow. So a locked phone rarely needs the database, **but that it may read it while locked is not proven on the iPhone.**
- 2× and 3× open the file again each time, as that is the way that passed on the iPhone. Only "until I skip" without a trim uses `audio.loop`.
- A playlist starts 3 s before the drop unless another lead is chosen (`LEAD` in `src/data.ts`). A start chosen by hand for a sound beats it.
- A popup that is swiped away counts as not undone, as one that goes by itself does.
- A dragged end is watched by `timeupdate` and a timer. **Not proven while locked.** Trims are off by default.
- A broken file is skipped at once, one that stays silent after 3 s. Two in a row stop it, and it is said when the app is opened.
- After the heavy set the playlist goes on with the sound that would have come next, not with the interrupted one.
- Back goes to the beginning first, and to the one before within the first 3 s.
- The cover on the Lock Screen is a `data:` address. Not seen on the iPhone yet.
- Waveforms have 400 values, and the trim has steps of 0.1 s instead of a zoom.
- "Look for new songs" remembers every song that was offered, so what was unticked or deleted does not come back.

## Friends
- **Passcodes, no accounts.** A friend's is 4 letters that name them and 12 signed by the server. So a guess is refused without reading the store, and there is no list of passwords that could leak.
- The owner's passcode and files kept their names, so nothing had to be moved.
- The link of the invite has the passcode behind the `#`, which browsers send to nobody: not to the server, its logs or the preview of a message.
- On an iPhone the link shows the steps first and not the app, as a Home Screen app has a storage of its own: what is added in Safari would stay in Safari.
- Somebody who is turned off cannot fetch, but keeps what is on the phone. It takes up to a minute, as each copy of the function reads the list of friends once a minute. Somebody new, or turned on again, is known at once: a signed passcode that is not in the remembered list makes it read again, up to 60 times an hour.
- If the store does not answer, friends are not let in, and the owner is.
- **The narrowest limit is music through the server:** 10 GB a month for the whole Vercel account, and a playlist of 411 songs is about 1.2 GB. It is counted over 30 days and written down every 40 MB. The hourly limits are only in memory, against faults.
- A list is backed up at most once in 10 minutes, and what is left at the next opening.
- The owner can technically read a friend's backup, and "Privacy and about" says so.

## Sharing playlists
- **A copy, not a playlist that two people edit.** It is a file of names, links and starts as they were, so nothing has to be kept in step, and nobody's playlist changes at the gym. Each phone fetches the audio itself, on the allowance of its own passcode.
- The id is behind the `#`, like the passcode of an invite, and opening it needs a passcode as well. It ends after 30 days, and its file is deleted with the next share after that.
- **Only the owner can send straight to a friend.** Friends do not know of each other, and a list of names to choose from would tell them. They send a link instead.
- What the owner sent waits as a line above the list and opens nothing by itself, as Setlist may be opened in the middle of a set. It is in the inbox of the friend, but apart from the links (`shares`), as apps before 1.2 would take it for a broken one.
- The server writes TikTok links anew from the id, and lets through only what a playlist has. A link that was copied in TikTok tells who copied it.
- An unchanged playlist keeps its link, so sending it to five friends is one file. A new share is two writes, one more for each friend it is sent to.
- "Make a link" and "Send the link" are two taps, as iOS opens its share sheet only right after one.
- What was shared goes when its sender is removed, or turns off the online backup.

## Checking
- `npm test` uses recorded answers. `tools/check.sh` runs the app in WebKit against a server with made-up sounds, with no internet. `tools/live.mjs` asks the real ones: a few links, once.
