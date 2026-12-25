// Runs Malpy inside the visitor's browser. Nothing is sent to a server, and an
// endless loop can be stopped by terminating this worker.
import { loadPyodide } from "https://cdn.jsdelivr.net/pyodide/v0.28.3/full/pyodide.mjs";
import malpySource from "../../runner/malpy.py?raw";
import turtleSource from "./malpy/turtle.py?raw";

const MAX_OUTPUT = 100_000;
const MAX_STEPS = 15_000; // more would make the page slow
let drawn = 0;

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
    sys.modules.pop("turtle", None)  # every run starts with an empty page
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
        if hasattr(sys.modules.get("turtle"), "_flush"):
            sys.modules["turtle"]._flush()
    return ""
`;

// A canvas ignores a colour it does not know, so two different starts tell.
const probe = globalThis.OffscreenCanvas && new OffscreenCanvas(1, 1).getContext("2d");
function validColour(name) {
  if (!probe) return true;
  const [first, second] = ["#000000", "#ffffff"].map((start) => {
    probe.fillStyle = start;
    probe.fillStyle = name;
    return probe.fillStyle;
  });
  return first === second;
}

const ready = (async () => {
  const pyodide = await loadPyodide();
  pyodide.FS.writeFile("/home/pyodide/malpy.py", malpySource);
  pyodide.FS.writeFile("/home/pyodide/turtle.py", turtleSource);
  pyodide.registerJsModule("malpy_canvas", {
    send(text) {
      if (drawn >= MAX_STEPS) return;
      const steps = JSON.parse(text);
      drawn += steps.length;
      postMessage({ type: "draw", steps, full: drawn >= MAX_STEPS });
    },
    valid_colour: validColour,
  });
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
  drawn = 0;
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
