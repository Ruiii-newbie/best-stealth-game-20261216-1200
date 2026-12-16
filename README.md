# Gallery of Thieves — a museum heist

A top-down stealth game for make.fun's best-stealth-game competition.
Steal 3 labelled exhibits — the Star Sapphire, the Golden Mask and the
Moon Painting — from a laser-and-camera museum, then reach the getaway
van before the alarm meter fills or the 180-second clock runs out.

## How it plays
- Guards patrol labelled waypoints with yellow vision cones; security
  cameras sweep blue cones from the walls. Marble pillars and glass
  display cases block line of sight — use them as cover.
- Red laser grids blink on a timer (door grids included); tripping a
  live beam spikes the alarm. Dark shadow patches slow detection to
  35%, spotlights raise it 2.2x, sneaking (Shift) halves it.
- Gadgets, shown in a labelled inventory bar: **1** Smoke Bomb (breaks
  line of sight, 2 charges), **2** Decoy Coin (draws the nearest guard
  to investigate, 2 charges), **3** Laser Cutter (disables the nearest
  grid for 8s, 1 charge).
- Objective checklist in the HUD ticks off each exhibit; the van only
  glows green once all three are in the sack. Score = loot value +
  time-left bonus + unused-gadget bonus, plus a +500 GHOST bonus for a
  run where the alarm never rose past 25%.

## Controls
WASD / arrows move · Shift sneak · E steal · 1/2/3 gadgets ·
P pause · M mute · R restart. Mouse click starts / restarts.

Static files under `game/` (no network, no assets, WebAudio bleeps
only). `main.ts` copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` via the vendored make.fun helper.
