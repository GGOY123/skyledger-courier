// Every tuning number, colour and mission in one place. The game draws at a fixed
// 1280x720 logical size and the canvas scales to the window, so no rule below depends
// on the screen size. All art is vector canvas 2D: no images, fonts or network.

export const VIEW = {
  width: 1280,
  height: 720,
  fov: (50 * Math.PI) / 180,
  near: 1.4,
};

export const STEP = 1 / 60;

/** Dawn archipelago palette: indigo sky, coral horizon, warm amber instruments. */
export const PALETTE = {
  skyTop: '#0d1330',
  skyUpper: '#2b2a58',
  skyMid: '#6b4a75',
  skyWarm: '#c97470',
  skyGlow: '#ffb877',
  skyHorizon: '#ffe2ad',
  sun: '#fff6d5',
  sunCore: '#fffdf2',
  sunGlow: 'rgba(255, 193, 120, 0.5)',
  star: 'rgba(255, 244, 214, 0.7)',
  cloud: '#f6ddd4',
  cloudShade: '#8c7fa6',
  cloudWarm: '#ffcf9e',
  ridgeFar: '#615a82',
  ridgeMid: '#403f69',
  ridgeNear: '#262d4c',
  ridgeLit: 'rgba(255, 205, 150, 0.55)',
  seaFar: '#d99a7d',
  seaMid: '#33526f',
  seaNear: '#0d1d31',
  seaDeep: '#081322',
  seaLight: 'rgba(255, 214, 170, 0.55)',
  seaCool: 'rgba(150, 205, 220, 0.16)',
  foam: 'rgba(238, 244, 224, 0.55)',
  land: '#4f7c4f',
  landLight: '#87a45f',
  landDark: '#2e5038',
  landShade: '#263f31',
  sand: '#d9bd88',
  sandDark: '#b99a6a',
  cliff: '#5d5a4c',
  runway: '#3b3e49',
  runwayDark: '#2c2f38',
  runwayLine: '#d8d4c2',
  runwayLight: '#ffd27a',
  ring: '#ffc14d',
  ringHot: '#fff2c0',
  ringDim: 'rgba(255, 193, 77, 0.35)',
  pad: '#ffb648',
  crate: '#b9824c',
  hud: '#ffe7b0',
  hudDim: 'rgba(255, 231, 176, 0.55)',
  hudFaint: 'rgba(255, 231, 176, 0.22)',
  cool: '#9fe3e8',
  good: '#93e08d',
  warn: '#ffc14d',
  danger: '#ff6b57',
  panel: 'rgba(8, 13, 24, 0.74)',
  panelSoft: 'rgba(8, 13, 24, 0.45)',
  panelEdge: 'rgba(255, 220, 160, 0.3)',
  ink: '#f7ecd5',
  planeBody: '#ddd7c7',
  planeBelly: '#8f8b80',
  planeDark: '#343b4a',
  planeWing: '#cbc5b6',
  planeAccent: '#c9553d',
  planeGlass: '#8ec3d6',
  navRed: '#ff5a4a',
  navGreen: '#7bff9d',
  strobe: '#fffbe8',
};

export const FONTS = {
  display: '700 64px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  title: '800 74px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  label: '600 11px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  body: '500 14px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  small: '500 11px "Segoe UI", "Helvetica Neue", Arial, sans-serif',
  mono: '700 38px ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
  monoSmall: '600 16px ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
  monoBig: '800 92px ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace',
};

/** The courier's single aircraft: an arcade taildragger with a forgiving envelope. */
export const AIRCRAFT = {
  idleSpeed: 72,
  cruiseSpeed: 150,
  maxSpeed: 196,
  boostSpeed: 238,
  takeoffSpeed: 78,
  stallSpeed: 64,
  approachSpeed: 104,
  maxLandingSpeed: 125,
  throttleRate: 0.62,
  speedResponse: 0.8,
  groundResponse: 0.42,
  climbBleed: 26,
  bankMax: 0.62,
  mouseBank: 0.3,
  mousePitch: 0.34,
  pitchRate: 2.2,
  rollRate: 2.8,
  turnGain: 2.05,
  maxTurnRate: 0.82,
  fuelMax: 100,
  hullMax: 100,
  burnIdle: 0.055,
  burnThrottle: 0.3,
  burnBoost: 0.62,
  cameraDistance: 26,
  cameraHeight: 3.4,
  cameraLag: 4.4,
};

export const RINGS = {
  count: 6,
  radius: 30,
  rim: 7,
  firstZ: 560,
  spacing: 430,
  points: 250,
  scrapeDamage: 12,
};

export const RUNWAY = {
  centerX: 0,
  centerZ: 0,
  halfWidth: 24,
  halfLength: 560,
  southZ: -560,
  northZ: 560,
  elevation: 4.4,
  heading: 0,
  startZ: -470,
};

export const DROP_ZONE = {
  x: 60,
  z: 3380,
  radius: 120,
  maxHeight: 240,
};

export const SCORE = {
  ring: 250,
  cargo: 650,
  landing: 400,
  grade: { A: 800, B: 550, C: 300, D: 100 },
  timeBase: 900,
  timePerSecond: 3,
  gradeThresholds: { A: 3000, B: 2350, C: 1650 },
};

/** The three sorties, in the order the courier flies them. */
export const MISSIONS = [
  {
    id: 'rings',
    number: 1,
    title: 'RING RUN',
    brief: 'Thread all six amber rings above the islands',
    goal: 'RINGS 0 / 6',
  },
  {
    id: 'cargo',
    number: 2,
    title: 'CARGO DROP',
    brief: 'Release the courier case over the marked island',
    goal: 'DROP ZONE',
  },
  {
    id: 'landing',
    number: 3,
    title: 'HOME LANDING',
    brief: 'Set down on the home strip under 120 kt',
    goal: 'RUNWAY',
  },
];

export const SEED_DEFAULT = 'skyledger-07';
