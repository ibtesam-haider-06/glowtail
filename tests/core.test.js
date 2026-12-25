// Run with:  node tests/core.test.js
const assert = require("node:assert");
const test = require("node:test");
const { createGame, LEVELS } = require("../web/core.js");

const park = (g) => (g.food = { x: 1, y: 1 });
const cx = 25, cy = 12;

test("stands still until a direction is given", () => {
  const g = createGame();
  assert.equal(g.step(), "waiting");
  assert.deepEqual(g.worm, [{ x: cx, y: cy }]);
});

test("eating scores, grows and places the next firefly off the body", () => {
  const g = createGame();
  g.food = { x: cx + 1, y: cy };
  g.turn(1, 0);
  assert.equal(g.step(), "ate");
  assert.equal(g.score, 10);
  assert.ok(!g.occupied(g.food));
  park(g);
  g.step();
  assert.equal(g.worm.length, 2);
  g.turn(-1, 0);
  g.step();
  assert.deepEqual(g.worm[0], { x: cx + 3, y: cy }, "no reversing");
});

test("solid walls end the game, sky walls teleport", () => {
  const solid = createGame();
  park(solid);
  solid.turn(1, 0);
  let result;
  for (let i = 0; i < 60 && result !== "crashed"; i++) result = solid.step();
  assert.equal(result, "crashed");
  assert.equal(solid.worm[0].x, 48);

  const open = createGame({ wrap: true });
  park(open);
  open.turn(1, 0);
  for (let i = 0; i < 48; i++) open.step();
  assert.deepEqual(open.worm[0], { x: cx, y: cy });
});

test("biting your own body ends the game", () => {
  const g = createGame();
  g.turn(1, 0);
  for (let i = 1; i <= 4; i++) {
    g.food = { x: cx + i, y: cy };
    g.step();
  }
  park(g);
  g.step();
  assert.equal(g.worm.length, 5);
  g.turn(0, 1);
  g.step();
  g.turn(-1, 0);
  g.step();
  g.turn(0, -1);
  assert.equal(g.step(), "crashed");
});

test("a golden moth appears after five fireflies and is worth 50", () => {
  const g = createGame();
  g.turn(1, 0);
  for (let i = 1; i <= 5; i++) {
    g.food = { x: cx + i, y: cy };
    g.moth = null;
    g.step();
  }
  assert.ok(g.moth);
  park(g);
  g.moth = { x: cx + 6, y: cy, steps: 10 };
  const before = g.score;
  assert.equal(g.step(), "moth");
  assert.equal(g.score, before + 50);
});

test("every level keeps the start clear and fireflies off rocks and walls", () => {
  for (const level of Object.keys(LEVELS)) {
    for (const [width, height] of [[50, 25], [22, 26]]) {
      const g = createGame({ level, width, height });
      const start = g.worm[0];
      const rocks = new Set(g.rocks.map((r) => r.x + "," + r.y));
      for (let dx = -3; dx <= 3; dx++) {
        assert.ok(!rocks.has(start.x + dx + "," + start.y), `${level} ${width}x${height} start row`);
      }
      for (const r of g.rocks) {
        assert.ok(r.x >= 1 && r.x <= width - 2 && r.y >= 1 && r.y <= height - 2, `${level} rock inside`);
      }
      for (let i = 0; i < 500; i++) {
        g.restart();
        const f = g.food;
        assert.ok(f.x >= 1 && f.x <= width - 2 && f.y >= 1 && f.y <= height - 2);
        assert.ok(!rocks.has(f.x + "," + f.y));
      }
    }
  }
});
