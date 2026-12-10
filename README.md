# When the Mountain Calls: The ASCII Roguelike

[![When the Mountain Calls: The ASCII Roguelike](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fiqirealme52-max/MountainCalls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![Reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fiqirealme52-max/MountainCalls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike, written from scratch with no
libraries and no external assets. One adventurer `@` climbs a seeded
mountain pass of nine connected regions, one keyboard turn at a time.

Every seed sets exactly one quest — recover a relic, break a curse, or
drive out a beast — and a true clue (an inscription, shrine words, or a
hunter's note) always points at the right region. Gear found in the pass
gates the danger ahead: a torch for the dark, a rope for the chasm, a warm
cloak for the blizzard, climbing picks for the ice wall, a ward charm for
the cursed ground. Ordinary encounters are the heart of the game: fast
wolves that surround and fear the torch, rock-throwers that pelt you from
range, slow brutes that hit hard — so you choose your ground, kite, flee,
or hold a choke point instead of bumping until something dies.

And the pass does not stay still: once the quest turns, the regions you
walk back through have changed — rockfall buries the old corridor, a new
shortcut opens, fresh creatures move in, the weather turns. Death ends the
run; the end screen reports the outcome, regions visited, turns, and kills.

## How to play

Open `game/index.html` in a desktop browser (no network needed). Arrow
keys, WASD, or hjkl to move; bump an enemy to attack; `.` or Space to
wait; `g` to get an item; `i` for your pack; `u` to use a potion or
rations; `r` to restart after death. `?seed=` fixes the seed;
`?shot=start|play|return|end` stages a scene for screenshots.

## Layout

- `game/index.html` — page, canvas, HUD layout
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — the nine-region pass and its return mutation
- `game/src/quest.js` — one quest per seed, and the true clue
- `game/src/entities.js` — player, enemy kinds and AI, combat
- `game/src/items.js` — gear, consumables, and danger gates
- `game/src/render.js` — ASCII canvas render: map, HUD, title, end
- `game/src/input.js` — keyboard turns
- `game/src/main.js` — bootstrap, state machine, screenshot staging
- `main.ts` — hand-in program (writes `dossier.json` via the kit library)
