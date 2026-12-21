# Pacenote Rally

A 3D rally time-trial game for Android. There are four rallies with two special stages each (Swedish snow, Finnish gravel, Spanish tarmac and Dakar-style desert sand) and four cars to drive them in. A co-driver reads the pace notes aloud, and you race a ghost of your best run.

## Install on an Android phone

1. Copy `release/PacenoteRally.apk` to the phone. You can also download it from GitHub on the phone.
2. Open it. Android will ask you to allow installs from that app (your browser or file manager). Allow it, then tap **Install**.
3. Requires Android 8.0 or newer. The game runs in landscape.

The APK is signed with a local debug key, so it is fine for sideloading. To publish on Google Play, sign it with your own release key first (see `android/app/build.gradle`).

## Rallies and stages

Pick the rally with the tabs on the menu, then one of its two stages.

| Rally | Stages | Surface | What makes it different |
| --- | --- | --- | --- |
| Sweden | Granberget, Isjön | Packed snow and ice | Snowbanks on both sides push you back onto the road, so you can lean on them through corners. Deep snow beyond them. Spruce forest, frozen lakes, red cottages and marker poles. |
| Finland | Kuusijärvi, Mäkikylä | Light sandy gravel | Fast and flowing, with lots of blind crests and the biggest jumps. Pine and birch forest, lakes and wooden houses. |
| Spain | Coll de la Vinya, Serra de les Oliveres | Asphalt | Lots of grip and lots of hairpins. Dry-stone walls along the straights, vineyards, olive groves, cypresses and farmhouses. |
| Sahara | Erg Rouge, Piste de l'Oasis | Sand piste | Long and very fast between the dunes, with big jumps. Leave the piste and the soft sand slows you down. Route markers, camels and a palm oasis. |

The stage names are made up. Each stage is generated from a seed in `web/js/track.js`, so the same stage comes out every time.

## Cars

Pick the car on the menu with the ◀ ▶ arrows, and tap a swatch to change its paint. Each car keeps its own best times, ghosts and medal targets.

| Car | Drive | Character | Paint schemes |
| --- | --- | --- | --- |
| Club Hatch | FWD | Balanced and forgiving; the original car | Arctic, Hornet, Ember, Moss |
| Morris Mini | FWD | Light, short and very nimble, but slow on the straights | Monte (red, white roof), Racing green, Snowberry |
| Peugeot 205 T16 | 4WD turbo | Group B: huge traction and pull on loose surfaces, turbo whistle | Works (white with blue, yellow and red stripes), Midnight, Graphite |
| Fulmine B | RWD | Original red mid-engined Group B wedge: fastest on tarmac, tail-happy on throttle | Rosso, Bianco, Giallo |

The models are low-poly likenesses with no badges or sponsor logos. The Mini and 205 names belong to their trademark owners, so rename those two (in `web/js/cars.js`) or get permission before publishing the game on Google Play.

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
  js/cars.js    The cars: names, paint schemes, handling numbers, engine sound
  js/physics.js Car handling model (no rendering)
  js/world.js   3D scene: each region's look, terrain, road, lakes, trees and
                buildings, car models, dust, skid marks
  js/audio.js   Synthesised engine, gravel, skid and crash sounds
  js/game.js    Game loop, controls, camera, co-driver, menus, saving
android/        Android app: a full-screen WebView that ships web/ as its assets
                and adds the phone's text-to-speech, vibration and back button
tools/sim.js    Headless test: builds every stage and drives it with a bot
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
node tools/sim.js cars                  # every car on every stage, and their medal targets
```

## Credits

- [three.js](https://threejs.org) (MIT), `web/lib/three.LICENSE`
- Barlow Condensed font (SIL Open Font License), `web/fonts/OFL.txt`
