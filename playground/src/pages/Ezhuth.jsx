import { useState } from "react";

export default function Ezhuth() {
  const [inputText, setInputText] = useState("");
  const [outputText, setOutputText] = useState("");
  const [mode, setMode] = useState("unicode"); // 'unicode' or 'fml'

  // Simple conversion (placeholder logic — replace with your own mappings)
  const convertText = () => {
    if (mode === "unicode") {
      // Unicode → FML (sample logic)
      const converted = inputText
        .replace(/അ/g, "a")
        .replace(/ആ/g, "aa")
        .replace(/ഇ/g, "i")
        .replace(/ഉ/g, "u");
      setOutputText(converted);
    } else {
      // FML → Unicode (sample logic)
      const converted = inputText
        .replace(/aa/g, "ആ")
        .replace(/a/g, "അ")
        .replace(/i/g, "ഇ")
        .replace(/u/g, "ഉ");
      setOutputText(converted);
    }
  };

  const clearText = () => {
    setInputText("");
    setOutputText("");
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(outputText);
      alert("Copied to clipboard!");
    } catch {
      alert("Failed to copy!");
    }
  };

  return (
    <main className="flex-1 overflow-y-auto px-6 py-10">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-3xl font-bold">Ezhuth</h2>
        <p className="mt-2 max-w-prose text-(--muted)">
          Converts Malayalam text between Unicode and FML, the older font-based
          encoding used by fonts such as ML-TTRevathi and ML-Karthika. This is an
          early version: it only knows the vowels അ, ആ, ഇ and ഉ.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          {[["unicode", "Unicode to FML"], ["fml", "FML to Unicode"]].map(([key, name]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
              className="px-3 py-1.5 rounded border border-(--line) text-(--muted) aria-pressed:bg-(--raised) aria-pressed:text-(--text) aria-pressed:border-(--gold)"
            >
              {name}
            </button>
          ))}
        </div>

        <div className="mt-4 grid md:grid-cols-2 gap-4">
          <textarea
            aria-label="Text to convert"
            placeholder="Type Malayalam text here"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="h-64 p-4 rounded border border-(--line) bg-(--panel) resize-none"
          />
          <textarea
            aria-label="Converted text"
            placeholder="Converted text appears here"
            value={outputText}
            onChange={(e) => setOutputText(e.target.value)}
            className="h-64 p-4 rounded border border-(--line) bg-(--panel) resize-none"
          />
        </div>

        <div className="mt-4 flex gap-2">
          <button className="run" onClick={convertText}>Convert</button>
          <button className="link" onClick={copyToClipboard}>Copy result</button>
          <button className="link" onClick={clearText}>Clear</button>
        </div>
      </div>
    </main>
  );
}
