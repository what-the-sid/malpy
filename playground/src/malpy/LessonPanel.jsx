import { useState } from "react";
import { LESSONS, praise } from "./lessons";

const reveal = (element) => element?.scrollIntoView({ block: "end" });

/** Text with `code` in it. */
function Words({ children }) {
  return children.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}

/** A small picture of a path. y points up. */
function Shape({ points }) {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => -y);
  const [left, top] = [Math.min(...xs) - 12, Math.min(...ys) - 12];
  const size = [Math.max(...xs) - left + 12, Math.max(...ys) - top + 12];
  return (
    <svg viewBox={[left, top, ...size].join(" ")} aria-hidden="true">
      <polyline points={points.map(([x, y]) => `${x},${-y}`).join(" ")} />
    </svg>
  );
}

function Question({ question }) {
  const [chosen, setChosen] = useState(null);
  const answer = chosen === null ? null : question.options[chosen];
  return (
    <section>
      <h3>Aadyam aalochikkoo</h3>
      <p><Words>{question.ask}</Words></p>
      {question.code && <pre>{question.code}</pre>}
      <div className="options">
        {question.options.map((option, i) => (
          <button
            key={option.label}
            aria-pressed={chosen === i}
            className={chosen !== i ? "" : option.right ? "right" : "wrong"}
            onClick={() => setChosen(i)}
          >
            {option.shape && <Shape points={option.shape} />}
            {option.label}
          </button>
        ))}
      </div>
      <p role="status" className={answer?.right ? "good" : "again"}>
        {answer && <Words>{answer.right ? `Sheri! ${question.why}` : `Alla. ${question.hint}`}</Words>}
      </p>
    </section>
  );
}

/** The list of lessons and, below it, the one that is open. */
export default function LessonPanel({ open, finished, result, changed, onOpen, onStart, onReset }) {
  const at = LESSONS.findIndex((lesson) => lesson.file === open);
  const lesson = LESSONS[at];
  const next = LESSONS[at + 1];
  return (
    <>
      <header>
        <h2>Lessons</h2>
        <span className="hint">{finished.length} / {LESSONS.length}</span>
      </header>
      <details key={`list ${open}`} open={!lesson}>
        <summary>Ellaa paadangalum</summary>
        <ol>
          {LESSONS.map(({ file, title }, i) => (
            <li key={file} className={file === open ? "file current" : "file"}>
              <button aria-current={file === open} onClick={() => onOpen(file)}>{i + 1}. {title}</button>
              {finished.includes(file) && <span className="good">Kazhinju</span>}
            </li>
          ))}
        </ol>
      </details>
      {!lesson && <p className="hint">Oru paadam thiranjedukkoo. Onnaamathethil thudangaam.</p>}
      {lesson && (
        <article key={`lesson ${open}`} className="lesson">
          <h3>{at + 1}. {lesson.title}</h3>
          {lesson.text.map((text) => <p key={text}><Words>{text}</Words></p>)}
          <Question question={lesson.question} />
          <section>
            <h3>Ini cheythu nokkoo</h3>
            <p><Words>{lesson.task}</Words></p>
            <p className="hint">
              Code maatti Run amarthuka.
              {changed && <button className="link" onClick={onReset}>Aadyam muthal thudangaam</button>}
            </p>
            <button className="run start" onClick={onStart}>Code ezhuthuka</button>
            <div ref={result ? reveal : null}>
              {result && (
                <p className={result.hint ? "again" : "good"}>
                  <Words>{result.hint || praise(lesson)}</Words>
                </p>
              )}
              {finished.includes(lesson.file) && next && (
                <button className="run" onClick={() => onOpen(next.file)}>Adutha paadam: {next.title}</button>
              )}
            </div>
          </section>
        </article>
      )}
    </>
  );
}
