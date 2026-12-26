# Warmly,

Knit a letter. A photo of the wool opens it.

You type a few words, or a whole letter. Warmly turns them into a two-colour Nordic star pattern you can knit. Whoever gets the finished piece takes a photo, and the words come back, even when some stitches went wrong.

Try it: https://warmly.amplify.app (no wool needed, **Read** has a sample photo)

![The Write page with a red and cream star pattern](docs/write.jpg)

## How it works

- **Stars as letters.** 32 star motifs of 9 by 9 stitches carry five bits each. `tools/find-motifs.mjs` searched them: symmetric, no yarn float longer than seven stitches, and any two differ in at least 28 of 81 stitches.
- **Stars that repair stars.** Eight stars in every panel belong to a Reed-Solomon code over GF(32). Two more tell a real message from chance.
- **Lice as landmarks.** The single stitches between the stars are an old Nordic habit. Here they show the photo reader where it is.
- **A few words** live entirely in the stitches. Nothing is stored, no server is needed.
- **A whole letter** is locked in the browser (PBKDF2, AES-GCM). The stitches hold the key: 70 random bits, 100 in the long panel. The database gets a sealed envelope and a place name derived from the key.
- **Rip back or knit on?** Mark a mistake in the chart and Warmly runs the real decoder to tell you whether it matters.
- **No aiming.** The page finds the knitting in the photo by itself. If it cannot, four pins do it by hand.
- The photo never leaves the device. Reading happens in a web worker.

## Who can read a letter

Anyone who can photograph the finished piece or see the chart. The operator of the database cannot. The letters table has no grants and no policies; three functions (`post_letter`, `open_letter`, `burn_letter`) are the only doors, so letters cannot be listed. Only the browser that wrote a letter holds the token that deletes it.

## What has been measured

`node tools/measure.mjs 40 2027` draws knitted panels with perspective, uneven light, rippled cloth, camera noise and badly placed corner pins:

| Pretend photo, pins set by hand | Read | Read wrongly |
|---|---|---|
| calm | 40 of 40 | 0 |
| phone | 40 of 40 | 0 |
| phone, 40 wrong stitches | 38 of 40 | 0 |
| bad: strong tilt, ripple and noise | 33 of 40 | 0 |

Without any help (`node tools/measure-find.mjs 15`), on wood, white, black, blue and red tables: 75 of 75 calm photos, 74 of 75 phone photos, 68 of 75 bad ones, none read wrongly.

These photos are drawn by the computer. On 24 December 2026 we also took three real phone photos of a panel shown on a monitor, held at an angle and with visible screen moiré. Both photos that show the whole panel were read without help and without a single repair. The third cuts off the top of the panel; the page said it could not find the piece. **No panel has been knitted and photographed for real yet.**

## Run it

Needs Node 22.12 or later, Docker, and the AWS CLI v2. No AWS account is needed for local work.

    npm ci
    aws amplifygen3 local run      # database, API and page on localhost
    npm test                       # code, reader, encryption
    node --test e2e/letterbox.test.mjs   # access rules, against the running stack
    PW=<path to playwright> CHROME=<path to chromium> node e2e/flow.mjs   # the whole page

`aws amplifygen3 deploy` publishes it to a preview address.

## Known limits

- Capital letters only, no digits. Umlauts are spelled out (Ü becomes UE).
- `npm audit` reports GHSA-q747-mqgr-4gh7 in `better-auth`, which comes with the Amplify client. It concerns signing in by phone number. Warmly has no sign-in, and it is switched off in `amplify.jsonc`.
- On the free plan, Amplify pauses a database nobody has used for seven days. A few words keep working without it.

Earlier work worth knowing: [Crypto-Knit](https://github.com/chelseanorrgard/crypto-knit) turns enciphered text into stitch patterns.
MIT licence. Built with Claude Code and the AWS Amplify skill from the AWS Agent Toolkit; [what the skill did here](docs/agent-toolkit.md).

## Film

`media/narrate.py` speaks `media/script.json` with the free Kokoro voice, `media/film.mjs` films the running page. Both write to `media/out`.
