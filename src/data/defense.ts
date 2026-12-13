import type { DefCall, ZoneName } from '../engine/types';
import { LEGEND_CALLS } from './legends';

// Zone landmarks: x across the field, y depth from the line of scrimmage, r = area of responsibility.
export const ZONES: Record<ZoneName, { x: number; y: number; r: number; deep: boolean }> = {
  deepL3: { x: 9, y: 16, r: 11, deep: true },
  deepM3: { x: 26.67, y: 17, r: 11, deep: true },
  deepR3: { x: 44.3, y: 16, r: 11, deep: true },
  deepLH: { x: 14, y: 17, r: 14, deep: true },
  deepRH: { x: 39.3, y: 17, r: 14, deep: true },
  deepQ1: { x: 8, y: 15, r: 8, deep: true },
  deepQ2: { x: 20.5, y: 16, r: 8, deep: true },
  deepQ3: { x: 32.8, y: 16, r: 8, deep: true },
  deepQ4: { x: 45.3, y: 15, r: 8, deep: true },
  tampaMid: { x: 26.67, y: 18, r: 8, deep: true },
  deepMid: { x: 26.67, y: 18, r: 20, deep: true },
  flatL: { x: 7, y: 5, r: 8.5, deep: false },
  flatR: { x: 46.3, y: 5, r: 8.5, deep: false },
  cflatL: { x: 11, y: 7, r: 10, deep: false },
  cflatR: { x: 42.3, y: 7, r: 10, deep: false },
  curlL: { x: 14, y: 10, r: 8.5, deep: false },
  curlR: { x: 39.3, y: 10, r: 8.5, deep: false },
  hookL: { x: 20, y: 9, r: 8.5, deep: false },
  hookM: { x: 26.67, y: 9, r: 8.5, deep: false },
  hookR: { x: 33.3, y: 9, r: 8.5, deep: false },
  robber: { x: 26.67, y: 11, r: 8, deep: false },
};

