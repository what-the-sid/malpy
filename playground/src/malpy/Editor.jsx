import { useEffect, useImperativeHandle, useRef } from "react";
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap, snippet } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { python } from "@codemirror/lang-python";
import { bracketMatching, indentOnInput, indentUnit } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { Annotation, EditorState, Prec, StateEffect, StateField } from "@codemirror/state";
import {
  Decoration, EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers,
} from "@codemirror/view";
import { completeMalpy, highlighting, malpyLanguage } from "./language";

const fromOutside = Annotation.define();

// The line that matches the cursor in the other editor.
const setLinked = StateEffect.define();
const linkedLine = StateField.define({
  create: () => Decoration.none,
  update(value, tr) {
    for (const effect of tr.effects) {
      if (!effect.is(setLinked)) continue;
      const line = effect.value;
      if (!line || line > tr.state.doc.lines) return Decoration.none;
      return Decoration.set([
        Decoration.line({ class: "cm-linkedLine" }).range(tr.state.doc.line(line).from),
      ]);
    }
    return value.map(tr.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

/** A CodeMirror editor. `ref` exposes setText, link, showError, insert, goTo. */
export default function Editor({ ref, language, label, onEdit, onCursor, onRun }) {
  const host = useRef(null);
  const view = useRef(null);
  const handlers = useRef({});

  useEffect(() => {
    handlers.current = { onEdit, onCursor, onRun };
  });

  useEffect(() => {
    const run = () => {
      handlers.current.onRun();
      return true;
    };
    view.current = new EditorView({
      parent: host.current,
      state: EditorState.create({
        extensions: [
          Prec.highest(keymap.of([{ key: "Mod-Enter", run }])),
          lineNumbers(),
          lintGutter(),
          history(),
          drawSelection(),
          indentOnInput(),
          indentUnit.of("    "),
          bracketMatching(),
          closeBrackets(),
          highlightActiveLine(),
          highlightActiveLineGutter(),
          language === "mal"
            ? [malpyLanguage, autocompletion({ override: [completeMalpy], icons: false })]
            : [python(), autocompletion({ icons: false })],
          highlighting,
          linkedLine,
          keymap.of([
            ...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
          ]),
          EditorView.contentAttributes.of({ "aria-label": label }),
          EditorView.updateListener.of((update) => {
            const outside = update.transactions.some((tr) => tr.annotation(fromOutside));
            if (update.docChanged && !outside) handlers.current.onEdit(update.state.doc.toString());
            if ((update.selectionSet || update.focusChanged) && update.view.hasFocus) {
              const head = update.state.selection.main.head;
              const line = update.state.doc.lineAt(head);
              handlers.current.onCursor(line.number, head - line.from + 1);
            }
          }),
        ],
      }),
    });
    return () => view.current.destroy();
  }, [language, label]);

  useImperativeHandle(ref, () => {
    const lineAt = (number) => {
      const { doc } = view.current.state;
      return doc.line(Math.min(Math.max(number, 1), doc.lines));
    };
    return {
      setText(text) {
        const current = view.current.state.doc.toString();
        if (text === current) return;
        view.current.dispatch({
          changes: { from: 0, to: current.length, insert: text },
          annotations: fromOutside.of(true),
        });
      },
      link(line) {
        const effects = [setLinked.of(line)];
        if (line && line <= view.current.state.doc.lines) {
          effects.push(EditorView.scrollIntoView(lineAt(line).from));
        }
        view.current.dispatch({ effects });
      },
      showError(message) {
        const number = Number(/^Line (\d+):/.exec(message)?.[1]);
        const diagnostics = [];
        if (number) {
          const line = lineAt(number);
          const indent = /^\s*/.exec(line.text)[0].length;
          diagnostics.push({
            from: line.from + indent,
            to: line.to,
            severity: "error",
            message: message.split("\n").slice(1).join("\n"),
          });
        }
        view.current.dispatch(setDiagnostics(view.current.state, diagnostics));
      },
      insert(template) {
        const { state } = view.current;
        const line = state.doc.lineAt(state.selection.main.head);
        let at = state.selection.main.head;
        if (line.text.trim()) {
          const indent = /^\s*/.exec(line.text)[0];
          let last = line; // go below the block this line opens, if any
          while (last.number < state.doc.lines) {
            const next = state.doc.line(last.number + 1);
            if (/^\s*/.exec(next.text)[0].length <= indent.length) break;
            last = next;
          }
          at = last.to + 1 + indent.length;
          view.current.dispatch({ changes: { from: last.to, insert: `\n${indent}` } });
        }
        snippet(template)(view.current, null, at, at);
        view.current.focus();
      },
      goTo(number) {
        view.current.dispatch({ selection: { anchor: lineAt(number).to }, scrollIntoView: true });
        view.current.focus();
      },
    };
  }, []);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
