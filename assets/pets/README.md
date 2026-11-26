# Pet character assets

## Current: sharp single-stream motion — 9 November 2026

Runtime assets are `poyraz-motion-v6.webm`, `bilge-motion-v6.webm`, `findik-motion-v6.webm`, matching `*-idle-v6.webp` posters, and the existing `*-sleep-v1.png` pillow portraits. The earlier animated WebPs remain as historical artifacts; the app no longer decodes them. Native HTML video plays a single transparent VP9 stream per visible awake pet (384×384, 60 fps). No engine, framework or runtime dependency was added. WebM alpha support is required for the animated rendition; playback errors retain the still portrait.

`python scripts/build-pet-motion.py` rebuilds all three pets; a pet name builds one. It reads the original source sheets recorded in `animation-generation.json` and `activity-generation-v5.json`. Dependencies: Pillow, NumPy, OpenCV and imageio-ffmpeg. No new AI generation was performed for v6. Source artwork and prompts remain unchanged. The script aligns poses, computes bidirectional optical flow and warps **one source pose at a time**, using the same displacement for premultiplied colour and alpha. It never dissolves two faces together. Neutral endpoints join the activities. Intermediate frames are still algorithmic and can deform near newly revealed limbs; this is not skeletal 3D animation.

The previous 600 ms image crossfade and repeated whole-WebP decode were removed. Media playback owns timing; JS only updates activity labels on `timeupdate`. Tap/Enter seeks to the jump segment and shows a heart without changing saves. Hidden, covered, reduced-motion, sleeping and detached scenes pause and release media resources. A still pillow portrait with a subtle compositor transform supplies sleeping breath and CSS Z letters.

`node scripts/test-pet-motion.cjs` verifies real decoded playback, five activity types, one visible character layer, unchanged source across activities, interaction, sleep/wake, covered/background cleanup, reduced motion and widths 390/320, for source and standalone HTML. It is part of the browser test group. QA images and reports are in `tmp/pet-sharp-qa/`.

Same local Chromium, three pets, 22 seconds and 4× CPU throttle: main-thread TaskDuration decreased from 5.465 s to 2.921 s (46.5%). rAF p95 stayed around 16.7 ms in both versions; that alone did not expose the old visual ghosting. New real video delivery: 3/1389, 9/1389 and 46/1387 dropped frames for Poyraz/Bilge/Fındık respectively, including initial playback. These are local-browser measurements, not a physical Android FPS claim. `adb devices -l` returned no connected device.

## Previous: lively in-place activities — 9 November 2026

Six new animated assets: `poyraz-curious-v5.webp`, `poyraz-jump-v5.webp`, `bilge-curious-v5.webp`, `bilge-jump-v5.webp`, `findik-curious-v5.webp`, `findik-jump-v5.webp`; matching single-frame `*-idle-v5.webp` files provide inactive fallbacks. Curious clips have 90 frames/3 seconds; jump clips have 60 frames/2 seconds, all at 30 fps. Run/fly/play retains v4; pillow sleep retains v3.

The built-in imagegen tool made six transparent 3×3 sheets using each v1 character as its identity reference. Poyraz's curious sheet received an additional background-only extraction edit to remove faint haze. Exact prompts and original output paths: [activity-generation-v5.json](activity-generation-v5.json). `python scripts/build-pet-activities.py` registers poses, preserves authored jump height, performs the existing FFmpeg video interpolation and packages the assets. An optional pet/state pair rebuilds one clip. Original sheets remain at their recorded tool output paths; final consumed assets are all in this directory. No external API/CLI image generation was used.

- Poyraz: eye blink, head/ear changes, raised front paw, run and jump.
- Bilge: eye blink, head tilt, wing reaching toward glasses, flight and hop with wing stretch.
- Fındık: eye blink, head turn, acorn sniff/nibble gesture, play and hop.

The activity sequence starts within 0.5 seconds plus local image decoding. Long idle stretches are replaced by 0.8–1.3 second pauses; actual articulated WebPs dominate the sequence. Two motion layers crossfade over 600 ms after decode, and the old decoder stops afterward. The portrait is an accessible button: tap/Enter triggers a jump and a heart without spending currency or changing energy. Sleeping portraits are disabled. Reduced motion, background/covered/off-screen scenes and detached elements cancel timers and pending work. The card stage stays fixed; pets do not roam over game controls.

`tmp/check-pet-lively-motion.cjs` passed source and standalone HTML: five activity states per pet, movement starting within two seconds, articulated movement in 38–39 of 45 sampled seconds, interaction without economy changes, decoder cleanup, sleep/wake and background/reduced-motion handling. `tmp/record-pet-lively-demo.cjs` records the real-time UI; the demo is `tmp/pet-v5-qa/pet-motion-demo.webm`. As with earlier clips, interpolation can soften fast limbs; these are generated pose animations rather than a skeletal 3D model.