export const DEF_CALLS: DefCall[] = [
  {
    id: 'cover3', name: 'Cover 3', shell: 1, box: 7, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'deepL3' }, FS: { kind: 'zone', zone: 'deepM3' }, CB_R: { kind: 'zone', zone: 'deepR3' },
      NB: { kind: 'zone', zone: 'cflatL' }, WILL: { kind: 'zone', zone: 'hookL' }, MIKE: { kind: 'zone', zone: 'hookR' }, SS: { kind: 'zone', zone: 'cflatR' },
    },
    desc: 'Three deep, four underneath. Each deep defender has a third of the field.',
    beatIt: 'Four verticals stresses the middle safety; curl-flat and stick win underneath.',
  },
  {
    id: 'cover1', name: 'Cover 1 Robber', shell: 1, box: 7, blitz: false, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, WILL: { kind: 'man', target: 'RB' },
      MIKE: { kind: 'zone', zone: 'robber' }, FS: { kind: 'zone', zone: 'deepMid' },
    },
    desc: 'Man on everyone with one deep safety and a robber sitting in the middle.',
    beatIt: 'Breaking routes and crossers (mesh, slants) win against man. Avoid throws into the robber.',
  },
  {
    id: 'cover1Blitz', name: 'Cover 1 Mike Blitz', shell: 1, box: 7, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, WILL: { kind: 'man', target: 'RB' },
      MIKE: { kind: 'rush' }, FS: { kind: 'zone', zone: 'deepMid' },
    },
    desc: 'Man with one deep safety, plus the middle linebacker blitzing. Five rushers.',
    beatIt: 'Throw on time to a breaking route. The middle of the field is empty.',
  },
  {
    id: 'cover2', name: 'Cover 2', shell: 2, box: 6, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'flatL' }, CB_R: { kind: 'zone', zone: 'flatR' },
      FS: { kind: 'zone', zone: 'deepLH' }, SS: { kind: 'zone', zone: 'deepRH' },
      NB: { kind: 'zone', zone: 'curlL' }, MIKE: { kind: 'zone', zone: 'hookM' }, WILL: { kind: 'zone', zone: 'curlR' },
    },
    desc: 'Two deep halves, corners sit in the flats, three underneath.',
    beatIt: 'Smash (corner over the hitch) and seams that split the safeties. Run against the light box.',
  },
  {
    id: 'tampa2', name: 'Tampa 2', shell: 2, box: 6, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'flatL' }, CB_R: { kind: 'zone', zone: 'flatR' },
      FS: { kind: 'zone', zone: 'deepLH' }, SS: { kind: 'zone', zone: 'deepRH' },
      NB: { kind: 'zone', zone: 'curlL' }, MIKE: { kind: 'zone', zone: 'tampaMid' }, WILL: { kind: 'zone', zone: 'curlR' },
    },
    desc: 'Cover 2 with the middle linebacker running deep down the middle hole.',
    beatIt: 'Seams are taken. Attack the corner routes and the hooks the Mike vacated.',
  },
  {
    id: 'quarters', name: 'Cover 4 Quarters', shell: 2, box: 7, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'deepQ1' }, FS: { kind: 'zone', zone: 'deepQ2' },
      SS: { kind: 'zone', zone: 'deepQ3' }, CB_R: { kind: 'zone', zone: 'deepQ4' },
      NB: { kind: 'zone', zone: 'cflatL' }, MIKE: { kind: 'zone', zone: 'hookM' }, WILL: { kind: 'zone', zone: 'cflatR' },
    },
    desc: 'Four deep defenders, three underneath. Takes away the deep ball.',
    beatIt: 'Underneath is open: flats, sticks, drags. Dig routes behind the linebackers.',
  },
  {
    id: 'twoMan', name: '2-Man Under', shell: 2, box: 6, blitz: false, press: true, trail: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      WILL: { kind: 'man', target: 'R2' }, MIKE: { kind: 'man', target: 'RB' },
      FS: { kind: 'zone', zone: 'deepLH' }, SS: { kind: 'zone', zone: 'deepRH' },
    },
    desc: 'Two deep safeties with trail man coverage underneath.',
    beatIt: 'Defenders trail from underneath, so throw over the top on out-breaking routes or scramble.',
  },
  {
    id: 'cover0', name: 'Cover 0 Blitz', shell: 0, box: 8, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, FS: { kind: 'man', target: 'RB' },
      MIKE: { kind: 'rush' }, WILL: { kind: 'rush' },
    },
    desc: 'Six rushers, man everywhere, nobody deep.',
    beatIt: 'Get it out now: slants, quick outs, or one shot deep with no safety help.',
  },
  {
    id: 'fireZone', name: 'Fire Zone', shell: 1, box: 7, blitz: true, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'deepL3' }, FS: { kind: 'zone', zone: 'deepM3' }, CB_R: { kind: 'zone', zone: 'deepR3' },
      WILL: { kind: 'zone', zone: 'cflatL' }, DE_R: { kind: 'zone', zone: 'hookM' }, SS: { kind: 'zone', zone: 'cflatR' },
      NB: { kind: 'rush' }, MIKE: { kind: 'rush' },
    },
    desc: 'Five-man zone blitz: the nickel and Mike rush, a defensive end drops into the middle.',
    beatIt: 'Only three underneath. Find the hot throw where the blitzer came from.',
  },
  {
    id: 'runBlitz', name: 'Run Blitz', shell: 1, box: 8, blitz: true, press: true,
    assign: {
      CB_L: { kind: 'man', target: 'L1' }, CB_R: { kind: 'man', target: 'R1' }, NB: { kind: 'man', target: 'L2' },
      SS: { kind: 'man', target: 'R2' }, FS: { kind: 'zone', zone: 'deepMid' },
      MIKE: { kind: 'rush' }, WILL: { kind: 'rush' },
    },
    desc: 'Both linebackers fire into gaps to stop the run. Nobody has the back.',
    beatIt: 'Play-action or a quick throw to the back leaking out.',
  },
  {
    id: 'prevent', name: 'Prevent', shell: 2, box: 5, blitz: false, press: false,
    assign: {
      CB_L: { kind: 'zone', zone: 'deepQ1' }, FS: { kind: 'zone', zone: 'deepQ2' },
      SS: { kind: 'zone', zone: 'deepQ3' }, CB_R: { kind: 'zone', zone: 'deepQ4' },
      NB: { kind: 'zone', zone: 'cflatL' }, WILL: { kind: 'zone', zone: 'hookL' }, MIKE: { kind: 'zone', zone: 'hookR' },
      DT_R: { kind: 'zone', zone: 'hookM' },
    },
    desc: 'Three rushers, eight dropping. Gives up anything short to protect deep.',
    beatIt: 'Take the free yards underneath and get out of bounds. Run the ball.',
  },
  ...LEGEND_CALLS,
];

export const callById = (id: string): DefCall => {
  const c = DEF_CALLS.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown call ${id}`);
  return c;
};
