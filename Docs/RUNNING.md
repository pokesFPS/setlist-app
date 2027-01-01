# Running Setlist

For whoever owns it. Nothing here costs money: Vercel's Hobby plan pauses instead of charging. To set up a copy first, see [Setting up your own](SETUP.md). What to tell a friend is in [Using Setlist](USING.md).

## Friends

<p>
<img src="pictures/friends.webp" width="230" alt="The list of friends in Settings">
<img src="pictures/invite.webp" width="230" alt="One friend, with the invite and the passcode">
</p>

- **Invite:** Settings → Friends → Invite a friend → Send the invite. One invite for each person, as two people with one passcode would share one list.
- They open the link in Safari, copy the passcode, add Setlist to the Home Screen and paste it there.
- **Lost passcode or new iPhone:** Friends → their name → Send the invite again. The app then offers their backup.
- **Turn off:** "May add sounds". It takes up to a minute. Their app keeps playing what it has.
- **Send a playlist:** **•••** next to its name → Share playlist → their name.
- **Remove:** deletes their backup, waiting links and the playlists they shared for good. That passcode never works again.
- **A passcode that has leaked:** remove the friend and invite them again. In their app: Settings → Forget the passcode, then paste the new one. The sounds stay, and the list is backed up again under the new passcode. If they use the Shortcut, the new passcode goes in there too.

## Limits
| What | How much | Where |
|---|---|---|
| Friends | 12 | `server/people.ts` |
| Music through the server, 30 days | 8 GB in all, friends stop at 6 GB, one friend at 1.5 GB (about 500 songs) | `server/traffic.ts` |
| Backups a day | 3 for a friend, 12 for the owner | `api/backup.ts` |
| Shared playlists, 30 days | 60 in all, 10 by one friend, 1,000 sounds in each | `server/share.ts` |
| Requests an hour | 700 sounds, 40 playlists, 900 pictures, 30 shares | `server/limit.ts` |

Vercel gives 10 GB of Fast Origin Transfer and 2,000 Blob writes a month, for the account as a whole. What is used: Settings → Friends, and exactly on vercel.com under Usage. The count in the app is a little low, as a function that ends forgets up to 40 MB.

## Secrets
Both are on Vercel (Production) and in `.env.local`, never in Git.
- `SETLIST_KEY`: the owner's passcode. Changing it locks the owner's own app until the new one is typed in. The data stays.
- `SETLIST_SECRET`: signs the passcodes of friends. **Changing it ends all of them at once.** Keep a copy of `.env.local`, as Vercel does not show it again.

## A new version
1. Change `version` in `package.json` and write it in `CHANGELOG.md`.
2. `npm run check && npm test && tools/check.sh`, and look at the pictures in `.shots/`.
3. `npx vercel@latest deploy --prod`, then `SITE=https://your-project.vercel.app node --env-file=.env.local tools/live-friend.mjs`, which tries the real site as a test friend.
4. Open apps offer it by themselves within a while, never while something plays.

**Go back:** `npx vercel@latest rollback`. Data and passcodes stay.

## When something is wrong
- **A friend says it does not work:** Settings → Copy report, and have them send it. It holds no passcode.
- **Every TikTok sound fails, SoundCloud works:** TikTok has changed something. `node tools/live.mjs` asks the real sites once.
- **"Setlist cannot check your passcode":** the Blob store does not answer, or its free month is used up. Your own passcode still works, and everything on the phones plays.
- **Close it for everybody:** Vercel → setlist → Settings → Pause Project. What is on the phones still plays.
