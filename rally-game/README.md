# Pacenote Rally

A 3D rally game for Android. There are four rallies with four special stages each (Swedish snow, Finnish gravel, Spanish tarmac and Dakar-style desert sand) and 26 cars in ten classes, from 1960s saloons to 2020s hybrids and one secret car at the end. A co-driver reads the pace notes aloud. Drive single stages against your ghost, or full rallies against nine computer crews, and work your way up through the eras in the career.

## Install on an Android phone

1. Copy `release/PacenoteRally.apk` to the phone. You can also download it from GitHub on the phone.
2. Open it. Android will ask you to allow installs from that app (your browser or file manager). Allow it, then tap **Install**.
3. Requires Android 8.0 or newer. The game runs in landscape.

The APK is signed with a local debug key, so it is fine for sideloading. To publish on Google Play, sign it with your own release key first (see `android/app/build.gradle`).

## Modes

The tabs at the top of the menu pick the mode.

- **Single stage.** Pick a rally, then one of its stages. You race a ghost of your best run, and earn gold, silver or bronze against the stage's target time. The stage card shows where your best time ranks in your car's class.
- **Rally.** Pick a country and drive its four stages in order, against nine computer crews in cars of the same class. The lowest total time wins. After each stage you see the stage order and the overall standings. Restarting a stage, or quitting in the middle of one, costs 10 seconds. You can quit to the menu between stages; the rally is saved, even if you close the app, and *Continue* picks it up. *Retire* abandons it.
- **Custom rally.** Tap 3 to 5 stages from any of the four countries, in the order you want to drive them. It then runs like a rally.

The other crews and their names are made up. Their times come from each car's target time on each stage, with their own pace, some day-to-day form and now and then a problem (a spin or a puncture). *Settings → Rival crews* makes them slower (Easy) or faster (Hard).

## Career

You start with the Club Hatch and the 1960s cars. Every rally you finish earns XP: 300 for a win down to 50 for tenth, scaled by the number of stages, plus 25 for each stage you win. Each era opens when you have enough XP **and** a top-three rally finish in the era before:

| Era | XP | Podium needed in |
| --- | --- | --- |
| 1970s | 300 | 1960s |
| Group B | 800 | 1970s |
| Group A | 1,400 | Group B |
| 1990s | 2,100 | Group A |
| 2000s | 2,900 | 1990s |
| 2010s | 3,800 | 2000s |
| 2020s | 4,800 | 2010s |

The bar at the top of the menu shows your XP and what the next era still needs. The trophy button on it opens the achievements. Locked cars can be looked at in the garage but not driven. *Settings → Cars → All open* unlocks everything for free play; your XP still counts.

## Achievements

There are 30 achievements in four tiers, from easy to very hard. A message pops up when you earn one, and the trophy button on the career bar lists them all, with the date you earned each and your progress on the counting ones.

| Tier | Achievements |
| --- | --- |
| Bronze | Finish a stage · earn a medal · finish a stage without a penalty · finish a rally · fly 25 m in one jump · finish 50 km of stages |
| Silver | Earn a gold medal · rally podium · unlock the 1970s · reach 160 km/h · finish a five-stage custom rally · 1,000 XP |
| Gold | Win a rally · unlock Group B · gold on all four stages of one country · finish a rally in all four countries · win a rally with no restart or recovery · win a rally after being outside the top three · fly 50 m in one jump · unlock the 1990s · finish 250 km of stages · 5,000 XP |
| Platinum | Fastest on every stage of a rally · win a rally with rival crews on Hard · reach 180 km/h · unlock every era · win a rally in all four countries · gold on all 16 stages · win a rally in every class · finish a stage in every car |

Medals and results you earned before achievements existed count straight away. Distance, jumps and top speed are counted from when achievements were added.

### The Newey Special

The last car. It has the most power, grip and traction in the game, and its own class (★). It unlocks when you have won a rally in all four countries, opened every era and earned every achievement. *Settings → Cars → All open* does not unlock it.

Its body is a rally take on Adrian Newey's racing and road cars, using shapes rather than any real team's livery:

- a teardrop canopy from his hypercar work;
- a raised nose between separate front wheel pods, from his single-seaters;
- undercut sidepods;
- a shark-fin spine running to a two-element wing;
- a big strake diffuser with a rain light.

For the stages it rides high and adds a four-lamp light bar, a sump guard, mud flaps and wide arches.

The name refers to a real person, so rename the car (in `web/js/cars.js`) before publishing the game.

## Rallies and stages

| Rally | Stages | Surface | What makes it different |
| --- | --- | --- | --- |
| Sweden | Granberget, Isjön, Vargåsen, Snöbacka | Packed snow and ice | Snowbanks on both sides push you back onto the road, so you can lean on them through corners. Deep snow beyond them. Spruce forest, frozen lakes, red cottages and marker poles. |
| Finland | Kuusijärvi, Mäkikylä, Harjunmäki, Lahdenperä | Light sandy gravel | Fast and flowing, with lots of blind crests and the biggest jumps. Pine and birch forest, lakes and wooden houses. |
| Spain | Coll de la Vinya, Serra de les Oliveres, Pas de l'Àliga, Riu de Montsant | Asphalt | Lots of grip and lots of hairpins. Dry-stone walls along the straights, vineyards, olive groves, cypresses and farmhouses. |
| Sahara | Erg Rouge, Piste de l'Oasis, Hamada Noire, Oued Zerga | Sand piste | Long and very fast between the dunes, with big jumps. Leave the piste and the soft sand slows you down. Route markers, camels and a palm oasis. |

