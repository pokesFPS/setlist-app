# Using Setlist

1. [Put it on your iPhone](#1-put-it-on-your-iphone)
2. [Add sounds](#2-add-sounds)
3. [Play](#3-play)
4. [Choose where a song starts](#4-choose-where-a-song-starts)
5. [Repeat, and the heavy set](#5-repeat-and-the-heavy-set)
6. [Playlists](#6-playlists)
7. [Share a playlist](#7-share-a-playlist)
8. [Add straight from TikTok](#8-add-straight-from-tiktok-optional)
9. [Backup, and a new iPhone](#9-backup-and-a-new-iphone)
10. [When something does not work](#10-when-something-does-not-work)

## 1. Put it on your iPhone

You need an iPhone and an invite from the person who runs Setlist. It is not in the App Store. It has not been tested on Android.

<img src="pictures/install.webp" width="230" align="right" alt="The page that opens from the invite">

1. Open the link of your invite **in Safari**. If it opens inside another app, copy it and paste it into Safari.
2. Tap **Copy** next to your passcode.
3. Tap Safari's **Share** button, then **Add to Home Screen**, then **Add**. On some iPhones, Share is behind **•••**.
4. Open **Setlist** from your Home Screen, not from Safari.
5. Tap **Paste passcode**. iOS may ask whether Setlist may paste: allow it.

You only do this once. Your passcode is yours alone: two people with one passcode would share one list.

> **Why the Home Screen?** The app there has its own storage. Sounds you add in Safari stay in Safari.

<br clear="both">

## 2. Add sounds

<img src="pictures/empty.webp" width="230" align="right" alt="Setlist before the first sound">

**One sound or song**
1. In TikTok or SoundCloud, tap **Share**, then **Copy link**. In TikTok, the link of a video and the link of a sound both work.
2. In Setlist, tap **Paste link**.

It appears in the list at once and can be played as soon as it has arrived. That usually takes a few seconds.

**A whole SoundCloud playlist**
1. Copy the link of the playlist and tap **Paste link**.
2. Untick what you do not want, choose the playlist it goes into, and add the songs.
3. Keep Setlist open until they have arrived, as iOS stops apps in the background. If you do close it, it goes on the next time you open it.

Songs that only play in SoundCloud, or are only a preview without Go+, are shown but cannot be added.

<br clear="both">

**Names.** Many TikTok sounds are called "original sound". When Setlist finds a better name, it is offered under the sound: tap it to take it. Or tap **•••**, then **Rename**.

> Do this at home on Wi-Fi. At the gym, everything plays from the phone.

## 3. Play

<img src="pictures/player.webp" width="230" align="right" alt="The player">

- Tap a sound to play it, and tap it again to open the large player.
- Drag along the waveform to move within the song. The small triangle marks the drop.
- Lock the phone and put it away. The Lock Screen and your headphones can play, pause and skip.
- The crossed arrows turn on shuffle. Nothing repeats until everything has played.

<br clear="both">

## 4. Choose where a song starts

**While you listen (the fastest).** When the part you want begins, tap **•••**, then **Always start at 0:42**. It shows the moment you are at. From now on, the song always starts there.

<img src="pictures/start.webp" width="230" align="right" alt="Choosing exactly where a song starts">

**To be exact.** Tap **•••**, then **Choose where it starts**.
- Play it, and tap **Start here** when your part begins.
- Or drag the left line. The right line sets the end.
- **+** and **−** move it by a tenth of a second. Hold them to go faster.
- **Use all of it** brings back the whole song.

The file stays whole, so you can change this at any time.

<br clear="both">

<img src="pictures/drop.webp" width="230" align="right" alt="The options of a playlist">

**For a whole playlist.** Tap **•••** next to the name of the playlist and turn on **Start before the drop**. Then choose how many seconds before: 2 to 4 for a short run-up, 8 or 15 for the build-up.

Setlist finds the drop by itself and can be wrong. Set those songs by hand: a start you chose yourself always comes first.

<br clear="both">

## 5. Repeat, and the heavy set

- **Repeat everything short:** tap **•••** next to the name of the playlist and choose once, 2×, 3× or **Until I skip**. This is for sounds under 90 seconds. Longer songs play once.
- **Repeat one sound:** tap **•••** on the sound and choose under **Play this sound**. In the large player, the button at the bottom left does the same.
- **The heavy set:** tap **•••** on your best song and turn on **For the heavy set**. A large red button then plays it at once. Afterwards the playlist goes on where it would have.

## 6. Playlists

- Tap the name of the playlist at the top to switch, or to make a new one.
- Hold a sound and drag it to move it.
- **•••** on a sound, then **Put in playlists**, adds it to more than one.
- **•••**, then **Remove from …**, takes it out. You have a few seconds to tap **Undo**. Swipe the popup away if it is in your way.
- For a playlist from SoundCloud, **•••** next to its name, then **Look for new songs**, adds what is new and removes nothing.

## 7. Share a playlist

<img src="pictures/share.webp" width="230" align="right" alt="Sharing a playlist with a friend">

Tap **•••** next to the name of the playlist, then **Share playlist**.
- **Make a link**, then **Send the link**. It works for 30 days, for anybody with a passcode of the same Setlist.
- If you run Setlist, your friends are listed there too. Tap a name, and the playlist shows up in their app.

**When you get one**
- Sent to you: it is at the top of your list. Tap it, untick what you do not want, and add the rest. **No thanks** takes it away.
- As a link: copy it, or the whole message, and tap **Paste link** in Setlist. Tapping the link itself opens Safari, as iOS does not open Home Screen apps from links.

It is a copy, with the names, starts and repeats that were chosen. What either of you changes later stays on your own phone. Your phone fetches the sounds itself, so one that has been removed since cannot be had.

<br clear="both">

## 8. Add straight from TikTok (optional)

With a Shortcut, Setlist appears in the share sheet of TikTok and SoundCloud, so you need not copy links. You make it once.

In Setlist, open Settings (the two sliders at the top right), then **Add from the share sheet**. It shows the address and the passcode to copy.

1. Open Apple's **Shortcuts** app, tap **+**, and name the shortcut **Setlist**.
2. Tap **ⓘ** and turn on **Show in Share Sheet**. At the top of the shortcut, let it receive only **URLs** and **Text**.
3. Add the action **Get Contents of URL** and paste the address into it.
4. Open that action with its arrow. Method: **POST**. Request Body: **JSON**.
5. Add a **Text** field named `key`, with your passcode as its text.
6. Add a second **Text** field named `link`, and choose **Shortcut Input** as its text.
7. Add the action **Show Notification** and choose **Contents of URL** as its text.

Now, in TikTok: **Share**, **More**, **Setlist**. It says "Added", and the sound comes in the next time you open Setlist. The first time, iOS asks whether the shortcut may connect: allow it.

## 9. Backup, and a new iPhone

Setlist backs up your list: names, links, playlists and starts, but never the audio. To stop this, go to Settings, **Privacy and about**, and turn off **Back up my list online**. That also deletes what is online, with the playlists you shared.

- **New iPhone, or iOS has cleared the app:** install Setlist as in step 1, with the same passcode. It offers your list and fetches the sounds again.
- **By hand:** Settings, **Get everything back**.

## 10. When something does not work

| You see | What to do |
|---|---|
| **Not available in Canada, or removed** | The sound cannot be fetched from where the server is. Look for another upload of it. |
| **TikTok is checking browsers at the moment** | Setlist does not get round that. The link is kept: tap **Try again** later. |
| **low quality** | TikTok only gave the sound of the video. Tap **•••**, then **Try again for full quality**. |
| **This month's allowance is used up** | The free server has a monthly limit. What is waiting comes in by itself later, and what you have still plays. |
| **Adding has been turned off** | Ask the person who invited you. What you have still plays. |
| **That is not a passcode** | Copy it again from your invite. The whole message may be pasted. |
| **That playlist is no longer shared** | Its 30 days are over, or it was taken back. Ask for a new link. |
| **Your sounds are missing** | Check that you opened Setlist from the Home Screen and not in Safari. Otherwise: Settings, **Get everything back**. |
| **There is a new version** | Tap **Update**. It is only offered while nothing plays. |

Still stuck? Go to Settings, tap **Copy report**, and send it to the person who invited you. It lists what happened lately, with the links that failed, but not your passcode.
