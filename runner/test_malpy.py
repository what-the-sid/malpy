"""Run with: python -m unittest (from the runner folder)"""

import ast
import contextlib
import importlib
import io
import json
import pathlib
import sys
import tempfile
import traceback
import types
import unittest
from unittest import mock

import malpy
from malpy import explain_error, run_code, translate_mallang, translate_python

TO_PYTHON = {
    # original syntax
    'peru "Sid" aanu': 'peru = "Sid"',
    "x 5 aanengil:": "if x == 5:",
    "athupole x 10 aayal:": "elif x == 10:",
    "allengil:": "else:",
    "x vitto": "return x",
    'kaanikyuka "Hello"': 'print("Hello")',
    "ith f(a, b=2):": "def f(a, b=2):",
    # assignment
    "x 5 + 3 aanu": "x = 5 + 3",
    "x -5 aanu": "x = -5",
    "x [1, 2] aanu": "x = [1, 2]",
    "x[0] 2 aanu": "x[0] = 2",
    "a.b (1, 2) aanu": "a.b = (1, 2)",
    "a, b b, a aanu": "a, b = b, a",
    "x = 5": "x = 5",
    "x = 5 aanu": "x = 5",
    # conditions
    "x > 5 aanengil:": "if x > 5:",
    "neelam(x) 0 aanengil:": "if len(x) == 0:",
    "x -1 aanengil:": "if x == -1:",
    "x 5 um y 3 aanengil:": "if x == 5 and y == 3:",
    "x 5 allengil y 3 aanengil:": "if x == 5 or y == 3:",
    "x 5 allengil:": "if x != 5:",
    "x > 5 allengil:": "if not (x > 5):",
    "allengil x 5 aanengil:": "elif x == 5:",
    "pattika il x undengil:": "if x in pattika:",
    "pattika il x illengil:": "if x not in pattika:",
    "peru illengil:": "if not (peru):",
    "x 5 aanengil: kaanikyuka x": "if x == 5: print(x)",
    "type (x) is str aanengil:": "if type (x) is str:",
    # loops
    "x < 5 aayirikkumbol:": "while x < 5:",
    "x 5 aakunnathuvare:": "while x != 5:",
    "5 thavana:": "for _ in range(5):",
    "pazhangal ile oro p:": "for p in pazhangal:",
    "pazhangal-ile oro p:": "for p in pazhangal:",
    "d.items() ile oro k, v:": "for k, v in d.items():",
    "1 muthal 10 vare oro i:": "for i in range(1, 11):",
    "1 muthal n vare oro i:": "for i in range(1, n + 1):",
    # other statements
    "a + b vitto": "return a + b",
    "vitto": "return",
    "math konduvaa": "import math",
    "math il ninnu sqrt, pi konduvaa": "from math import sqrt, pi",
    "kaanikyuka(1, 2)": "print(1, 2)",
    "kaanikyuka (a + b) * 2": "print((a + b) * 2)",
    "kaanikyuka": "print()",
    "pizhachaal ValueError as e:": "except ValueError as e:",
    # bigger programs
    "pizhavu ValueError(x)": "raise ValueError(x)",
    "koode open(f) aayi g:": "with open(f) as g:",
    "pizhachaal KeyError aayi e:": "except KeyError as e:",
    "samaantharam ith f():": "async def f():",
    "x kaathirikku f() aanu": "x = await f()",
    "kaathirikku f() vitto": "return await f()",
    "kaathirikku f() 5 aanengil:": "if await f() == 5:",
    "nalkuka x": "yield x",
    "numpy aayi np konduvaa": "import numpy as np",
    "math il ninnu sqrt aayi s, pi konduvaa": "from math import sqrt as s, pi",
    ".vila il ninnu vila konduvaa": "from .vila import vila",
    ".. il ninnu vila aayi v konduvaa": "from .. import vila as v",
    "urappu x == 5": "assert x == 5",
    "kalayuka x[0]": "del x[0]",
    # text is never touched
    "kaanikyuka 'x 5 aanu'": "print('x 5 aanu')",
    'kaanikyuka "a"  # x 5 aanu': 'print("a")  # x 5 aanu',
    'kaanikyuka f"{neelam(x)} neelam(x)"': 'print(f"{len(x)} neelam(x)")',
    # Malayalam script
    'പേര് "സിദ്" ആണ്': 'പേര് = "സിദ്"',
    "പ്രായം 18 ആണെങ്കിൽ:": "if പ്രായം == 18:",
    "1 മുതൽ 3 വരെ ഓരോ എണ്ണം:": "for എണ്ണം in range(1, 4):",
    "കാണിക്കുക നീളം(പേര്)": "print(len(പേര്))",
    "അവന്\u200d 1 ആണ്": "അവൻ = 1",  # old-style chillu
}

