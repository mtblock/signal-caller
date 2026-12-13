// Shared types. Field coordinates are in yards:
//   x = 0 (left sideline) .. 53.33 (right sideline)
//   y = yards downfield from the line of scrimmage (negative = backfield)

export type Vec = { x: number; y: number };
export type Difficulty = 'rookie' | 'pro' | 'allpro' | 'legend';

/** Offensive skill positions. X/Z = outside WRs, H = slot, Y = TE / second slot, RB = back. */
export type Slot = 'X' | 'Z' | 'Y' | 'H' | 'RB';

export interface Formation {
  id: string;
  name: string;
  underCenter: boolean;
  spots: Record<Slot, Vec>;
  /** Made in the formation editor. */
  user?: true;
}

export type RouteName =
  | 'go' | 'fade' | 'seam' | 'slant' | 'out' | 'speedOut' | 'in' | 'dig'
  | 'curl' | 'hitch' | 'comeback' | 'post' | 'corner' | 'flat' | 'wheel'
  | 'drag' | 'under' | 'stick' | 'check' | 'deepCross' | 'whip' | 'snag' | 'sail'
  /** Hand-drawn in the playbook editor. */
  | 'custom';

/** Distance buckets a play is suited for. */
export type Fit = 'short' | 'medium' | 'long' | 'xlong';

export type ThrowType = 'bullet' | 'lob';

/** Derived from a play's routes and concept; offensive styles weight these. */
export type PlayTag = 'quick' | 'deep' | 'pa' | 'spread' | 'power' | 'outside';

export interface PassPlay {
  kind: 'pass';
  id: string;
  name: string;
  formation: string;
  fits: Fit[];
  /** How often the sideline calls it (default 1). */
  weight?: number;
  /** Deep shot: not called when the field is too short. */
  shot?: boolean;
  /** Slots without a route stay in to block. */
  routes: Partial<Record<Slot, RouteName>>;
  /** Hand-drawn routes: waypoints relative to the player's spot, in field yards (not mirrored). */
  custom?: Partial<Record<Slot, Vec[]>>;
  /** Made in the playbook editor. */
  user?: boolean;
  playAction?: boolean;
  desc: string;
}

export type RunConcept = 'insideZone' | 'outsideZone' | 'power' | 'draw' | 'sneak' | 'qbDraw';

export interface RunPlay {
  kind: 'run';
  id: string;
  name: string;
  formation: string;
  fits: Fit[];
  weight?: number;
  shot?: boolean;
  concept: RunConcept;
  desc: string;
  user?: boolean;
}

export type Play = PassPlay | RunPlay;

export type DefRole =
  | 'DE_L' | 'DT_L' | 'DT_R' | 'DE_R'
  | 'WILL' | 'MIKE'
  | 'CB_L' | 'NB' | 'SS' | 'FS' | 'CB_R';

/** Man targets, counted from the sideline in: L1 = outermost receiver on the left. */
export type ManTarget = 'L1' | 'L2' | 'L3' | 'R1' | 'R2' | 'R3' | 'RB';

export type ZoneName =
  | 'deepL3' | 'deepM3' | 'deepR3'
  | 'deepLH' | 'deepRH'
  | 'deepQ1' | 'deepQ2' | 'deepQ3' | 'deepQ4'
  | 'tampaMid' | 'deepMid'
  | 'flatL' | 'flatR' | 'cflatL' | 'cflatR' | 'curlL' | 'curlR'
  | 'hookL' | 'hookM' | 'hookR' | 'robber';

export type Assignment =
  | { kind: 'rush' }
  | { kind: 'man'; target: ManTarget }
  | { kind: 'zone'; zone: ZoneName };

export interface DefCall {
  id: string;
  name: string;
  /** Safeties deep at the snap in the true call (0, 1 or 2 high). */
  shell: 0 | 1 | 2;
  /** Defenders in the box, used by the run model. */
  box: number;
  blitz: boolean;
  press: boolean;
  /** Man defenders trail underneath (2-Man) instead of playing on top. */
  trail?: boolean;
  /** Roles not listed rush the passer. */
  assign: Partial<Record<DefRole, Assignment>>;
  /** Defenders who crowd the line before the snap whether or not they rush (a "mugged" look). */
  mug?: DefRole[];
  desc: string;
  beatIt: string;
}

export type OutcomeKind = 'complete' | 'incomplete' | 'throwaway' | 'int' | 'sack' | 'run';

/** What one throw would have produced, simulated at the moment of release with a perfect ball. */
export interface ReadOption {
  slot: Slot;
  route: RouteName | null;
  type: ThrowType;
  pCatch: number;
  pInt: number;
  /** Expected yards if caught (air yards plus expected run after the catch, capped at the goal line). */
  gain: number;
  /** Batted or picked in the throwing lane. */
  lane: boolean;
  /** Nearest defender to the catch point, in yards. */
  sep: number;
  /** Who was responsible for him: his man-coverage defender, the nearest zone defender, or nobody. */
  cover: { how: 'man' | 'zone' | 'free'; role: DefRole | null; dist: number; help: DefRole | null; under: boolean };
}

/** Every option at the moment of the throw, for grading the decision. */
export interface ReadInfo {
  target: Slot;
  type: ThrowType;
  options: ReadOption[];
}

export interface PlayOutcome {
  kind: OutcomeKind;
  yards: number;
  /** Where the interception happened, yards past the line of scrimmage. */
  intAt?: number;
  note: string;
  td?: boolean;
  /** Ball carrier went out of bounds: the clock stops. */
  oob?: boolean;
  /** Completion into a tight window. */
  airYards?: number;
  read?: ReadInfo;
  throwType?: ThrowType;
  scramble?: boolean;
}

export interface GameState {
  difficulty: Difficulty;
  quarterLen: number; // seconds
  quarter: number;
  clock: number;
  you: number;
  opp: number;
  /** Your yard line counted from your own goal line (1..99). */
  ballOn: number;
  down: number;
  toGo: number;
  recent: ('run' | 'pass')[];
  /** Ids of your recent calls, so the sideline doesn't keep sending the same play. */
  recentPlays: string[];
  over: boolean;
  /** False after incompletions, out of bounds, timeouts and changes of possession. */
  clockRunning: boolean;
  timeouts: number;
  /** Two-minute warning already given this half. */
  warned: boolean;
  stats: QbStats;
  /** A legendary defense you're facing (id from data/legends), or null for a standard opponent. */
  opponent: string | null;
  /** Receivers you've thrown to recently, newest last. */
  targets: Slot[];
  /** Your stadium or theirs: a road crowd makes noise when you have the ball. */
  venue: Venue;
  /** Kickoff time: sets the field lighting. */
  kickoff: Kickoff;
  /** Running tallies for badges. */
  feats: Feats;
}

export interface Feats {
  readStreak: number;
  bestReadStreak: number;
  /** Touchdown passes against a blitz. */
  blitzTd: number;
  /** Largest deficit in the second half. */
  maxDeficit2H: number;
  /** Took the lead in the final two minutes of the 4th quarter. */
  goAheadLate: boolean;
  /** Third- and fourth-down conversions. */
  conversions: number;
}

export type Venue = 'home' | 'away';
export type Kickoff = 'day' | 'dusk' | 'night';

export interface QbStats {
  att: number;
  cmp: number;
  yds: number;
  td: number;
  int: number;
  sacks: number;
  sackYds: number;
  rushAtt: number;
  rushYds: number;
  rushTd: number;
  bestReads: number;
  points: number;
  /** Unscaled points, used for the letter grade. */
  rawPoints: number;
  plays: number;
}

export type Tempo = 'huddle' | 'hurry';
