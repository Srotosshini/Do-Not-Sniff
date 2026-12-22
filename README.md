# Do Not Sniff

A slapstick browser game about temptation. A moth in a fake moustache works at a
candle shop with a NO MOTHS sign.

Three.js, Vite, TypeScript.

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the rules and the moth's moods. `npm run build` makes a static site in `dist`, and
`npm run build:single` makes one shareable HTML file in `dist-single`.

## Controls

WASD to fly, Space to flap. Fill the Bliss meter before sunrise. When the boss
stops humming, get back to the till. Three strikes end the shift.

## Tuning

Every value lives in `src/config.ts` with its slider range. The Tuning panel is
built from that file, so a new line there becomes a new slider. Changes are kept
in the browser. "Copy my changes" gives you only what differs from the file.

## Where things are

- `src/config.ts`: all tuning values
- `src/game/`: the rules, with no rendering in them. `world.ts` runs the shift,
  `boss.ts` and `customer.ts` hold their timing
- `src/audio.ts`: every sound, all synthesised
- `src/view/`: the shop, till, candles, moth, boss and effects. `mood.ts` works out
  how the moth feels, which its acting and the sound both follow
- `src/view/*Art.ts`: everything painted by hand, part by part
- `src/ui/`: Bliss, time, strikes and the Tuning panel

## Look

Dark and beautiful: moonlight and shadow, with the flames as the brightest thing
in the room. The moth is a rosy maple moth: pink, cream, very fluffy, and never
eerie (no bare white face, no thin limbs, no eye spots). The moustache is
obviously fake.

## Build order

- [x] 1. Moth, candles, Bliss, growing pull and flap
- [x] 2. Boss, till, bell, strikes, win and lose
- [x] 3. Comedy animations and sound
- [ ] 4. Lies and paperwork