DRAWING_TO_PYTHON = {
    "munnottu 100": "forward(100)",
    "100 munnottu": "forward(100)",
    "munnottu(100)": "forward(100)",
    "munnottu (a + b) * 2": "forward((a + b) * 2)",
    "valathottu 360 / n": "right(360 / n)",
    "vattam 50, 60": "circle(50, 60)",
    "olikku": "hideturtle()",
    "niram chuvappu, manja": 'color("red", "yellow")',
    "niram niram": "color(niram)",
    "x [chuvappu, pacha] aanu": 'x = ["red", "green"]',
    'ezhuthu "Onam"': 'write("Onam")',
    "4 thavana: munnottu 5": "for _ in range(4): forward(5)",
    "kaanikyuka niram": "print(niram)",
    "മുന്നോട്ട് 100": "forward(100)",
    "നിറം ചുവപ്പ്": 'color("red")',
}
ROOT = pathlib.Path(__file__).parent.parent


def draw(code):
    """Run a drawing with the browser's turtle and return its steps."""
    steps = []
    canvas = types.ModuleType("malpy_canvas")
    canvas.send = lambda text: steps.extend(json.loads(text))
    canvas.valid_colour = lambda name: name != "redd"
    turtle = types.ModuleType("turtle")
    with mock.patch.dict(sys.modules, malpy_canvas=canvas, turtle=turtle):
        path = ROOT / "playground/src/malpy/turtle.py"
        exec(compile(path.read_text(encoding="utf-8"), str(path), "exec"), vars(turtle))
        run_code(code)
        turtle._flush()
    return steps


def run(code):
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        run_code(code)
    return out.getvalue()


def explain(code):
    try:
        run(code)
    except Exception as error:
        return explain_error(error, code)


