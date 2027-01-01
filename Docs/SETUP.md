# Setting up your own

This makes a separate copy of Setlist, with its own address, passcode and friends. If you were invited to somebody else's, you only need [Using Setlist](USING.md).

**You need**
- a free [Vercel](https://vercel.com/signup) account (the Hobby plan, which asks for no card)
- a Mac or Linux computer with Git and [Node.js](https://nodejs.org) 22 or newer

On Windows, use WSL. None of the steps has been tried there.

## 1. Get the code

```sh
git clone https://github.com/pokesFPS/setlist-app.git
cd setlist-app
npx -y npm@11 install
npm run check && npm test
```

npm 11 is named on purpose: npm 10 has crashed while installing this. All tests should pass.

## 2. Try it on your computer (optional)

This uses made-up sounds and asks neither TikTok nor SoundCloud. It needs [ffmpeg](https://ffmpeg.org) (`brew install ffmpeg` on a Mac).

```sh
npm run build
npm run serve
```

Open http://localhost:47991 and enter `test-test-test`. Stop it with Ctrl+C.

## 3. Make the project on Vercel

```sh
npx vercel@latest login
npx vercel@latest link
```

`link` asks a few questions. Choose to make a **new** project, give it a name, and keep the suggested settings.

## 4. Make the store

It holds the lists, the links that wait and the names of your friends. It never holds audio.

```sh
npx vercel@latest blob create-store setlist --access private --region yul1
```

When it asks, connect the store to your project, for **Production**. `yul1` is Montréal. If you choose another [region](https://vercel.com/docs/regions), change `regions` in `vercel.json` to the same one.

> The region also decides which sounds can be had, as TikTok and SoundCloud see the server and not your phone. The app's messages speak of Canada. To change that, search for "Canada" in `src/` and `server/`.

## 5. Make the two secrets

The first is your own passcode. The second signs the passcodes of your friends.

```sh
touch .env.local
echo "SETLIST_KEY=$(node -e "const c=require('crypto'),a='abcdefghjkmnpqrstuvwxyz23456789';console.log([0,1,2].map(()=>Array.from({length:4},()=>a[c.randomInt(a.length)]).join('')).join('-'))")" >> .env.local
echo "SETLIST_SECRET=$(openssl rand -hex 32)" >> .env.local
```

Send both to Vercel:

```sh
for name in SETLIST_KEY SETLIST_SECRET; do
  grep "^$name=" .env.local | cut -d= -f2 | tr -d '\n' | npx vercel@latest env add $name production --sensitive
done
```

Run the first block only once. A second time would add a second pair to the file.

> **Keep a copy of `.env.local` somewhere safe**, such as a password manager. Vercel does not show these values again, and Git leaves the file out. Do not run `vercel env pull .env.local`, as it replaces the file. If you lose `SETLIST_SECRET`, every friend needs a new invite.

## 6. Put it online

```sh
npx vercel@latest deploy --prod
```

Use the short address of your project, such as `https://your-project.vercel.app`. The long one with random letters belongs to this one deployment and may ask for a Vercel login.

## 7. Check it

```sh
SITE=https://your-project.vercel.app node --env-file=.env.local tools/live-friend.mjs
```

It takes about a minute. It makes a test friend, fetches one TikTok sound and one SoundCloud song, and takes the friend away again. The last line should say `DONE`.

## 8. Put it on your iPhone

1. Look up your passcode: `grep SETLIST_KEY .env.local`
2. Open your address in **Safari** and follow the steps there.
3. Go on with [Using Setlist](USING.md#2-add-sounds), and invite friends as described in [Running Setlist](RUNNING.md).

## If it does not work

| You see | Why |
|---|---|
| **The site has no passcode set** | `SETLIST_KEY` is missing on Vercel. Do step 5, then deploy again: new values only count from the next deployment. |
| **Something broke on the server** when you open Friends or invite somebody | The store is not connected to the project (step 4), or `SETLIST_SECRET` is missing (step 5). Then deploy again. |
| A friend's passcode is wrong, and yours works | `SETLIST_SECRET` is missing or was changed after the invite. |
| A page that asks for a Vercel login | You are on the long address of one deployment. Use the short one. |
| `npm install` crashes | Use `npx -y npm@11 install`. |
