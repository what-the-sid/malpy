"""Run with: python -m unittest (from the runner folder)"""

import ast
import contextlib
import io
import pathlib
import unittest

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
        examples = pathlib.Path(__file__).parent.parent / "examples"
        for path in sorted(examples.glob("*.mal")):
            with self.subTest(path.name):
                expected = path.with_suffix(".txt").read_text(encoding="utf-8")
                self.assertEqual(run(path.read_text(encoding="utf-8")), expected)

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


if __name__ == "__main__":
    unittest.main()
