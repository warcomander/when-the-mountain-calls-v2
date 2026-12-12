# when-the-mountain-calls-v2

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/warcomander/when-the-mountain-calls-v2/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/warcomander/when-the-mountain-calls-v2/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

## When the Mountain Calls — The ASCII Roguelike

An original desktop-browser roguelike drawn entirely in ASCII. One
adventurer, `@`, crosses a seeded mountain pass of nine connected regions,
one keyboard turn at a time. Each seed sets exactly one quest — recover a
relic, break a curse, or drive out a beast — with three clue stones of
which one tells the truth, gear that gates danger (Rope, Lantern, Warm
Cloak), and an avalanche that changes the pass behind you on the way home.
Death ends the run; the run reports its outcome.

Every ordinary encounter is a real tactical choice, telegraphed on screen:
wolves lunge and flank, snakes ambush from thorns with venom, high ground,
choke points, streams and thorns are weapons, and the pack (Torch, Ration,
Smoke Bomb, Throwing Stone) is always a spend-now-or-save decision.

## Play

Serve the folder and open `game/index.html`, or run `node serve.ts`.
Arrows/HJKL move (bump to attack), `.` waits for focus, `G` settles the
quest, `1`–`4` use the pack, `?` help, `R` new run. Same seed, same pass:
`game/index.html?seed=6`.

## Layout

- `game/` — the game as static files (index.html + ES modules, offline).
- `game/src/data.js` — regions, quests, gear, pack, enemy kinds.
- `game/src/map.js` — seeded nine-region pass generation.
- `game/src/world.js` — turn logic, telegraphed enemy intents, avalanche.
- `game/src/render.js` — zoomed ASCII canvas, panel, encounter card.
- `game/src/shots.js` — the four screenshot scenes.
- `main.ts` — hands `game/` + `screenshots/` in and writes the dossier.

Original work, written from scratch for this bounty. ASCII only — no
borrowed art, no library. MIT licensed.
