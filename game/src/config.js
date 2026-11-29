// TUMBLEWORKS — tuning, parts catalog and missions.
// One job: every number the game balances on lives here, so tuning never
// means hunting through the physics or the renderer.
export const VIEW = { w: 1280, h: 720, groundY: 560, toolbarY: 656 };

export const PHYS = {
  gravity: 1500, // px/s^2, points fall with this
  damping: 0.999, // air drag per step, keeps motion calm
  iterations: 8, // constraint relaxation passes per step
  beamBreak: 0.22, // stick strain that snaps a beam (22% stretch)
  ropeBreak: 0.45, // rope snaps only under a huge stretch
  springStiffness: 0.25, // spring pulls only part-way each pass
  maxSpeed: 1400,
  pitY: 760, // below this a part is lost in the chasm
};

// The yard: flat ground with a chasm in the middle. Static segments are
// [x1, y1, x2, y2]; the chasm faces are walls so parts can rest on a ledge.
export const STATICS = [
  { x1: -40, y1: 560, x2: 540, y2: 560 }, // left ground
  { x1: 740, y1: 560, x2: 1320, y2: 560 }, // right ground
  { x1: 540, y1: 560, x2: 540, y2: 760 }, // left chasm wall
  { x1: 740, y1: 560, x2: 740, y2: 760 }, // right chasm wall
  { x1: 1080, y1: 560, x2: 1080, y2: 410 }, // crane post (right side)
  { x1: 1080, y1: 410, x2: 1240, y2: 410 }, // crane arm
];

export const GAP = { left: 540, right: 740 }; // the chasm to span
export const SKYLINE_Y = 230; // tower mission height line
export const CARGO_ZONE = { x: 900, y: 150, w: 190, h: 120 }; // sky-cargo target

// Build tools, in toolbar order. cost is parts-budget units.
export const TOOLS = [
  { id: 'beam', key: '1', name: 'BEAM', cost: 1, blurb: 'Drag to lay a beam. Snaps to joints; a joint on the ground bolts down.' },
  { id: 'wheel', key: '2', name: 'WHEEL', cost: 2, blurb: 'Click to drop a wheel. Drag from a joint to bolt an axle.' },
  { id: 'rocket', key: '3', name: 'ROCKET', cost: 3, blurb: 'Click near a joint to bolt a rocket — it flies where you clicked. T ignites rockets.' },
  { id: 'bomb', key: '4', name: 'BOMB', cost: 2, blurb: 'Click to plant a bomb. SPACE blows every bomb at once.' },
  { id: 'balloon', key: '5', name: 'BALLOON', cost: 2, blurb: 'Click a joint to tie a balloon. It lifts what it holds.' },
  { id: 'spring', key: '6', name: 'SPRING', cost: 1, blurb: 'Drag between two joints for a bouncy spring link.' },
  { id: 'ball', key: '7', name: 'BALL', cost: 1, blurb: 'Click to drop a heavy steel ball.' },
  { id: 'erase', key: '8', name: 'ERASE', cost: 0, blurb: 'Click a part to remove it and refund its cost.' },
];

export const BUDGET = 40; // parts budget per mission attempt

// Missions: name, one-line objective, what counts as done. The player
// picks one from the mission tabs; FREE PLAY has no goal.
export const MISSIONS = [
  {
    id: 'bridge',
    name: 'SPAN THE GAP',
    short: 'BRIDGE',
    goal: 'Build a bridge over the chasm, then roll the cart across to the flag.',
    hint: 'Beams snap to joints. Triangles hold. Press T to roll the cart.',
  },
  {
    id: 'tower',
    name: 'TOUCH THE SKY',
    short: 'TOWER',
    goal: 'Build a tower past the red skyline under the crane, then survive the wrecking ball.',
    hint: 'Build under the crane (right side). Wide base, cross-bracing. Press T to swing the wrecking ball.',
  },
  {
    id: 'cargo',
    name: 'SKY CARGO',
    short: 'CARGO',
    goal: 'Lift the cargo crate into the green zone with balloons or rockets.',
    hint: 'Balloons lift straight up; aim rockets up-right to push the crate across. Press T to ignite the rockets.',
  },
  {
    id: 'free',
    name: 'FREE PLAY',
    short: 'FREE',
    goal: 'No goal. Build, break and launch whatever you like.',
    hint: 'SPACE blows bombs. T ignites rockets and drops the wrecking ball.',
  },
];

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyBottom: '#e8f6ff',
  hillFar: '#9ccb8e',
  hillNear: '#7fb069',
  ground: '#8a5a2e',
  groundTop: '#6fbf4a',
  rock: '#7a6a5f',
  wood: '#b07a3f',
  woodDark: '#8a5a28',
  metal: '#9aa5b1',
  metalDark: '#6b7683',
  rope: '#d9c08a',
  accent: '#ff5a3c',
  gold: '#ffc93c',
};
