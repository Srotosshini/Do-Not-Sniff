/**
 * Every tuning value in the game, with the range of its debug slider.
 *
 * To change a default, edit the first number. To add a value, add a line: it
 * appears in the Tuning panel by itself, and in code as `tuning.<group>.<name>`.
 *
 * Units: the shop is 16 wide and 9 high. Time is in seconds, speed in units per
 * second, and push/pull in units per second squared, so `moth.thrust` and
 * `pull.max` can be compared directly.
 */

interface Slider {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  hint?: string;
}

const s = (value: number, min: number, max: number, step: number, label: string, hint?: string): Slider => ({
  value,
  min,
  max,
  step,
  label,
  hint,
});

export const SPEC = {
  moth: {
    thrust: s(26, 5, 60, 0.5, 'Wing power', 'Push from WASD. Pull above this cannot be flown out of.'),
    drag: s(4.2, 0.5, 12, 0.1, 'Air drag', 'Top speed is wing power divided by drag. Lower is floatier.'),
    bounce: s(0.25, 0, 0.95, 0.05, 'Wall bounce'),
  },
  flame: {
    range: s(2.6, 1, 5, 0.05, 'Glow range', 'Inside this, Bliss fills and the flame pulls.'),
    touchRadius: s(0.62, 0.2, 1.5, 0.02, 'Touch radius', 'Closer than this and the moth is singed.'),
  },
  bliss: {
    perSecond: s(6.5, 0.5, 30, 0.25, 'Best rate /s', 'Bliss per second right at the touch radius. Full is 100.'),
    falloff: s(1.6, 0.2, 5, 0.1, 'Distance falloff', 'Higher rewards getting closer.'),
  },
  pull: {
    start: s(5, 0, 40, 0.5, 'Starting pull'),
    growth: s(9, 0, 40, 0.5, 'Growth /s', 'Added for each second spent near the same flame.'),
    max: s(70, 0, 150, 1, 'Strongest pull'),
    falloff: s(1, 0.1, 4, 0.1, 'Distance falloff'),
    forgetAfter: s(0.4, 0, 3, 0.05, 'Resets after', 'Seconds out of range before the pull starts over.'),
  },
  flap: {
    speed: s(14, 2, 30, 0.5, 'Burst speed'),
    freeTime: s(0.6, 0, 2, 0.05, 'Pull off for', 'No flame pulls for this long after a flap.'),
    cooldown: s(0.4, 0, 2, 0.05, 'Cooldown'),
    buffer: s(0.15, 0, 0.5, 0.01, 'Early press', 'A press this long before the moth can flap still counts.'),
    gustRadius: s(1.5, 0.3, 5, 0.05, 'Blow-out radius'),
  },
  candle: {
    relightAfter: s(8, 1, 20, 0.5, 'Relights after'),
    relightWarning: s(1.2, 0, 4, 0.1, 'Ember warning', 'The wick glows for this long before it relights.'),
  },
  singe: {
    knockSpeed: s(19, 2, 40, 0.5, 'Knock speed'),
    stunTime: s(1.8, 0.1, 5, 0.1, 'Tumble time', 'No control while tumbling.'),
    drag: s(1, 0, 6, 0.1, 'Tumble drag'),
    bounce: s(0.7, 0, 0.95, 0.05, 'Tumble bounce'),
    grace: s(0.6, 0, 3, 0.1, 'Grace after', 'Flames cannot pull or singe for this long after a tumble.'),
  },
  shift: {
    length: s(90, 20, 240, 5, 'Until sunrise'),
    strikes: s(3, 1, 9, 1, 'Strikes allowed', 'The last one ends the shift.'),
    strikePause: s(2.6, 0, 6, 0.1, 'Freeze on the last', 'On the last strike he does not ask. Everything just stops for this long.'),
  },
  boss: {
    workMin: s(7, 1, 30, 0.5, 'Hums at least'),
    workMax: s(14, 1, 40, 0.5, 'Hums at most'),
    warning: s(1, 0, 4, 0.05, 'Goes quiet for', 'From the hum stopping to him starting to turn.'),
    turnTime: s(0.8, 0, 2, 0.05, 'Time to turn', 'He sees nothing until he is all the way round.'),
    lookTime: s(2.4, 0.2, 8, 0.1, 'Looks for'),
    mercy: s(2, 0, 4, 0.1, 'Mercy after a tumble', 'He never falls silent while the moth is tumbling, or for this long after. At 0 he does not care.'),
    falseAlarms: s(0, 0, 1, 0.05, 'False alarms', 'Share of tunes with a pause in them that means nothing. An excuse raises it.'),
  },
  till: {
    x: s(-6.3, -7, 7, 0.1, 'Till across'),
    y: s(4.4, 1.8, 7.6, 0.1, 'Till up'),
    reach: s(1.2, 0.4, 3, 0.05, 'Till size', 'Closer than this counts as at the till. No Bliss fills there.'),
  },
  customer: {
    gapMin: s(13, 1, 60, 1, 'Next bell after'),
    gapMax: s(20, 1, 60, 1, 'and at most'),
    patience: s(6, 1, 20, 0.5, 'Waits for', 'Then the boss turns around early.'),
  },
  excuse: {
    after: s(1, 0, 4, 0.1, 'He asks after', 'Everything stops for this long before the excuses appear.'),
    time: s(3, 0.5, 15, 0.25, 'Time to answer'),
    reply: s(2.4, 0.2, 8, 0.1, 'He answers for', 'Space skips it.'),
    scream: s(1.6, 0.2, 5, 0.1, 'Screams for'),
    screamReach: s(18, 0, 18, 0.5, 'Scream reach', 'Candles this close go out. 0 makes a scream free.'),
  },
  // All off until an excuse in excuses.json turns them on.
  trouble: {
    draught: s(0, 0, 40, 0.5, 'Draught', 'Push away from the window at its strongest. It comes in gusts and spares the till.'),
    gustEvery: s(5, 1, 20, 0.5, 'Gust every'),
    sneezeEvery: s(0, 0, 30, 0.5, 'Sneezes every', 'A flap nobody asked for. 0 is never.'),
    sneezeWarning: s(0.9, 0.1, 3, 0.1, 'Sneeze warning'),
  },
  comedy: {
    peelTime: s(4, 0.5, 15, 0.25, 'Moustache lasts', 'Seconds right beside a flame until it hangs by one tip.'),
    pupils: s(1.4, 1, 2, 0.02, 'Eye growth'),
    tremble: s(0.035, 0, 0.15, 0.005, 'Trembling'),
    typingSpeed: s(19, 2, 40, 1, 'Typing speed', 'Keystrokes per second, for each paw.'),
    zoom: s(3.4, 1, 6, 0.1, 'Guilty close-up'),
  },
  // Keep neighbours about 3.7 apart or more. Closer than that and the moth can
  // hover between two flames whose pulls cancel out, and never needs to flap.
  layout: {
    x1: s(-3.8, -7, 7, 0.1, 'Candle 1 across'),
    y1: s(3.3, 1.8, 7.6, 0.1, 'Candle 1 up'),
    x2: s(-1.6, -7, 7, 0.1, 'Candle 2 across'),
    y2: s(6.4, 1.8, 7.6, 0.1, 'Candle 2 up'),
    x3: s(-0.2, -7, 7, 0.1, 'Candle 3 across'),
    y3: s(2.2, 1.8, 7.6, 0.1, 'Candle 3 up'),
    x4: s(2.6, -7, 7, 0.1, 'Candle 4 across'),
    y4: s(4.7, 1.8, 7.6, 0.1, 'Candle 4 up'),
    x5: s(5.8, -7, 7, 0.1, 'Candle 5 across'),
    y5: s(6.6, 1.8, 7.6, 0.1, 'Candle 5 up'),
  },
} satisfies Record<string, Record<string, Slider>>;

