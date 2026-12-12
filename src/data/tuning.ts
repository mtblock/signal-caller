// ─────────────────────────────────────────────────────────────────────────────
// TUNING: every number that shapes how the game plays lives here.
// Distances are yards, times are seconds, speeds are yards/second.
// Starting values are rough NFL-flavoured guesses; replace them with real
// figures (nflverse play-by-play, FTN charting) as we calibrate.
// ─────────────────────────────────────────────────────────────────────────────

export const TUNING = {
  /** Game speed multiplier. Below 1 is slow motion. */
  timeScale: { rookie: 0.8, pro: 1, allpro: 1 },

  receiverSpeed: { X: 7.6, Z: 7.6, H: 7.4, Y: 6.8, RB: 7.0 },
  /** Delay off the snap before a receiver starts his route. */
  release: { X: 0.15, Z: 0.15, H: 0.15, Y: 0.25, RB: 0.35 },

  defender: {
    speed: { DL: 5.5, LB: 6.6, CB: 7.4, NB: 7.3, S: 7.2 },
    speedMult: { rookie: 0.93, pro: 1.0, allpro: 1.04 },
    /** How long defenders take to read a route break or a throw. */
    react: { rookie: 0.42, pro: 0.32, allpro: 0.25 },
    /** Defenders within this distance of the catch point break on the ball. */
    breakOnBallRange: 14,
    pressCushion: 1.2,
    offCushion: 5.5,
    /** How far a man defender trails his receiver on a given rep: [mean, sd] yards. */
    manLag: { rookie: [1.5, 0.8], pro: [1.1, 0.7], allpro: [0.8, 0.6] } as Record<string, [number, number]>,
    /** How tightly underneath zone defenders squeeze a receiver in their area (0..1). */
    zoneSqueeze: { rookie: 0.82, pro: 0.9, allpro: 0.94 },
    /** How long linebackers bite on a play-action fake. */
    playActionFreeze: { rookie: 0.65, pro: 0.5, allpro: 0.32 },
  },

  /** Chance the pre-snap safety look is a disguise. */
  disguiseRate: { rookie: 0, pro: 0.25, allpro: 0.5 },

  /** Seconds until the rush gets home. */
  pressure: {
    base: 2.9,
    perExtraBlocker: 0.3,
    perExtraRusher: 0.35,
    unblocked: 0.8,
    playAction: 0.2,
    noise: 0.35,
    min: 1.5,
    max: 4.6,
    difficulty: { rookie: 0.5, pro: 0, allpro: -0.2 },
    /** Throws this close to the pressure time are made under duress. */
    duressWindow: 0.35,
  },

  passing: {
    ballSpeed: 22,
    /** Completion = logistic(separation) × distance and accuracy penalties. */
    catchMidSep: 0.9,
    catchSlope: 2.4,
    catchMax: 0.97,
    deepPenaltyPerYard: 0.006, // per air yard beyond 15
    /** Ball placed further than this from the receiver is uncatchable. */
    reach: 2.4,
    reachPenalty: 0.28,
    errBase: 0.25,
    errPerYard: 0.018,
    duressMult: 2.2,
    /** Interceptions only happen inside this separation. */
    intSep: 1.6,
    intPerYard: 0.06,
    deepIntMult: 1.3,
    /** Underneath defenders this close to a low ball can tip or pick it. */
    laneRadius: 0.75,
    laneIntChance: 0.25,
  },

  yac: { perSep: 1.0, mean: 1.8, breakSep: 4, breakChance: 0.1, breakMin: 12, breakMax: 45 },
  sack: { min: 5, max: 9 },

  run: {
    mean: 3.6,
    sd: 2.6,
    tfl: 0.09,
    tflMin: 1,
    tflMax: 4,
    breakaway: 0.035,
    breakMin: 12,
    breakMax: 50,
    /** Mean adjustment by defenders in the box. */
    boxMean: { 5: 2.2, 6: 1.0, 7: 0, 8: -1.3, 9: -2.2 } as Record<number, number>,
    lightBoxBreakaway: 0.015,
    blitzTfl: 0.06,
    blitzBreakaway: 0.02,
    difficulty: { rookie: 0.8, pro: 0, allpro: -0.5 },
    concepts: {
      insideZone: { mean: 0, sd: 0, tfl: 0, breakaway: 0 },
      outsideZone: { mean: 0.1, sd: 1.2, tfl: 0.03, breakaway: 0.015 },
      power: { mean: 0.3, sd: 0, tfl: 0.01, breakaway: 0 },
      draw: { mean: -0.4, sd: 0.4, tfl: 0, breakaway: 0.01 },
      sneak: { mean: 0, sd: 0, tfl: 0, breakaway: 0 },
    },
    drawVsBlitz: 2.2,
    sneakSuccess: 0.86,
    sneakVsHeavyBox: -0.08,
  },

  /** Seconds off the clock per snap. Hurry-up applies late in each half. */
  clock: { incomplete: 6, inbounds: 36, hurry: 13, punt: 8, fg: 5, turnover: 8 },

  kicking: { xp: 0.95, fgBase: 0.99, fgFreeDist: 30, fgPerYard: 0.016, fgMax: 63, puntNet: 42, puntSd: 6 },

  /** The opponent's offense isn't played, just simulated drive by drive. */
  oppOffense: {
    rates: {
      rookie: { td: 0.15, fg: 0.13, punt: 0.55, to: 0.17 },
      pro: { td: 0.26, fg: 0.17, punt: 0.45, to: 0.12 },
      allpro: { td: 0.32, fg: 0.18, punt: 0.41, to: 0.09 },
    },
    /** How much a short field boosts their scoring. */
    fieldPosTd: 1.6,
    fieldPosFg: 0.8,
    /** Drive length [mean, sd] in seconds. */
    duration: { td: [170, 55], fg: [160, 50], punt: [105, 40], to: [85, 40] } as Record<string, [number, number]>,
    /** Leading late, they milk the clock. */
    bleedLate: 1.6,
  },

  /** Defensive play-calling. Final weight = base × Π(situation multipliers ^ strength). */
  ai: {
    base: {
      cover3: 26, cover1: 20, cover1Blitz: 6, cover2: 9, tampa2: 5, quarters: 14,
      twoMan: 5, cover0: 3, fireZone: 6, runBlitz: 4, prevent: 0.3,
    } as Record<string, number>,
    /** How strongly situation shapes the call: lower = more random. */
    situationalStrength: { rookie: 0.5, pro: 1, allpro: 1 },
    situational: {
      firstDown: { runBlitz: 1.6, cover3: 1.15, quarters: 1.1, cover0: 0.6, twoMan: 0.6, prevent: 0.2 },
      secondLong: { quarters: 1.3, cover2: 1.3, fireZone: 1.3, runBlitz: 0.5 },
      secondShort: { runBlitz: 1.8, cover1: 1.3, cover0: 1.4, cover2: 0.7 },
      thirdShort: { runBlitz: 2.5, cover0: 2.2, cover1: 1.6, cover1Blitz: 1.5, cover2: 0.4, tampa2: 0.3, quarters: 0.6, prevent: 0 },
      thirdMedium: { cover1: 1.3, cover1Blitz: 1.6, fireZone: 1.5, twoMan: 1.5, runBlitz: 0.4 },
      thirdLong: { twoMan: 2.2, quarters: 1.6, cover2: 1.5, tampa2: 2, fireZone: 1.6, cover0: 1.5, runBlitz: 0.1, cover3: 0.8, prevent: 2 },
      redZone: { cover1: 1.5, cover0: 1.6, twoMan: 1.6, quarters: 0.6, tampa2: 0.5, prevent: 0 },
      goalLine: { cover0: 3, runBlitz: 3, cover1: 1.6, cover2: 0.5, tampa2: 0.2, quarters: 0.3, prevent: 0 },
      protectLead: { prevent: 25, quarters: 2.5, cover2: 2, tampa2: 2, cover0: 0.1, cover1Blitz: 0.3, runBlitz: 0.2 },
      twoMinute: { quarters: 1.6, cover2: 1.6, tampa2: 1.8, prevent: 4, runBlitz: 0.2, cover0: 0.7 },
    } as Record<string, Record<string, number>>,
    /** All-Pro reads your recent play-calling and leans against it. */
    adapt: {
      window: 6,
      passHeavyAt: 0.7,
      runHeavyAt: 0.55,
      passHeavy: { twoMan: 1.5, quarters: 1.3, fireZone: 1.4, cover1Blitz: 1.3, runBlitz: 0.4 },
      runHeavy: { runBlitz: 2.2, cover0: 1.4, cover1: 1.3, cover1Blitz: 1.3, prevent: 0.3, tampa2: 0.6, cover2: 0.6 },
    } as { window: number; passHeavyAt: number; runHeavyAt: number; passHeavy: Record<string, number>; runHeavy: Record<string, number> },
  },
};
