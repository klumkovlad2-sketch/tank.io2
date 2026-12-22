import { MazeGrid, WallRect } from './types';

export interface TournamentArenaBuild {
  id: string;
  name: string;
  subtitle: string;
  maze: MazeGrid;
  leftSpawn: { x: number; y: number };
  rightSpawn: { x: number; y: number };
}

interface ArenaWallDef {
  x: number;
  y: number;
  w: number;
  h: number;
  highWall?: boolean;
}

function buildSymmetricArena(
  id: string,
  name: string,
  subtitle: string,
  leftHalfWalls: ArenaWallDef[],
  centerWalls: ArenaWallDef[] = []
): TournamentArenaBuild {
  const cols = 12;
  const rows = 7;
  const cellSize = 96;
  const wt = 10;
  const width = cols * cellSize; // 1152
  const height = rows * cellSize; // 672

  const vertical = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => false)
  );
  const horizontal = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => false)
  );
  for (let r = 0; r < rows; r++) {
    vertical[r][0] = true;
    vertical[r][cols] = true;
  }
  for (let c = 0; c < cols; c++) {
    horizontal[0][c] = true;
    horizontal[rows][c] = true;
  }

  const walls: WallRect[] = [
    { x: 0, y: 0, w: width, h: wt, highWall: true },
    { x: 0, y: height - wt, w: width, h: wt, highWall: true },
    { x: 0, y: 0, w: wt, h: height, highWall: true },
    { x: width - wt, y: 0, w: wt, h: height, highWall: true },
  ];

  // Mirror every left-half wall horizontally across center X = width / 2
  for (const w of leftHalfWalls) {
    walls.push({ x: w.x, y: w.y, w: w.w, h: w.h, highWall: Boolean(w.highWall) });
    const mirrorX = width - (w.x + w.w);
    walls.push({ x: mirrorX, y: w.y, w: w.w, h: w.h, highWall: Boolean(w.highWall) });
  }

  for (const w of centerWalls) {
    walls.push({ x: w.x, y: w.y, w: w.w, h: w.h, highWall: Boolean(w.highWall) });
  }

  // Mark approximate grid wall edges for bot pathfinding awareness
  for (const w of walls) {
    if (w.x <= wt || w.y <= wt || w.x + w.w >= width - wt || w.y + w.h >= height - wt) continue;
    if (w.h > w.w) {
      const col = Math.max(1, Math.min(cols - 1, Math.round((w.x + w.w / 2) / cellSize)));
      const rStart = Math.max(0, Math.floor(w.y / cellSize));
      const rEnd = Math.min(rows - 1, Math.floor((w.y + w.h) / cellSize));
      for (let r = rStart; r <= rEnd; r++) vertical[r][col] = true;
    } else {
      const row = Math.max(1, Math.min(rows - 1, Math.round((w.y + w.h / 2) / cellSize)));
      const cStart = Math.max(0, Math.floor(w.x / cellSize));
      const cEnd = Math.min(cols - 1, Math.floor((w.x + w.w) / cellSize));
      for (let c = cStart; c <= cEnd; c++) horizontal[row][c] = true;
    }
  }

  return {
    id,
    name,
    subtitle,
    maze: {
      cols,
      rows,
      cellSize,
      wallThickness: wt,
      width,
      height,
      vertical,
      horizontal,
      walls,
    },
    leftSpawn: { x: 112, y: height / 2 },
    rightSpawn: { x: width - 112, y: height / 2 },
  };
}

export interface TournamentArenaMeta {
  id: string;
  name: string;
  subtitle: string;
  build: () => TournamentArenaBuild;
}

