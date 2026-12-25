// The lessons. `check(steps, code, side)` looks at what the program drew (the
// steps from turtle.py), its Malayalam code and the side it was written on
// ("mal" or "py"). It returns a hint, or "" when the task is done.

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

/** What stops these lines from being one square, or "". */
function squareHint(all) {
  if (!all.length) return "Vara onnum kandilla. `munnottu 100` il thudangoo.";
  if (all.length !== 4) return `Chathurathinu 4 vasham venam. Ippol ${all.length} aanu.`;
  const turns = all.slice(1).map((line, i) => turn(all[i].angle, line.angle));
  if (!turns.every((angle) => near(Math.abs(angle), 90) && near(angle, turns[0]))) {
    return "Oro moolayilum ore vashathottu 90 thiriyanam.";
  }
  if (!joined(all) || !all.every((line) => near(line.length, all[0].length))) {
    return "Naalu vashangalkkum ore neelam venam.";
  }
  return "";
}

/** The sizes of squares drawn one after another, or null if something else is there. */
function squareSizes(all) {
  const sizes = [];
  for (let i = 0; i < all.length; i += 4) {
    if (squareHint(all.slice(i, i + 4))) return null;
    sizes.push(Math.round(all[i].length));
  }
  return sizes;
}

const uses = (code, words) => words.test(code.replace(/#.*/g, ""));
const LOOP = /thavana|തവണ|\boro\b|ഓരോ|\b(for|while)\b/;
const IF = /aanengil|aanenkil|anengil|aayal|ആണെങ്കിൽ|ആയാൽ|\bif\b/;
const DEF = /\bith\b|ഇത്|\bdef\b/;

/** What stops the filled petals from being a pookalam of two layers, or "". */
function pookalamHint(steps) {
  const layers = new Map(); // colour -> its petals: which way they point, how far
  for (const [kind, , , color, points] of steps) {
    if (kind !== "fill") continue;
    const [x, y] = points[0];
    const far = points.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) > Math.hypot(a[0] - x, a[1] - y) ? b : a));
    const petal = { angle: (Math.atan2(far[1] - y, far[0] - x) * 180) / Math.PI, size: Math.hypot(far[0] - x, far[1] - y) };
    layers.set(color, [...(layers.get(color) ?? []), petal]);
  }
  if (!layers.size) return "Niranja ithal onnum kandilla. `ithal(100)` vilichu nokkoo.";
  for (const petals of layers.values()) {
    if (petals.length < 8) return `Oro adukkilum 8 ithal enkilum venam. Ippol ${petals.length} aanu.`;
    const angles = petals.map(({ angle }) => (angle + 360) % 360).sort((a, b) => a - b);
    const gaps = angles.map((angle, i) => (i ? angle - angles[i - 1] : angle + 360 - angles.at(-1)));
    if (Math.max(...gaps) > 60) return "Ithalukal chuttum varanam. Oro ithalinum shesham `idathottu 360 / 8` pole thiriyanam.";
  }
  if (layers.size < 2) return "Oru adukku aayi! Ini vere niramulla cheriya oru adukku koodi venam.";
  const sizes = [...layers.values()].map((petals) => petals[0].size);
  if (sizes.some((size, i) => i && size >= sizes[i - 1])) {
    return "Valiya adukku aadyam, cheriyathu pinne. Allenkil cheriyathu maranju pokum.";
  }
  return "";
}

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
      const hint = squareHint(lines(steps));
      if (hint) return hint;
      return uses(code, LOOP) ? "" : "Chathuram sheriyaayi! Ini `4 thavana:` upayogichu cheruthaakkoo.";
    },
  },
  {
    file: "lesson4.mal",
    title: "Niram",
    text: [
      "`niram chuvappu` ennaal pinne varaykkunnathellaam chuvappu aakum.",
      "Ullil niram venamenkil varaykkunnathinu munpu `niraykku`, theerumbol `niranju`.",
    ],
    question: {
      ask: "Ee chathurathinte ullil niram varumo?",
      code: "niram neela\n4 thavana:\n    munnottu 100\n    valathottu 90",
      options: [{ label: "Illa, vara maathram neela", right: true }, { label: "Varum" }],
      why: "Ullil niram varaan `niraykku` um `niranju` um venam.",
      hint: "`niraykku` evideyenkilum undo?",
    },
    task: "Ullil chuvappu niranja oru chathuram varaykkuka.",
    start: "# Paadam 4: niram\nchithram konduvaa\n\n4 thavana:\n    munnottu 100\n    valathottu 90\n",
    check(steps) {
      const hint = squareHint(lines(steps));
      if (hint) return hint;
      const fill = steps.find(([kind]) => kind === "fill");
      if (!fill) {
        return steps.some(([kind]) => kind === "begin")
          ? "Chathuram theernnathinu shesham `niranju` venam."
          : "Chathurathinu munpu `niraykku`, athinu shesham `niranju`.";
      }
      if (fill[4].length < 4) return "Chathuram muzhuvan `niraykku` inum `niranju` inum idayil venam.";
      return fill[3] === "red" ? "" : "Niranju! Ini niram maattoo: `niram chuvappu`. Athu `niraykku` inu munpu venam.";
    },
  },
  {
    file: "lesson5.mal",
    title: "Peru kodukkaam",
    text: [
      "`valippam 80 aanu` ennaal 80 enna number-inu `valippam` enna peru kodukkuka.",
      "Pinne number-inu pakaram aa peru ezhuthaam: `munnottu valippam`. Oridathu maattiyaal ellaayidathum maarum.",
    ],
    question: {
      ask: "Ee varayude neelam ethra?",
      code: "valippam 50 aanu\nvalippam 120 aanu\nmunnottu valippam",
      options: [{ label: "50" }, { label: "170" }, { label: "120", right: true }],
      why: "Avasaanam koduthathu maathram orkkum.",
      hint: "`aanu` koottunnilla. Pazhaya number-inu enthu pattum?",
    },
    task: "120 enna number-inu oru peru kodukkuka. Aa peru upayogichu 120 valippamulla chathuram varaykkuka.",
    start: "# Paadam 5: peru kodukkaam\nchithram konduvaa\n\n4 thavana:\n    munnottu 80\n    valathottu 90\n",
    check(steps, code) {
      const all = lines(steps);
      const hint = squareHint(all);
      if (hint) return hint;
      if (!near(all[0].length, 120)) return `Ippol valippam ${Math.round(all[0].length)} aanu. 120 venam.`;
      return uses(code, /(munnott\w*|മുന്നോട്ട്|\bforward|\bfd)\s*\(?\s*\d|\d\s*(munnott|മുന്നോട്ട്)/)
        ? "Valippam sheri! Ini `munnottu` inu shesham number-inu pakaram peru ezhuthoo."
        : "";
    },
  },
  {
    file: "lesson6.mal",
    title: "Puthiya vaakku",
    text: [
      "`ith chathuram(valippam):` ennaal `chathuram` enna puthiya vaakku undaakkuka. Athu cheyyendathu thaazhe ezhuthanam.",
      "Pinne `chathuram(50)` ennu vilikkumbol `valippam` 50 aakum.",
    ],
    question: {
      ask: "Ee code enthu varaykkum?",
      code: "ith vara(neelam):\n    munnottu neelam",
      options: [{ label: "Oru vara" }, { label: "Onnum varaykkilla", right: true }],
      why: "Vaakku undaakkiyathe ullu. `vara(100)` ennu vilikkanam.",
      hint: "`vara` ennu evideyenkilum vilikkunnundo?",
    },
    task: "Ee vaakkil oru thettundu: eppozhum 100 aanu. Athu sheriyaakki, 50 um 100 um valippamulla randu chathuram varaykkuka.",
    start: "# Paadam 6: puthiya vaakku\nchithram konduvaa\n\nith chathuram(valippam):\n    4 thavana:\n        munnottu 100\n        valathottu 90\n\nchathuram(50)\n",
    check(steps, code) {
      const all = lines(steps);
      if (!all.length) return "Onnum varachilla. `chathuram(50)` ennu vilikkanam.";
      const sizes = squareSizes(all);
      if (!sizes) return "Chathurangal maathram venam: 4 vasham, 90 thiriv.";
      if (!sizes.includes(50)) return "`chathuram(50)` vilichittum valippam 50 alla. `munnottu` inu shesham `valippam` ezhuthoo.";
      if (!sizes.includes(100)) return "50 sheri! Ini `chathuram(100)` koodi vilikkoo.";
      if (sizes.length > 2) return `Randu chathuram mathi. Ippol ${sizes.length} undu.`;
      return uses(code, DEF) ? "" : "Sheri! Pakshe `ith chathuram(valippam):` upayogichu cheyyoo.";
    },
  },
  {
    file: "lesson7.mal",
    title: "Valuthaayi varunna chathuram",
    text: [
      "`1 muthal 5 vare oro n:` ennaal thaazhe ulla lines 5 thavana nadakkum. `n` aadyam 1, pinne 2, angane 5 vare.",
      "`n * 20` ennaal n gunam 20. Appol valippam oro thavanayum koodum.",
    ],
    question: {
      ask: "Motham varayude neelam ethra?",
      code: "1 muthal 3 vare oro n:\n    munnottu n * 10",
      options: [{ label: "60", right: true }, { label: "30" }, { label: "10" }],
      why: "10 um 20 um 30 um cherthaal 60.",
      hint: "Oro thavanayum `n * 10` ethra? Moonnum koottoo.",
    },
    task: "20, 40, 60, 80, 100 valippamulla 5 chathuram varaykkuka. `chathuram` oru thavana maathram vilichaal mathi, loop-inte ullil.",
    start: "# Paadam 7: valuthaayi varunna chathuram\nchithram konduvaa\n\nith chathuram(valippam):\n    4 thavana:\n        munnottu valippam\n        valathottu 90\n\nchathuram(20)\n",
    check(steps, code) {
      const all = lines(steps);
      if (!all.length) return "Onnum varachilla. Loop-inte ullil `chathuram(n * 20)` vilikkoo.";
      const sizes = squareSizes(all);
      if (!sizes) return "Chathurangal maathram venam: 4 vasham, 90 thiriv.";
      if (sizes.length !== 5) return `5 chathuram venam. Ippol ${sizes.length} aanu.`;
      if (new Set(sizes).size === 1) return "Ellaam ore valippam. `chathuram(n * 20)` ennu nokkoo.";
      if ([...sizes].sort((a, b) => a - b).some((size, i) => size !== (i + 1) * 20)) {
        return `Ippol valippam ${sizes.join(", ")}. 20, 40, 60, 80, 100 venam.`;
      }
      const calls = code.replace(/#.*/g, "").match(/^\s*chathuram\(/gm) ?? [];
      return calls.length > 1 ? "Chathurangal sheri! Ini `1 muthal 5 vare oro n:` upayogichu cheruthaakkoo." : "";
    },
  },
  {
    file: "lesson8.mal",
    title: "Niram maari maari",
    text: [
      "`n 1 aanengil:` ennaal n 1 aanenkil maathram thaazhe ulla lines nadakkum. Allenkil `allengil:` inu thaazhe ullathu.",
      "`n % 2` ennaal n-ne 2 kondu harichaal ulla baakki. 2, 4, 6 inu athu 0 aanu. 1, 3, 5 inu athu 1.",
    ],
    question: {
      ask: "Moonnaamathe pulliyude niram ethu?",
      code: "1 muthal 4 vare oro n:\n    n % 2 0 aanengil:\n        niram chuvappu\n    allengil:\n        niram neela\n    pulli 20\n    munnottu 40",
      options: [{ label: "Chuvappu" }, { label: "Neela", right: true }],
      why: "3-ne 2 kondu harichaal baakki 1. 0 allaathathukondu `allengil`.",
      hint: "n 3 aakumbol `n % 2` ethra?",
    },
    task: "6 pulli varaykkuka: chuvappu, manja, chuvappu, manja ennu maari maari.",
    start: "# Paadam 8: niram maari maari\nchithram konduvaa\n\nuyarthu\n1 muthal 6 vare oro n:\n    niram chuvappu\n    pulli 30\n    munnottu 40\n",
    check(steps, code) {
      const dots = steps.filter(([kind]) => kind === "dot");
      if (dots.length !== 6) return `6 pulli venam. Ippol ${dots.length} aanu.`;
      if (dots.some((dot, i) => i && near(dot[2], dots[i - 1][2]) && near(dot[3], dots[i - 1][3]))) {
        return "Pullikal onninu mukalil onnaayi. Oro pullikkum shesham `munnottu 40` venam.";
      }
      const colours = dots.map((dot) => dot[5]);
      if (new Set(colours).size === 1) return "Ellaam ore niram. `n % 2 0 aanengil:` upayogichu nokkoo.";
      if (colours.some((colour, i) => i && colour === colours[i - 1])) return "Aduthadutha pullikalkku vere vere niram venam.";
      if (!colours.every((colour) => ["red", "yellow"].includes(colour))) return "Maari maari varunnundu! Ini nirangal `chuvappu` um `manja` um aakkoo.";
      return uses(code, IF) ? "" : "Pullikal sheri! Ini `aanengil:` upayogichu cheyyoo.";
    },
  },
  {
    file: "lesson9.mal",
    title: "Pookalam",
    text: [
      "`vattam 100, 60` muzhuvan vattam alla, 60 degree maathram. Angane randennam cherthaal oru ithal.",
      "Oru ithal, kurachu thiriv, veendum ithal. Motham 360 thirinjaal oru poovu.",
    ],
    question: {
      ask: "12 ithalulla poovil, oro ithalinum shesham ethra thiriyanam?",
      options: [{ label: "12" }, { label: "60" }, { label: "30", right: true }],
      why: "360 / 12 = 30.",
      hint: "12 thavana thirinjaal motham 360 aakanam.",
    },
    task: "Randu adukkulla pookalam varaykkuka: aadyam valiya ithalukal, pinne vere nirathil cheriya ithalukal. Oro adukkilum 8 ithal enkilum venam.",
    start: "# Paadam 9: pookalam\nchithram konduvaa\nvegam 10\n\nith ithal(valippam):\n    niraykku\n    2 thavana:\n        vattam valippam, 60\n        idathottu 120\n    niranju\n\nniram chuvappu\nithal(150)\n",
    check: pookalamHint,
  },
  {
    file: "lesson10.mal",
    title: "Ini Python-il",
    text: [
      "Ithuvare ezhuthiyathellaam Python aanu! Valathu vashathe code nokkoo. Phone-il athu `Python` tab-il aanu.",
      "`munnottu` = `forward`, `idathottu` = `left`, `vattam` = `circle`, `niram` = `color`, `niraykku` = `begin_fill`, `niranju` = `end_fill`, `ith` = `def`.",
    ],
    question: {
      ask: "`16 thavana:` Python-il engane ezhuthum?",
      options: [{ label: "for _ in range(16):", right: true }, { label: "repeat 16:" }, { label: "while 16:" }],
      why: "Lesson 3-il valathu vashathu ithu undaayirunnu.",
      hint: "Lesson 3 thurannu valathu vashathe code nokkoo.",
    },
    task: "Randu adukkulla pookalam veendum varaykkuka. Ee thavana Python vashathu maathram ezhuthuka.",
    start: "# Paadam 10: ini Python-il\nchithram konduvaa\n",
    praise: "Sheriyaayi! 10 paadangalum kazhinju. Ini swantham chithrangal varaykkoo.",
    check(steps, code, side) {
      if (side !== "py") return "Python vashathu ezhuthi Run amarthuka.";
      return pookalamHint(steps);
    },
  },
];

export const praise = (lesson) => lesson.praise ?? "Sheriyaayi! Ee paadam kazhinju.";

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
