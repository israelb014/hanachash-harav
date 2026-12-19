# Graphics polish – gap list (הנחש הרעב)

Mockups: `design/` (12 Gemini mockups). Before shots: `docs/polish/before/`. After shots: `docs/polish/after/`.

## Mockup summary
1. Main menu – wooden sign logo over a lit forest island, orange play button, wooden secondary buttons.
2. Level select – four floating low-poly islands (forest, desert, snow, lava) with level medallions.
3. Forest gameplay – floating grassy island, light stone brick walls, stumps, tufts, fireflies, warm soft light, soft shadows, glowing-eyed creature in the dark.
4. Desert – dusk sky, sand island, mesas, cacti, bones, scorpion.
5. Snow – aurora sky, snowy pines, lanterns, frozen ponds, wolf, falling snow.
6. Lava – hex basalt tiles with glowing cracks, volcanoes with smoke, embers, bat.
7–11. Pause / level complete / game over / skins shop / settings – wood/gold/maroon panels, HUD pill with hunger ring.
12. Asset sheet – food, enemies, obstacles, icons (used directly from `public/assets`).

## Round 0 (before)
| Gap | Status |
|---|---|
| No tone mapping, flat Lambert light, no real shadows | fixed: ACES, PCF soft shadows from the moon light, shadow catchers on all props |
| No post-processing | fixed: bloom, GTAO (high), color grade + vignette per world |
| Code-built outer trees / cactus / rocks look primitive | fixed: CC0 Quaternius models, instanced |
| Snake body spiky (icosahedron detail 1) | fixed in round 2 (detail 2, rounder segments) |
| No quality setting | fixed: auto / low / medium / high (settings), auto-detect from GPU + fps fallback |
| Little juice on eat / death / win | fixed: extra bursts, camera kick, screen flash, smooth shake |

## Round 1
| Gap | Status |
|---|---|
| Forest grass too saturated and too bright in the spotlight | fixed (round 2): muted olive palette, spotlight 3.4 → 2.6 |
| Forest walls darker than the light stone in the mockup | improved: lighter rim stone color |
| Snow sky has no aurora | fixed: animated additive aurora band around the sky |
| “+10” pop text rendered as “10+” (RTL) | fixed: pop text forced LTR |

## Round 2
| Gap | Status |
|---|---|
| Aurora too high for the gameplay camera | fixed: lowered band; visible at the top edge |
| Screen transitions are only a fade | fixed: panels and shop cards pop in with a spring ease |

## Round 3 – remaining gaps (accepted)
- Camera is a higher chase view than the mockup's three-quarter view: the player needs to see ahead in a 19-radius arena. Changing it would change gameplay.
- Aurora is mostly outside the gameplay frame because the camera looks down; it shows in the top edge only.
- Lava world keeps its code-built volcanoes and basalt (no matching CC0 low-poly set); no volcano smoke column.
- Snow pines inside the arena are smaller than in the mockup (their footprint is limited by the collision radius).
- No snake scarf in the snow world by default (skin feature only).
