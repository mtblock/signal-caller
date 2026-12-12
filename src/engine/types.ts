// Shared types. Field coordinates are in yards:
//   x = 0 (left sideline) .. 53.33 (right sideline)
//   y = yards downfield from the line of scrimmage (negative = backfield)

export type Vec = { x: number; y: number };
export type Difficulty = 'rookie' | 'pro' | 'allpro';

/** Offensive skill positions. X/Z = outside WRs, H = slot, Y = TE / second slot, RB = back. */
export type Slot = 'X' | 'Z' | 'Y' | 'H' | 'RB';

export interface Formation {
  id: string;
  name: string;
  underCenter: boolean;
  spots: Record<Slot, Vec>;
}

export type RouteName =
  | 'go' | 'fade' | 'seam' | 'slant' | 'out' | 'speedOut' | 'in' | 'dig'
  | 'curl' | 'hitch' | 'comeback' | 'post' | 'corner' | 'flat' | 'wheel'
  | 'drag' | 'under' | 'stick' | 'check' | 'deepCross';

export interface PassPlay {
  kind: 'pass';
  id: string;
  name: string;
  formation: string;
  /** Slots without a route stay in to block. */
  routes: Partial<Record<Slot, RouteName>>;
  playAction?: boolean;
  desc: string;
}

export type RunConcept = 'insideZone' | 'outsideZone' | 'power' | 'draw' | 'sneak';

export interface RunPlay {
  kind: 'run';
  id: string;
  name: string;
  formation: string;
  concept: RunConcept;
  desc: string;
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
  desc: string;
  beatIt: string;
}

export type OutcomeKind = 'complete' | 'incomplete' | 'throwaway' | 'int' | 'sack' | 'run';

export interface PlayOutcome {
  kind: OutcomeKind;
  yards: number;
  /** Where the interception happened, yards past the line of scrimmage. */
  intAt?: number;
  note: string;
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
  over: boolean;
}
