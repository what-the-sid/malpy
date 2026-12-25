# Malpy

**Write Python in Malayalam**, in Manglish or in Malayalam script.

**[Try it in your browser](https://what-the-sid.github.io/malpy/)**. There is nothing to install.

![The Malpy editor: Malayalam code, the matching Python, and the pookalam it draws](docs/editor-dark.jpg)

<table>
<tr><th>Manglish</th><th>മലയാളം</th><th>Python</th></tr>
<tr>
<td>

```
ith vaayikku(mark):
    mark > 40 aanengil:
        "pass" vitto
    allengil:
        "fail" vitto

kaanikyuka vaayikku(75)
```

</td>
<td>

```
ഇത് വായിക്കു(mark):
    mark > 40 ആണെങ്കിൽ:
        "pass" വിട്ടോ
    അല്ലെങ്കിൽ:
        "fail" വിട്ടോ

കാണിക്കുക വായിക്കു(75)
```

</td>
<td>

```python
def vaayikku(mark):
    if mark > 40:
        return "pass"
    else:
        return "fail"

print(vaayikku(75))
```

</td>
</tr>
</table>

## Learn it in three rules

1. **The last word says what the line does**, just as in spoken Malayalam.
   `x 5 aanu` means "x is 5". `x 5 aanengil:` means "if x is 5".
2. **Two things side by side in a condition means "equal".**
   For anything else, use the usual symbols: `x > 5 aanengil:`.
3. **Everything else is Python.** If you don't know the Malayalam word, write the
   Python one. You can mix both in the same line.

## The editor

- Ten short lessons go from a first line to a pookalam written in Python. They check what
  your program really drew.
- Type on either side. The Malayalam and the Python stay in step as you type.
- Put the cursor on a line to see the matching line in the other language.
- Programs can draw. Watch it happen, replay it, or save the picture.
- Mistakes are underlined and explained in Manglish.
- Autocomplete suggests Malayalam words, and the Guide inserts whole patterns.
- <kbd>⌘ Enter</kbd> or <kbd>Ctrl Enter</kbd> runs the program. Stop ends a loop that never finishes.

Programs run inside your own browser, using [Pyodide](https://pyodide.org). Your code is
never sent to a server, and your files are saved only in that browser.

## Language reference

### Values and output

| Malpy | Python |
| --- | --- |
| `peru "Sid" aanu` | `peru = "Sid"` |
| `kaanikyuka peru, 5` | `print(peru, 5)` |
| `peru chodikkuka("Peru? ") aanu` | `peru = input("Peru? ")` |
| `sheri`, `thettu`, `onnumilla` | `True`, `False`, `None` |
| `neelam(x)`, `akkam(x)`, `dasamsham(x)`, `vaakku(x)` | `len(x)`, `int(x)`, `float(x)`, `str(x)` |

### Conditions

| Malpy | Python |
| --- | --- |
| `x 5 aanengil:` | `if x == 5:` |
| `x 5 allengil:` | `if x != 5:` |
| `x > 5 um y < 3 aanengil:` | `if x > 5 and y < 3:` |
| `x 5 allengil y 3 aanengil:` | `if x == 5 or y == 3:` |
| `allengil x 10 aanengil:` or `athupole x 10 aayal:` | `elif x == 10:` |
| `allengil:` | `else:` |
| `pattika il x undengil:` | `if x in pattika:` |
| `pattika il x illengil:` | `if x not in pattika:` |
| `alla x` | `not x` |

`allengil` does three jobs, as it does in Malayalam: on its own it is `else`, between two
conditions it is `or`, and at the end of a condition it is "if not".

### Loops

| Malpy | Python |
| --- | --- |
| `1 muthal 10 vare oro i:` | `for i in range(1, 11):` (10 is included) |
| `pattika ile oro item:` | `for item in pattika:` |
| `5 thavana:` | `for _ in range(5):` |
| `x < 5 aayirikkumbol:` | `while x < 5:` |
| `x 5 aakunnathuvare:` | `while x != 5:` (until x is 5) |
| `nirthu`, `thudaruka`, `vittekku` | `break`, `continue`, `pass` |

### Drawing

Start with `chithram konduvaa` ("bring a picture"). It is Python's own
[turtle](https://docs.python.org/3/library/turtle.html), so what you learn here works
in any Python.

```
chithram konduvaa

niram neela
4 thavana:
    munnottu 120
    valathottu 90
```

| Malpy | Python |
| --- | --- |
| `munnottu 100`, `pinnottu 100` | `forward(100)`, `backward(100)` |
| `valathottu 90`, `idathottu 90` | `right(90)`, `left(90)` |
| `vattam 50`, `pulli 20` | `circle(50)`, `dot(20)` |
| `pokuka 0, 100`, `thirichuvaa` | `goto(0, 100)`, `home()` |
| `uyarthu`, `thaazhthu` | `penup()`, `pendown()` |
| `niram chuvappu`, `kanam 4` | `color("red")`, `pensize(4)` |
| `niraykku`, `niranju` | `begin_fill()`, `end_fill()` |
| `pashchathalam neela`, `ezhuthu "Onam"` | `bgcolor("blue")`, `write("Onam")` |
| `vegam 10`, `olikku` | `speed(10)`, `hideturtle()` |

The colours are `chuvappu`, `pacha`, `manja`, `neela`, `vella`, `karuppu`, `orange`, `violet`
and `thavittu`. Any other colour works in quotes, such as `niram "#e0ac4c"`. Drawing words and
colours are only special in programs that have `chithram konduvaa`.

### Functions, modules and errors

| Malpy | Python |
| --- | --- |
| `ith add(a, b):` | `def add(a, b):` |
| `a + b vitto` | `return a + b` |
| `tharam Aana:` | `class Aana:` |
| `math konduvaa` | `import math` |
| `math il ninnu sqrt konduvaa` | `from math import sqrt` |
| `sramikku:`, `pizhachaal ValueError:`, `avasaanam:` | `try:`, `except ValueError:`, `finally:` |

### Bigger programs

| Malpy | Python |
| --- | --- |
| `koode open("a.txt") aayi f:` | `with open("a.txt") as f:` |
| `pizhachaal KeyError aayi e:` | `except KeyError as e:` |
| `eriyu ValueError("thettu")` | `raise ValueError("thettu")` |
| `orumichu ith f():` | `async def f():` |
| `x kaathirikku f() aanu` | `x = await f()` |
| `tharu x` | `yield x` |
| `numpy aayi np konduvaa` | `import numpy as np` |
| `.vila il ninnu vila konduvaa` | `from .vila import vila` |
| `urappu x > 0`, `kalayuka x[0]` | `assert x > 0`, `del x[0]` |
| `ellaayidathum x`, `purathe x` | `global x`, `nonlocal x` |

### Web APIs with FastAPI

In a program that imports `fastapi`, `pydantic` or `starlette`, FastAPI's own names have Malayalam
words too:

```
fastapi il ninnu FastAPI, HTTPKuzhappam konduvaa

app FastAPI() aanu
pookkal {"chethi": 20} aanu

@app.edukku("/vila/{poovu}")
orumichu ith vila(poovu: vaakku):
    pookkal il poovu illengil:
        eriyu HTTPKuzhappam(avastha_code=404, vivaram="Aa poovu ivide illa")
    pookkal[poovu] vitto
```

| Malpy | FastAPI |
| --- | --- |
| `edukku`, `kodukku`, `maattu`, `thiruthu`, `kalayu` | `get`, `post`, `put`, `patch`, `delete` |
| `Chodyam`, `Utharam`, `JSONUtharam` | `Request`, `Response`, `JSONResponse` |
| `HTTPKuzhappam`, `avastha_code`, `vivaram` | `HTTPException`, `status_code`, `detail` |
| `Vilaasam`, `Thirachil`, `Kaaryam`, `Thalakkettu` | `Path`, `Query`, `Body`, `Header` |
| `Venam`, `aavashyangal` | `Depends`, `dependencies` |
| `Maathruka`, `Kolam` | `BaseModel`, `Field` |
| `PinnilePanikal`, `cherkku_pani` | `BackgroundTasks`, `add_task` |
| `APIVazhikaatti`, `koottu_vazhikaatti` | `APIRouter`, `include_router` |
| `vaakku`, `akkam`, `dasamsham` | `str`, `int`, `float` |

The full list is the `FASTAPI` table in [`runner/malpy.py`](runner/malpy.py). In these programs the
words always mean FastAPI's names, so don't use them for your own data: a field called `vivaram`
would reach your users as `detail`.

Every word also has a Malayalam-script form, and many accept other common spellings, such as
`aanenkil`. The full list is in the `VOCABULARY`, `DRAWING` and `FASTAPI` tables in [`runner/malpy.py`](runner/malpy.py).

### Good to know

- These words are reserved, so avoid them as variable names. When translating Python that
  uses one, Malpy adds an underscore: `il` becomes `il_`.
- Spaces matter next to brackets: `x[0] 5 aanu` sets an item, while `x [0] aanu` makes a list.

## Use it from the command line

You need Python 3.10 or newer. Drawings also need its `tkinter` module, which most installers include.

```bash
git clone https://github.com/what-the-sid/malpy.git
cd malpy/runner
python malpy.py run ../examples/01_factorial.mal     # run a program
python malpy.py to_py ../examples/01_factorial.mal   # Malayalam to Python
python malpy.py to_mal malpy.py                      # Python to Malayalam
```

There are more programs in [`examples`](examples).

## Use it in a Python project

```bash
pip install git+https://github.com/what-the-sid/malpy
malpy run program.mal
```

Install it from GitHub as shown: the `malpy` on PyPI is a different project.

A program started with `malpy run` can import other `.mal` files. From Python, turn that on first:

```python
import malpy
malpy.install()

import vila      # loads vila.mal
```

A whole package can be written in Malpy. Name its files `.mal`, put the start of the package in
`__init__.mal`, and add this `__init__.py` so that any Python program can import it:

```python
import malpy
malpy.load_package(__name__)
```

To use Malayalam names inside the package as well, add a `malpy_words.txt` with one English and one
Malayalam word on each line, such as `status avastha`. Longer names are built from those words, so
`status_code` becomes `avastha_code`, and other programs still see the English names.

Python caches the translated files, so only the first import is slow, and errors show your Malayalam
line. [FastAPI in Malpy](https://github.com/what-the-sid/fastapi) is a full library written this way.

## Work on the project

| Path | What it is |
| --- | --- |
| `runner/malpy.py` | The whole language: words, translator, error messages, command line |
| `runner/test_malpy.py` | Tests |
| `runner/main.py` | Optional web API that translates only (`/to_py`, `/to_mal`) |
| `playground/` | The editor, built with React and CodeMirror |
| `examples/` | Sample programs with their expected output |

```bash
cd runner && python -m unittest                  # tests for the language
cd playground && npm install && npm test         # tests for the lessons (uses python3)
cd playground && npm install && npm run dev      # editor at localhost:5173
```

Every push to `main` runs the tests and publishes the editor to GitHub Pages.

**Adding a word or a spelling:** add it to `VOCABULARY` in `runner/malpy.py`. The translator,
highlighting and autocomplete all read that table. If a word sounds unnatural to you,
please open an issue; suggestions from Malayalam speakers are the most useful contribution.

**Adding a lesson:** add it to `playground/src/malpy/lessons.js`. Each one has a short
explanation, a question, a task and a `check` that reads the lines the program drew.

**How it works:** Malpy splits the source into tokens, so text inside quotes and comments is
never changed, then rewrites one statement at a time. Line numbers stay the same, which is
how errors point at your Malayalam line.

## Ezhuth

The same site has the start of [Ezhuth](https://what-the-sid.github.io/malpy/ezhuth/), a converter
between Unicode Malayalam and older font-based text. It only knows four vowels so far.
