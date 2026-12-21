# Pacenote Rally

A 3D rally time-trial game for Android. You get four special stages: forest gravel, snow, desert and mountain tarmac, and four cars to drive them in. A co-driver reads the pace notes aloud, and you race a ghost of your best run.

## Install on an Android phone

1. Copy `release/PacenoteRally.apk` to the phone. You can also download it from GitHub on the phone.
2. Open it. Android will ask you to allow installs from that app (your browser or file manager). Allow it, then tap **Install**.
3. Requires Android 8.0 or newer. The game runs in landscape.

The APK is signed with a local debug key, so it is fine for sideloading. To publish on Google Play, sign it with your own release key first (see `android/app/build.gradle`).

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

The pace notes follow the usual rally scale. Each corner gets a number from 1 (tightest) to 6 (nearly flat). There are also hairpins, square corners, *long*, *into*/*and* for linked corners, distances, crests and jumps. Medal times (gold, silver, bronze) are set against a reference driver.

## Project layout

```
web/            The game itself (plain HTML + JavaScript, three.js r159)
  index.html    Screens, HUD and styles
  js/track.js   Stage generator: road, elevation, pace notes, props (no rendering)
  js/cars.js    The cars: names, paint schemes, handling numbers, engine sound
  js/physics.js Car handling model (no rendering)
  js/world.js   3D scene: terrain, road, trees, car models, dust, skid marks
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
