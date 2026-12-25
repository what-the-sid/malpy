import factorial from "../../../examples/01_factorial.mal?raw";
import marks from "../../../examples/02_marks.mal?raw";
import malayalam from "../../../examples/03_malayalam.mal?raw";
import errors from "../../../examples/04_errors.mal?raw";
import square from "../../../examples/05_square.mal?raw";
import pookalam from "../../../examples/06_pookalam.mal?raw";
import { LESSONS } from "./lessons";

const HELLO = `# Malayalam-il code ezhuthaam!
ith namaskaram(peru):
    kaanikyuka f"Namaskaram {peru}!"

koottukar ["Anu", "Biju", "Chithra"] aanu

koottukar ile oro peru:
    peru "Biju" aanengil:
        kaanikyuka "Biju evide?"
    allengil:
        namaskaram(peru)
`;

export const EXAMPLES = {
  "pookalam.mal": pookalam,
  "square.mal": square,
  "hello.mal": HELLO,
  "factorial.mal": factorial,
  "marks.mal": marks,
  "malayalam.mal": malayalam,
  "errors.mal": errors,
  ...Object.fromEntries(LESSONS.map(({ file, start }) => [file, start])),
};

const KEY = "malpy-files";

/** Only files the visitor made or changed are stored. */
export function loadFiles() {
  try {
    return { ...EXAMPLES, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...EXAMPLES };
  }
}

export function saveFiles(files) {
  const changed = Object.entries(files).filter(([name, code]) => EXAMPLES[name] !== code);
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(changed)));
  } catch {
    // private browsing: files last until the page is closed
  }
}
