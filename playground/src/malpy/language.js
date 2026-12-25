// Highlighting and autocomplete for Malpy. The word list is read from malpy.py,
// so a spelling added there shows up here as well.
import { snippetCompletion } from "@codemirror/autocomplete";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import source from "../../../runner/malpy.py?raw";

function readTable(name) {
  const body = source.split(`\n${name} = {`)[1].split("\n}")[0];
  return Object.fromEntries(
    [...body.matchAll(/^\s+"(\w+)": \[([^\]]*)\]/gm)].map(([, meaning, words]) => [
      meaning,
      [...words.matchAll(/"([^"]+)"/g)].map((m) => m[1]),
    ]),
  );
}

const VOCABULARY = readTable("VOCABULARY");
const FUNCTIONS = readTable("FUNCTIONS");
const DRAWING = readTable("DRAWING");
const COLOURS = readTable("COLOURS");
const FASTAPI = readTable("FASTAPI");
const VALUES = ["True", "False", "None"];

const kinds = new Map();
for (const [meaning, words] of Object.entries(VOCABULARY)) {
  for (const word of words) kinds.set(word, VALUES.includes(meaning) ? "atom" : "keyword");
}
for (const words of Object.values({ ...FUNCTIONS, ...DRAWING })) {
  for (const word of words) kinds.set(word, "builtin");
}
for (const word of Object.values(COLOURS).flat()) kinds.set(word, "atom");

for (const word of Object.values(FASTAPI).flat()) if (!kinds.has(word)) kinds.set(word, "builtin");

const drawingImport = new RegExp(`^\\s*(${VOCABULARY.turtle.join("|")}|turtle|from turtle|import turtle)\\s`, "m");
export const isDrawing = (code) => drawingImport.test(`${code}\n`);

const PYTHON =
  /^(?:and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)$/;

