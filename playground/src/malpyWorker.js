// Runs Malpy inside the visitor's browser. Nothing is sent to a server, and an
// endless loop can be stopped by terminating this worker.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v0.28.3/full/pyodide.mjs";
import malpySource from "../../runner/malpy.py?raw";

const MAX_OUTPUT = 100_000;

const GLUE = `
import sys, malpy

def translate(source, code):
    """The other language, and the first mistake found (or an empty string)."""
    other = ""
    try:
        other = (malpy.translate_mallang if source == "mal" else malpy.translate_python)(code)
        compile(other if source == "mal" else code, "<malpy>", "exec")
        return other, ""
    except Exception as error:
        return other, malpy.explain_error(error, code)

def run(source, code):
    try:
        if source == "mal":
            malpy.run_code(code)
        else:
            exec(compile(code, "<malpy>", "exec"), {"__name__": "__main__"})
    except SystemExit:
        pass
    except BaseException as error:
        return malpy.explain_error(error, code)
    finally:
        sys.stdout.flush()
    return ""
`;

const ready = (async () => {
  const pyodide = await loadPyodide();
  pyodide.FS.writeFile("/home/pyodide/malpy.py", malpySource);
  pyodide.runPython(GLUE);
  return pyodide;
})();

ready.then(
  () => postMessage({ type: "ready" }),
  (error) => postMessage({ type: "failed", text: String(error) }),
);

onmessage = async ({ data: { action, source, code, input, id } }) => {
  const pyodide = await ready;

  if (action === "translate") {
    const [text, error] = pyodide.globals.get("translate")(source, code).toJs();
    postMessage({ type: "translated", id, source, text, error });
    return;
  }

  const lines = input ? input.split("\n") : [];
  const decoder = new TextDecoder();
  let sent = 0;
  pyodide.setStdin({ stdin: () => lines.shift() });
  pyodide.setStdout({
    write: (bytes) => {
      if (sent < MAX_OUTPUT) {
        postMessage({ type: "output", text: decoder.decode(bytes, { stream: true }) });
      }
      sent += bytes.length;
      return bytes.length;
    },
  });

  const started = performance.now();
  const error = pyodide.globals.get("run")(source, code);
  postMessage({
    type: "done",
    source,
    error,
    truncated: sent > MAX_OUTPUT,
    seconds: (performance.now() - started) / 1000,
  });
};
