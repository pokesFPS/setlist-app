# Setlist

TikTok sounds and SoundCloud songs for the gym, as an app on your iPhone's Home Screen. It keeps playing with the phone locked and without a connection.

<p>
<img src="Docs/pictures/playlist.webp" width="230" alt="A playlist with sounds, and the small player at the bottom">
<img src="Docs/pictures/player.webp" width="230" alt="The player, with the waveform and the drop marked">
<img src="Docs/pictures/start.webp" width="230" alt="Choosing exactly where a song starts">
</p>

## Start here

| You want to | Read |
|---|---|
| Put Setlist on your iPhone and use it | **[Using Setlist](Docs/USING.md)** |
| Set up a copy of your own | **[Setting up your own](Docs/SETUP.md)** |
| Invite friends, update it, or fix something | [Running Setlist](Docs/RUNNING.md) |

There is no public site to sign up for. Each copy belongs to one person, who invites up to 12 friends, each with a passcode. To use Setlist without an invite, set up your own copy.

## What it does
- Adds a TikTok sound or a SoundCloud song from its link, or a whole SoundCloud playlist at once.
- Stores the sounds on the phone, so the gym's reception does not matter.
- Starts a song where you want it: at a moment you choose, or a few seconds before the drop.
- Plays each sound once, twice, three times, or until you skip.
- Shares a playlist with a friend, with the starts and repeats you chose.
- Has one large button for the song of your heavy set.

## What it does not do
- It never keeps audio online, and has no ads, tracking or cookies.
- It does not get round TikTok's browser check, and leaves protected SoundCloud songs alone.
- It is not made by TikTok or SoundCloud. What you add is for your own training, and the music belongs to those who made it.

## For developers
- `src/` is the app, `server/` and `api/` the functions, `test/` the unit tests, `tools/checks/` the checks in WebKit.
- `npm run check` checks the types, `npm test` runs the unit tests, and `tools/check.sh [name…]` runs the app in WebKit (needs a Mac with Xcode and ffmpeg).
- Why things are as they are: [Decisions](Docs/DECISIONS.md). What changed: [Changes](CHANGELOG.md).

## License
[MIT](LICENSE), for the code of Setlist. It does not cover the music, the recorded answers of TikTok and SoundCloud in `test/recorded/`, or the packages it installs, which have licenses of their own.
