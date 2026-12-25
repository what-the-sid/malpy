// Run with: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { LESSONS } from "./lessons.js";

/** Steps like those from turtle.py: a number moves, "L90" or "R90" turns. */
function draw(...moves) {
  let [x, y, heading] = [0, 0, 0];
  return moves.flatMap((move) => {
    if (typeof move === "string") {
      heading += (move[0] === "L" ? 1 : -1) * Number(move.slice(1));
      return [["turn", 0, heading, 0]];
    }
    const angle = (heading * Math.PI) / 180;
    const from = [x, y];
    x += move * Math.cos(angle);
    y += move * Math.sin(angle);
    return [["line", 0, ...from, x, y, heading, "black", 1, 0]];
  });
}
const [line, corner, square] = LESSONS.map((lesson) => lesson.check);
const sides = (n, turn = "R90") => Array(n).fill([100, turn]).flat();

test("every question has one right answer", () => {
  for (const { question } of LESSONS) {
    assert.equal(question.options.filter((option) => option.right).length, 1);
  }
});

test("lesson 1: a line of 150", () => {
  assert.equal(line(draw(150)), "");
  assert.equal(line(draw(50, 100)), "");
  assert.match(line(draw(50)), /50/);
  assert.ok(line(draw(150, "R90", 10)));
  assert.ok(line([]));
});

test("lesson 2: a corner", () => {
  assert.equal(corner(draw(100, "R90", 100)), "");
  assert.equal(corner(draw(100, "L90", 100)), "");
  assert.ok(corner(draw(100)));
  assert.ok(corner(draw(100, "R45", 100)));
  assert.ok(corner(draw(100, "R90", 50)));
  assert.ok(corner(draw(...sides(3))));
});

test("lesson 3: a square made with a loop", () => {
  assert.equal(square(draw(...sides(4)), "4 thavana:"), "");
  assert.equal(square(draw(...sides(4, "L90")), "for _ in range(4):"), "");
  assert.match(square(draw(...sides(4)), "# thavana\nmunnottu 100"), /4 thavana:/);
  assert.match(square(draw(...sides(3)), "3 thavana:"), /3 aanu/);
  assert.ok(square(draw(...sides(4, "R60")), "4 thavana:"));
  assert.ok(square(draw(100, "R90", 50, "R90", 100, "R90", 50), "4 thavana:"));
  assert.ok(square(draw(100, 100, 100, 100), "4 thavana:"));
});
