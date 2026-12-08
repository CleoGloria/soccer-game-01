[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/CleoGloria/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/CleoGloria/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# MOONHARBOUR DERBY

**7-a-side harbour football under the floodlights — pass, press, and bury it past the lighthouse end.**

A complete soccer game for the make.fun bounty
[best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600).
3 modes, 3 venues, 3 difficulties, 4 fictional clubs with 28 named players,
40 commentary lines, and a full match that can end — half-time, full-time,
golden goal and penalties included.

## The game

You are Lantern Athletic (teal and gold), the harbour's own. Across the pier:
Rustport Rovers, Gullwing Town and Cinderwick FC. Win the **Harbour Cup** over
three ties of rising difficulty, play a **Quick Match**, or settle nerves in
**Penalty Shootout** practice. Every match is real-time 7v7 (GK + 2 DEF +
2 MID + 2 FWD per side) on a floodlit pitch with both goals, a scoreboard, a
90-minute clock (2/4/6 real minutes), and gulls overhead.

- **Complete football:** kickoffs after goals, throw-ins, corners, goal kicks,
  free kicks and yellow cards for late slide tackles, half-time side switch,
  full-time result with stats. Harbour rules: no offside. Cup ties level at
  full-time go to a golden-goal minute, then a best-of-five shootout where you
  pick your corner — and dive as keeper when they shoot.
- **Depth that works:** ground passes to the best-aligned team-mate toward your
  mouse aim, through balls into space, lofted crosses with real ball height,
  charged shots with a power meter (overcharge skies it), spin/curve, post
  bounces, sprint stamina that drains and recovers, standing tackles, risky
  slide tackles, and goalkeepers who track, dive, catch, parry and distribute.
- **Team AI:** formation shape that breathes with the ball, support runs,
  pressing in packs, second-man lane cutting, goal-side marking, AI carriers
  who dribble away from pressers, pass under pressure and shoot in range.
  Difficulty (Harbour Friendly / Derby Day / Cup Final) changes AI speed,
  reaction time, pressing and shot accuracy.
- **Broadcast HUD:** scorebug with club crests, clock and half, momentum bar,
  live shots/possession/passes, stamina bar, shot-power meter, aim reticle,
  radar minimap, and a Harbour FM commentary ticker (40 lines across 18 event
  kinds) that reacts to goals, saves, posts, fouls and set pieces. Goal
  banners name the scorer and minute; the full-time screen adds a possession
  split bar and a player of the match derived from the real match state
  (the winning scorer, otherwise the clean-sheet / busier keeper).
- **Three venues:** Moonharbour Night (floodlights, sweeping lighthouse beam,
  boats, cranes and a lit harbour skyline beyond the stands), Dawn Docks, and
  Storm Pier — where rain falls and wind genuinely pushes the ball sideways.
  Big detailed players wear a different patterned kit per club (pinstripes,
  hoops, sash, slash) with shirt numbers, hair styles, headbands, a captain's
  armband and keeper gloves; they run with a two-segment leg cycle and throw
  their arms up under falling confetti when they score.
- **Sound:** WebAudio synth only — whistle, kicks, tackles, post clang, crowd
  swell and bed, goal horn with a harbour shanty arpeggio. **M** mutes. No
  audio files, no images, no network requests; every pixel is canvas code.

## Controls

| Input | Action |
|---|---|
| WASD / Arrows | Move |
| Shift | Sprint (stamina) |
| Mouse | Aim pass / shot |
| J / Left click | Pass · tackle / press |
| K | Through ball · slide tackle |
| Hold Space / Right click | Charge shot, release to fire |
| L | Lob / cross |
| Tab / Q / click team-mate | Switch player |
| P / Esc | Pause |
| H | Help |
| M | Mute |
| R | Restart match |

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```
node serve.ts   # from the repo root, serves http://localhost:8080
```

## Files

- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored make.fun
  library.
- `game/index.html` — the page and canvas.
- `game/src/` — one job per file: `config` (4 clubs, 28 players, 3 venues,
  3 difficulties, cup ladder), `state` (match engine: rules, actions, set
  pieces, clock, stats, shootout — pure logic, no DOM), `ai` (shape, pressing,
  marking, support runs, keeper positioning), `physics` (friction, wind, spin,
  height, post bounces), `render` (harbour backdrop, pitch, players, HUD,
  menu, full-time), `commentary` (40 lines), `audio` (WebAudio synth),
  `input` (keyboard/mouse), `shots` (screenshot scenes), `main` (boot, loop,
  screen flow).
- `screenshots/` — 4 real renders of the game's own code, 1280×720 JPEG:
  `1-start.jpg` (cover: title and options over the full pitch — harbour,
  crowd banners, both goals, both teams, ball on the centre spot, scorebug
  and clock), `2-attack.jpg` (No.9 charging a shot with defenders closing and
  support arriving, reticle on the top corner, power meter, live stats),
  `3-goal.jpg` (compact GOAL banner, scorer and team-mates celebrating under
  confetti, ball in the net), `4-results.jpg` (Harbour Cup champions panel:
  trophy, player of the match, full-time stats, completed ladder).
- `shots.json` — the scenes behind the screenshots (`?shot=` + seed).
- `vendor/makefun-game.ts` — the kit's copy, unchanged.
- `LICENSE` — MIT.

## Verify it

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
