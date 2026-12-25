// Run with: npm test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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

// Lessons 4 to 10 are tested with real programs, run by Malpy itself.
const SQUARE = "ith chathuram(valippam):\n    4 thavana:\n        munnottu valippam\n        valathottu 90\n";
const PETAL = "ith ithal(valippam):\n    niraykku\n    2 thavana:\n        vattam valippam, 60\n        idathottu 120\n    niranju\n";
const layer = (colour, size, count = 8, angle = `360 / ${count}`) =>
  `niram ${colour}\n${count} thavana:\n    ithal(${size})\n    idathottu ${angle}\n`;
const dots = (body) => `uyarthu\n1 muthal 6 vare oro n:\n${body}    pulli 30\n    munnottu 40\n`;
const alternate = (a, b) => `    n % 2 0 aanengil:\n        niram ${a}\n    allengil:\n        niram ${b}\n`;
const side = "    munnottu 100\n    valathottu 90\n";

// lesson number, program, part of the hint ("" when it should pass)
const PROGRAMS = [
  [4, `niram chuvappu\nniraykku\n4 thavana:\n${side}niranju`, ""],
  [4, `niram chuvappu\nniraykku\n4 thavana:\n${side}`, "`niranju` venam"],
  [4, `niraykku\n4 thavana:\n${side}niranju`, "niram chuvappu"],
  [5, "valippam 120 aanu\n4 thavana:\n    munnottu valippam\n    valathottu 90", ""],
  [5, "4 thavana:\n    munnottu 120\n    valathottu 90", "peru ezhuthoo"],
  [5, "v 100 aanu\n4 thavana:\n    munnottu v\n    valathottu 90", "100 aanu"],
  [6, `${SQUARE}chathuram(50)\nchathuram(100)`, ""],
  [6, `${SQUARE}chathuram(100)\nchathuram(50)`, ""],
  [6, `${SQUARE}chathuram(50)`, "chathuram(100)"],
  [6, SQUARE, "vilikkanam"],
  [7, `${SQUARE}1 muthal 5 vare oro n:\n    chathuram(n * 20)`, ""],
  [7, `${SQUARE}5 thavana:\n    chathuram(20)`, "ore valippam"],
  [7, `${SQUARE}1 muthal 5 vare oro n:\n    chathuram(n * 10)`, "10, 20, 30"],
  [7, `${SQUARE}${[20, 40, 60, 80, 100].map((n) => `chathuram(${n})`).join("\n")}`, "cheruthaakkoo"],
  [8, dots(alternate("manja", "chuvappu")), ""],
  [8, dots(alternate("neela", "pacha")), "manja"],
  [8, dots("    niram [chuvappu, manja][n % 2]\n"), "aanengil"],
  [9, PETAL + layer("chuvappu", 150) + layer("manja", 90, 16), ""],
  [9, PETAL + layer("chuvappu", 150), "Oru adukku aayi"],
  [9, PETAL + layer("chuvappu", 90) + layer("manja", 150), "Valiya adukku aadyam"],
  [9, PETAL + layer("chuvappu", 150, 8, 10), "chuttum"],
  [10, PETAL + layer("chuvappu", 150) + layer("manja", 90), ""],
];
const programs = [
  ...PROGRAMS.map(([, code]) => `chithram konduvaa\n${code}`),
  ...LESSONS.map((lesson) => lesson.start),
];
const drawn = JSON.parse(
  execFileSync(
    "python3",
    ["-Bc", "import json, sys; from test_malpy import draw; print(json.dumps([draw(p) for p in json.load(sys.stdin)]))"],
    { cwd: new URL("../../../runner", import.meta.url), input: JSON.stringify(programs), maxBuffer: 1e8 },
  ),
);

test("lessons 4 to 10: right and wrong programs", () => {
  PROGRAMS.forEach(([number, code, hint], i) => {
    const found = LESSONS[number - 1].check(drawn[i], code, number === 10 ? "py" : "mal");
    if (hint) assert.ok(found.includes(hint), `lesson ${number}: ${found}\n${code}`);
    else assert.equal(found, "", `lesson ${number}\n${code}`);
  });
});

test("no lesson passes before it is changed", () => {
  LESSONS.forEach((lesson, i) => {
    assert.ok(lesson.check(drawn[PROGRAMS.length + i], lesson.start, "py"), lesson.file);
  });
});

test("lesson 10 is written in Python", () => {
  assert.match(LESSONS[9].check(drawn[PROGRAMS.length - 1], "", "mal"), /Python/);
});
