import { useEffect, useImperativeHandle, useRef, useState } from "react";

const LONGEST = 8; // seconds; a big drawing is sped up to fit

const seconds = (step) => (step[0] === "line" || step[0] === "turn" ? step.at(-1) : 0);

/** Half the width and height to show: 200 each way, or more if the drawing is bigger. */
function reach(steps) {
  let x = 200;
  let y = 200;
  const include = (px, py, extra) => {
    x = Math.max(x, Math.abs(px) + extra);
    y = Math.max(y, Math.abs(py) + extra);
  };
  for (const [kind, , ...rest] of steps) {
    if (kind === "line") include(rest[2], rest[3], 12 + rest[6] / 2);
    if (kind === "dot") include(rest[0], rest[1], 12 + rest[2] / 2);
  }
  return [x, y];
}

/** Draws one step. `part` (0 to 1) is how much of a line is done. y points up. */
function stroke(context, [kind, , ...rest], part = 1) {
  context.beginPath();
  if (kind === "line") {
    const [x0, y0, x1, y1, , color, width] = rest;
    if (!color) return; // the pen is up
    context.strokeStyle = color;
    context.lineWidth = width;
    context.moveTo(x0, -y0);
    context.lineTo(x0 + (x1 - x0) * part, -(y0 + (y1 - y0) * part));
    context.stroke();
  } else if (kind === "fill") {
    const [, color, points] = rest;
    context.fillStyle = color;
    for (const [x, y] of points) context.lineTo(x, -y);
    context.fill("evenodd");
  } else if (kind === "dot") {
    const [x, y, size, color] = rest;
    context.fillStyle = color;
    context.arc(x, -y, size / 2, 0, 2 * Math.PI);
    context.fill();
  } else if (kind === "text") {
    const [x, y, text, color, align, size] = rest;
    context.fillStyle = color;
    context.font = `${size * 1.33}px "Anek Malayalam Variable", sans-serif`;
    context.textAlign = align;
    context.fillText(text, x, -y);
  }
}

/** Centre the page and scale it so that everything drawn fits. */
function fit(context, steps) {
  const { width, height } = context.canvas;
  const [x, y] = reach(steps);
  const scale = Math.min(width / 2 / x, height / 2 / y);
  context.setTransform(scale, 0, 0, scale, width / 2, height / 2);
  context.lineCap = "round";
  context.lineJoin = "round";
}

