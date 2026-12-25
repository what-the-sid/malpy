import { useCallback, useEffect, useRef, useState } from "react";
import Drawing from "../malpy/Drawing";
import Editor from "../malpy/Editor";
import { EXAMPLES, loadFiles, saveFiles } from "../malpy/files";
import { GUIDE, isDrawing } from "../malpy/language";
import { LESSONS, loadFinished, praise, saveFinished } from "../malpy/lessons";
import LessonPanel from "../malpy/LessonPanel";
import { useMalpy } from "../malpy/useMalpy";

const STATUS = {
  loading: "Loading Python…",
  ready: "Python ready",
  running: "Running…",
  failed: "Python did not load. Check your connection and reload.",
};
const RUN_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ Enter" : "Ctrl Enter";

const smallScreen = () => window.matchMedia("(max-width: 860px)").matches;

function download(name, code) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Drag, or use the arrow keys, to resize. `value` is a percentage. */
function Splitter({ vertical, value, onChange, label }) {
  const drag = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = event.currentTarget.parentElement.getBoundingClientRect();
    const at = vertical
      ? (event.clientX - box.left) / box.width
      : (event.clientY - box.top) / box.height;
    onChange(Math.min(80, Math.max(20, at * 100)));
  };
  const nudge = (event) => {
    const step = { ArrowLeft: -4, ArrowUp: -4, ArrowRight: 4, ArrowDown: 4 }[event.key];
    if (step) onChange(Math.min(80, Math.max(20, value + step)));
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(value)}
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={drag}
      onKeyDown={nudge}
      className={`splitter ${vertical ? "splitter-x" : "splitter-y"}`}
    />
  );
}

