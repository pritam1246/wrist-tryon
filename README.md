# WristAR: Virtual Watch & Tattoo Try-On

WristAR uses your webcam to show watches and tattoos on your wrist in real time. Everything runs **locally in the browser**: there's no install step, no account, no internet connection needed once the folder is on your Mac, and no video ever leaves the machine. It was built for a MacBook Air (M-series) with Chrome or Safari.

## Try it online

**https://pritam1246.github.io/wrist-tryon/**: open it in Chrome or Safari, click *Start camera* and allow camera access. It runs entirely in your browser: video never leaves your computer.

## Run it

1. Double-click **`start.command`**. The first time, macOS may block it: right-click it, choose **Open**, then confirm.
   Or run this in Terminal: `cd wrist-tryon && python3 serve.py`, then open http://localhost:8123
   If you opened an older version before, press **Cmd+Shift+R** once to drop the browser's cached copy.
2. Click **Start camera** and allow camera access.
3. Hold your forearm up with the **back of your hand toward the camera**, then turn your wrist slowly.

**No camera, or presenting on a projector?** Click **Demo without camera**. An animated synthetic hand runs through the same pipeline.

> Camera access only works from `localhost` or HTTPS. Opening `index.html` directly as a file won't work, so always use the launcher or the server.

## Features

| | |
|---|---|
| **2 watch models** | Rose Gold Classic (leather strap) and Hero Gauntlet: 3D GLB models (`models/watches/`) whose band loop is scaled onto your measured wrist, so they wrap round it and turn with it. Real reflections come from an environment map, and the strap colour can be tinted. |
| **8 tattoos + upload** | Thorned Eye, Flame, Tiger & Sun, Ink Tiger, Samurai, Dragon, Phoenix, Scorpion: transparent PNGs in `assets/tattoos/`. You can also **upload your own** PNG, JPG or SVG. On a white-background image, dark pixels become ink automatically. |
| **Fit controls** | Size, position along the arm, rotation around the wrist, tilt, and strap snugness. |
| **Appearance** | Strap colour, metal shine, contact shadow, and automatic matching of the scene lighting. |
| **Tattoo realism** | Opacity, ink mode (original / black / custom colour), how much skin texture shows through, "healed" soft edges, and how closely the ink follows skin lighting. Placement on the back of the wrist, inner wrist or side, plus in-plane rotation and mirroring. |
| **Tracking** | Smoothing, responsiveness, wrist width and thickness, detection confidence, which hand to track, and a palm/back swap. |
| **Extras** | Landmark/axis debug overlay, mirror toggle, camera picker, PNG snapshots, FPS counter. |

**Shortcuts:** `S` snapshot · `L` landmarks · `1`–`9` pick an item in the current tab · `Tab` next tab · double-click any slider to reset it.

### Adding your own watch model

Add an entry to `WATCHES` in `js/watch.js`. Give it the model file and a short fit spec:
- which model axis runs across the wrist, along the arm, and out of the watch face;
- the centre of the band loop;
- the loop's inner half-width and half-height.

The app scales the loop onto your wrist from that.

## How it works (for the presentation)

```
webcam frame ─► MediaPipe Hand Landmarker (GPU, WASM) ─► 21 keypoints (2D px + 3D metres)
            ─► One-Euro filter (jitter removal, low lag)
            ─► wrist pose solver ─► 3D frame: arm axis, back-of-hand normal, lateral axis + scale
            ─► three.js scene (orthographic camera = video pixels)
                 ├─ video background plane
                 ├─ invisible depth-only "arm" (elliptical cylinder)  → hides far side of strap/tattoo
                 ├─ contact-shadow band
                 ├─ watch model (band loop scaled onto the ellipse, face on the back of the wrist)
                 └─ tattoo shader patch on the arm surface
```

1. **Hand tracking.** [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) finds 21 landmarks per frame. It gives both image coordinates and *world* (metric 3D) coordinates.
2. **Smoothing.** A [One-Euro filter](https://gery.casiez.net/1euro/) on every coordinate smooths heavily when the hand is still and lightly when it moves fast, so the overlay doesn't jitter or lag.
3. **Pose.**
   - The **arm axis** runs from the wrist (landmark 0) to the centre of the knuckles (5, 9, 13, 17).
   - The **palm normal** is the cross product of (index knuckle − wrist) and (pinky knuckle − wrist). Its sign depends on whether it's a left or right hand.
   - **Scale** (pixels per metre) comes from comparing bone lengths in the image with their metric world lengths. This keeps the watch the right size as the hand moves nearer or farther.
4. **Arm auto-fit.** Every other frame, four scanlines are cast across the forearm in a 320-px copy of the frame. Each one finds where skin colour stops on both sides, and the cylinder's width and centre line are fitted to those real edges. This makes the strap match *your* arm instead of an average one. Turn on *Landmarks* to see the yellow scanlines.
5. **Wrapping.** The wrist is modelled as an **elliptical cylinder** (default 5.5 cm wide, thickness ratio 0.68) that widens slightly toward the elbow. The strap is a band around that ellipse. A depth-only copy of the cylinder hides whatever is behind the arm, which is what makes things look like they wrap round the wrist and change perspective as you turn it.
6. **Tattoo blending** (fragment shader, `js/tattoo.js`):
   - It samples the **live camera pixel under each fragment**. The ink takes its brightness from the skin, so real shadows and lighting stay on the tattoo, and keeps a little of the skin's hue.
   - **High-pass skin detail** (pores, creases) and **specular highlights** are added back on top, so the ink looks like it's *under* the skin rather than a sticker.
   - Ink is desaturated slightly, never pure black, and blurred with mipmap bias for a "healed" look.
   - It **fades at grazing angles** where the arm curves away from the camera.
   - A **skin mask** samples the real forearm colour each frame and only inks pixels whose colour matches it (judged over a small neighbourhood so arm hair doesn't break it up). Designs never spill past the arm onto the background.
7. **Lighting match.** Every few frames the video is shrunk to 32×18 pixels. Its average brightness and tint drive the 3D lights and reflection strength, so the watch dims in a dark room and warms under warm light.

## Files

```
wrist-tryon/
  index.html          UI layout
  css/style.css
  js/main.js          app, render loop, UI wiring, light estimation, snapshots
  js/tracking.js      MediaPipe setup, One-Euro filter, wrist-pose solver
  js/watch.js         loads the GLB watches and fits their band onto the wrist
  js/tattoo.js        tattoo design list, skin-blend shader, occluder, contact shadow
  js/demo.js          synthetic hand for camera-free demos
  vendor/             three.js r170 and MediaPipe tasks-vision 0.10.18 (bundled for offline use)
  models/hand_landmarker.task
  models/watches/     the two watch models (textures shrunk to 1024 px WebP, meshes simplified)
  assets/tattoos/     tattoo artwork with backgrounds cut out
  start.command       double-click launcher
  serve.py            local server with no-cache headers (always serves the latest code)
```

URL shortcuts (handy for a scripted demo): `?demo&watch=1&tattoo=4&side=180&turn=180&debug`

## Tips for a good demo

- Use **even, front-facing light** and a plain background, with sleeves pushed back.
- Keep the whole hand in frame. The tracker needs to see the fingers to find the wrist.
- The watch face should sit on the back of your wrist for either hand. If it ever lands on the palm side, tick *Tracking → Swap palm / back side*.
- If the page opens but **no button works**, it was probably opened as a file (`file://`). The page now says so. Use `start.command` instead.
- If the strap is too loose or tight, adjust **Wrist width** and **Strap snugness** to fit your wrist.