export const TOURNAMENT_ARENAS: TournamentArenaMeta[] = [
  {
    id: 'coliseum',
    name: 'Колізей',
    subtitle: 'Центральний бункер і 4 тактичні колони',
    build: () =>
      buildSymmetricArena(
        'coliseum',
        'Колізей',
        'Центральний бункер і 4 тактичні колони',
        [
          // Spawn protective cover (low walls: lobbing-friendly)
          { x: 230, y: 240, w: 18, h: 192, highWall: false },
          // Upper & lower flanking pillars
          { x: 370, y: 120, w: 68, h: 24, highWall: false },
          { x: 370, y: 528, w: 68, h: 24, highWall: false },
        ],
        [
          // Central reinforced bunker pillar
          { x: 540, y: 276, w: 72, h: 120, highWall: true },
          // Top/bottom mid dividers
          { x: 566, y: 80, w: 20, h: 100, highWall: false },
          { x: 566, y: 492, w: 20, h: 100, highWall: false },
        ]
      ),
  },
  {
    id: 'crossroads',
    name: 'Перехрестя',
    subtitle: 'Дзеркальні L-укриття й відкритий центр',
    build: () =>
      buildSymmetricArena(
        'crossroads',
        'Перехрестя',
        'Дзеркальні L-укриття й відкритий центр',
        [
          // Top-left L cover
          { x: 260, y: 125, w: 120, h: 18, highWall: false },
          { x: 260, y: 125, w: 18, h: 115, highWall: false },
          // Bottom-left L cover
          { x: 260, y: 529, w: 120, h: 18, highWall: false },
          { x: 260, y: 432, w: 18, h: 115, highWall: false },
          // Inner high flank wall
          { x: 430, y: 266, w: 24, h: 140, highWall: true },
        ],
        [
          { x: 548, y: 150, w: 56, h: 22, highWall: false },
          { x: 548, y: 500, w: 56, h: 22, highWall: false },
        ]
      ),
  },
  {
    id: 'outpost',
    name: 'Форпост',
    subtitle: 'Дві лінії оборони для мінометів і проривів',
    build: () =>
      buildSymmetricArena(
        'outpost',
        'Форпост',
        'Дві лінії оборони для мінометів і проривів',
        [
          { x: 245, y: 110, w: 18, h: 160, highWall: false },
          { x: 245, y: 402, w: 18, h: 160, highWall: false },
          { x: 410, y: 215, w: 20, h: 242, highWall: false },
        ],
        [
          { x: 556, y: 95, w: 40, h: 90, highWall: true },
          { x: 556, y: 487, w: 40, h: 90, highWall: true },
        ]
      ),
  },
  {
    id: 'mirror',
    name: 'Дзеркало',
    subtitle: 'Коридори для рикошетів і обходу з флангу',
    build: () =>
      buildSymmetricArena(
        'mirror',
        'Дзеркало',
        'Коридори для рикошетів і обходу з флангу',
        [
          { x: 220, y: 190, w: 140, h: 18, highWall: false },
          { x: 220, y: 464, w: 140, h: 18, highWall: false },
          { x: 420, y: 90, w: 22, h: 155, highWall: true },
          { x: 420, y: 427, w: 22, h: 155, highWall: true },
        ],
        [
          { x: 526, y: 325, w: 100, h: 22, highWall: false },
        ]
      ),
  },
  {
    id: 'bastion',
    name: 'Бастіон',
    subtitle: 'Укріплені кутові каземати й швидкий центр',
    build: () =>
      buildSymmetricArena(
        'bastion',
        'Бастіон',
        'Укріплені кутові каземати й швидкий центр',
        [
          { x: 290, y: 270, w: 26, h: 132, highWall: true },
          { x: 185, y: 120, w: 96, h: 18, highWall: false },
          { x: 185, y: 534, w: 96, h: 18, highWall: false },
          { x: 440, y: 185, w: 80, h: 18, highWall: false },
          { x: 440, y: 469, w: 80, h: 18, highWall: false },
        ],
        []
      ),
  },
  {
    id: 'proving_ground',
    name: 'Дуельний Полігон',
    subtitle: 'Мінімалістичні колони для чистої стрільби',
    build: () =>
      buildSymmetricArena(
        'proving_ground',
        'Дуельний Полігон',
        'Мінімалістичні колони для чистої стрільби',
        [
          { x: 310, y: 175, w: 46, h: 46, highWall: false },
          { x: 310, y: 451, w: 46, h: 46, highWall: false },
          { x: 455, y: 311, w: 50, h: 50, highWall: true },
        ],
        [
          { x: 558, y: 140, w: 36, h: 36, highWall: false },
          { x: 558, y: 496, w: 36, h: 36, highWall: false },
        ]
      ),
  },
];