The stage names are made up. Each stage is generated from a seed in `web/js/track.js`, so the same stage comes out every time.

## Cars

Pick a class with the chips at the top of the garage, step through the cars with the ◀ ▶ arrows, and tap a swatch to change the paint. Each car keeps its own best times, ghosts and medal targets. Leaderboards and rally fields are per class, so you only race comparable cars.

| Class | Cars |
| --- | --- |
| Club | Club Hatch (FWD, the original car) |
| 1960s | Morris Mini (FWD), Saab 96 (FWD), Lotus Cortina (RWD) |
| 1970s | Ford Escort RS1800 (RWD), Lancia Stratos (RWD, mid-engined), Alpine A110 (RWD, rear-engined) |
| Group B | Peugeot 205 T16 (4WD turbo), Fulmine B (RWD, a made-up red mid-engined wedge), Audi Quattro S1 (4WD turbo) |
| Group A | Lancia Delta Integrale, Toyota Celica GT-Four, Ford Escort RS Cosworth (all 4WD turbo) |
| 1990s | Subaru Impreza WRC, Mitsubishi Lancer Evo VI, Toyota Corolla WRC |
| 2000s | Peugeot 206 WRC, Citroën Xsara WRC, Ford Focus RS WRC |
| 2010s | Citroën DS3 WRC, Volkswagen Polo R WRC, Toyota Yaris WRC |
| 2020s | Toyota GR Yaris Rally1, Hyundai i20 N Rally1, Ford Puma Rally1 |
| ★ Special | Newey Special (4WD, a one-off on Adrian Newey design cues, with everything at maximum) |

Later eras have more power, grip and traction. Rear-drive cars step out under power; the four-wheel-drive turbo cars pull hard out of corners. The models are low-poly likenesses with plain paint schemes: no badges, sponsor logos or real team liveries. Each one carries the shapes that make the real car recognisable:

- the Saab's rounded fastback;
- the Stratos's wedge and louvred rear window;
- the A110's long, low nose;
- the Celica's oval lamps;
- the 206's swept 'big eye' headlamps;
- the Focus's triangular lamps;
- the DS3's chrome shark-fin pillar;
- the 2020s cars' slim LED lamps and big hexagonal grilles;
- the Puma's black arch cladding.

Every car also has door shut lines, handles, wipers, tow hooks, a sump guard and number plates. The car names belong to their trademark owners, so rename the cars (in `web/js/cars.js`) or get permission before publishing the game on Google Play.

## How to play

| Control | Touch | Keyboard |
| --- | --- | --- |
| Steer | ◀ ▶ buttons (slide your thumb between them) or tilt (Settings) | ← → / A D |
| Gas | Gas pedal (or turn on *Auto-accelerate*) | ↑ / W |
| Brake / reverse | Brake (hold when stopped to reverse) | ↓ / S |
| Handbrake | Handbrake, for hairpins | Space |
| Recover to road (+5 s) | ↺ | R |
| Camera | 📷 (chase, far, bonnet) | C |
| Pause | ❚❚ or Android back | P / Esc |

### Handling

- **Handbrake turns.** Pull the handbrake to swing the tail out. When you get back on the gas, the car drives off the way its nose is pointing. It does not snap back to the line it was on before.
- **Suspension.** The car rides on springs. It goes light over crests and bumps, and at speed it leaves the ground. Dips press it down and give a little extra grip. Loose stages also have smaller bumps between the marked crests, and in fast sections these give short hops.

The pace notes follow the usual rally scale. Each corner gets a number from 1 (tightest) to 6 (nearly flat). There are also hairpins, square corners, *long*, *into*/*and* for linked corners, distances, crests and jumps. Medal times (gold, silver, bronze) are set against a reference driver.

## Project layout

```
web/            The game itself (plain HTML + JavaScript, three.js r159)
  index.html    Screens, HUD and styles
  js/track.js   The rallies and stages, and the stage generator: road, elevation,
                lakes, pace notes, roadside props (no rendering)
  js/cars.js    The cars and classes: names, paint schemes, handling, engine sound,
                body shape for the shared car model
  js/pars.js    Target times per car and stage (generated by tools/sim.js cars)
  js/rally.js   Rallies against computer crews, class leaderboards, career and XP
  js/achievements.js  The achievements and the Newey Special's unlock
  js/physics.js Car handling model (no rendering)
  js/world.js   3D scene: each region's look, terrain, road, lakes, trees and
                buildings, car models (bespoke ones, plus one parametric model
                for the era cars), dust, skid marks
  js/audio.js   Synthesised engine, gravel, skid and crash sounds
  js/game.js    Game loop, controls, camera, co-driver, menus, saving
android/        Android app: a full-screen WebView that ships web/ as its assets
                and adds the phone's text-to-speech, vibration and back button
tools/sim.js    Headless test: builds every stage, drives it with a bot, makes pars.js
release/        Built APK
```

## Build the APK

Requires JDK 17+ and the Android SDK (platform 35, build-tools 35).

```sh
cd android
echo "sdk.dir=/path/to/Android/sdk" > local.properties
./gradlew assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

## Play or test in a browser

Serve the `web` folder and open it:

```sh
cd web && python3 -m http.server 8000   # then open http://localhost:8000
node tools/sim.js                       # stage + handling checks, prints bot times
node tools/sim.js cars                  # every car on every stage (4 at a time); rewrites web/js/pars.js
```

## Credits

- [three.js](https://threejs.org) (MIT), `web/lib/three.LICENSE`
- Barlow Condensed font (SIL Open Font License), `web/fonts/OFL.txt`
