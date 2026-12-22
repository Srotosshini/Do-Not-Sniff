# Do Not Sniff

A slapstick browser game about temptation. A moth in a fake moustache works at a
candle shop with a NO MOTHS sign.

Three.js, Vite, TypeScript.

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the rules. `npm run build` makes a static site in `dist`, and
`npm run build:single` makes one shareable HTML file in `dist-single`.

## Controls

WASD to fly, Space to flap.

## Tuning

Every value lives in `src/config.ts` with its slider range. The Tuning panel is
built from that file, so a new line there becomes a new slider. Changes are kept
in the browser. "Copy my changes" gives you only what differs from the file.

## Where things are

- `src/config.ts`: all tuning values
- `src/game/world.ts`: the rules, with no rendering in them
- `src/view/`: the shop, candles, moth and effects
- `src/view/mothArt.ts` and `shopArt.ts`: everything painted by hand, part by part
- `src/ui/`: the Bliss meter and Tuning panel

## Look

Dark and beautiful: moonlight and shadow, with the flames as the brightest thing
in the room. The moth is a rosy maple moth: pink, cream, very fluffy, and never
eerie (no bare white face, no thin limbs, no eye spots). The moustache is
obviously fake.

## Build order

- [x] 1. Moth, candles, Bliss, growing pull and flap
- [ ] 2. Boss, till, bell, strikes, win and lose
- [ ] 3. Comedy animations and sound
- [ ] 4. Lies and paperwork