## Previous natural activity rhythm — 8 November 2026

The earlier awake assets were `*-idle-v4.webp` (single still frame) and `*-awake-v4.webp` (30 fps). Poyraz and Bilge have 2-second loops (60 frames); Fındık has a 3-second loop (90 frames). Sleep retains the existing v3 assets. The legacy build script builds the three v4 awake loops and matching idle frames; it leaves the completed sleep files untouched.

The idle image matches the motion's first frame, preventing scale/registration jumps. The browser schedules calm 6–10 second pauses, a 2.8-second subtle lean, a 3.2-second stretch, and occasional 3–4 second play bursts. Idle breathing/lean/stretch are small CSS transforms of the still artwork; articulated running/flying/playing uses the WebP. Activity transitions crossfade for 800 ms. The play image is decoded before fading in and released after fading out. Wake starts in idle; sleep, reduced motion, detached/off-screen scenes and covered scenes cancel activity timers and pending decodes.

`tmp/check-pet-natural-motion.cjs` checks a 75-second virtual schedule for each pet in source and standalone HTML, including calm-time majority, all four activities, sleep cancellation, wake-to-idle and reduced motion. During the observed schedules, play occupied 8 seconds for Poyraz and Bilge and 6 seconds for Fındık. This is visual behavior only; no pet economy/save changes.

## Smooth loops and rendering fix — 8 November 2026

The earlier `*-v3.webp` set contains 30 fps motion-interpolated loops, 27 frames for Poyraz running (0.9 s), 30 for Bilge flying (1 s), 45 for Fındık playing (1.5 s), and 90 for each sleep cycle (3 s). Awake v3 loops are superseded by v4 above. These are interpolated from the nine generated poses, not newly hand-animated frames. Fast limbs can show motion softness between poses.

`scripts/build-pet-animations.py` uses FFmpeg's motion compensation, including the last-to-first transition. RGB is premultiplied before interpolation; the alpha channel is retained separately and restored before WebP encoding. The script requires Pillow and `imageio-ffmpeg`; `FFMPEG_EXE` can override the executable. It validates frame counts and distinct frames, and writes `tmp/pet-animation-qa/encoding-report.json` plus contact sheets for visual inspection. The original v2 files remain as earlier versions, but the app and standalone HTML reference v3.

Animated image drop shadows and dialog backdrop blur were removed after local browser measurements showed their rendering cost. The modal pauses covered lobby images. Periodic energy refresh updates card content while preserving the live animation elements, so it no longer restarts the loop. The same reduced-motion and visibility fallbacks remain in effect. Local browser timings do not guarantee Android device FPS.

## Animated WebP — 8 November 2026

Six `*-awake-v2.webp` / `*-sleep-v2.webp` files contain nine distinct 384×384 RGBA frames each, looping indefinitely. Poyraz runs/gallops (1.4 s), Bilge flaps her wings (1.26 s), and Fındık hops and plays with an acorn (2.06 s). All three have a separate pillow-sleep cycle (4.32 s). Total encoded size is 2,029,176 bytes.

The built-in imagegen tool generated a 3×3 pose sheet for each state using the matching v1 PNG as reference. An additional imagegen edit removed residual background from Poyraz's awake sheet. Exact prompts, original outputs and the cleanup prompt are in [animation-generation.json](animation-generation.json). Original tool outputs are retained at their recorded paths.

`python scripts/build-pet-animations.py` packs the generated sheets with Pillow/libwebp; it crops the nine cells, scales them uniformly into padded frames and aligns sleeping pillows. It does not remove backgrounds or deform the original artwork. Rebuilding requires the original sheets at the manifest paths (adjust `source` if moved) and Pillow with WebP support. QA contact sheets and frame/size reports are written under `tmp/pet-animation-qa/`.

The app only plays the visible state's WebP. Hidden scenes, background tabs and reduced-motion settings use the original still PNGs. CSS supplies Z letters, awake sparkles and a short wake transition. Both source HTML and standalone HTML were checked for actual frame changes, all three sleep/wake transitions, settings, visibility and reload behavior. Mobile layouts were checked at widths 320 and 390; this is not a new physical Android device test.

## Sleeping poses — integrated 8 November 2026

`poyraz-sleep-v1.png`, `bilge-sleep-v1.png` and `findik-sleep-v1.png` were generated on 7 November with the built-in `image_gen` tool. Each original awake PNG was supplied as its character reference. The request preserves identity and accessories while posing the pet asleep, eyes closed, on a soft pillow. All three are 1254×1254 RGBA PNGs with native transparency, copied without image edits. Exact prompts and original output paths: [sleep-generation.json](sleep-generation.json).

