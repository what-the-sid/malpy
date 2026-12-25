import { useEffect, useState } from "react";
import { BrowserRouter as Router, NavLink, Route, Routes } from "react-router-dom";
import Ezhuth from "./pages/Ezhuth";
import Malpy from "./pages/Malpy";

const systemTheme = () =>
  window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem("theme") ?? systemTheme());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    setTheme(next);
  };

  return (
    <Router basename={import.meta.env.BASE_URL}>
      <div className="app">
        <header className="title">
          <h1>function</h1>
          <NavLink to="/" end>Malpy</NavLink>
          <NavLink to="/ezhuth">Ezhuth</NavLink>
          <span className="grow" />
          <button className="link" onClick={toggle}>
            {theme === "dark" ? "Light" : "Dark"}<span className="wide"> theme</span>
          </button>
          <a href="https://github.com/what-the-sid/malpy">GitHub</a>
        </header>
        <Routes>
          <Route path="/" element={<Malpy />} />
          <Route path="/ezhuth" element={<Ezhuth />} />
        </Routes>
      </div>
    </Router>
  );
}
