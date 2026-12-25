// Glowtail rules. No screen or keyboard code here, so Node can test it.
// Same rules as the C++ console version in ../console.
(function (root) {
  "use strict";

  const POINTS = 10;
  const MOTH_POINTS = 50;
  const MOTH_STEPS = 45;

  const SPEEDS = { calm: 170, lively: 130, frantic: 95 };

  function line(x, y, dx, dy, n) {
    return Array.from({ length: n }, (_, i) => ({ x: x + dx * i, y: y + dy * i }));
  }

  // Rock layouts scale with the board, and always leave the start row clear.
  const LEVELS = {
    meadow: { name: "Open meadow", rocks: () => [] },
    stones: {
      name: "Stepping stones",
      rocks(w, h) {
        const out = [];
        for (const fx of [0.22, 0.5, 0.76]) {
          for (const fy of [0.22, 0.74]) {
            const x = Math.round(w * fx) - 1;
            const y = Math.round(h * fy) - 1;
            out.push({ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 });
          }
        }
        return out;
      },
    },
    hedges: {
      name: "Twin hedges",
      rocks(w, h) {
        const n = Math.floor(w * 0.6);
        const x = Math.floor((w - n) / 2);
        return [...line(x, Math.floor(h * 0.3), 1, 0, n), ...line(x, Math.ceil(h * 0.7), 1, 0, n)];
      },
    },
    crossing: {
      name: "Crossroads",
      rocks(w, h) {
        const cx = Math.floor(w / 2);
        const cy = Math.floor(h / 2);
        const v = Math.floor(h * 0.28);
        const a = Math.floor(w * 0.22);
        return [
          ...line(cx, 3, 0, 1, v),
          ...line(cx, h - 3 - v, 0, 1, v),
          ...line(3, cy - 3, 1, 0, a),
          ...line(w - 3 - a, cy + 3, 1, 0, a),
        ];
      },
    },
  };

  const key = (p) => p.x + "," + p.y;

  function createGame(options = {}) {
    const width = options.width || 50;
    const height = options.height || 25;
    const wrap = !!options.wrap;
    const level = LEVELS[options.level] ? options.level : "meadow";
    const base = SPEEDS[options.speed] || SPEEDS.lively;
    const random = options.random || Math.random;

    const rocks = LEVELS[level].rocks(width, height);
    const rockSet = new Set(rocks.map(key));

    const game = {
      width, height, wrap, level, rocks,
      worm: [], previous: [], food: null, moth: null,
      score: 0, eaten: 0, over: false, won: false,
    };

    let dir, turns, growth;

    function occupied(cell) {
      return game.worm.some((p) => p.x === cell.x && p.y === cell.y);
    }

    // A random free cell strictly inside the walls, or null if none is left.
    function freeCell(avoid) {
      const taken = new Set([...game.worm.map(key), ...rockSet, ...avoid.filter(Boolean).map(key)]);
      const cells = [];
      for (let y = 1; y <= height - 2; y++) {
        for (let x = 1; x <= width - 2; x++) {
          if (!taken.has(x + "," + y)) cells.push({ x, y });
        }
      }
      return cells.length ? cells[Math.floor(random() * cells.length)] : null;
    }

    game.restart = function () {
      game.worm = [{ x: Math.floor(width / 2), y: Math.floor(height / 2) }];
      game.previous = game.worm.slice();
      dir = { x: 0, y: 0 };
      turns = [];
      growth = 0;
      game.score = 0;
      game.eaten = 0;
      game.over = false;
      game.won = false;
      game.moth = null;
      game.food = freeCell([]);
    };

    // Up to two turns are queued. A worm longer than one cannot reverse.
    game.turn = function (dx, dy) {
      if (turns.length >= 2) return;
      const last = turns.length ? turns[turns.length - 1] : dir;
      if (last.x === dx && last.y === dy) return;
      if (last.x === -dx && last.y === -dy && game.worm.length + growth > 1) return;
      turns.push({ x: dx, y: dy });
    };

    game.moving = () => turns.length > 0 || dir.x !== 0 || dir.y !== 0;

    game.delay = function () {
      const stage = Math.floor(game.eaten / 5);
      return Math.max(Math.round(base * 0.46), base - stage * 8);
    };

    game.step = function () {
      if (game.over) return "over";
      if (!game.moving()) return "waiting";
      if (turns.length) dir = turns.shift();

      const next = { x: game.worm[0].x + dir.x, y: game.worm[0].y + dir.y };
      const hitWall = next.x <= 0 || next.x >= width - 1 || next.y <= 0 || next.y >= height - 1;
      if (hitWall) {
        if (!wrap) return crash();
        if (next.x <= 0) next.x = width - 2;
        if (next.x >= width - 1) next.x = 1;
        if (next.y <= 0) next.y = height - 2;
        if (next.y >= height - 1) next.y = 1;
      }

      if (rockSet.has(key(next))) return crash();
      // The tail moves out of the way unless the worm is growing.
      const solid = growth > 0 ? game.worm.length : game.worm.length - 1;
      for (let i = 0; i < solid; i++) {
        if (game.worm[i].x === next.x && game.worm[i].y === next.y) return crash();
      }

      game.previous = game.worm.slice();
      game.worm.unshift(next);
      if (growth > 0) growth--;
      else game.worm.pop();

      let result = "moved";
      if (game.moth) {
        if (next.x === game.moth.x && next.y === game.moth.y) {
          game.score += MOTH_POINTS;
          game.moth = null;
          result = "moth";
        } else if (--game.moth.steps <= 0) {
          game.moth = null;
        }
      }

      if (game.food && next.x === game.food.x && next.y === game.food.y) {
        game.score += POINTS;
        game.eaten++;
        growth++;
        game.food = freeCell([game.moth]);
        if (!game.food) {
          game.over = true;
          game.won = true;
          return "won";
        }
        if (game.eaten % 5 === 0 && !game.moth) {
          const cell = freeCell([game.food]);
          if (cell) game.moth = { ...cell, steps: MOTH_STEPS };
        }
        result = "ate";
      }
      return result;
    };

    function crash() {
      game.over = true;
      game.previous = game.worm.slice();
      return "crashed";
    }

    game.occupied = occupied;
    game.restart();
    return game;
  }

  const api = { createGame, LEVELS, SPEEDS, POINTS, MOTH_POINTS, MOTH_STEPS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Glowtail = api;
})(this);