class MalpyTest(unittest.TestCase):
    def test_to_python(self):
        for mal, py in TO_PYTHON.items():
            with self.subTest(mal):
                self.assertEqual(translate_mallang(mal), py)

    def test_examples_run(self):
        for path in sorted((ROOT / "examples").glob("*.mal")):
            with self.subTest(path.name):
                code, expected = path.read_text(encoding="utf-8"), path.with_suffix(".txt")
                if "chithram konduvaa" in code:
                    self.assertTrue(any(step[0] == "line" for step in draw(code)))
                else:
                    self.assertEqual(run(code), expected.read_text(encoding="utf-8"))

    def test_simpler_words(self):
        for old, new in {"samaantharam ith f():": "orumichu ith f():", "vargam A:": "tharam A:",
                         "pizhavu E()": "eriyu E()", "nalkuka x": "tharu x",
                         "pothu x": "ellaayidathum x"}.items():
            self.assertEqual(malpy.translate_mallang(old), malpy.translate_mallang(new))

    def test_fastapi_words(self):
        py = """from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import HTMLResponse

app = FastAPI()

@app.get("/a", response_class=HTMLResponse)
async def a(q: str = Depends(f), n: int = 0):
    raise HTTPException(status_code=404, detail=f"{q.get(n)} detail")
"""
        mal = """fastapi il ninnu Venam, FastAPI, HTTPKuzhappam konduvaa
fastapi.responses il ninnu HTMLUtharam konduvaa

app FastAPI() aanu

@app.edukku("/a", utharam_tharam=HTMLUtharam)
orumichu ith a(q: vaakku = Venam(f), n: akkam = 0):
    eriyu HTTPKuzhappam(avastha_code=404, vivaram=f"{q.edukku(n)} detail")
"""
        self.assertEqual(malpy.translate_python(py), mal)
        self.assertEqual(malpy.translate_mallang(mal), py)
        # only in programs that import it
        self.assertEqual(malpy.translate_mallang("vivaram 5 aanu"), "vivaram = 5")
        self.assertEqual(malpy.translate_python("a.get(5)"), "a.get(5)")
        # a Python name that is one of the words
        taken = "import fastapi\nVenam = 5"
        self.assertEqual(malpy.translate_mallang(malpy.translate_python(taken)),
                         "import fastapi\nVenam_ = 5")

    def test_package_word_list(self):
        names = malpy.Names({"code": ["kodu"], "status": ["avastha"], "length": ["neelam"]}, True)
        for py, mal in {"status_code": "avastha_kodu", "StatusCode": "AvasthaKodu",
                        "STATUS_CODE": "AVASTHA_KODU", "__code__": "__code__",
                        "max_length": "max_neelam", "length": "length"}.items():
            self.assertEqual((names.to_mal(py), names.to_py(mal)), (mal, py))
        with tempfile.TemporaryDirectory() as folder:
            package = pathlib.Path(folder) / "kada"
            package.mkdir()
            (package / "__init__.py").write_text("import malpy\nmalpy.load_package(__name__)")
            (package / "malpy_words.txt").write_text("# words\nprice vila\n")
            (package / "__init__.mal").write_text("ith vila_x():\n    neelam('abc') vitto")
            with mock.patch.object(sys, "path", [folder, *sys.path]):
                self.assertEqual(importlib.import_module("kada").price_x(), 3)

    def test_import_mal_files(self):
        with tempfile.TemporaryDirectory() as folder:
            package = pathlib.Path(folder) / "pookkada"
            package.mkdir()
            (package / "__init__.py").write_text(
                "import malpy\n__version__ = '1'\nmalpy.load_package(__name__)")
            (package / "__init__.mal").write_text(".vila il ninnu vila konduvaa")
            (package / "vila.mal").write_text("ith vila(n):\n    n * 5 vitto\n\nith pizha():\n    1 / 0 vitto")
            malpy.install()  # as `malpy run` does, before the package is imported
            with mock.patch.object(sys, "path", [folder, *sys.path]):
                pookkada = importlib.import_module("pookkada")
            self.assertEqual((pookkada.vila(3), pookkada.__version__), (15, "1"))
            try:
                sys.modules["pookkada.vila"].pizha()
            except ZeroDivisionError as error:
                frame = traceback.extract_tb(error.__traceback__)[-1]
            self.assertEqual((frame.lineno, frame.line), (5, "1 / 0 vitto"))

    def test_drawing_words(self):
        for mal, py in DRAWING_TO_PYTHON.items():
            with self.subTest(mal):
                self.assertEqual(translate_mallang(f"chithram konduvaa\n{mal}"),
                                 f"from turtle import *\n{py}")

    def test_drawing_words_need_the_import(self):
        self.assertEqual(translate_mallang("kaanikyuka pacha, munnottu(1)"),
                         "print(pacha, munnottu(1))")
        self.assertEqual(translate_python("forward(1)"), "forward(1)")

    def test_drawing_from_python(self):
        python = 'from turtle import *\ncolor("red", "#fff")\nleft(90)\npenup()\npacha = 1'
        malayalam = "chithram konduvaa\nniram chuvappu, \"#fff\"\nidathottu 90\nuyarthu\npacha 1 aanu"
        self.assertEqual(translate_python(python), malayalam)
        self.assertEqual(translate_mallang(malayalam), python)

    def test_square_comes_back(self):
        steps = draw("chithram konduvaa\n4 thavana:\n    munnottu 100\n    valathottu 90")
        lines = [step for step in steps if step[0] == "line"]
        self.assertEqual(len(lines), 4)
        self.assertAlmostEqual(lines[-1][4], 0)
        self.assertAlmostEqual(lines[-1][5], 0)

    def test_python_round_trip(self):
        """Python -> Malayalam -> Python must mean the same program."""
        for name in ("malpy.py", "main.py", "test_malpy.py"):
            source = (pathlib.Path(__file__).parent / name).read_text(encoding="utf-8")
            back = translate_mallang(translate_python(source))
            self.assertEqual(ast.dump(ast.parse(source)), ast.dump(ast.parse(back)))

    def test_call_with_space(self):
        self.assertEqual(translate_python("if f (a, b): pass"),
                         "f(a, b) aanengil: vittekku")

    def test_own_name_beats_builtin(self):
        self.assertEqual(run("ith neelam(x):\n    7 vitto\nkaanikyuka neelam('a')"), "7\n")

    def test_line_numbers_kept(self):
        code = "x 1 + \\\n  2 \\\n  aanu  # sum\ny 5 aanu"
        self.assertEqual(translate_mallang(code).splitlines()[3], "y = 5")

    def test_errors(self):
        self.assertIn("Line 2: kaanikyuka 1 / x", explain("x 0 aanu\nkaanikyuka 1 / x"))
        self.assertIn("'vila'", explain("vila 5 aanu\nkaanikyuka vilaa"))
        self.assertIn("Line 1", explain('kaanikyuka "hi'))
        self.assertIn("Line 1", explain("x aanu"))
        self.assertIn("chithram konduvaa", explain("munnottu 100"))
        self.assertIn("'munnottu'", explain("chithram konduvaa\nmunotu 100"))


if __name__ == "__main__":
    unittest.main()
