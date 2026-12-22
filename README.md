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

After a strike, A, W or D picks the left, middle or right excuse. Say nothing for
three seconds and the moth screams, which blows out every candle in the shop.

## Writing the lines

Every line is a draft waiting for approval. They are all in two files:

- `src/data/excuses.json`: what the moth says, what the boss says back, and the
  complication each excuse adds
- `src/data/review.json`: the boss's remarks on the performance review. `upTo` is
  the highest number a remark is used for

A line can start with a marker. `DRAFT:` means nobody has approved it yet, and the game
shows it like any other line. `TODO:` is a placeholder, and the game shows that it is
one. Take the marker out once a line is final. `npm test` checks that every line is
under twelve words and has no exclamation mark.

A complication is only a list of changed tuning values, so a new one needs no code:
`"moth.thrust": { "times": 0.7 }` or `"trouble.draught": { "set": 5.5 }`.

## Tuning

Every value lives in `src/config.ts` with its slider range. The Tuning panel is
built from that file, so a new line there becomes a new slider. Changes are kept
in the browser. "Copy my changes" gives you only what differs from the file.

## Where things are

- `src/config.ts`: all tuning values
- `src/game/`: the rules, with no rendering in them. `world.ts` runs the shift,
  `boss.ts` and `customer.ts` hold their timing, `excuses.ts` applies complications
  `review.ts` writes the
  review and `lessons.ts` decides which prompts a new player still needs
- `src/audio.ts`: every sound, all synthesised
- `src/view/`: the shop, till, candles, moth, boss and effects. `mood.ts` works out
  how the moth feels, which its acting and the sound both follow
- `src/view/*Art.ts`: everything painted by hand, part by part
- `src/ui/`: the title and prompts, Bliss, time, strikes, the excuse cards, the review and the Tuning panel

## Look

Dark and beautiful: moonlight and shadow, with the flames as the brightest thing
in the room. The moth is a rosy maple moth: pink, cream, very fluffy, and never
eerie (no bare white face, no thin limbs, no eye spots). The moustache is
obviously fake.

## Build order

- [x] 1. Moth, candles, Bliss, growing pull and flap
- [x] 2. Boss, till, bell, strikes, win and lose
- [x] 3. Comedy animations and sound
- [x] 4. Lies and paperwork
