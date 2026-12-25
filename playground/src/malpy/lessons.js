// The lessons. `check(steps, code)` looks at what the program drew (the steps
// from turtle.py) and returns a hint, or "" when the task is done.

const near = (a, b) => Math.abs(a - b) < 0.5;

/** The visible lines, with straight continuations joined into one. */
function lines(steps) {
  const found = [];
  for (const [kind, , x0, y0, x1, y1, , color] of steps) {
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (kind !== "line" || !color || !length) continue;
    const angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
    const last = found.at(-1);
    if (last && near(last.x, x0) && near(last.y, y0) && near(turn(last.angle, angle), 0)) {
      Object.assign(last, { x: x1, y: y1, length: last.length + length });
    } else found.push({ fromX: x0, fromY: y0, x: x1, y: y1, angle, length });
  }
  return found;
}

/** Degrees from one direction to another, -180 to 180. Left turns are positive. */
function turn(from, to) {
  return ((to - from + 540) % 360) - 180;
}

const joined = (all) =>
  all.every((line, i) => !i || (near(all[i - 1].x, line.fromX) && near(all[i - 1].y, line.fromY)));

export const LESSONS = [
  {
    file: "lesson1.mal",
    title: "Oru vara",
    text: [
      "`chithram konduvaa` varaykkaanulla vaakkukal kondu varum. Athu eppozhum aadyam venam.",
      "`munnottu 100` ennaal arrow 100 steps munnottu pokum. Pokunna vazhiyil oru vara varum.",
    ],
    question: {
      ask: "Ee code varaykkunna varayude neelam ethra?",
      code: "munnottu 50\nmunnottu 100",
      options: [{ label: "50" }, { label: "100" }, { label: "150", right: true }],
      why: "50 um 100 um cherthaal 150.",
      hint: "Oro line-um arrow-ne veendum munnottu neekkum.",
    },
    task: "150 neelamulla oru vara varaykkuka.",
    start: "# Paadam 1: oru vara\nchithram konduvaa\n\nmunnottu 50\n",
    check(steps) {
      const all = lines(steps);
      if (!all.length) return "Vara onnum kandilla. `munnottu 150` ezhuthi nokkoo.";
      if (all.length > 1) return "Oru nere vara maathram mathi. Thiriyenda.";
      if (!near(all[0].length, 150)) return `Ippol neelam ${Math.round(all[0].length)} aanu. 150 venam.`;
      return "";
    },
  },
  {
    file: "lesson2.mal",
    title: "Oru moola",
    text: [
      "`valathottu 90` arrow-ne valathottu thirikkum. `idathottu 90` idathottu thirikkum.",
      "Thiriyumbol arrow neengilla. Vara venamenkil athinu shesham `munnottu` venam.",
    ],
    question: {
      ask: "Ee code enthu varaykkum?",
      code: "munnottu 100\nidathottu 90\nmunnottu 50",
      options: [
        { label: "Valathottu poyi, pinne thaazhottu", shape: [[0, 0], [100, 0], [100, -50]] },
        { label: "Valathottu poyi, pinne mukalilottu", shape: [[0, 0], [100, 0], [100, 50]], right: true },
        { label: "Oru nere vara", shape: [[0, 0], [150, 0]] },
      ],
      why: "Arrow valathottu nokkumbol athinte idathu vasham mukalil aanu.",
      hint: "Arrow aadyam valathottu nokkunnu. Appol athinte idathu vasham evide?",
    },
    task: "Oru moola varaykkuka: 100 neelamulla randu varakal, idayil 90 degree thiriv.",
    start: "# Paadam 2: oru moola\nchithram konduvaa\n\nmunnottu 100\n",
    check(steps) {
      const all = lines(steps);
      if (!all.length) return "Vara onnum kandilla. `munnottu 100` il thudangoo.";
      if (all.length === 1) return "Oru vara aayi. Ini `valathottu 90`, pinne veendum `munnottu 100`.";
      if (all.length > 2) return `Randu varakal mathi. Ippol ${all.length} undu.`;
      if (!joined(all)) return "Randu varakalum thammil thodanam.";
      if (!near(Math.abs(turn(all[0].angle, all[1].angle)), 90)) return "Thiriv 90 aakkanam: `valathottu 90`.";
      if (!all.every((line) => near(line.length, 100))) return "Randu varakalkkum 100 neelam venam.";
      return "";
    },
  },
  {
    file: "lesson3.mal",
    title: "Chathuram",
    text: [
      "`4 thavana:` ennaal athinu thaazhe ulla lines 4 thavana nadakkum.",
      "Aavarthikkenda lines-inu munpil 4 spaces venam. `:` kazhinju Enter adichaal athu thaane varum.",
    ],
    question: {
      ask: "Ee code enthu varaykkum?",
      code: "3 thavana:\n    munnottu 100\n    valathottu 90",
      options: [
        { label: "Chathuram", shape: [[0, 0], [100, 0], [100, -100], [0, -100], [0, 0]] },
        { label: "Moonnu vasham", shape: [[0, 0], [100, 0], [100, -100], [0, -100]], right: true },
        { label: "Thrikonam", shape: [[0, 0], [100, 0], [50, -87], [0, 0]] },
      ],
      why: "Moonnu thavana aayathukondu moonnu vasham maathram. Oru vasham baakki.",
      hint: "Ethra thavana `munnottu` nadakkum? Oro thavanayum thiriv ethra?",
    },
    task: "`thavana` upayogichu oru chathuram varaykkuka. Neelam ethra venamenkilum aakaam.",
    start: "# Paadam 3: chathuram\nchithram konduvaa\n\nmunnottu 100\nvalathottu 90\n",
    check(steps, code) {
      const all = lines(steps);
      if (!all.length) return "Vara onnum kandilla. `munnottu 100` il thudangoo.";
      if (all.length !== 4) return `Chathurathinu 4 vasham venam. Ippol ${all.length} aanu.`;
      const turns = all.slice(1).map((line, i) => turn(all[i].angle, line.angle));
      if (!turns.every((angle) => near(Math.abs(angle), 90) && near(angle, turns[0]))) {
        return "Oro moolayilum ore vashathottu 90 thiriyanam.";
      }
      if (!joined(all) || !all.every((line) => near(line.length, all[0].length))) {
        return "Naalu vashangalkkum ore neelam venam.";
      }
      const words = code.replace(/#.*/g, "");
      if (!/thavana|തവണ|\boro\b|ഓരോ|\b(for|while)\b/.test(words)) {
        return "Chathuram sheriyaayi! Ini `4 thavana:` upayogichu cheruthaakkoo.";
      }
      return "";
    },
  },
];

const KEY = "malpy-lessons";

/** The files of the lessons this visitor has finished. */
export function loadFinished() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function saveFinished(files) {
  try {
    localStorage.setItem(KEY, JSON.stringify(files));
  } catch {
    // private browsing: progress lasts until the page is closed
  }
}
