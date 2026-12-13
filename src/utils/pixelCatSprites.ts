export const PIXEL_CAT_GRID_SIZE = 32;
export const PIXEL_CAT_FRAME_COUNT = 30;

export type PixelCatDirection =
  | 'south'
  | 'north'
  | 'east'
  | 'west'
  | 'southeast'
  | 'southwest'
  | 'northeast'
  | 'northwest';

export type PixelCatBehaviorState =
  | 'idle-stand'
  | 'idle-blink'
  | 'idle-ear'
  | 'idle-sit'
  | 'idle-groom'
  | 'walk-east'
  | 'walk-west'
  | 'walk-north'
  | 'walk-south';

export type PixelCatPace = 'chill' | 'classic' | 'brisk';
export type PixelCatSize = 'sm' | 'md' | 'lg';
export type PixelCatIdleStyle = 'playful' | 'loaf';

export interface PixelCatPalette {
  K: string; // Deep obsidian black outline
  D: string; // Dark charcoal-indigo coat
  P: string; // Royal purple midtone
  V: string; // Vibrant amethyst fur shadow/mark
  L: string; // Lilac rim highlight
  W: string; // Moonlight shine / whisker / paw highlight
  E: string; // Luminous sky-cyan eye
  N: string; // Soft rose-lavender nose / inner ear
  C: string; // Neon orchid collar gem
}

export const PURPLE_BLACK_CAT_PALETTE: PixelCatPalette = {
  K: '#07040e',
  D: '#160d29',
  P: '#4c1d95',
  V: '#7e22ce',
  L: '#c084fc',
  W: '#f5e8ff',
  E: '#38bdf8',
  N: '#f472b6',
  C: '#e879f9',
};

type Grid = string[][];

function cloneRows(rows: readonly string[]): Grid {
  const out: Grid = Array.from({ length: PIXEL_CAT_GRID_SIZE }, () =>
    Array.from({ length: PIXEL_CAT_GRID_SIZE }, () => '.'),
  );
  for (let y = 0; y < PIXEL_CAT_GRID_SIZE; y++) {
    const src = rows[y] ?? '';
    for (let x = 0; x < PIXEL_CAT_GRID_SIZE; x++) {
      out[y][x] = src[x] ?? '.';
    }
  }
  return out;
}

function setPx(grid: Grid, x: number, y: number, ch: string): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= PIXEL_CAT_GRID_SIZE || iy < 0 || iy >= PIXEL_CAT_GRID_SIZE) return;
  grid[iy][ix] = ch;
}

function paintText(grid: Grid, x: number, y: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    setPx(grid, x + i, y, text[i]);
  }
}

function addOutline(grid: Grid, outlineCh = 'K'): void {
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const marks: Array<[number, number]> = [];
  for (let y = 0; y < PIXEL_CAT_GRID_SIZE; y++) {
    for (let x = 0; x < PIXEL_CAT_GRID_SIZE; x++) {
      if (grid[y][x] !== '.') continue;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (
          nx >= 0 &&
          nx < PIXEL_CAT_GRID_SIZE &&
          ny >= 0 &&
          ny < PIXEL_CAT_GRID_SIZE &&
          grid[ny][nx] !== '.' &&
          grid[ny][nx] !== outlineCh
        ) {
          marks.push([x, y]);
          break;
        }
      }
    }
  }
  for (const [x, y] of marks) {
    grid[y][x] = outlineCh;
  }
}

