// ─────────────────────────────────────────────────────────────────────────────
// TUNING: every number that shapes how the game plays lives here.
// Distances are yards, times are seconds, speeds are yards/second.
// Starting values are rough NFL-flavoured guesses; replace them with real
// figures (nflverse play-by-play, FTN charting) as we calibrate.
// ─────────────────────────────────────────────────────────────────────────────

export const TUNING = {
  /** Game speed multiplier. Below 1 is slow motion. */
  timeScale: { rookie: 0.8, pro: 1, allpro: 1, legend: 1.08 },

  receiverSpeed: { X: 7.6, Z: 7.6, H: 7.4, Y: 6.8, RB: 7.0 },
  /** Delay off the snap before a receiver starts his route. */
  release: { X: 0.15, Z: 0.15, H: 0.15, Y: 0.25, RB: 0.35 },

  defender: {
    speed: { DL: 5.5, LB: 6.6, CB: 7.4, NB: 7.3, S: 7.2 },
    speedMult: { rookie: 0.93, pro: 1.0, allpro: 1.04, legend: 1.09 },
    /** How long defenders take to read a route break or a throw. */
    react: { rookie: 0.42, pro: 0.32, allpro: 0.25, legend: 0.17 },
    /** Defenders within this distance of the catch point break on the ball. */
    breakOnBallRange: 14,
    /** Speed while tracking the ball in the air (fraction of top speed). */
    ballBreakSpeed: 0.85,
    pressCushion: 1.2,
    offCushion: 5.5,
    /** How far a man defender trails his receiver on a given rep: [mean, sd] yards. */
    manLag: { rookie: [1.5, 0.8], pro: [1.25, 0.7], allpro: [0.8, 0.6], legend: [0.45, 0.45] } as Record<string, [number, number]>,
    /** How tightly underneath zone defenders squeeze a receiver in their area (0..1). */
    zoneSqueeze: { rookie: 0.82, pro: 0.9, allpro: 0.94, legend: 0.98 },
    /** How long linebackers bite on a play-action fake. */
    playActionFreeze: { rookie: 0.65, pro: 0.5, allpro: 0.32, legend: 0.15 },
  },

  /** Chance the pre-snap safety look is a disguise. */
  disguiseRate: { rookie: 0, pro: 0.25, allpro: 0.5, legend: 0.7 },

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
    difficulty: { rookie: 0.5, pro: 0.12, allpro: -0.2, legend: -0.5 },
    /** Throws this close to the pressure time are made under duress. */
    duressWindow: 0.35,
  },

  /** Your sideline's two options per down: chance that one of them is a run. */
  playcall: {
    runChance: { first: 0.85, secondShort: 0.8, secondLong: 0.5, thirdShort: 0.9, thirdMedium: 0.3, thirdLong: 0.1, hurryUp: 0.1 },
    /** Weight multiplier for plays you called in the last 3 / last 6 snaps. */
    recentPenalty: [0.15, 0.5],
    /** Deep shots aren't offered inside this many yards from the goal line. */
    shotMinField: 20,
  },

  /** Hurry-up: the defense can't substitute or disguise as much, but you can't audible. */
  hurryUp: { disguiseMult: 0.4, situationalMult: 0.5 },

  /** Read grading: each throw option is valued in "yards" for the down and distance. */
  read: {
    tdBonus: 7,
    firstDownBonus: 3,
    /** Moving the chains on 3rd/4th down. */
    conversionBonus: 10,
    /** Value multiplier for a catch short of the sticks on 3rd / 4th down. */
    shortOfSticks: { 3: 0.5, 4: 0.15 } as Record<number, number>,
    intCost: 35,
    /** Within this many yards of the best option counts as the best read. */
    bestMargin: 1.5,
    /** Missed the open man: another receiver was worth this much more, with at least this catch chance. */
    missMargin: 4,
    missMinCatch: 0.55,
    /** "Missed the open man" only if that throw was about as catchable as yours (within this much). */
    missCatchSlack: 0.1,
    /** Probe throws per option, each with normal throwing error. */
    samples: 4,
  },

  /** QB score: points per event. */
  qbScore: {
    completion: 5,
    perPassYard: 0.5,
    perRunYard: 0.3,
    perScrambleYard: 0.6,
    passTd: 25,
    runTd: 10,
    thirdDownConversion: 10,
    interception: -30,
    sack: -8,
    bestRead: 8,
    missedOpenMan: -6,
    goodCheck: 6,
    /** Points are scaled by difficulty so harder games are worth more. */
    difficultyMult: { rookie: 0.7, pro: 1, allpro: 1.3, legend: 1.7 },
    /** Letter grade thresholds in (unscaled) points per snap. */
    grades: [[15, 'A+'], [13, 'A'], [11.5, 'A-'], [10.5, 'B+'], [9.5, 'B'], [8.5, 'B-'], [7.5, 'C+'], [6.5, 'C'], [5, 'D'], [-999, 'F']] as [number, string][],
  },

  /** Throw types. Bullet: fast and flat, can be batted by underneath defenders.
   *  Lob: slow and high, clears the underneath, beats trailing man coverage,
   *  but gives over-the-top defenders time to close. */
  throws: {
    bullet: { speed: 26, release: 0.1, arcPerYard: 0, peak: 0.4, peakPerYard: 0.04, errMult: 1, deepErrMult: 1.9, deepFrom: 20, laneLowUntil: 22, deepCatchMult: 0.85 },
    lob: { speed: 20, release: 0.2, arcPerYard: 0.008, peak: 2.5, peakPerYard: 0.25, errMult: 0.9, deepErrMult: 1.0, deepFrom: 20, underneathMult: 1.35 },
  },

  passing: {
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
    intSep: { rookie: 1.6, pro: 1.8, allpro: 2.0, legend: 2.2 },
    intPerYard: { rookie: 0.05, pro: 0.065, allpro: 0.085, legend: 0.1 },
    deepIntMult: 1.3,
    /** Underneath defenders this close to a low ball can tip or pick it. */
    laneRadius: { rookie: 0.8, pro: 0.9, allpro: 1.0, legend: 1.1 },
    laneIntChance: { rookie: 0.2, pro: 0.28, allpro: 0.35, legend: 0.42 },
    /** Overthrown balls a defender can reach before the receiver. */
    overthrowIntRange: 2.2,
    overthrowIntChance: { rookie: 0.25, pro: 0.35, allpro: 0.45, legend: 0.55 },
  },

  yac: { perSep: 1.0, mean: 1.8, breakSep: 4, breakChance: 0.1, breakMin: 12, breakMax: 45 },
  sack: { min: 5, max: 9 },

  /** QB scrambles. Man coverage leaves more room (defenders have their backs turned). */
  scramble: {
    meanVsMan: 6.5, meanVsZone: 3.5, sd: 3.5, breakaway: 0.05, breakMin: 12, breakMax: 35,
    speed: 6.5,
    /** Trying to escape this close to the pressure time usually ends in a sack. */
    tooLate: 0.25, escapeChance: 0.35,
  },

  /** Pre-snap motion: how far zone defenders bump with the motion man. */
  motion: { duration: 1.2, zoneBump: 1.5, /** Dummy motion takes this much longer: there and back. */ dummyMult: 1.7 },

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
    difficulty: { rookie: 0.8, pro: 0, allpro: -0.5, legend: -1.2 },
    concepts: {
      insideZone: { mean: 0, sd: 0, tfl: 0, breakaway: 0 },
      outsideZone: { mean: 0.1, sd: 1.2, tfl: 0.03, breakaway: 0.015 },
      power: { mean: 0.3, sd: 0, tfl: 0.01, breakaway: 0 },
      draw: { mean: -0.4, sd: 0.4, tfl: 0, breakaway: 0.01 },
      sneak: { mean: 0, sd: 0, tfl: 0, breakaway: 0 },
      qbDraw: { mean: 0.6, sd: 1.0, tfl: 0, breakaway: 0.02 },
    },
    drawVsBlitz: 2.2,
    sneakSuccess: 0.86,
    sneakVsHeavyBox: -0.08,
  },

  /** Seconds off the clock per snap. Hurry-up applies late in each half. */
  /** Seconds. A snap takes `play`; while the clock runs, the time before the next snap depends on tempo. */
  clock: { play: 6, deepPlay: 7, incomplete: 5, huddle: 32, hurry: 13, spike: 4, kneel: 40, punt: 8, fg: 5, turnover: 8, timeoutsPerHalf: 3 },

  kicking: { xp: 0.95, fgBase: 0.99, fgFreeDist: 30, fgPerYard: 0.016, fgMax: 63, puntNet: 42, puntSd: 6 },

  /** The opponent's offense isn't played, just simulated drive by drive. */
  oppOffense: {
    rates: {
      rookie: { td: 0.15, fg: 0.13, punt: 0.55, to: 0.17 },
      pro: { td: 0.22, fg: 0.16, punt: 0.48, to: 0.14 },
      allpro: { td: 0.32, fg: 0.18, punt: 0.41, to: 0.09 },
      legend: { td: 0.4, fg: 0.19, punt: 0.35, to: 0.06 },
    },
    /** How much a short field boosts their scoring. */
    fieldPosTd: 1.6,
    fieldPosFg: 0.8,
    /** Drive length [mean, sd] in seconds. */
    duration: { td: [170, 55], fg: [160, 50], punt: [105, 40], to: [85, 40] } as Record<string, [number, number]>,
    /** Leading late, they milk the clock. */
    bleedLate: 1.6,
  },

  /** Legend mode: the sim runs at this base difficulty and the legendary defense's ratings do the rest. */
  legendBase: 'pro' as const,
  /** Every game: 5-minute quarters. */
  quarterMinutes: 5,

  /** Home and away. Crowd noise on the road scales with the moment (0..1). */
  venue: {
    noise: { base: 0.35, thirdDown: 0.3, redZone: 0.15, closeLate: 0.3 },
    /** On the road, the line is a beat late off a silent count: the rush gets home this much sooner at full noise. */
    noisePressure: 0.22,
    /** At home your line hears every call. */
    homePressure: 0.06,
    /** False start chance per snap at full noise; more when you change the play at the line or hurry. */
    falseStart: 0.035,
    audibleFalseStart: 0.1,
    hurryFalseStart: 0.03,
    falseStartYards: 5,
    /** Their offense with their crowd behind them (you away) or facing yours (you at home). */
    oppAtHome: { td: 1.07, to: 0.93 },
    oppOnRoad: { td: 0.93, to: 1.08 },
  },

  /** Defensive play-calling. Final weight = base × Π(situation multipliers ^ strength). */
  ai: {
    base: {
      cover3: 26, cover1: 20, cover1Blitz: 6, cover2: 9, tampa2: 5, quarters: 14,
      twoMan: 5, cover0: 3, fireZone: 6, runBlitz: 4, prevent: 0.3,
      // Signature calls of the legendary defenses: never used by a standard opponent.
      bear46: 0, bear46Max: 0, zeroOverload: 0, simPressure: 0,
    } as Record<string, number>,
    /** How strongly situation shapes the call: lower = more random. */
    situationalStrength: { rookie: 0.5, pro: 1, allpro: 1, legend: 1.3 },
    situational: {
      firstDown: { runBlitz: 1.6, cover3: 1.15, quarters: 1.1, cover0: 0.6, twoMan: 0.6, prevent: 0.2, bear46: 1.3 },
      secondLong: { quarters: 1.3, cover2: 1.3, fireZone: 1.3, runBlitz: 0.5 },
      secondShort: { runBlitz: 1.8, cover1: 1.3, cover0: 1.4, cover2: 0.7 },
      thirdShort: { runBlitz: 2.5, cover0: 2.2, cover1: 1.6, cover1Blitz: 1.5, cover2: 0.4, tampa2: 0.3, quarters: 0.6, prevent: 0, bear46Max: 2, zeroOverload: 2, simPressure: 0.6 },
      thirdMedium: { cover1: 1.3, cover1Blitz: 1.6, fireZone: 1.5, twoMan: 1.5, runBlitz: 0.4, zeroOverload: 1.5, simPressure: 1.5, bear46Max: 1.4 },
      thirdLong: { twoMan: 2.2, quarters: 1.6, cover2: 1.5, tampa2: 2, fireZone: 1.6, cover0: 1.5, runBlitz: 0.1, cover3: 0.8, prevent: 2, simPressure: 2, zeroOverload: 1.2, bear46: 0.8 },
      redZone: { cover1: 1.5, cover0: 1.6, twoMan: 1.6, quarters: 0.6, tampa2: 0.5, prevent: 0 },
      goalLine: { cover0: 3, runBlitz: 3, cover1: 1.6, cover2: 0.5, tampa2: 0.2, quarters: 0.3, prevent: 0, bear46Max: 2.5, zeroOverload: 2.5 },
      protectLead: { prevent: 25, quarters: 2.5, cover2: 2, tampa2: 2, cover0: 0.1, cover1Blitz: 0.3, runBlitz: 0.2, bear46Max: 0.2, zeroOverload: 0.2, simPressure: 0.5 },
      twoMinute: { quarters: 1.6, cover2: 1.6, tampa2: 1.8, prevent: 4, runBlitz: 0.2, cover0: 0.7, zeroOverload: 0.7, bear46Max: 0.7 },
    } as Record<string, Record<string, number>>,
    /** All-Pro reads your recent play-calling and leans against it. */
    adapt: {
      window: 6,
      passHeavyAt: 0.7,
      runHeavyAt: 0.55,
      passHeavy: { twoMan: 1.5, quarters: 1.3, fireZone: 1.4, cover1Blitz: 1.3, runBlitz: 0.4, simPressure: 1.3 },
      runHeavy: { runBlitz: 2.2, cover0: 1.4, cover1: 1.3, cover1Blitz: 1.3, prevent: 0.3, tampa2: 0.6, cover2: 0.6, bear46: 1.5 },
    } as { window: number; passHeavyAt: number; runHeavyAt: number; passHeavy: Record<string, number>; runHeavy: Record<string, number> },
  },
};