export const GROUP_LABELS: Record<keyof typeof SPEC, string> = {
  moth: 'Moth',
  flame: 'Flame',
  bliss: 'Bliss',
  pull: 'Pull',
  flap: 'Flap',
  candle: 'Candles',
  singe: 'Singe',
  shift: 'Shift',
  boss: 'Boss',
  till: 'Till',
  customer: 'Customers',
  excuse: 'Excuses',
  trouble: 'Complications',
  comedy: 'Comedy',
  layout: 'Candle positions',
};

export type Tuning = { [G in keyof typeof SPEC]: { [K in keyof (typeof SPEC)[G]]: number } };

/** Fresh copy of the defaults. */
export function defaultTuning(): Tuning {
  const out: Record<string, Record<string, number>> = {};
  for (const [group, sliders] of Object.entries(SPEC)) {
    out[group] = {};
    for (const [key, slider] of Object.entries(sliders)) out[group][key] = slider.value;
  }
  return out as Tuning;
}

/** The live values. The game reads these every step; the sliders write to them. */
export const tuning: Tuning = defaultTuning();

/** Fixed facts about the space, shared by the simulation and the scenery. Not for tuning. */
export const ROOM = {
  halfWidth: 8,
  height: 9,
  /** How far the moth's centre can go. */
  minX: -7.4,
  maxX: 7.4,
  minY: 0.75,
  maxY: 8.3,
  candles: 5,
} as const;

export const BLISS_FULL = 100;
