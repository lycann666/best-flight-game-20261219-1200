# best-flight-game-20261219-1200

[![make.fun best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/lycann666/best-flight-game-20261219-1200/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/lycann666/best-flight-game-20261219-1200/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Emberline Skies: Archipelago Run** — a golden-hour flight game in one sortie.
Take off from Ember Field, thread six golden rings over patchwork farmland, a
winding river and the harbour town of Port Sable, skim the river low and fast,
climb to 2,400 ft, then bring her home to Kite Strip 09 on the coast. Every
pixel is procedural canvas art and every sound is synthesized live — no assets,
no network, no build step.

![Emberline Skies cover](screenshots/1-cover.jpg)

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Any static file server pointed at `game/` works just as well.

## How to fly

- **W / S** — throttle up / down (Shift / Ctrl also work)
- **↑ / ↓** — pitch: climb / descend (or drag the mouse to steer)
- **← / →** or **A / D** — bank; the bank is what turns the aircraft
- **G** — landing gear · **F** — flaps · **B / Space** — wheel brakes
- **P** pause · **H** pilot handbook · **M** mute · **R** restart sortie

Banking turns you, climbing bleeds speed, diving gains it, and flying too
slow stalls the wing — buffet, warning horn and a dropping nose included.
Fuel burns with throttle, hard arrivals bend the airframe, and the PAPI
lights beside Kite Strip tell you if you are high (whites) or low (reds).

## The sortie

1. **Departure** — rotate at 65 kt and climb through 400 ft.
2. **Golden Rings** — thread all six rings over river, town and coast.
3. **River Run** — low pass by Port Sable, under 320 ft at 95 kt or faster.
4. **Top of the Sky** — climb to 2,400 ft without stalling or starving.
5. **Home Again** — land on Kite Strip 09; touchdown is graded from
   *greased it* to *crashed*, with fuel and time bonuses and up to 3 stars.

The HUD carries a compass ribbon with a gold objective bug, speed and
altitude tapes, vertical speed, and a lit instrument panel: attitude ball,
airspeed, altimeter, fuel gauge, throttle quadrant and gear/flap/brake
annunciators, plus an archipelago minimap.

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/c/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · referral code 5f3j6jyb</sub>