export default function Malpy() {
  const [files, setFiles] = useState(loadFiles);
  const [open, setOpen] = useState("pookalam.mal");
  const [side, setSide] = useState(() => (smallScreen() ? null : "lessons")); // lessons | files | guide | null
  const [pane, setPane] = useState("mal"); // what small screens show: mal | py | drawing
  const [problem, setProblem] = useState("");
  const [cursor, setCursor] = useState([1, 1]);
  const [output, setOutput] = useState([]);
  const [finished, setFinished] = useState(loadFinished);
  const [result, setResult] = useState(null); // of the last run of a lesson: { hint }
  const [input, setInput] = useState("");
  const [across, setAcross] = useState(56);
  const [down, setDown] = useState(68);

  const mal = useRef(null);
  const py = useRef(null);
  const drawing = useRef(null);
  const drawn = useRef([]); // the steps of this run, for checking a lesson
  const outputBox = useRef(null);
  // The pane edited last is the source; the other one follows it.
  const source = useRef({ side: "mal", code: files["pookalam.mal"] });
  const timer = useRef(null);
  const errorTimer = useRef(null);

  const store = useCallback((name, code) => {
    setFiles((old) => {
      const next = { ...old, [name]: code };
      saveFiles(next);
      return next;
    });
  }, []);

  const editorFor = (which) => (which === "mal" ? mal : py).current;
  const print = (kind, text) =>
    setOutput((old) => {
      const last = old.at(-1);
      if (last?.kind === kind && kind === "text") {
        return [...old.slice(0, -1), { kind, text: last.text + text }];
      }
      return [...old, { kind, text }];
    });

  const { status, translate, run, restart } = useMalpy({
    onTranslated({ source: from, text, error }) {
      if (text || !error) {
        editorFor(from === "mal" ? "py" : "mal").setText(text);
        if (from === "py") store(open, text);
      }
      editorFor(from === "mal" ? "py" : "mal").showError("");
      // Wait for a pause, so a half-typed word is not called a mistake.
      clearTimeout(errorTimer.current);
      errorTimer.current = setTimeout(() => {
        editorFor(from).showError(error);
        setProblem(error);
      }, error ? 900 : 0);
    },
    onOutput: (text) => print("text", text),
    onDraw({ steps, full }) {
      setPane("drawing");
      drawn.current.push(...steps);
      drawing.current?.add(steps);
      if (full) print("note", "The drawing is too long, so the rest is hidden.");
    },
    onDone({ source: from, error, truncated, seconds }) {
      clearTimeout(errorTimer.current);
      if (truncated) print("note", "Output is too long, so the rest is hidden.");
      if (error) {
        print("error", error);
        editorFor(from).showError(error);
        setProblem(error);
      } else {
        print("note", `Finished in ${seconds.toFixed(2)} s`);
        checkLesson(from);
      }
    },
  });

  const checkLesson = (from) => {
    const lesson = LESSONS.find(({ file }) => file === open);
    if (!lesson) return;
    const hint = lesson.check(drawn.current, files[open], from);
    setResult({ hint });
    print(hint ? "hint-text" : "good", hint ? hint.replaceAll("`", "") : praise(lesson));
    if (!hint && !finished.includes(open)) {
      setFinished([...finished, open]);
      saveFinished([...finished, open]);
    }
  };

  // Show the opened file, and translate it once the worker is there.
  useEffect(() => {
    mal.current.setText(source.current.code);
    translate("mal", source.current.code);
  }, [translate]);

  useEffect(() => {
    outputBox.current.scrollTop = outputBox.current.scrollHeight;
  }, [output]);

  const edit = (which) => (code) => {
    source.current = { side: which, code };
    if (which === "mal") store(open, code);
    clearTimeout(timer.current);
    clearTimeout(errorTimer.current);
    timer.current = setTimeout(() => translate(which, code), 250);
  };

  const openFile = (name, code = files[name]) => {
    clearTimeout(timer.current);
    clearTimeout(errorTimer.current);
    source.current = { side: "mal", code };
    setOpen(name);
    setPane("mal");
    setOutput([]);
    setResult(null);
    drawing.current?.clear();
    mal.current.setText(code);
    mal.current.link(null);
    py.current.link(null);
    translate("mal", code);
    if (smallScreen() && side !== "lessons") setSide(null); // a lesson is read first
  };

  const insert = (template) => {
    setPane("mal");
    if (smallScreen()) setSide(null);
    mal.current.insert(template);
  };

  const newFile = () => {
    let number = 1;
    while (files[`program${number}.mal`] !== undefined) number += 1;
    store(`program${number}.mal`, "");
    openFile(`program${number}.mal`, "");
    mal.current.goTo(1);
  };

  const removeFile = (name) => {
    if (EXAMPLES[name] !== undefined) {
      store(name, EXAMPLES[name]);
      if (name === open) openFile(name, EXAMPLES[name]);
      return;
    }
    if (files[name].trim() && !window.confirm(`Delete ${name}? This cannot be undone.`)) return;
    const next = { ...files };
    delete next[name];
    setFiles(next);
    saveFiles(next);
    if (name === open) openFile("pookalam.mal", next["pookalam.mal"]);
  };

  const start = () => {
    if (status !== "ready") return;
    setOutput([]);
    setResult(null);
    drawn.current = [];
    drawing.current?.clear();
    clearTimeout(timer.current);
    translate(source.current.side, source.current.code); // in case an edit is pending
    run(source.current.side, source.current.code, input);
  };

  const stop = () => {
    restart();
    print("note", "Stopped");
    translate(source.current.side, source.current.code);
  };

  const follow = (which) => (line, column) => {
    setCursor([line, column]);
    editorFor(which).link(null);
    editorFor(which === "mal" ? "py" : "mal").link(line);
  };

  const draws = isDrawing(files[open]);
  const errorLine = Number(/^Line (\d+):/.exec(problem)?.[1]) || null;
  const jump = () => {
    setPane(source.current.side);
    editorFor(source.current.side).goTo(errorLine);
  };

  return (
    <div className="ide">
      <nav className="rail" aria-label="Side panel">
        {[["lessons", "Lessons"], ["files", "Files"], ["guide", "Guide"]].map(([key, name]) => (
          <button
            key={key}
            aria-pressed={side === key}
            onClick={() => setSide(side === key ? null : key)}
          >
            {name}
          </button>
        ))}
      </nav>

      {side && (
        <aside className="side" aria-label={{ lessons: "Lessons", files: "Files", guide: "Guide" }[side]}>
          {side === "lessons" ? (
            <LessonPanel
              open={open}
              finished={finished}
              result={result}
              onOpen={(name) => openFile(name)}
              onStart={() => setSide(null)}
              changed={files[open] !== EXAMPLES[open]}
              onReset={() => removeFile(open)}
            />
          ) : side === "files" ? (
            <>
              <header>
                <h2>Files</h2>
                <button className="link" onClick={newFile}>New file</button>
              </header>
              <ul>
                {Object.keys(files).filter((name) => !LESSONS.some(({ file }) => file === name)).map((name) => {
                  const example = EXAMPLES[name];
                  const changed = example !== undefined && example !== files[name];
                  return (
                    <li key={name} className={name === open ? "file current" : "file"}>
                      <button aria-current={name === open} onClick={() => openFile(name)}>
                        {name}
                      </button>
                      {(changed || example === undefined) && (
                        <button className="link" aria-label={`${changed ? "Reset" : "Delete"} ${name}`} onClick={() => removeFile(name)}>
                          {changed ? "Reset" : "Delete"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="hint">Files are kept in this browser only.</p>
            </>
          ) : (
            <>
              <header><h2>Guide</h2></header>
              <p className="hint">Click a line to insert it. Any normal Python works too.</p>
              {GUIDE.map(([title, rows]) => (
                <section key={title}>
                  <h3>{title}</h3>
                  {rows.map(([malayalam, python, template]) => (
                    <button key={malayalam} className="phrase" onClick={() => insert(template)}>
                      <code>{malayalam}</code>
                      <code>{python}</code>
                    </button>
                  ))}
                </section>
              ))}
            </>
          )}
        </aside>
      )}

      <main className="work" style={{ "--down": `${down}%` }}>
        <div className="stage">
          <div className="editors" data-pane={draws || pane !== "drawing" ? pane : "mal"} style={{ "--across": `${across}%` }}>
            <section className="pane pane-mal">
              <div className="bar">
                <button className="tab" aria-pressed={pane === "mal"} onClick={() => setPane("mal")}>{open}</button>
                <button className="tab other" aria-pressed={pane === "py"} onClick={() => setPane("py")}>Python</button>
                {draws && (
                  <button className="tab other" aria-pressed={pane === "drawing"} onClick={() => setPane("drawing")}>Drawing</button>
                )}
                <span className="grow" />
                <button className="link" onClick={() => download(open, files[open])}>Download</button>
                {status === "running" ? (
                  <button className="run stop" onClick={stop}>Stop</button>
                ) : (
                  <button className="run" onClick={start} disabled={status !== "ready"} title={RUN_KEY}>
                    Run <kbd>{RUN_KEY}</kbd>
                  </button>
                )}
              </div>
              <Editor ref={mal} language="mal" label="Malayalam code" onEdit={edit("mal")} onCursor={follow("mal")} onRun={start} />
            </section>

            <Splitter vertical value={across} onChange={setAcross} label="Resize editors" />

            <section className="pane pane-py">
              <div className="bar">
                <span className="tab" aria-pressed="true">{open.replace(/\.mal$/, ".py")}</span>
                <span className="grow" />
                <span className="hint">Edit either side</span>
              </div>
              <Editor ref={py} language="py" label="Python code" onEdit={edit("py")} onCursor={follow("py")} onRun={start} />
            </section>
          </div>
          {draws && <Drawing key={open} ref={drawing} name={open} />}
        </div>

        <Splitter value={down} onChange={setDown} label="Resize output" />

        <div className="console">
          <section>
            <div className="bar">
              <h2>Output</h2>
              <span className="grow" />
              {output.length > 0 && <button className="link" onClick={() => setOutput([])}>Clear</button>}
            </div>
            <div ref={outputBox} className="output" role="log" tabIndex={0} aria-label="Output">
              {output.length === 0 && (
                <p className="note">Press Run to see what your program prints.</p>
              )}
              {output.map((part, i) => (
                <pre key={i} className={part.kind}>{part.text}</pre>
              ))}
            </div>
          </section>
          <section className="stdin">
            <div className="bar"><h2>Input</h2></div>
            <textarea
              aria-label="Input for chodikkuka, one answer per line"
              placeholder="Answers for chodikkuka(), one per line"
              value={input}
              spellCheck={false}
              onChange={(event) => setInput(event.target.value)}
            />
          </section>
        </div>
      </main>

      <footer className="status">
        <span className={`dot ${status}`} />
        <span role="status">{STATUS[status]}</span>
        {problem ? (
          <button className="problem" onClick={jump} disabled={!errorLine}>
            {errorLine ? `Line ${errorLine}: ` : ""}
            {problem.split("\n").find((line) => line.startsWith("Pizhavu"))}
          </button>
        ) : null}
        <span className="grow" />
        <span className="position">Line {cursor[0]}, column {cursor[1]}</span>
      </footer>
    </div>
  );
}
