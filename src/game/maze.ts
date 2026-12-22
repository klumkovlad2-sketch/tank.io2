import { MazeGrid, WallRect } from './types';

function randInt(max: number): number {
  return Math.floor(Math.random() * max);
}

/**
 * Generates a connected procedural maze with extra carved loops for tactical .io tank battles.
 */
export function generateMaze(cols: number, rows: number, cellSize = 96, wallThickness = 8): MazeGrid {
  const vertical: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols + 1 }, () => true)
  );
  const horizontal: boolean[][] = Array.from({ length: rows + 1 }, () =>
    Array.from({ length: cols }, () => true)
  );

  // Randomized DFS spanning tree
  const visited: boolean[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false)
  );

  const stack: Array<{ c: number; r: number }> = [];
  const startC = randInt(cols);
  const startR = randInt(rows);
  visited[startR][startC] = true;
  stack.push({ c: startC, r: startR });

  const dirs = [
    { dc: 1, dr: 0 },
    { dc: -1, dr: 0 },
    { dc: 0, dr: 1 },
    { dc: 0, dr: -1 },
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors: Array<{ c: number; r: number; dc: number; dr: number }> = [];

    for (const d of dirs) {
      const nc = cur.c + d.dc;
      const nr = cur.r + d.dr;
      if (nc >= 0 && nc < cols && nr >= 0 && nr < rows && !visited[nr][nc]) {
        neighbors.push({ c: nc, r: nr, dc: d.dc, dr: d.dr });
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const next = neighbors[randInt(neighbors.length)];
    if (next.dc === 1) vertical[cur.r][cur.c + 1] = false;
    else if (next.dc === -1) vertical[cur.r][cur.c] = false;
    else if (next.dr === 1) horizontal[cur.r + 1][cur.c] = false;
    else if (next.dr === -1) horizontal[cur.r][cur.c] = false;

    visited[next.r][next.c] = true;
    stack.push({ c: next.c, r: next.r });
  }

  // Carve ~32% of remaining interior walls to create open arenas & flanking loops
  const extraRemoveChance = 0.34;
  for (let r = 0; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      if (vertical[r][c] && Math.random() < extraRemoveChance) {
        vertical[r][c] = false;
      }
    }
  }
  for (let r = 1; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (horizontal[r][c] && Math.random() < extraRemoveChance) {
        horizontal[r][c] = false;
      }
    }
  }

  // Eliminate 1x1 completely boxed-in anomalies (guaranteed by DFS, already connected)
  // Also occasionally remove a wall around dead-ends so play flows fast
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const closedCount =
        (vertical[r][c] ? 1 : 0) +
        (vertical[r][c + 1] ? 1 : 0) +
        (horizontal[r][c] ? 1 : 0) +
        (horizontal[r + 1][c] ? 1 : 0);
      if (closedCount >= 3 && Math.random() < 0.45) {
        const candidates: Array<() => void> = [];
        if (c > 0 && vertical[r][c]) candidates.push(() => (vertical[r][c] = false));
        if (c < cols - 1 && vertical[r][c + 1]) candidates.push(() => (vertical[r][c + 1] = false));
        if (r > 0 && horizontal[r][c]) candidates.push(() => (horizontal[r][c] = false));
        if (r < rows - 1 && horizontal[r + 1][c]) candidates.push(() => (horizontal[r + 1][c] = false));
        if (candidates.length > 0) candidates[randInt(candidates.length)]();
      }
    }
  }

  const width = cols * cellSize;
  const height = rows * cellSize;
  const half = wallThickness / 2;
  const walls: WallRect[] = [];

  // Merge contiguous horizontal runs for crisp rendering and fewer collision checks
  for (let r = 0; r <= rows; r++) {
    const isOuter = r === 0 || r === rows;
    let runStart = -1;
    for (let c = 0; c <= cols; c++) {
      const hasWall = c < cols && horizontal[r][c];
      if (hasWall && runStart === -1) {
        runStart = c;
      } else if (!hasWall && runStart !== -1) {
        const len = c - runStart;
        if (!isOuter && len >= 3 && Math.random() < 0.22) {
          // Split long interior wall to spawn a reinforced highWall bunker segment
          const hiIdx = randInt(len);
          for (let k = runStart; k < c; k++) {
            walls.push({
              x: k * cellSize - half,
              y: r * cellSize - half,
              w: cellSize + wallThickness,
              h: wallThickness,
              highWall: k - runStart === hiIdx,
            });
          }
        } else {
          walls.push({
            x: runStart * cellSize - half,
            y: r * cellSize - half,
            w: len * cellSize + wallThickness,
            h: wallThickness,
            highWall: isOuter || Math.random() < 0.08,
          });
        }
        runStart = -1;
      }
    }
  }

  // Merge contiguous vertical runs
  for (let c = 0; c <= cols; c++) {
    const isOuter = c === 0 || c === cols;
    let runStart = -1;
    for (let r = 0; r <= rows; r++) {
      const hasWall = r < rows && vertical[r][c];
      if (hasWall && runStart === -1) {
        runStart = r;
      } else if (!hasWall && runStart !== -1) {
        const len = r - runStart;
        if (!isOuter && len >= 3 && Math.random() < 0.22) {
          const hiIdx = randInt(len);
          for (let k = runStart; k < r; k++) {
            walls.push({
              x: c * cellSize - half,
              y: k * cellSize - half,
              w: wallThickness,
              h: cellSize + wallThickness,
              highWall: k - runStart === hiIdx,
            });
          }
        } else {
          walls.push({
            x: c * cellSize - half,
            y: runStart * cellSize - half,
            w: wallThickness,
            h: len * cellSize + wallThickness,
            highWall: isOuter || Math.random() < 0.08,
          });
        }
        runStart = -1;
      }
    }
  }

  // Add 1-3 sturdy reinforced bunker pillars inside medium+ arenas that block flight & mortar fire
  const pillarCount = cols >= 14 ? 3 : cols >= 10 ? 2 : 1;
  for (let p = 0; p < pillarCount; p++) {
    const pc = 1 + randInt(Math.max(1, cols - 2));
    const pr = 1 + randInt(Math.max(1, rows - 2));
    const px = (pc + 0.5) * cellSize - 18;
    const py = (pr + 0.5) * cellSize - 18;
    walls.push({ x: px, y: py, w: 36, h: 36, highWall: true });
  }

  return {
    cols,
    rows,
    cellSize,
    wallThickness,
    width,
    height,
    vertical,
    horizontal,
    walls,
  };
}

