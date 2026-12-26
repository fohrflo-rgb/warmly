# Warmly, a letter you can knit

*Entry for the AWS Amplify your Ideas Competition. Category: Personal Expression (#personal-expression)*

A knitted gift says "I thought of you" once for every stitch. It cannot say anything else. Warmly changes that. You type a few words, or a whole letter, and get a two-colour Nordic star pattern to knit. Whoever receives the finished piece takes a photo, and the words come back.

## Why I built it

Messages are free now, and most of them are gone by the evening. A pair of mittens stays for years. I wanted something as slow as knitting that still carries exact words, and that only the person holding the wool can read.

Hiding text in knitting is not a new idea. [Crypto-Knit](https://github.com/chelseanorrgard/crypto-knit), for example, turns enciphered text into stitch patterns. What I could not find was a pattern that forgives the knitter, and that a photo can read. Hand knitting has mistakes in it. A code that breaks at the first wrong stitch is a code for machines.

![The Write page: the words "Für Anna" and a heart have become a red and cream star pattern](https://raw.githubusercontent.com/fohrflo-rgb/warmly/main/docs/write.jpg)

## What it does

**Write.** There are 32 stars, each 9 by 9 stitches, and each stands for five bits. A search program chose them: every star is symmetric, no strand on the back runs longer than seven stitches, and any two stars differ in at least 28 of their 81 stitches.

**Knit.** The page walks you through the chart row by row, or prints it on two pages. If you find a wrong stitch, you mark it. Warmly then runs the real decoder on your chart, mistake included, and tells you whether to rip back or knit on.

**Read.** You choose a photo. The page finds the knitting, flattens it, compares every star with all 32 and reads the words. All of that happens in a web worker on your device. The photo is never uploaded.

![The Read page: a crooked photo of a blue panel, and next to it the words COME HOME SOON](https://raw.githubusercontent.com/fohrflo-rgb/warmly/main/docs/read.jpg)

**Send a whole letter.** Fourteen characters are not many, so the wool can also carry a key. The browser makes 70 random bits, locks the letter with them, and sends only the locked version to the database. The stitches are the key.

## The moment it clicked

The gap between two rows of stars was a problem. In two-colour knitting, the yarn you are not using travels along the back, and across a plain gap it would have to travel forty stitches. It would snag on every finger. Norwegian knitters solved this long ago with single stitches in the other colour, scattered at regular distances. The traditional name is lice, as in *lusekofte*, the lice jacket.

Then I saw what else they are. Dots at known places are exactly what a photo reader needs to work out where each star begins. The knitter's fix and the camera's ruler are the same stitches, and the pattern looks more traditional because of them, not less.

The second surprise was a test that failed. I spilled computer-drawn coffee over the middle of a panel and expected the repair stars to step in. They had nothing to do: the half-drowned stars were still recognised. I had to spill more coffee. Eight stars in every panel are there for that case. They belong to a Reed-Solomon code, the family that also keeps scratched CDs playing, and they can bring back up to four ruined stars.

## How Amplify fits in

I built Warmly with Claude Code and the AWS Amplify skill from the AWS Agent Toolkit. The skill pushed me towards Amplify Gen 3 and a local start: `aws amplifygen3 local run` brought up Postgres, the API and the page on my own machine before I had an AWS account. Deploying was one command for a preview address. A test then walked through the whole page there in a real browser, and only after that the same command sent it to production.

This is the toolkit on my machine:

```
$ aws agent-toolkit list-installed-skills --output json
{ "skills": [ { "agent": "Claude Code", "name": "aws-amplify",
    "path": ".toolkit/.claude/skills/aws-amplify/SKILL.md" } ] }
```

What the skill changed in this project is written down in [docs/agent-toolkit.md](https://github.com/fohrflo-rgb/warmly/blob/main/docs/agent-toolkit.md).

The letters table is the part I like most. It has row level security, no policies and no grants. Three small database functions are the only doors: post, open and burn. To open a letter you must already know its exact place, and that place is derived from the key in the wool. Nobody can list the letters, count them, or read one without the piece.

## What I measured, and what I did not

I wrote a program that draws knitting as a phone would see it: tilted, rippled, badly lit and noisy, on wood, white, black, blue and red tables. Without any help, the page read 74 of 75 such phone photos. With much worse photos it read 68 of 75. It never returned a wrong word.

Those are drawn photos. I also pointed a real phone at a panel on my monitor and took three pictures. Two showed the whole panel, and the page read both without help. The third cut off the top, and the page said it could not find the piece instead of guessing. Nobody has knitted a panel and photographed it yet, and real wool will teach me something the program cannot.

## A tip for builders

Write the enemy early. The program that ruins photos showed me the weak spots of the reader one after another: the border that curls away, the white table that swallows it, the panel held sideways. Each time I fixed a cause, I could see at once whether it helped or only moved the problem.

## What I learned, and would do differently

I first judged a photo by how well the border lined up. That was wrong, because the border is the first thing to curl. Now the stars have the last word. I would also test with real cloth from the first day, and I would add digits, because people like to knit dates.

## What it costs

A few words cost nothing to keep, because they live in the stitches and never touch the database. The site is static, and reading happens on the visitor's device. A locked letter takes a few kilobytes in Postgres. Everything fits into the Amplify free tier, so the bill is $0.

## Try it

- Live: https://warmly.amplify.app
- Code (MIT): https://github.com/fohrflo-rgb/warmly
- Video: https://youtu.be/J7LhyhmWoQo

No wool at hand? Open **Read** and try the sample photo.