export const malpyLanguage = StreamLanguage.define({
  name: "malpy",
  startState: () => ({ quote: null, defining: false }),
  copyState: (state) => ({ ...state }),
  token(stream, state) {
    if (state.quote) {
      while (!stream.eol()) {
        if (stream.match(state.quote)) {
          state.quote = null;
          return "string";
        }
        if (stream.next() === "\\") stream.next();
      }
      if (state.quote.length === 1) state.quote = null;
      return "string";
    }
    if (stream.eatSpace()) return null;
    if (stream.match(/^#.*/)) return "comment";
    const opening = stream.match(/^[rbuft]{0,2}('''|"""|'|")/i);
    if (opening) {
      state.quote = opening[1];
      return "string";
    }
    if (stream.match(/^\.?\d[\w.]*/)) return "number";
    const word = stream.match(/^[\p{L}_][\p{L}\p{M}\p{N}_\u200c\u200d]*/u);
    if (word) {
      const text = word[0];
      if (state.defining) {
        state.defining = false;
        return "def";
      }
      const kind = kinds.get(text) ?? (PYTHON.test(text) ? "keyword" : null);
      state.defining = [...VOCABULARY.def, ...VOCABULARY.class, "def", "class"].includes(text);
      if (kind) return kind;
      return stream.peek() === "(" ? "variableName.function" : "variableName";
    }
    stream.next();
    return "operator";
  },
  languageData: { commentTokens: { line: "#" }, closeBrackets: { brackets: ["(", "[", "{", "'", '"'] } },
  indent(state, textAfter, context) {
    // One level deeper after a line that ends in ':'. While Enter is handled
    // the new line does not exist yet, so the text before the cursor counts.
    const { doc } = context.state;
    let line = context.lineAt(context.pos, -1);
    if (context.simulatedBreak == null) line = doc.lineAt(Math.max(0, line.from - 1));
    while (!line.text.trim() && line.from > 0) line = doc.lineAt(line.from - 1);
    const base = /^\s*/.exec(line.text)[0].length;
    return /:\s*(#.*)?$/.test(line.text) ? base + 4 : base;
  },
  tokenTable: { def: tags.definition(tags.variableName) },
});

export const highlighting = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [tags.keyword, tags.modifier, tags.operatorKeyword], color: "var(--gold)", fontWeight: "600" },
    { tag: [tags.string, tags.special(tags.string)], color: "var(--leaf)" },
    { tag: [tags.number, tags.atom, tags.bool, tags.null], color: "var(--hibiscus)" },
    { tag: tags.comment, color: "var(--muted)", fontStyle: "italic" },
    {
      tag: [
        tags.definition(tags.variableName),
        tags.function(tags.variableName),
        tags.function(tags.definition(tags.variableName)),
        tags.definition(tags.className),
        tags.standard(tags.variableName),
      ],
      color: "var(--lagoon)",
    },
    { tag: [tags.operator, tags.punctuation], color: "var(--muted)" },
  ]),
);

// The guide panel and the autocomplete list share these.
export const GUIDE = [
  ["Basics", [
    ["peru \"Sid\" aanu", "peru = \"Sid\"", "${1:peru} ${2:value} aanu"],
    ["kaanikyuka peru", "print(peru)", "kaanikyuka ${1:value}"],
    ["peru chodikkuka(\"Peru? \") aanu", "peru = input(\"Peru? \")", "${1:peru} chodikkuka(\"${2:Peru?} \") aanu"],
  ]],
  ["Conditions", [
    ["x 5 aanengil:", "if x == 5:", "${1:x} ${2:5} aanengil:\n    ${3:vittekku}"],
    ["x > 5 aanengil:", "if x > 5:", "${1:x} > ${2:5} aanengil:\n    ${3:vittekku}"],
    ["allengil x 10 aanengil:", "elif x == 10:", "allengil ${1:x} ${2:10} aanengil:\n    ${3:vittekku}"],
    ["allengil:", "else:", "allengil:\n    ${1:vittekku}"],
    ["x 5 allengil:", "if x != 5:", "${1:x} ${2:5} allengil:\n    ${3:vittekku}"],
    ["pattika il x undengil:", "if x in pattika:", "${1:pattika} il ${2:x} undengil:\n    ${3:vittekku}"],
  ]],
  ["Loops", [
    ["1 muthal 10 vare oro i:", "for i in range(1, 11):", "${1:1} muthal ${2:10} vare oro ${3:i}:\n    ${4:vittekku}"],
    ["pattika ile oro item:", "for item in pattika:", "${1:pattika} ile oro ${2:item}:\n    ${3:vittekku}"],
    ["5 thavana:", "for _ in range(5):", "${1:5} thavana:\n    ${2:vittekku}"],
    ["x < 5 aayirikkumbol:", "while x < 5:", "${1:x} < ${2:5} aayirikkumbol:\n    ${3:vittekku}"],
    ["x 5 aakunnathuvare:", "while x != 5:", "${1:x} ${2:5} aakunnathuvare:\n    ${3:vittekku}"],
  ]],
  ["Functions", [
    ["ith add(a, b):", "def add(a, b):", "ith ${1:add}(${2:a}):\n    ${3:a} vitto"],
    ["a + b vitto", "return a + b", "${1:value} vitto"],
    ["math il ninnu sqrt konduvaa", "from math import sqrt", "${1:math} il ninnu ${2:sqrt} konduvaa"],
  ]],
  ["Drawing", [
    ["chithram konduvaa", "from turtle import *", "chithram konduvaa\n"],
    ["munnottu 100", "forward(100)", "munnottu ${1:100}"],
    ["valathottu 90", "right(90)", "valathottu ${1:90}"],
    ["idathottu 90", "left(90)", "idathottu ${1:90}"],
    ["vattam 50", "circle(50)", "vattam ${1:50}"],
    ["pulli 20, manja", "dot(20, \"yellow\")", "pulli ${1:20}, ${2:manja}"],
    ["niram chuvappu", "color(\"red\")", "niram ${1:chuvappu}"],
    ["kanam 4", "pensize(4)", "kanam ${1:4}"],
    ["niraykku  niranju", "begin_fill()  end_fill()", "niraykku\n${1:vattam 50}\nniranju"],
    ["uyarthu  thaazhthu", "penup()  pendown()", "uyarthu\n${1:pokuka 0, 100}\nthaazhthu"],
    ["ezhuthu \"Onam\"", "write(\"Onam\")", "ezhuthu \"${1:Onam}\""],
  ]],
  ["Errors", [
    ["sramikku:  pizhachaal:", "try:  except:", "sramikku:\n    ${1:vittekku}\npizhachaal:\n    ${2:vittekku}"],
    ["pizhachaal KeyError aayi e:", "except KeyError as e:", "pizhachaal ${1:KeyError} aayi ${2:e}:\n    ${3:vittekku}"],
    ["eriyu ValueError(\"thettu\")", "raise ValueError(\"thettu\")", "eriyu ${1:ValueError}(\"${2:thettu}\")"],
  ]],
  ["Bigger programs", [
    ["koode open(\"a.txt\") aayi f:", "with open(\"a.txt\") as f:", "koode ${1:open(\"a.txt\")} aayi ${2:f}:\n    ${3:vittekku}"],
    ["orumichu ith f():", "async def f():", "orumichu ith ${1:f}():\n    ${2:vittekku}"],
    ["x kaathirikku f() aanu", "x = await f()", "${1:x} kaathirikku ${2:f}() aanu"],
    ["tharu x", "yield x", "tharu ${1:x}"],
  ]],
];

const PLAIN_NAMES = {
  assign: "=", return: "return", import: "import", print: "print()", if: "if", if_has: "if … in",
  else: "else / or", if_has_not: "if … not in", elif: "elif", while: "while", until: "while not",
  times: "repeat", each: "for each", of: "of (for loop)", in: "in", from: "from (range)",
  turtle: "drawing words", to: "to (range)", out_of: "from … import",
};

// the first Manglish spelling and the Malayalam ones; not every variant
const shown = (spellings) => spellings.filter((word, i) => i === 0 || /[\u0d00-\u0d7f]/.test(word));
const words = Object.entries({ ...VOCABULARY, ...FUNCTIONS, ...DRAWING, ...COLOURS }).flatMap(([meaning, spellings]) =>
  shown(spellings).map((word) => ({
    label: word,
    detail: PLAIN_NAMES[meaning] ?? (DRAWING[meaning] ? `${meaning}()` : meaning),
    type: FUNCTIONS[meaning] || DRAWING[meaning] ? "function" : "keyword",
    boost: 1,
  })),
);
// offered only in programs that import FastAPI, where Malpy translates them
const webWords = Object.entries(FASTAPI).flatMap(([name, spellings]) =>
  shown(spellings).map((label) => ({ label, detail: name, type: "function", boost: 1 })),
);
const snippets = GUIDE.flatMap(([, rows]) =>
  rows.map(([mal, py, template]) =>
    snippetCompletion(template, { label: mal, detail: py, type: "text" }),
  ),
);

export function completeMalpy(context) {
  const word = context.matchBefore(/[\p{L}\p{M}_][\p{L}\p{M}\p{N}_]*/u);
  if (!word && !context.explicit) return null;
  const inside = context.state.doc.lineAt(context.pos).text.slice(0, context.pos - context.state.doc.lineAt(context.pos).from);
  if (/^\s*#/.test(inside) || (inside.match(/["']/g) ?? []).length % 2) return null;
  return {
    from: word ? word.from : context.pos,
    options: [
      ...words,
      ...(/\b(fastapi|pydantic|starlette)\b/.test(context.state.doc.toString()) ? webWords : []),
      ...(/^\s*\S*$/.test(inside) ? snippets : []),
    ],
    validFor: /^[\p{L}\p{M}\p{N}_]*$/u,
  };
}