export function canMoveBetweenCells(
  maze: MazeGrid,
  c1: number,
  r1: number,
  c2: number,
  r2: number
): boolean {
  if (c2 < 0 || c2 >= maze.cols || r2 < 0 || r2 >= maze.rows) return false;
  if (c2 === c1 + 1 && r2 === r1) return !maze.vertical[r1][c1 + 1];
  if (c2 === c1 - 1 && r2 === r1) return !maze.vertical[r1][c1];
  if (r2 === r1 + 1 && c2 === c1) return !maze.horizontal[r1 + 1][c1];
  if (r2 === r1 - 1 && c2 === c1) return !maze.horizontal[r1][c1];
  return false;
}

/**
 * BFS shortest path between two grid cells (returns steps excluding start cell).
 */
export function findCellPath(
  maze: MazeGrid,
  startC: number,
  startR: number,
  goalC: number,
  goalR: number
): Array<{ c: number; r: number }> {
  const sc = Math.max(0, Math.min(maze.cols - 1, startC));
  const sr = Math.max(0, Math.min(maze.rows - 1, startR));
  const gc = Math.max(0, Math.min(maze.cols - 1, goalC));
  const gr = Math.max(0, Math.min(maze.rows - 1, goalR));
  if (sc === gc && sr === gr) return [];

  const total = maze.cols * maze.rows;
  const prev = new Int32Array(total).fill(-1);
  const visited = new Uint8Array(total);
  const queue: number[] = [];

  const idx = (c: number, r: number) => r * maze.cols + c;
  const startIdx = idx(sc, sr);
  const goalIdx = idx(gc, gr);

  visited[startIdx] = 1;
  queue.push(startIdx);

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur === goalIdx) {
      found = true;
      break;
    }
    const cc = cur % maze.cols;
    const cr = Math.floor(cur / maze.cols);

    for (const [dc, dr] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (!canMoveBetweenCells(maze, cc, cr, nc, nr)) continue;
      const nIdx = idx(nc, nr);
      if (visited[nIdx]) continue;
      visited[nIdx] = 1;
      prev[nIdx] = cur;
      queue.push(nIdx);
    }
  }

  if (!found) return [];
  const path: Array<{ c: number; r: number }> = [];
  let cur = goalIdx;
  while (cur !== startIdx && cur !== -1) {
    path.push({ c: cur % maze.cols, r: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  path.reverse();
  return path;
}