// Classic Oneko 3/4 sitting silhouette facing slightly right-front:
// Sleek pointed ears, cheek whiskers, slender collar, arched feline back & haunch on left,
// 4 visible paws/legs with clean spacing, and long S-tail slot on left.
const BASE_SIT_ROWS: readonly string[] = [
  '................................',
  '................................',
  '..........LL........LL..........',
  '.........LPP.......PPL..........',
  '.........PPNP.....PNPP..........',
  '.........PPNNPDDDPNNPP..........',
  '.........DPPPVVVVVPPPD..........',
  '.........DPVPPPPPPPVPD..........',
  '.........DPVDDDDDDDVPD..........',
  '......WW.DPDWEEDDEEWDVD.WW......',
  '.........DPDEEEVDEEEDVD.........',
  '.....LL..DPDDDDVNNVDDDD..LL.....',
  '.........DPVDDDDDDDVPD..........',
  '..........DPVVDDDDVPD...........',
  '...........VVVVCCVVVV...........',
  '..........DDPPVCCVPPDD..........',
  '.........DDPVDDDDDDVPD..........',
  '........DDPVDDDDDDDDVPD.........',
  '........DPVDDDDPDDDDVPD.........',
  '.......DDPVDDDDPDDDDVPD.........',
  '.......DPPVDDDDPDDDDVPD.........',
  '.......DPPPDD..PDD..VPD.........',
  '......DDPPPD...PDD..PPD.........',
  '......DDPVDD...PDD..PPD.........',
  '......DDPVDD.D.PDD..PPD.........',
  '......DPPPD.DP.PDD..PPD.........',
  '......LWWWL.LW.LWW..LWW.........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

function drawSitTail(grid: Grid, phase: number): void {
  const tails: Array<Array<[number, number, string]>> = [
    [
      [5, 24, 'D'], [4, 23, 'P'], [3, 21, 'P'], [2, 19, 'V'], [2, 17, 'V'],
      [3, 15, 'L'], [4, 14, 'L'], [5, 14, 'W'], [3, 16, 'P'], [3, 20, 'D'], [4, 22, 'P'],
    ],
    [
      [5, 24, 'D'], [4, 23, 'P'], [3, 21, 'P'], [2, 19, 'V'], [1, 17, 'V'],
      [1, 15, 'L'], [2, 13, 'L'], [3, 13, 'W'], [2, 16, 'P'], [3, 20, 'D'], [4, 22, 'P'],
    ],
    [
      [5, 24, 'D'], [4, 23, 'P'], [3, 21, 'P'], [2, 19, 'V'], [2, 17, 'V'],
      [3, 15, 'L'], [4, 15, 'W'], [5, 16, 'L'], [2, 18, 'P'], [3, 20, 'D'], [4, 22, 'P'],
    ],
    [
      [5, 24, 'D'], [4, 23, 'P'], [3, 21, 'P'], [3, 19, 'V'], [2, 17, 'V'],
      [2, 15, 'L'], [3, 14, 'W'], [4, 14, 'L'], [3, 16, 'P'], [3, 20, 'D'], [4, 22, 'P'],
    ],
  ];
  for (const [x, y, ch] of tails[phase % tails.length]) {
    setPx(grid, x, y, ch);
  }
}

// Cozy curled horizontal cat loaf / nap (frames 10..13) — clearly a sleeping cat silhouette
const BASE_LOAF_ROWS: readonly string[] = [
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '.........LL......LL.............',
  '........LPP.....PPL.............',
  '........PPNP...PNPP.............',
  '........PPNNDDDNNPP.............',
  '........DPPVVVVVPPD.............',
  '.....WW.DPVPPPPPVPD.WW..........',
  '........DPDWEEDEWDD.............',
  '........DPDDDDVNDDD.............',
  '.......DDPVVVCCVVPPDDDD.........',
  '......DDPPVVDDDDDVPPPPDDD.......',
  '.....DDPPVVDDDDDDDVPPPPPPD......',
  '.....DDPVDDDDDDDDDDVPPPPPPD.....',
  '.....DPPVDDDDDDDDDDDVPPVVPPD....',
  '.....DPPPDDDDDDDDDDDVPPVVPPD....',
  '.....DDPPDDDDDDDDDDVVPPVVPPD....',
  '......DDPWWWW.WWWWWVVPPVVPP.....',
  '.......DDLLLL.LLLLLVVVPPPP......',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

// Classic 4-Legged Horizontal Running Cat (Walk East frames 18..21; flipped for West)
// Slim horizontal torso, pointed ears, whiskers, streaming tail, and 4 connected distinct legs!
const WALK_EAST_FRAMES: readonly (readonly string[])[] = [
  // Frame 18: Extended horizontal gallop (hind legs kicked back, front legs stretched forward)
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '....................LL..LL......',
    '...................LPP.LPP......',
    '...................PPN.PPN......',
    '..................DPNNDPNND.....',
    '.LL...............DPVVVVVPD.....',
    'LWWL..............DPPPPPPDD.....',
    '.VVVL............DPDDEEWDDDWW...',
    '..VVVD...........DPDDEEEEDDD....',
    '...VVVDDDDDDDDDDDPDDDDDDVNDL....',
    '....DDDDPPPPVVVVVPVDDDDDDVPD....',
    '.....DDDDPPVVVVVVPVDDVCCVPD.....',
    '......DDPPDDDDDDDDPVDDCDDD......',
    '.....DDPPDDDDDDDDDDPDDDD........',
    '....DDPPD.DDPP.....DDPPPD.......',
    '...DDPPD...DDPP.....DDPPPDDD....',
    '..DDPPD.....DDPP.....DDPPPPPD...',
    '.LWWL........LWWL.....LWWLWWL...',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 19: Mid-stride 4-leg trot (every single leg clearly separated & grounded)
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '...................LL..LL.......',
    '..................LPP.LPP.......',
    '..................PPN.PPN.......',
    '.................DPNNDPNND......',
    '.................DPVVVVVPD......',
    '..WWL............DPPPPPPDD......',
    '.LVVVL..........DPDDEEWDDDWW....',
    '..VVVVD.........DPDDEEEEDDD.....',
    '...VVVDDDDDDDDDDPDDDDDDVNDL.....',
    '....DDDDPPPPVVVVPVDDDDDDVPD.....',
    '.....DDDDPPVVVVVPVDDVCCVPD......',
    '......DDPPDDDDDDDPVDDCDDD.......',
    '......DDPDD.DDPDD.DDPDD.DDP.....',
    '.....DDPDD..DDPDD..DDPD..DDPD...',
    '.....DDPD...DDPD...DDPD...DDPD..',
    '....DDPD....DDPD...DDPD....DDPD.',
    '....LWW.....LWW....LWW.....LWW..',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 20: Gathered bound (spine arched up, hind legs tucked forward, front legs swept back)
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '....................LL..LL......',
    '...................LPP.LPP......',
    '...LL..............PPN.PPN......',
    '..LWWL............DPNNDPNND.....',
    '..VVVL............DPVVVVVPD.....',
    '...VVVDDDDDDDDDDDDPPPPPPDD......',
    '....VVDDDDPPPPVVVDPDDEEWDDDWW...',
    '.....DDDDPPVVVVVVDPDDEEEEDDD....',
    '.....DDDPPVDDDDDDPDDDDDDVNDL....',
    '......DDPPDDDDDDDPVDDDDDDVPD....',
    '......DDPPDDDDDDDPVDDVCCVPD.....',
    '.......DDPPDDDDDDPVDDCDDD.......',
    '.......DDPDD.DDPDDPDDD..........',
    '........DDPD..DDPDDPD...........',
    '........DDPDD..DDPDDPDD.........',
    '........LWWL...LWW.DDPDD........',
    '....................LWWDDPD.....',
    '.......................LWWL.....',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 21: Push-off stride (rear legs pushing off behind, front legs reaching forward)
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '....................LL..LL......',
    '...................LPP.LPP......',
    '...................PPN.PPN......',
    '..................DPNNDPNND.....',
    '.LL...............DPVVVVVPD.....',
    'LWWL.............DPPPPPPDD......',
    '.VVVL...........DPDDEEWDDDWW....',
    '..VVVDDDDDDDDDDDPDDEEEEDDD......',
    '...DDDDPPPPVVVVVPDDDDDDVNDL.....',
    '....DDDDPPVVVVVVPVDDDDDDVPD.....',
    '.....DDPPDDDDDDDPVDDVCCVPD......',
    '.....DDPDD.DDPDD.PVDDCDDD.......',
    '....DDPD....DDPD..DDPDD.DDPD....',
    '...DDPD.....DDPD..DDPD...DDPD...',
    '..LWWL.....DDPD...LWW.....DDPD..',
    '...........LWW............LWW...',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
];

// Walk North (frames 22..25): Seen from above/behind running upward with 4 connected splayed legs & waving tail
const BASE_NORTH_ROWS: readonly string[] = [
  '................................',
  '................................',
  '..........LL.......LL...........',
  '.........LPP......PPL...........',
  '.........DPP......PPD...........',
  '.........DPPPDDDDPPPD...........',
  '.........DPVVVVVVVVPD...........',
  '........DDPPPPPPPPPPDD..........',
  '........DDPDDDDDDDDPDD..........',
  '........DDPDDPPPPDDPDD..........',
  '.........DPDDVVVVDDPD...........',
  '.........DDPVVVVVVPDD...........',
  '........DDPPVVDDVVPPDD..........',
  '........DDPVVVVVVVVPDD..........',
  '........DDPVVPPPPVVPDD..........',
  '........DDPVVPPPPVVPDD..........',
  '.........DPVVPPPPVPD............',
  '.........DPVVDDDDVVPD...........',
  '.........DDPVVVVVVPDD...........',
  '..........DDPPPPPPDD............',
  '...........DDDDDDDD.............',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

function buildNorthWalkFrame(stepIdx: number): Grid {
  const g = cloneRows(BASE_NORTH_ROWS);
  const s = stepIdx % 4;
  // Connected front paws reaching from shoulders (rows 11..15)
  const flY = s === 0 || s === 1 ? 11 : 13;
  const frY = s === 2 || s === 3 ? 11 : 13;
  paintText(g, 7, flY, 'LP');
  paintText(g, 7, flY + 1, 'DD');
  paintText(g, 22, frY, 'PL');
  paintText(g, 22, frY + 1, 'DD');

  // Connected hind legs kicking behind hips (rows 18..23)
  const blY = s === 2 || s === 3 ? 19 : 21;
  const brY = s === 0 || s === 1 ? 19 : 21;
  paintText(g, 9, blY - 1, 'DD');
  paintText(g, 9, blY, 'PD');
  paintText(g, 9, blY + 1, 'LW');
  paintText(g, 20, brY - 1, 'DD');
  paintText(g, 20, brY, 'DP');
  paintText(g, 20, brY + 1, 'WL');

  // Upright waving tail sweeping smoothly behind hips
  const tailOffsets = [0, 1, 2, 1];
  const tx = 14 + tailOffsets[s];
  for (let i = 0; i < 6; i++) {
    const x = tx + Math.round(Math.sin(s * 1.4 + i * 0.55) * 1.6);
    const y = 20 + i;
    setPx(g, x, y, i >= 4 ? 'L' : i >= 2 ? 'V' : 'P');
    setPx(g, x + 1, y, i >= 4 ? 'W' : 'D');
  }
  addOutline(g);
  return g;
}

// Walk South (frames 26..29): 3/4 front-above view running downward with 4 connected paws + collar charm
const BASE_SOUTH_ROWS: readonly string[] = [
  '................................',
  '................................',
  '..........LL.......LL...........',
  '.........LPP......PPL...........',
  '.........PPNP....PNPP...........',
  '........DPPNNDDDDNNPPD..........',
  '........DPPVVVVVVVVPPD..........',
  '........DPVPPPPPPPPVPD..........',
  '.....WW.DPDWEEDDEEWDVD.WW.......',
  '........DPDEEEVDDEEEVD..........',
  '....LL..DPDDDDVNNVDDDD..LL......',
  '........DPVDDDDDDDDVPD..........',
  '.........DPVVCCCCVVPD...........',
  '.........DDPVVCCCVPDD...........',
  '........DDPVDDDDDDVPDD..........',
  '........DDPVDDPPDDVPDD..........',
  '........DDPVDDPPDDVPDD..........',
  '........DDPVDDPPDDVPDD..........',
  '.........DPVDDDDDDVPD...........',
  '.........DDPDDDDDDPDD...........',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
  '................................',
];

function buildSouthWalkFrame(stepIdx: number): Grid {
  const g = cloneRows(BASE_SOUTH_ROWS);
  const s = stepIdx % 4;
  // Tail curling over right shoulder
  const tailSwing = s % 2 === 0 ? 0 : 1;
  setPx(g, 21, 14, 'D');
  setPx(g, 22, 13, 'P');
  setPx(g, 23, 11 + tailSwing, 'V');
  setPx(g, 24, 10 + tailSwing, 'L');
  setPx(g, 24, 9 + tailSwing, 'W');

  // Connected splayed hind legs outside hips (visible 4-leg silhouette!)
  const hlY = s === 0 || s === 1 ? 16 : 18;
  const hrY = s === 2 || s === 3 ? 16 : 18;
  paintText(g, 7, hlY, 'DD');
  paintText(g, 7, hlY + 1, 'PD');
  paintText(g, 7, hlY + 2, 'LW');
  paintText(g, 22, hrY, 'DD');
  paintText(g, 22, hrY + 1, 'DP');
  paintText(g, 22, hrY + 2, 'WL');

  // Connected front legs alternating forward cleanly from chest
  const flY = s === 2 || s === 3 ? 19 : 21;
  const frY = s === 0 || s === 1 ? 19 : 21;
  paintText(g, 11, flY, 'PD');
  paintText(g, 11, flY + 1, 'PD');
  paintText(g, 11, flY + 2, 'LW');
  paintText(g, 18, frY, 'DP');
  paintText(g, 18, frY + 1, 'DP');
  paintText(g, 18, frY + 2, 'WL');

  addOutline(g);
  return g;
}

function applyFaceVariation(
  g: Grid,
  options: {
    blink?: 'open' | 'half' | 'closed' | 'wink';
    earTwitch?: 'none' | 'left' | 'right';
    groomStep?: number;
  },
): void {
  if (options.blink === 'half') {
    paintText(g, 12, 9, 'PPP');
    paintText(g, 17, 9, 'PPP');
    paintText(g, 12, 10, 'EEL');
    paintText(g, 17, 10, 'LEE');
  } else if (options.blink === 'closed') {
    paintText(g, 12, 9, 'DDD');
    paintText(g, 17, 9, 'DDD');
    paintText(g, 12, 10, 'LLL');
    paintText(g, 17, 10, 'LLL');
  } else if (options.blink === 'wink') {
    paintText(g, 17, 9, 'DDD');
    paintText(g, 17, 10, 'LLL');
  }

  if (options.earTwitch === 'left') {
    paintText(g, 9, 2, '...');
    paintText(g, 8, 3, 'LL.');
    paintText(g, 8, 4, 'PPN');
  } else if (options.earTwitch === 'right') {
    paintText(g, 20, 2, '...');
    paintText(g, 21, 3, '.LL');
    paintText(g, 20, 4, 'NPP');
  }

  if (options.groomStep !== undefined) {
    const py = 12 - (options.groomStep % 3);
    paintText(g, 10, py, 'WW');
    paintText(g, 10, py + 1, 'LP');
    paintText(g, 11, py + 2, 'PD');
  }
}

function buildAll30Frames(): string[][] {
  const frames: string[][] = [];

  // 0..3: Alert 4-legged sitting cat with swaying S-tail
  for (let i = 0; i < 4; i++) {
    const g = cloneRows(BASE_SIT_ROWS);
    drawSitTail(g, i);
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 4..6: Blink / closed / wink
  const blinkSeq: Array<'half' | 'closed' | 'wink'> = ['half', 'closed', 'wink'];
  for (let i = 0; i < 3; i++) {
    const g = cloneRows(BASE_SIT_ROWS);
    drawSitTail(g, (i + 1) % 4);
    applyFaceVariation(g, { blink: blinkSeq[i] });
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 7..9: Ear twitch & curious tail curl
  const earSeq: Array<'left' | 'right' | 'left'> = ['left', 'right', 'left'];
  for (let i = 0; i < 3; i++) {
    const g = cloneRows(BASE_SIT_ROWS);
    drawSitTail(g, (i + 2) % 4);
    applyFaceVariation(g, { earTwitch: earSeq[i] });
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 10..13: Cozy elongated cat loaf with breathing & sleepy blink
  for (let i = 0; i < 4; i++) {
    const g = cloneRows(BASE_LOAF_ROWS);
    if (i >= 2) {
      paintText(g, 11, 14, 'LLLLLLL');
    }
    if (i % 2 === 1) {
      setPx(g, 25, 22, 'L');
      setPx(g, 26, 22, 'W');
    }
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 14..17: Classic Oneko face-wash / grooming animation
  for (let i = 0; i < 4; i++) {
    const g = cloneRows(BASE_SIT_ROWS);
    drawSitTail(g, i);
    applyFaceVariation(g, {
      blink: i === 1 || i === 2 ? 'closed' : 'half',
      groomStep: i,
    });
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 18..21: 4-legged horizontal running cat (East; flipped for West)
  for (let i = 0; i < 4; i++) {
    const g = cloneRows(WALK_EAST_FRAMES[i]);
    addOutline(g);
    frames.push(g.map((row) => row.join('')));
  }

  // 22..25: 4-legged running north
  for (let i = 0; i < 4; i++) {
    frames.push(buildNorthWalkFrame(i).map((row) => row.join('')));
  }

  // 26..29: 4-legged running south
  for (let i = 0; i < 4; i++) {
    frames.push(buildSouthWalkFrame(i).map((row) => row.join('')));
  }

  return frames;
}

export const PIXEL_CAT_FRAMES: readonly string[][] = buildAll30Frames();

export interface PixelCatPhysicsState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  direction: PixelCatDirection;
  behavior: PixelCatBehaviorState;
  frameIndex: number;
  idleSeconds: number;
  animTimer: number;
}

export function createInitialPixelCatState(x = 180, y = 180): PixelCatPhysicsState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    direction: 'south',
    behavior: 'idle-sit',
    frameIndex: 10,
    idleSeconds: 0,
    animTimer: 0,
  };
}

export function getPaceMaxSpeed(pace: PixelCatPace): number {
  if (pace === 'chill') return 95;
  if (pace === 'brisk') return 205;
  return 140;
}

export function stepPixelCatState(
  state: PixelCatPhysicsState,
  target: { x: number; y: number },
  dtSeconds: number,
  options: { pace?: PixelCatPace; idleStyle?: PixelCatIdleStyle } = {},
): PixelCatPhysicsState {
  const dt = Math.max(0.001, Math.min(0.08, dtSeconds));
  const pace = options.pace ?? 'classic';
  const idleStyle = options.idleStyle ?? 'playful';

  const aimX = target.x + 22;
  const aimY = target.y + 22;
  const dx = aimX - state.x;
  const dy = aimY - state.y;
  const dist = Math.hypot(dx, dy);

  const stopRadius = 28;
  const maxSpeed = getPaceMaxSpeed(pace);

  let nextX = state.x;
  let nextY = state.y;
  let nextVx = state.vx;
  let nextVy = state.vy;
  let nextDir = state.direction;
  let nextBehavior = state.behavior;
  let idleSeconds = state.idleSeconds;
  const animTimer = state.animTimer + dt;
  let frameIndex = state.frameIndex;

  if (dist > stopRadius) {
    const arrivalScale = Math.min(1, (dist - stopRadius) / 95);
    const desiredSpeed = maxSpeed * Math.max(0.32, arrivalScale);
    const ux = dx / dist;
    const uy = dy / dist;

    const accelBlend = Math.min(1, dt * 6.5);
    nextVx = state.vx + (ux * desiredSpeed - state.vx) * accelBlend;
    nextVy = state.vy + (uy * desiredSpeed - state.vy) * accelBlend;
    nextX = state.x + nextVx * dt;
    nextY = state.y + nextVy * dt;
    idleSeconds = 0;

    const absX = Math.abs(ux);
    const absY = Math.abs(uy);
    if (absX > absY * 1.15) {
      nextDir = ux >= 0 ? 'east' : 'west';
      nextBehavior = ux >= 0 ? 'walk-east' : 'walk-west';
    } else if (uy < 0) {
      nextDir = 'north';
      nextBehavior = 'walk-north';
    } else {
      nextDir = 'south';
      nextBehavior = 'walk-south';
    }

    const stepCycle = Math.floor(animTimer * 7.5) % 4;
    if (nextBehavior === 'walk-east' || nextBehavior === 'walk-west') {
      frameIndex = 18 + stepCycle;
    } else if (nextBehavior === 'walk-north') {
      frameIndex = 22 + stepCycle;
    } else {
      frameIndex = 26 + stepCycle;
    }
  } else {
    nextVx = state.vx * 0.72;
    nextVy = state.vy * 0.72;
    idleSeconds = state.idleSeconds + dt;
    nextDir = 'south';

    if (idleStyle === 'loaf') {
      nextBehavior = 'idle-sit';
      frameIndex = 10 + (Math.floor(animTimer * 2.2) % 4);
    } else {
      const cyclePos = idleSeconds % 8.0;
      if (cyclePos < 2.0) {
        nextBehavior = 'idle-stand';
        frameIndex = Math.floor(animTimer * 2.8) % 4;
      } else if (cyclePos < 3.1) {
        nextBehavior = 'idle-blink';
        frameIndex = 4 + (Math.floor(animTimer * 4.0) % 3);
      } else if (cyclePos < 4.5) {
        nextBehavior = 'idle-ear';
        frameIndex = 7 + (Math.floor(animTimer * 3.5) % 3);
      } else if (cyclePos < 6.4) {
        nextBehavior = 'idle-groom';
        frameIndex = 14 + (Math.floor(animTimer * 4.2) % 4);
      } else {
        nextBehavior = 'idle-sit';
        frameIndex = 10 + (Math.floor(animTimer * 2.2) % 4);
      }
    }
  }

  return {
    x: nextX,
    y: nextY,
    vx: nextVx,
    vy: nextVy,
    direction: nextDir,
    behavior: nextBehavior,
    frameIndex: Math.max(0, Math.min(PIXEL_CAT_FRAME_COUNT - 1, frameIndex)),
    idleSeconds,
    animTimer,
  };
}

export function drawPixelCatFrameToCanvas(
  ctx: CanvasRenderingContext2D,
  frameIndex: number,
  renderSize: number,
  flipHorizontal = false,
  palette: PixelCatPalette = PURPLE_BLACK_CAT_PALETTE,
): void {
  const safeIdx = Math.max(0, Math.min(PIXEL_CAT_FRAME_COUNT - 1, Math.floor(frameIndex)));
  const rows = PIXEL_CAT_FRAMES[safeIdx];
  const cell = renderSize / PIXEL_CAT_GRID_SIZE;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flipHorizontal) {
    ctx.translate(renderSize, 0);
    ctx.scale(-1, 1);
  }

  for (let y = 0; y < PIXEL_CAT_GRID_SIZE; y++) {
    const row = rows[y];
    for (let x = 0; x < PIXEL_CAT_GRID_SIZE; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = palette[ch as keyof PixelCatPalette];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(
        Math.floor(x * cell),
        Math.floor(y * cell),
        Math.ceil(cell),
        Math.ceil(cell),
      );
    }
  }
  ctx.restore();
}