/** Draws the first `count` steps from an empty page. */
function paint(context, steps, count) {
  let background = "white";
  const fills = new Map();
  const cleared = new Map();
  for (let i = 0; i < count; i += 1) {
    const [kind, id, value] = steps[i];
    if (kind === "background") background = value;
    if (kind === "fill") fills.set(value, steps[i]);
    if (kind === "clear") cleared.set(id, i);
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = background;
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
  fit(context, steps);
  for (let i = 0; i < count; i += 1) {
    const [kind, id, slot] = steps[i];
    if (i < (cleared.get(id) ?? 0) || kind === "fill") continue;
    // a fill goes where it began, so that its outline stays on top
    if (kind !== "begin") stroke(context, steps[i]);
    else if (fills.has(slot)) stroke(context, fills.get(slot));
  }
}

function paintTurtles(context, steps, count, part) {
  const turtles = new Map();
  for (let i = 0; i < Math.min(steps.length, count + 1); i += 1) {
    const [kind, id, ...rest] = steps[i];
    if (i === count && !(kind === "line" && part)) break;
    const old = turtles.get(id) ?? { x: 0, y: 0, heading: 0, visible: true };
    if (kind === "line") {
      const [x0, y0, x1, y1, heading] = rest;
      const done = i < count ? 1 : part;
      turtles.set(id, { ...old, x: x0 + (x1 - x0) * done, y: y0 + (y1 - y0) * done, heading });
    }
    if (kind === "turn") turtles.set(id, { ...old, heading: rest[0] });
    if (kind === "show") turtles.set(id, { ...old, visible: rest[0] });
  }
  for (const { x, y, heading, visible } of turtles.values()) {
    if (!visible) continue;
    context.save();
    context.translate(x, -y);
    context.rotate((-heading * Math.PI) / 180);
    context.beginPath();
    for (const point of [[0, 0], [-13, -7], [-9, 0], [-13, 7]]) context.lineTo(...point);
    context.closePath();
    context.fillStyle = "#e0ac4c";
    context.strokeStyle = "#1a1406";
    context.lineWidth = 1.5;
    context.fill();
    context.stroke();
    context.restore();
  }
}

/** The picture a program draws. `ref` exposes clear() and add(steps). */
export default function Drawing({ ref, name }) {
  const canvas = useRef(null);
  const [empty, setEmpty] = useState(true);
  const play = useRef({ steps: [], count: 0, spent: 0, rate: 1, frame: 0, then: 0 });

  // Redrawing thousands of strokes takes too long for every frame, so finished
  // steps stay on `page` and only new ones are added to it.
  const page = useRef(null);

  const show = () => {
    const { steps, count, spent } = play.current;
    const { width, height } = canvas.current;
    page.current ??= { context: document.createElement("canvas").getContext("2d"), count: 0, total: -1 };
    const kept = page.current;
    const fresh = steps.slice(kept.count, count);
    const sameSize = kept.context.canvas.width === width && kept.context.canvas.height === height;
    if (!sameSize) Object.assign(kept.context.canvas, { width, height });
    if (!sameSize || kept.total !== steps.length || kept.count > count
      || fresh.some(([kind]) => ["fill", "clear", "background"].includes(kind))) {
      paint(kept.context, steps, count);
    } else {
      for (const step of fresh) stroke(kept.context, step);
    }
    Object.assign(kept, { count, total: steps.length });

    const context = canvas.current.getContext("2d");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(kept.context.canvas, 0, 0);
    fit(context, steps);
    const cost = count < steps.length ? seconds(steps[count]) : 0;
    const part = cost ? spent / cost : 0;
    if (part) stroke(context, steps[count], part);
    paintTurtles(context, steps, count, part);
  };

  const animate = () => {
    const state = play.current;
    cancelAnimationFrame(state.frame);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let left = -state.spent;
    for (let i = state.count; i < state.steps.length; i += 1) left += seconds(state.steps[i]);
    state.rate = still ? Infinity : Math.max(1, left / LONGEST);
    state.then = performance.now();
    const tick = (now) => {
      state.spent += Math.max(0, now - state.then) / 1000 * state.rate || 0;
      state.then = now;
      while (state.count < state.steps.length) {
        const cost = seconds(state.steps[state.count]);
        if (cost > state.spent) break;
        if (still) state.spent = Infinity;
        else state.spent -= cost;
        state.count += 1;
      }
      const more = state.count < state.steps.length;
      if (!more) state.spent = 0;
      show();
      if (more) state.frame = requestAnimationFrame(tick);
    };
    state.frame = requestAnimationFrame(tick);
  };

  const replay = () => {
    Object.assign(play.current, { count: 0, spent: 0 });
    animate();
  };

  const save = () => {
    const image = document.createElement("canvas");
    const { steps } = play.current;
    const [x, y] = reach(steps);
    image.width = 1200;
    image.height = Math.round((1200 * y) / x);
    paint(image.getContext("2d"), steps, steps.length);
    const link = document.createElement("a");
    link.href = image.toDataURL("image/png");
    link.download = name.replace(/\.mal$/, ".png");
    link.click();
  };

  useImperativeHandle(ref, () => ({
    clear() {
      cancelAnimationFrame(play.current.frame);
      Object.assign(play.current, { steps: [], count: 0, spent: 0 });
      setEmpty(true);
      show();
    },
    add(steps) {
      play.current.steps.push(...steps);
      setEmpty(false);
      animate();
    },
  }));

  useEffect(() => {
    const state = play.current;
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      canvas.current.width = Math.max(1, Math.round(width * devicePixelRatio));
      canvas.current.height = Math.max(1, Math.round(height * devicePixelRatio));
      show();
    });
    watcher.observe(canvas.current);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(state.frame);
    };
  }, []);

  return (
    <section className="drawing" aria-label="Drawing">
      <div className="bar">
        <h2>Drawing</h2>
        <span className="grow" />
        {!empty && <button className="link" onClick={replay}>Replay</button>}
        {!empty && <button className="link" onClick={save}>Save image</button>}
      </div>
      <div className="paper">
        <canvas ref={canvas} role="img" aria-label={empty ? "Empty page" : "What your program drew"} />
        {empty && <p>Press Run to see the drawing.</p>}
      </div>
    </section>
  );
}