The game pairs awake and sleeping artwork in a fixed-size stage. Sleeping pets breathe gently with rising Z letters; waking pets briefly stretch. Reduced-motion mode keeps the correct still pose. The same sleeping artwork appears in the lobby, garden, game companion and exhaustion dialog. Energy, abilities and saves are unchanged by this visual update.

Generated on **23 October 2026** with the built-in `image_gen.imagegen` tool, using one generation call per character and `transparent_background: true`. No reference images were supplied. The original generated PNGs were copied into this directory without resizing, compositing, or other image edits.

Intended use: full-body character art for Blok 2048 pet cards and the active companion panel. Use contained scaling and layout padding to keep ears, tails, and feet visible.

| Asset | Character | Native size | Format | Transparency |
| --- | --- | --- | --- | --- |
| `poyraz-v1.png` | Poyraz, orange fox with mint scarf | 1254 × 1254 px | 32-bit RGBA PNG | Preserved native alpha; corner alpha 0 |
| `bilge-v1.png` | Bilge, lavender owl with gold spectacles | 1254 × 1254 px | 32-bit RGBA PNG | Preserved native alpha; corner alpha 0 |
| `findik-v1.png` | Fındık, russet squirrel with sage scarf and acorn | 1254 × 1254 px | 32-bit RGBA PNG | Preserved native alpha; corner alpha 0 |

The prompts requested 1024 × 1024 output; the built-in tool returned 1254 × 1254 images. All three were visually inspected for subject, accessories, complete silhouette, matching style, and absence of text, UI, or scenery.

## Exact generation prompts

### poyraz-v1.png

```text
Use case: stylized-concept. Asset type: production mascot illustration for a sophisticated cozy mobile puzzle game pet card. Make a single character on genuinely transparent background, 1024x1024 square PNG. Style: premium soft 3D / clay character render, sophisticated simple rounded sculpted shapes, velvety matte surfaces, subtle fine texture, small glossy dark eyes with warm highlights, cute yet not overly childish. Warm soft studio light, gentle self-shadow only. Composition: full body centered front three-quarter view, face in upper-middle, entire silhouette with generous safe margin, character occupies approximately 85% square. No text, logos, letters, UI, extra characters, scenery, backdrop, pedestal, ground plane, contact sheet or frame. Transparent alpha outside character. Subject: Poyraz, a friendly adventurous orange fox sitting neatly, large pointed ears, cream white muzzle and chest, fluffy broad orange tail with cream white tip curled around its right side, short rounded legs and neat paws. Wear a small muted mint scarf tied simply at neck. Relaxed subtle smile, confident curious expression. Rich warm burnt-orange fur with darker paws, muted mint fabric accent.
```

### bilge-v1.png

```text
Use case: stylized-concept. Asset type: production mascot illustration for a sophisticated cozy mobile puzzle game pet card. Make a single character on genuinely transparent background, 1024x1024 square PNG. Style: premium soft 3D / clay character render, sophisticated simple rounded sculpted shapes, velvety matte surfaces, subtle fine texture, small glossy dark eyes with warm highlights, cute yet not overly childish. Warm soft studio light, gentle self-shadow only. Composition: full body centered front three-quarter view, face in upper-middle, entire silhouette with generous safe margin, character occupies approximately 85% square. No text, logos, letters, UI, extra characters, scenery, backdrop, pedestal, ground plane, contact sheet or frame. Transparent alpha outside character. Subject: Bilge, a friendly clever periwinkle and lavender owl sitting upright, full plump rounded body, neatly tucked wings, small feet visible, small gold round spectacles resting delicately around expressive friendly round eyes. Soft lavender face disk and belly, deeper periwinkle outer feathers, small muted golden beak and feet. Calm intelligent welcoming expression. Tiny gold spectacles are clear and elegant with no exaggeration. No perch branch.
```

### findik-v1.png

```text
Use case: stylized-concept. Asset type: production mascot illustration for a sophisticated cozy mobile puzzle game pet card. Make a single character on genuinely transparent background, 1024x1024 square PNG. Style: premium soft 3D / clay character render, sophisticated simple rounded sculpted shapes, velvety matte surfaces, subtle fine texture, small glossy dark eyes with warm highlights, cute yet not overly childish. Warm soft studio light, gentle self-shadow only. Composition: full body centered front three-quarter view, face in upper-middle, entire silhouette with generous safe margin, character occupies approximately 85% square. No text, logos, letters, UI, extra characters, scenery, backdrop, pedestal, ground plane, contact sheet or frame. Transparent alpha outside character. Subject: Fındık, a friendly warm russet squirrel sitting neatly, full body with small rounded ears, cream muzzle and belly, magnificent fluffy curled tail rising along its left side, holding one small acorn delicately in front paws. A subtle sage scarf tied simply at its neck. Curious affectionate expression, warm russet chestnut fur with cinnamon highlights, sage fabric accent.
```
