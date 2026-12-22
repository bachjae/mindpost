# Mindpost design mocks

Mocks only. Nothing here is wired into `linkly/app`.

## Where things stand (22 Dec 2026)

- **App:** the yellow Memo direction is chosen. Version 2 (new onboarding, home, study path, character sheet) is in `app/`.
- **Website:** four looks are in `website/`, waiting for a pick. **No look has been chosen yet.**
  - `a.html` Desk: 3D student desk, day to night on scroll, the app runs on the phone
  - `b.html` App: 3D phones on yellow
  - `c.html` Dark: glossy heart on black that turns on scroll, tap-to-answer question
  - `d.html` Collage: torn paper, cut-outs, draggable pieces

Live copies (private to the owner):
- Website looks: https://claude.ai/artifact/VuDcnBqkZnhJDm2hXP8Syc
- App: https://claude.ai/artifact/Wzkmfhm4VSpTsVvwRPhfvf

## View them

    cd HANDOFF/mocks && python3 -m http.server 8080

Then open `/website/` or `/app/`.

## Next steps

1. Pick a website look, or a mix.
2. Finish that look.
3. Build the chosen website and the app design in `linkly/app`.

## What the feedback has been

- Earlier rounds were too colorful, then too plain. The yellow Memo version was the one that worked.
- The first website (a weekday notebook) was too empty, too childish, and repeated one layout.
- Design for phones first. Do not spend paid generation credits; the 3D is made locally in Blender.

## Source

`source/` holds the Blender (`bpy`) scenes, collage cut-outs, packing and check scripts. Paths expect it at
`/tmp/mindpost-mocks`, so copy it there first, then run from `w4/`:

    Q=.9 SP=36 T=2 python web3d.py day     # also night mac top hall hero wall side heart cut room, turn 0 36
    python col.py && python pack.py        # collage pieces, then renders to webp in site/img
    node sh.cjs a 390 844 8                # screenshots and layout checks

Render output goes to `w4/out/` (create it first). Edit the pages in `website/` and copy them to `w4/site/` to run the checks.
Raw renders are not kept, only the finished webp files, so re-render before running `pack.py`. `mbuild.py` builds
the app from `mw/src/` but its raw renders are not kept either; edit `app/` directly for small changes.

The heart engraving is from Gray's Anatomy and the hummingbirds are by Ernst Haeckel, both public domain. GSAP is self-hosted in `website/`.
