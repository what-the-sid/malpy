import { useCallback, useEffect, useRef, useState } from "react";

/** The Python worker: translation, running and stopping. */
export function useMalpy({ onTranslated, onOutput, onDraw, onDone }) {
  const [status, setStatus] = useState("loading"); // loading | ready | running | failed
  const worker = useRef(null);
  const latest = useRef(0);
  const handlers = useRef({});

  useEffect(() => {
    handlers.current = { onTranslated, onOutput, onDraw, onDone };
  });

  const start = useCallback(() => {
    worker.current?.terminate();
    setStatus("loading");
    const created = new Worker(new URL("../malpyWorker.js", import.meta.url), { type: "module" });
    created.onerror = () => setStatus("failed");
    created.onmessage = ({ data }) => {
      if (data.type === "ready") setStatus("ready");
      if (data.type === "failed") setStatus("failed");
      if (data.type === "translated" && data.id === latest.current) handlers.current.onTranslated(data);
      if (data.type === "output") handlers.current.onOutput(data.text);
      if (data.type === "draw") handlers.current.onDraw(data);
      if (data.type === "done") {
        setStatus("ready");
        handlers.current.onDone(data);
      }
    };
    worker.current = created;
  }, []);

  useEffect(() => {
    start();
    return () => worker.current.terminate();
  }, [start]);

  const translate = useCallback((source, code) => {
    latest.current += 1;
    worker.current.postMessage({ action: "translate", source, code, id: latest.current });
  }, []);

  const run = useCallback((source, code, input) => {
    setStatus("running");
    worker.current.postMessage({ action: "run", source, code, input });
  }, []);

  return { status, translate, run, restart: start };
}
