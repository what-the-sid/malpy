"""Malpy: write Python in Malayalam (Manglish or Malayalam script).

How it works:
  1. `_lex` cuts the source into tokens, so strings and comments are never touched.
  2. `_statements` groups the tokens into statements.
  3. `_to_py` / `_to_mal` rewrite one statement at a time.

Anything Malpy does not recognise is passed through unchanged, so all of Python
stays available. Line numbers are preserved, so errors point at the .mal line.
"""

import builtins
import difflib
import importlib.machinery
import importlib.util
import os
import re
import sys
import traceback

# ---------------------------------------------------------------- vocabulary
# meaning -> accepted spellings. The first one is used by Python -> Malayalam.
VOCABULARY = {
    # sentence endings
    "assign": ["aanu", "aan", "ആണ്"],
    "return": ["vitto", "വിട്ടോ"],
    "import": ["konduvaa", "konduva", "കൊണ്ടുവാ"],
    "print": ["kaanikyuka", "kaanikkuka", "kanikkuka", "kanikuka", "കാണിക്കുക"],
    # condition endings
    "if": ["aanengil", "aanenkil", "anengil", "aayal", "ആണെങ്കിൽ", "ആയാൽ"],
    "if_has": ["undengil", "undenkil", "ഉണ്ടെങ്കിൽ"],
    "else": ["allengil", "allenkil", "അല്ലെങ്കിൽ"],
    "if_has_not": ["illengil", "illenkil", "ഇല്ലെങ്കിൽ"],
    "elif": ["athupole", "അതുപോലെ"],
    # loops
    "while": ["aayirikkumbol", "ayirikkumbol", "ആയിരിക്കുമ്പോൾ"],
    "until": ["aakunnathuvare", "akunnathuvare", "ആകുന്നതുവരെ"],
    "times": ["thavana", "തവണ"],
    "each": ["oro", "ഓരോ"],
    "of": ["ile", "ഇലെ"],
    "in": ["il", "ഇൽ"],
    "from": ["muthal", "മുതൽ"],
    "to": ["vare", "വരെ"],
    "out_of": ["ninnu", "നിന്ന്"],
    # one word = one Python word
    "def": ["ith", "ഇത്"],
    "class": ["tharam", "തരം", "vargam", "വർഗ്ഗം", "വർഗം"],
    "break": ["nirthu", "nirthuka", "നിർത്തുക", "നിർത്തൂ"],
    "continue": ["thudaruka", "thudaru", "തുടരുക"],
    "pass": ["vittekku", "വിട്ടേക്ക്"],
    "try": ["sramikku", "sramikkuka", "ശ്രമിക്കുക", "ശ്രമിക്കൂ"],
    "except": ["pizhachaal", "pizhachal", "പിഴച്ചാൽ"],
    "finally": ["avasaanam", "avasanam", "അവസാനം"],
    "raise": ["eriyu", "eriyuka", "എറിയുക", "pizhavu", "പിഴവ്"],
    "with": ["koode", "കൂടെ"],
    "as": ["aayi", "ആയി"],
    "async": ["orumichu", "orumich", "ഒരുമിച്ച്", "samaantharam", "samantharam", "സമാന്തരം"],
    "await": ["kaathirikku", "kathirikku", "കാത്തിരിക്കുക"],
    "yield": ["tharu", "tharuka", "തരുക", "nalkuka", "നൽകുക"],
    "assert": ["urappu", "ഉറപ്പ്"],
    "del": ["kalayuka", "കളയുക"],
    "global": ["ellaayidathum", "ellayidathum", "എല്ലായിടത്തും", "pothu", "പൊതു"],
    "nonlocal": ["purathe", "പുറത്തെ"],
    "and": ["um", "ഉം"],
    "not": ["alla", "അല്ല"],
    "True": ["sheri", "seri", "ശരി"],
    "False": ["thettu", "thett", "തെറ്റ്"],
    "None": ["onnumilla", "ഒന്നുമില്ല"],
    # `chithram konduvaa` -> from turtle import *
    "turtle": ["chithram", "ചിത്രം"],
}
# Only translated when called, and only if the program does not define the name.
FUNCTIONS = {
    "input": ["chodikkuka", "chodikuka", "ചോദിക്കുക"],
    "len": ["neelam", "നീളം"],
    "int": ["akkam", "അക്കം"],
    "float": ["dasamsham", "ദശാംശം"],
    "str": ["vaakku", "vakku", "വാക്ക്"],
}
# Drawing words and colours only count in programs that say `chithram konduvaa`.
DRAWING = {
    "forward": ["munnottu", "munnott", "മുന്നോട്ട്"],
    "backward": ["pinnottu", "pinnott", "പിന്നോട്ട്"],
    "right": ["valathottu", "valathott", "വലത്തോട്ട്"],
    "left": ["idathottu", "idathott", "ഇടത്തോട്ട്"],
    "circle": ["vattam", "വട്ടം"],
    "dot": ["pulli", "പുള്ളി"],
    "goto": ["pokuka", "പോകുക"],
    "home": ["thirichuvaa", "thirichuva", "തിരിച്ചുവാ"],
    "penup": ["uyarthu", "uyarthuka", "ഉയർത്തുക"],
    "pendown": ["thaazhthu", "thazhthu", "താഴ്ത്തുക"],
    "color": ["niram", "നിറം"],
    "pensize": ["kanam", "കനം"],
    "begin_fill": ["niraykku", "niraikku", "നിറയ്ക്കുക"],
    "end_fill": ["niranju", "നിറഞ്ഞു"],
    "bgcolor": ["pashchathalam", "paschathalam", "പശ്ചാത്തലം"],
    "write": ["ezhuthu", "ezhuthuka", "എഴുതുക"],
    "speed": ["vegam", "വേഗം"],
    "hideturtle": ["olikku", "olikkuka", "ഒളിക്കുക"],
}
COLOURS = {
    "red": ["chuvappu", "ചുവപ്പ്"],
    "green": ["pacha", "pachcha", "പച്ച"],
    "yellow": ["manja", "മഞ്ഞ"],
    "blue": ["neela", "നീല"],
    "white": ["vella", "വെള്ള"],
    "black": ["karuppu", "കറുപ്പ്"],
    "orange": ["orange", "ഓറഞ്ച്"],
    "violet": ["violet", "വയലറ്റ്"],
    "brown": ["thavittu", "തവിട്ട്"],
}
# FastAPI's own names. They only count in programs that import one of WEB.
FASTAPI = {
    "get": ["edukku", "എടുക്കുക"],
    "post": ["kodukku", "കൊടുക്കുക"],
    "put": ["maattu", "മാറ്റുക"],
    "patch": ["thiruthu", "തിരുത്തുക"],
    "delete": ["kalayu", "കളയൂ"],
    "APIRouter": ["APIVazhikaatti", "APIവഴികാട്ടി"],
    "include_router": ["koottu_vazhikaatti", "കൂട്ടുക_വഴികാട്ടി"],
    "Request": ["Chodyam", "ചോദ്യം"],
    "Response": ["Utharam", "ഉത്തരം"],
    "JSONResponse": ["JSONUtharam", "JSONഉത്തരം"],
    "HTMLResponse": ["HTMLUtharam", "HTMLഉത്തരം"],
    "FileResponse": ["FileUtharam", "ഫയൽഉത്തരം"],
    "HTTPException": ["HTTPKuzhappam", "HTTPകുഴപ്പം"],
    "Depends": ["Venam", "വേണം"],
    "Path": ["Vilaasam", "വിലാസം"],
    "Query": ["Thirachil", "തിരച്ചിൽ"],
    "Body": ["Kaaryam", "കാര്യം"],
    "Header": ["Thalakkettu", "തലക്കെട്ട്"],
    "UploadFile": ["KayattuFile", "കയറ്റുകഫയൽ"],
    "BackgroundTasks": ["PinnilePanikal", "പിന്നിലെപണികൾ"],
    "add_task": ["cherkku_pani", "ചേർക്കുക_പണി"],
    "BaseModel": ["Maathruka", "മാതൃക"],
    "Field": ["Kolam", "കോളം"],
    "status_code": ["avastha_code", "അവസ്ഥ_കോഡ്"],
    "detail": ["vivaram", "വിവരം"],
    "headers": ["thalakkettukal", "തലക്കെട്ടുകൾ"],
    "response_model": ["utharam_maathruka", "ഉത്തരം_മാതൃക"],
    "response_class": ["utharam_tharam", "ഉത്തരം_തരം"],
    "dependencies": ["aavashyangal", "ആവശ്യങ്ങൾ"],
    "tags": ["koottangal", "കൂട്ടങ്ങൾ"],
    "title": ["thalakkuri", "തലക്കുറി"],
    "summary": ["churukkam", "ചുരുക്കം"],
    "description": ["vivaranam", "വിവരണം"],
    "min_length": ["kuranja_neelam", "കുറഞ്ഞ_നീളം"],
    "max_length": ["koodiya_neelam", "കൂടിയ_നീളം"],
    "str": ["vaakku", "vakku", "വാക്ക്"],
    "int": ["akkam", "അക്കം"],
    "float": ["dasamsham", "ദശാംശം"],
}
WEB = {"fastapi", "pydantic", "starlette"}

MEANING = {w: m for m, words in VOCABULARY.items() for w in words}
FUNCTION = {w: f for f, words in FUNCTIONS.items() for w in words}
DRAW = {w: d for d, words in DRAWING.items() for w in words}
COLOUR = {w: c for c, words in COLOURS.items() for w in words}
SAY = {m: words[0] for m, words in
       {**VOCABULARY, **FUNCTIONS, **DRAWING, **COLOURS}.items()}

# Meanings that are a plain word-for-word swap wherever they appear.
PLAIN = {"class", "break", "continue", "pass", "try", "except", "finally", "def",
         "and", "not", "True", "False", "None", "raise", "with", "as", "async", "await",
         "yield", "assert", "del", "global", "nonlocal"}
IF_YES, IF_NO = {"if", "if_has"}, {"else", "if_has_not"}
# Python words that join or prefix values, so they are not values themselves.
OPERATOR_WORDS = {"and", "or", "not", "in", "is", "if", "else", "lambda", "for",
                  "await", "yield", "from", "async", "as", "raise", "assert", "del",
                  "with", "global", "nonlocal"}
BLOCK_WORDS = {"def", "class", "if", "elif", "else", "for", "while", "try", "except",
               "finally", "with", "async", "match", "case"}
COMPARE = {"==", "!=", "<", ">", "<=", ">=", ":=", "is", "in", "if"}


class MalpyError(SyntaxError):
    """A mistake in the Malayalam source, with its line number."""

    def __init__(self, message, line):
        super().__init__(message)
        self.lineno = line


# --------------------------------------------------------------------- lexer
class Token:
    __slots__ = ("kind", "text", "line")

    def __init__(self, kind, text, line):
        self.kind, self.text, self.line = kind, text, line


# \w does not match Malayalam vowel signs, so the whole block is listed. The two
# invisible joiners (200c, 200d) also appear inside Malayalam words.
_TOKEN = re.compile(
    r"""(?P<space>(?:[ \t\f]|\\\r?\n)+)
    |(?P<newline>\r?\n)
    |(?P<comment>\#[^\r\n]*)
    |(?P<string>(?i:[rbuft]{0,2})(?:'''|\"\"\"|'|"))
    |(?P<number>\.?\d(?:[eE][+-]\d|[\w.])*)
    |(?P<name>[^\W\d][\w\u0d00-\u0d7f\u200c\u200d]*)
    |(?P<op>\*\*=|//=|>>=|<<=|\.\.\.|[-+*/%&|^@=!<>:]=|->|\*\*|//|<<|>>|.)
    """,
    re.X | re.S,
)
# Old keyboards type chillu letters as consonant + virama + joiner, which Python
# rejects in names. Convert them to the single modern letter.
_CHILLU = dict(zip("ണനരലളക", "ൺൻർൽൾൿ"))


def _modernise(name):
    name = re.sub("([ണനരലളക])്\u200d", lambda m: _CHILLU[m[1]], name)
    return name.replace("\u200c", "").replace("\u200d", "")


def _string_end(src, opening, line):
    """Index just past the string whose opening quote was matched."""
    quote = opening[0].lstrip("rRbBuUfFtT")
    prefix = opening[0][: -len(quote)].lower()
    formatted = "f" in prefix or "t" in prefix
    i = opening.end()
    while i < len(src):
        if src[i] == "\\":
            i += 2
        elif src.startswith(quote, i):
            return i + len(quote)
        elif src[i] == "\n" and len(quote) == 1:
            break
        elif formatted and src[i] == "{":
            i = i + 2 if src.startswith("{{", i) else _field_end(src, i, line)[1]
        else:
            i += 1
    raise MalpyError("Vaakkinte avasaanam quote (\" or ') idaan marannu", line)


def _field_end(src, start, line):
    """For an f-string '{...}' at start: (end of expression, end of field)."""
    i, depth = start + 1, 0
    while i < len(src):
        c = src[i]
        m = _TOKEN.match(src, i)
        if m.lastgroup == "string":
            i = _string_end(src, m, line)
        elif m.lastgroup == "name":
            i = m.end()
        elif depth == 0 and c == "}":
            return i, i + 1
        elif depth == 0 and (c == ":" or (c == "!" and src[i + 1 : i + 2] != "=")):
            break
        else:
            depth += (c in "([{") - (c in ")]}")
            i += 1
    expr_end = i
    while i < len(src):  # conversion / format spec, which may hold more fields
        if src[i] == "}":
            return expr_end, i + 1
        i = _field_end(src, i, line)[1] if src[i] == "{" else i + 1
    raise MalpyError("f-string-il '}' idaan marannu", line)


def _lex(src):
    tokens, i, line = [], 0, 1
    while i < len(src):
        m = _TOKEN.match(src, i)
        end = _string_end(src, m, line) if m.lastgroup == "string" else m.end()
        text = src[i:end]
        tokens.append(Token(m.lastgroup,
                            _modernise(text) if m.lastgroup == "name" else text, line))
        line += text.count("\n")
        i = end
    return tokens


# ------------------------------------------------------------- token helpers
def _text(tokens):
    return "".join(t.text for t in tokens)


def _blank(token):
    return token.kind in ("space", "newline", "comment")


def _trim(tokens):
    a, b = 0, len(tokens)
    while a < b and _blank(tokens[a]):
        a += 1
    while b > a and _blank(tokens[b - 1]):
        b -= 1
    return tokens[a:b]


def _bracket(token):
    """+1 for an opening bracket, -1 for a closing one, else 0."""
    if token.kind != "op":
        return 0
    return (token.text in "([{") - (token.text in ")]}")


def _top_level(tokens):
    """(index, token) for non-blank tokens outside brackets, and the brackets."""
    found, depth = [], 0
    for i, t in enumerate(tokens):
        step = _bracket(t)
        if step < 0:
            depth -= 1
        if depth == 0 and not _blank(t):
            found.append((i, t))
        if step > 0:
            depth += 1
    return found


def _statements(tokens):
    """Split into statements; separators (newline, ';') become their own part."""
    parts, current, depth = [], [], 0
    for t in tokens:
        depth = max(0, depth + _bracket(t))
        if depth == 0 and (t.kind == "newline" or t.text == ";"):
            parts += [current, [t]]
            current = []
        else:
            current.append(t)
    return parts + [current]


def _header_colon(tokens):
    """Index of the ':' that opens a block, ignoring slices and lambdas."""
    lambdas = 0
    for i, t in _top_level(tokens):
        if t.text == "lambda":
            lambdas += 1
        elif t.text == ":":
            if not lambdas:
                return i
            lambdas -= 1
    return None


def _wrapped(tokens):
    """True if one pair of round brackets encloses all the tokens."""
    return bool(tokens) and tokens[0].text == "(" and tokens[-1].text == ")" \
        and len(_top_level(tokens)) == 2


def _target_end(tokens):
    """Length of the assignment target at the start: `x`, `a.b[0]`, `a, b`.

    Brackets must touch the name: `x[0] 5 aanu` sets an item, `x [0] aanu` a list.
    """
    i, n = 0, len(tokens)
    while i < n and tokens[i].kind == "name":
        i += 1
        while i < n:
            if tokens[i].text == "." and i + 1 < n and tokens[i + 1].kind == "name":
                i += 2
            elif tokens[i].text in ("[", "("):
                depth = 0
                while i < n:
                    depth += _bracket(tokens[i])
                    i += 1
                    if depth == 0:
                        break
            else:
                break
        j = i
        while j < n and _blank(tokens[j]):
            j += 1
        if j == n or tokens[j].text != ",":
            return i
        i = j + 1
        while i < n and _blank(tokens[i]):
            i += 1
    return i


def _f_string(text, convert):
    """Translate the {expressions} inside an f-string."""
    prefix = re.match(r"[A-Za-z]*", text)[0].lower()
    if "f" not in prefix and "t" not in prefix:
        return text
    return _fields(text, convert)


def _fields(text, convert):
    out, i = [], 0
    while i < len(text):
        if text.startswith("{{", i):
            out.append("{{")
            i += 2
        elif text[i] == "{":
            expr_end, end = _field_end(text, i, 0)
            out.append("{" + convert(_lex(text[i + 1 : expr_end])))
            out.append(_fields(text[expr_end:end], convert))
            i = end
        else:
            out.append(text[i])
            i += 1
    return "".join(out)


def _draws(parts):
    """True if a statement imports turtle, in either language."""
    for part in parts:
        words = [t for t in part if not _blank(t)]
        if len(words) < 2 or "import" not in map(_meaning, (words[0], words[-1])):
            if [t.text for t in words[:3]] == ["from", "turtle", "import"]:
                return True
        elif "turtle" in map(_meaning, words) \
                or (words[0].text == "turtle" and len(words) > 2):
            return True
    return False


def _translate(src, rewrite, words):
    parts = _statements(_lex(src))
    defined = set()  # names the program itself defines, so they are left alone
    if not _draws(parts):
        defined.update(DRAW, COLOUR, DRAWING)
    for part in parts:
        body = _trim(part)
        if len(body) < 3 or body[0].kind != "name":
            continue
        if body[0].text in ("def", "class") or _meaning(body[0]) in ("def", "class"):
            defined.add(body[2].text)
        elif body[1].text == "=" or body[2].text == "=" \
                or (_meaning(body[-1]) == "assign" and _blank(body[1])):
            defined.add(body[0].text)

    def convert(tokens):
        return words(tokens, defined)

    out, lost = [], 0
    for part in parts:
        body = _trim(part)
        if not body or body[0].text == ";":
            out.append(_text(part))
            if part and part[0].kind == "newline":  # keep line numbers in step
                out.append("\n" * lost)
                lost = 0
            continue
        start, new = part.index(body[0]), rewrite(body, convert, defined)
        lost += _text(body).count("\n") - new.count("\n")
        out += [_text(part[:start]), new, _text(part[start + len(body) :])]
    return "".join(out)


# ------------------------------------------------------- Malayalam -> Python
def _meaning(token):
    return MEANING.get(token.text) if token.kind == "name" else None


def _next(tokens, i):
    return next((t.text for t in tokens[i + 1 :] if not _blank(t)), "")


def _words_to_py(tokens, defined):
    out, before = [], ""
    for i, t in enumerate(tokens):
        text = t.text
        if t.kind == "string":
            text = _f_string(text, lambda ts: _words_to_py(ts, defined))
        elif t.kind == "name" and before != ".":
            meaning = MEANING.get(text)
            called = i + 1 < len(tokens) and tokens[i + 1].text == "("
            if meaning in PLAIN:
                text = meaning
            elif meaning == "else":  # in the middle of a line it means "or"
                text = "or"
            elif called and meaning == "print":
                text = "print"
            elif text in defined:
                pass
            elif called and text in FUNCTION:
                text = FUNCTION[text]
            elif called and text in DRAW:
                text = DRAW[text]
            elif text in COLOUR and _next(tokens, i) != "=":
                text = f'"{COLOUR[text]}"'
        out.append(text)
        if not _blank(t):
            before = t.text
    return "".join(out)


def _is_value_end(t):
    if t.kind == "name":
        return t.text not in OPERATOR_WORDS \
            and _meaning(t) not in OPERATOR_WORDS
    return t.kind in ("number", "string") or t.text in (")", "]", "}", "...")


def _is_value_start(tokens, i):
    t = tokens[i]
    if t.kind == "op":
        if t.text in ("-", "+", "~"):  # `x -5`: a sign, not a subtraction
            return i + 1 < len(tokens) and not _blank(tokens[i + 1])
        return t.text in ("(", "[", "{", "...")
    return _is_value_end(t)


def _side_by_side(tokens):
    """Index where a second value sits next to a first one: `x 5`, `len(a) 0`."""
    top = _top_level(tokens)
    if any(t.text in COMPARE for _, t in top):
        return None
    found = [
        i for (_, a), (i, b) in zip(top, top[1:])
        if _blank(tokens[i - 1]) and _is_value_end(a) and _is_value_start(tokens, i)
        and not a.kind == b.kind == "string"
    ]
    if len(found) > 1:
        raise MalpyError(
            f"'{_text(tokens)}' manassilaayilla. Randu kaaryangal maathrame "
            "cherthu vekkaavu (example: x 5 aanengil:)", tokens[0].line)
    return found[0] if found else None


def _condition(tokens, convert, negative, line):
    """`x 5` -> x == 5, `list il x` -> x in list, joined by um / allengil."""
    clauses, joins, start = [], [], 0
    for i, t in _top_level(tokens):
        meaning = _meaning(t)
        if t.text in ("and", "or") or meaning in ("and", "else"):
            clauses.append(_trim(tokens[start:i]))
            joins.append("and" if "and" in (t.text, meaning) else "or")
            start = i + 1
    clauses.append(_trim(tokens[start:]))
    if not all(clauses):
        raise MalpyError("Condition evide? (example: x 5 aanengil:)", line)

    flip = negative and len(clauses) == 1  # `x 5 allengil:` reads best as x != 5
    out, flipped = [], False
    for clause in clauses:
        inside = next((i for i, t in _top_level(clause) if _meaning(t) == "in"), None)
        beside = None if inside else _side_by_side(clause)
        if inside:
            group = convert(_drop_hyphen(clause[:inside]))
            item = convert(_trim(clause[inside + 1 :]))
            out.append(f"{item} {'not in' if flip else 'in'} {group}")
            flipped = flip
        elif beside:
            left, right = convert(_trim(clause[:beside])), convert(clause[beside:])
            out.append(f"{left} {'!=' if flip else '=='} {right}")
            flipped = flip
        else:
            out.append(convert(clause))
    result = out[0] + "".join(f" {j} {c}" for j, c in zip(joins, out[1:]))
    return f"not ({result})" if negative and not flipped else result


def _drop_hyphen(tokens):
    """Allow the usual Manglish spelling `pazhangal-ile`."""
    tokens = _trim(tokens)
    return _trim(tokens[:-1]) if tokens and tokens[-1].text == "-" else tokens


def _loop_source(tokens, convert, line):
    """`1 muthal 10 vare` -> range(1, 11), `pattika ile` -> pattika"""
    tokens = _trim(tokens)
    marks = {_meaning(t): i for i, t in _top_level(tokens)}
    end = len(tokens) - 1
    if marks.get("from") and marks.get("to") == end:
        first = convert(_trim(tokens[: marks["from"]]))
        last = convert(_trim(tokens[marks["from"] + 1 : end]))
        stop = str(int(last) + 1) if last.isdecimal() else f"{last} + 1"
        return f"range({first}, {stop})"
    if marks.get("of") == end and end > 0:
        return convert(_drop_hyphen(tokens[:end]))
    raise MalpyError("Loop ingane ezhuthuka: 'pattika ile oro item:' allengil "
                     "'1 muthal 10 vare oro i:'", line)


def _drawing_to_py(s, convert, defined):
    """`munnottu 100`, `100 munnottu` or `olikku` -> a turtle call, else None."""
    first, last = s[0].text, s[-1].text
    if first in DRAW and first not in defined:
        if len(s) > 1 and not _blank(s[1]) and not _wrapped(s[1:]):
            return None  # part of a longer expression
        word, body = first, _trim(s[1:])
    elif last in DRAW and last not in defined and _blank(s[-2]) \
            and _is_value_end(_trim(s[:-1])[-1]):
        word, body = last, _trim(s[:-1])
    else:
        return None
    inner = convert(body)
    return DRAW[word] + (inner if _wrapped(body) else f"({inner})")


def _imported(tokens, words):
    """Names in an import stay as they are; only `as` / `aayi` is translated."""
    return "".join(words.get(t.text, t.text) for t in tokens)


_AS = dict.fromkeys(VOCABULARY["as"], "as")


def _to_py(s, convert, defined):
    first, last, line = _meaning(s[0]), _meaning(s[-1]), s[0].line
    top = _top_level(s)

    def block(header, colon):
        rest = _trim(s[colon + 1 :])
        gap = _text(s[colon + 1 : len(s) - len(rest)])
        return f"{header}:{gap}{_to_py(rest, convert, defined) if rest else ''}"

    # Blocks that end in a Malayalam word: `<condition> aanengil:`
    each = None
    for (i, t), (colon, after) in zip(top, top[1:]):
        meaning = _meaning(t)
        if meaning == "each" and i:
            each = i
        if after.text != ":" or i == 0:
            continue
        if each and i > each:
            source = _loop_source(s[:each], convert, line)
            return block(f"for {convert(_trim(s[each + 1 : colon]))} in {source}", colon)
        if meaning in IF_YES | IF_NO:
            word, start = ("elif", 1) if first in ("else", "elif") else ("if", 0)
            test = _condition(s[start:i], convert, meaning in IF_NO, line)
            return block(f"{word} {test}", colon)
        if meaning in ("while", "until"):
            test = _condition(s[:i], convert, meaning == "until", line)
            return block(f"while {test}", colon)
        if meaning == "times":
            return block(f"for _ in range({convert(_trim(s[:i]))})", colon)

    # Blocks that start with their word: `allengil:`, `ith f(x):`, any Python block
    if first == "else" and len(top) > 1 and top[1][1].text == ":":
        return block("else", top[1][0])
    if first in BLOCK_WORDS & PLAIN or s[0].text in BLOCK_WORDS:
        colon = _header_colon(s)
        if colon is not None:
            return block(convert(s[:colon]), colon)

    if last == "assign" and len(s) > 1:
        body = _trim(s[:-1])
        if any(t.text == "=" for _, t in _top_level(body)):  # x = 5 aanu
            return convert(body)
        cut = _target_end(body)
        value = _trim(body[cut:])
        if not cut or not value:
            raise MalpyError("Ingane ezhuthuka: peru \"Sid\" aanu", line)
        return f"{convert(_trim(body[:cut]))} = {convert(value)}"

    if last == "return":
        return f"return {convert(_trim(s[:-1]))}".rstrip()
    if first == "return":
        return "return" + convert(s[1:])

    if "import" in (first, last):
        body = _trim(s[1:] if first == "import" else s[:-1])
        words = _top_level(body)
        for (i, a), (j, b) in zip(words, words[1:]):
            if _meaning(a) == "in" and _meaning(b) == "out_of":
                module, names = _drop_hyphen(body[:i]), _trim(body[j + 1 :])
                return f"from {_text(module)} import {_imported(names, _AS)}"
        if len(body) == 1 and _meaning(body[0]) == "turtle":
            return "from turtle import *"
        return f"import {_imported(body, _AS)}"

    if "print" in (first, last):
        body = _trim(s[1:] if first == "print" else s[:-1])
        inner = convert(body)
        return f"print{inner}" if _wrapped(body) else f"print({inner})"

    return _drawing_to_py(s, convert, defined) or convert(s)


# ------------------------------------------------------- Python -> Malayalam
_MAL_WORDS = set(MEANING) | set(FUNCTION)


def _words_to_mal(tokens, defined):
    out, before = [], ""
    for i, t in enumerate(tokens):
        text = t.text
        if t.kind == "space" and 0 < i < len(tokens) - 1 and tokens[i + 1].text == "(" \
                and tokens[i - 1].kind == "name" and _is_value_end(tokens[i - 1]):
            text = ""  # `f (x)` would read as two values side by side
        elif t.kind == "string":
            text = _f_string(text, lambda ts: _words_to_mal(ts, defined))
        elif t.kind == "name" and before != ".":
            called = i + 1 < len(tokens) and tokens[i + 1].text == "("
            if text in _MAL_WORDS or (text in DRAW or text in COLOUR) and text not in defined:
                text += "_"  # a Python name that is a Malayalam keyword
            elif text in PLAIN:
                text = SAY[text]
            elif text == "or":
                text = SAY["else"]
            elif called and text in FUNCTIONS and text not in defined:
                text = SAY[text]
            elif called and text in DRAWING and text not in defined:
                text = SAY[text]
        out.append(text)
        if not _blank(t):
            before = t.text
    return "".join(out)


def _simple(tokens):
    """One name (with .attr, [i], (args)) or one literal."""
    if not tokens or not _is_value_end(tokens[0]):
        return False
    if len(tokens) == 1:
        return True
    return tokens[0].kind == "name" and _target_end(tokens) == len(tokens) \
        and all(t.text != "," for _, t in _top_level(tokens))


def _condition_to_mal(tokens, convert):
    """The condition and the word that ends it."""
    for i, t in _top_level(tokens)[1:]:
        left, right = _trim(tokens[:i]), _trim(tokens[i + 1 :])
        if t.text == "not" and right and right[0].text == "in":
            word, right = "not in", _trim(right[1:])
        else:
            word = t.text
        if not (_simple(left) and _simple(right)):
            continue
        if word in ("==", "!=") and left[0].kind == "name" and len(right) == 1:
            return f"{convert(left)} {convert(right)}", SAY["if" if word == "==" else "else"]
        if word in ("in", "not in"):
            return (f"{convert(right)} {SAY['in']} {convert(left)}",
                    SAY["if_has" if word == "in" else "if_has_not"])
    if tokens[0].text == "not" and _simple(_trim(tokens[1:])):
        return convert(_trim(tokens[1:])), SAY["else"]
    return convert(tokens), SAY["if"]


def _for_to_mal(target, source, convert):
    if source[0].text == "range" and _wrapped(source[1:]):
        inner = _trim(source[2:-1])
        commas = [i for i, t in _top_level(inner) if t.text == ","]
        if _text(target) == "_" and inner and not commas:
            return f"{convert(inner)} {SAY['times']}"
        if len(commas) == 1:
            first, last = _trim(inner[: commas[0]]), _trim(inner[commas[0] + 1 :])
            if _simple(first) and _text(last).isdecimal() and int(last[0].text) > 0:
                return (f"{convert(first)} {SAY['from']} {int(last[0].text) - 1} "
                        f"{SAY['to']} {SAY['each']} {convert(target)}")
    return f"{convert(source)} {SAY['of']} {SAY['each']} {convert(target)}"


def _block_to_mal(s, colon, convert):
    """The header of a Python block, without its ':'"""
    word, head = s[0].text, _trim(s[1:colon])
    if word == "else" and not head:
        return SAY["else"]
    if word in ("if", "elif") and head:
        test, ending = _condition_to_mal(head, convert)
        return f"{SAY['else'] + ' ' if word == 'elif' else ''}{test} {ending}"
    if word == "while" and head:
        return f"{convert(head)} {SAY['while']}"
    if word == "for":
        at = next((i for i, t in _top_level(head) if t.text == "in"), None)
        if at:
            return _for_to_mal(_trim(head[:at]), _trim(head[at + 1 :]), convert)
    return convert(s[:colon])


def _name_colours(tokens, defined):
    """Arguments that are exactly "red", "green"... become colour words."""
    out, top = list(tokens), _top_level(tokens)
    for n, (i, t) in enumerate(top):
        alone = all(b.text == "," for _, b in top[max(n - 1, 0) : n] + top[n + 1 : n + 2])
        word = SAY[t.text[1:-1]] if t.kind == "string" and t.text[1:-1] in COLOURS else None
        if word and alone and word not in defined:
            out[i] = Token("op", word, t.line)
    return out


def _to_mal(s, convert, defined):
    first, top = s[0].text, _top_level(s)

    if first in BLOCK_WORDS:
        colon = _header_colon(s)
        if colon is not None:
            rest = _trim(s[colon + 1 :])
            gap = _text(s[colon + 1 : len(s) - len(rest)])
            return (f"{_block_to_mal(s, colon, convert)}:{gap}"
                    f"{_to_mal(rest, convert, defined) if rest else ''}")

    if first == "return":
        return f"{convert(_trim(s[1:]))} {SAY['return']}".lstrip()

    if first == "print" and _wrapped(s[1:]):
        inner = _trim(s[2:-1])
        one_line = all(t.kind not in ("newline", "comment") for t in s)
        if inner and one_line and inner[0].text != "(":
            return f"{SAY['print']} {convert(inner)}"
        return SAY["print"] + convert(s[1:])

    if first in DRAWING and first not in defined and _wrapped(s[1:]):
        inner = _name_colours(_trim(s[2:-1]), defined)
        if not inner:
            return SAY[first]
        if inner[0].text != "(" and all(t.kind not in ("newline", "comment") for t in s):
            return f"{SAY[first]} {convert(inner)}"

    if first == "import":
        return f"{_imported(_trim(s[1:]), {'as': SAY['as']})} {SAY['import']}"
    if [t.text for _, t in top] == ["from", "turtle", "import", "*"]:
        return f"{SAY['turtle']} {SAY['import']}"
    if first == "from":
        at = next((i for i, t in top if t.text == "import"), None)
        if at:
            return (f"{_text(_trim(s[1:at]))} {SAY['in']} {SAY['out_of']} "
                    f"{_imported(_trim(s[at + 1 :]), {'as': SAY['as']})} {SAY['import']}")

    equals = [i for i, t in top if t.text == "="]
    if len(equals) == 1 and all(t.text != ":" for _, t in top):
        target, value = _trim(s[: equals[0]]), _trim(s[equals[0] + 1 :])
        if target and target[0].kind == "name" and _simple(target) and value:
            return f"{convert(target)} {convert(value)} {SAY['assign']}"
    return convert(s)


# ------------------------------------------------- names such as FastAPI's
_PART = re.compile(r"[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+")


class Names:
    """Two-way names: {"get": ["edukku", ...]}. The first spelling is the one written.

    With by_part, `status_code` is translated from the words `status` and `code`,
    and capitals are kept.
    """

    def __init__(self, table, by_part=False):
        self.by_part = by_part
        self.mal = {name: words[0] for name, words in table.items()}
        self.py = {w: name for name, words in table.items() for w in words}
        if len(self.py) != sum(map(len, table.values())):
            raise ValueError("Two names have the same Malayalam word")

    def _swap(self, name, words):
        if name in words or not self.by_part or name.startswith("__"):
            return words.get(name, name)

        def swap(match):
            part = match[0]
            new = words.get(part.lower(), part)
            if new == part or part.islower():
                return new
            return new.upper() if part.isupper() and len(part) > 1 else new.capitalize()

        return _PART.sub(swap, name)

    def to_py(self, name):
        new = self._swap(name, self.py)
        own = name in MEANING or FUNCTION.get(name, new) != new
        return name if own else new  # Malpy's own words come first

    def to_mal(self, name):
        if name in MEANING or name in FUNCTION:
            return name
        if self.to_py(name) != name:  # a Python name that is one of the Malayalam words
            name += "_"
            if self.to_py(name) != name:
                raise MalpyError(f"'{name[:-1]}' enna peru word list-il undu", None)
        new = self._swap(name, self.mal)
        return new if self.to_py(new) == name else name


def _module_end(body):
    """How many tokens of an import name files. Those stay as they are."""
    top = _top_level(body)
    if body[0].text == "from":
        return next((i for i, t in top if t.text == "import"), 0)
    if "import" not in (_meaning(body[0]), _meaning(body[-1]), body[0].text):
        return 0
    return next((i for (i, a), (_, b) in zip(top, top[1:])
                 if (_meaning(a), _meaning(b)) == ("in", "out_of")), len(body))


_FASTAPI = Names(FASTAPI)


def _rename(code, names, direction):
    """Swap the names in a program. Without a word list, FastAPI's are used if imported."""
    parts = _statements(_lex(code))
    files = {}
    for part in parts:
        body = _trim(part)
        if body and body[0].kind != "newline":
            files.update((id(t), t.text) for t in body[: _module_end(body)])
    if names is None:
        if WEB.isdisjoint(files.values()):
            return code
        names = _FASTAPI
    swap = getattr(names, direction)

    def convert(tokens):
        return "".join(
            swap(t.text) if t.kind == "name" and id(t) not in files
            else _f_string(t.text, convert) if t.kind == "string" else t.text
            for t in tokens)

    return "".join(convert(part) for part in parts)


WORD_LIST = "malpy_words.txt"


def _word_file(path):
    """The malpy_words.txt of the package that a file belongs to, if any."""
    folder = os.path.dirname(os.path.abspath(path))
    while True:
        file = os.path.join(folder, WORD_LIST)
        if os.path.isfile(file):
            return file
        if not any(os.path.isfile(os.path.join(folder, f"__init__.{kind}"))
                   for kind in ("mal", "py")):
            return None
        folder = os.path.dirname(folder)


def word_list(path):
    """The names that the package of this file translates, or None."""
    file = _word_file(path)
    if not file:
        return None
    with open(file, encoding="utf-8") as lines:
        rows = [line.split() for line in lines if line.strip() and line[0] != "#"]
    return Names({name: words for name, *words in rows}, by_part=True)


# ---------------------------------------------------------------- public API
def translate_mallang(code, names=None):
    """Malayalam (.mal) -> Python (.py)"""
    return _translate(_rename(code, names, "to_py"), _to_py, _words_to_py)


def translate_python(code, names=None):
    """Python (.py) -> Malayalam (.mal)"""
    return _rename(_translate(code, _to_mal, _words_to_mal), names, "to_mal")


def run_code(code, filename="<malpy>"):
    """Translate and run Malayalam source."""
    program = compile(translate_mallang(code, word_list(filename)), filename, "exec")
    exec(program, {"__name__": "__main__", "__file__": filename})


class _Loader(importlib.machinery.SourceFileLoader):
    """Loads a .mal file as a module. Python caches the result, as for a .py file."""

    def path_stats(self, path):
        """Translate again when the file, its word list or this translator changes."""
        stats = dict(super().path_stats(path))
        for file in (__file__, _word_file(path)):
            stats["mtime"] += os.stat(file).st_mtime if file else 0
        return stats

    def source_to_code(self, data, path, *, _optimize=-1):
        code = translate_mallang(importlib.util.decode_source(data), word_list(path))
        return compile(code, path, "exec", dont_inherit=True, optimize=_optimize)


class _Finder:
    """Finds `name.mal` and `name/__init__.mal` wherever Python looks for modules."""

    @staticmethod
    def find_spec(name, path=None, target=None):
        last = name.rpartition(".")[2]
        for folder in sys.path if path is None else path:
            base = os.path.join(folder or os.getcwd(), last)
            if os.path.isfile(os.path.join(base, "__init__.py")):
                return None  # Python starts it, and it calls load_package
            for file, inside in ((os.path.join(base, "__init__.mal"), [base]),
                                 (base + ".mal", None)):
                if os.path.isfile(file):
                    return importlib.util.spec_from_file_location(
                        name, file, loader=_Loader(name, file),
                        submodule_search_locations=inside)
        return None


def install():
    """Let `import` load .mal files."""
    if _Finder not in sys.meta_path:
        sys.meta_path.insert(0, _Finder)


def load_package(name):
    """Run a package's __init__.mal. Call it from the package's __init__.py:

        import malpy
        malpy.load_package(__name__)
    """
    install()
    module = sys.modules[name]
    file = os.path.join(module.__path__[0], "__init__.mal")
    exec(_Loader(name, file).get_code(name), vars(module))


_EXPLAIN = {
    "ZeroDivisionError": "Poojyam (0) kondu harikkaan pattilla",
    "IndexError": "Pattikayil athrayum items illa",
    "KeyError": "Ee key dictionary-il illa",
    "TypeError": "Ee type-ukal thammil cheraathathu, allengil vilichathu thetti",
    "ValueError": "Ee value ivide pattilla",
    "AttributeError": "Ithinu angane oru attribute illa",
    "ModuleNotFoundError": "Ee module kandilla",
    "FileNotFoundError": "Ee file kandilla",
    "EOFError": "Input theernnu poyi",
    "RecursionError": "Function swayam vilichu nirthunnilla",
    "IndentationError": "Line-inte thudakkathile space sheriyalla",
    "SyntaxError": "Ezhuthiyathu manassilaayilla",
}


def _drawing_hint(code, line):
    """Help with a drawing word that is misspelt or used without the import."""
    try:
        parts = _statements(_lex(code))
    except MalpyError:
        return []
    word = next((t.text for part in parts for t in part
                 if t.line == line and not _blank(t)), "")
    if not _draws(parts):
        return ["Varaykkaan aadyam ezhuthuka: chithram konduvaa"] if word in DRAW else []
    close = [] if word in DRAW else difflib.get_close_matches(word, DRAW, 1, 0.75)
    return [f"'{close[0]}' ennaano uddheshichathu?"] if close else []


def explain_error(error, code, filename="<malpy>"):
    """A short Manglish explanation with the .mal line that failed."""
    if isinstance(error, SyntaxError):
        line = error.lineno
    else:
        frames = [f for f in traceback.extract_tb(error.__traceback__)
                  if f.filename == filename]
        line = frames[-1].lineno if frames else None

    out, lines = [], code.splitlines()
    if line and line <= len(lines):
        out.append(f"Line {line}: {lines[line - 1].strip()}")
    if isinstance(error, MalpyError):
        return "\n".join(out + [f"Pizhavu: {error.msg}"])

    kind = type(error).__name__
    hint = _drawing_hint(code, line) if isinstance(error, (NameError, SyntaxError)) else []
    if isinstance(error, NameError) and error.name:
        out.append(f"Pizhavu: '{error.name}' enthaanennu ariyilla")
        known = _MAL_WORDS | set(dir(builtins)) | {
            t.text for t in _lex(code) if t.kind == "name"}
        close = difflib.get_close_matches(error.name, known - {error.name}, 1, 0.75)
        if hint:
            out += hint
        elif close:
            out.append(f"'{close[0]}' ennaano uddheshichathu?")
    else:
        out.append(f"Pizhavu: {_EXPLAIN.get(kind, 'Entho pizhachu')}")
        out += hint
    detail = error.msg if isinstance(error, SyntaxError) else error
    return "\n".join(out + [f"({kind}: {detail})"])


USAGE = """Usage:
  python malpy.py run    <file.mal>   # Run Malayalam code
  python malpy.py to_py  <file.mal>   # Translate Malayalam to Python
  python malpy.py to_mal <file.py>    # Translate Python to Malayalam"""


def main(args):
    if len(args) != 2 or args[0] not in ("run", "to_py", "to_mal"):
        print(USAGE)
        return 1
    mode, path = args
    with open(path, encoding="utf-8") as file:
        code = file.read()
    try:
        if mode == "run":
            install()
            sys.path.insert(0, os.path.dirname(os.path.abspath(path)))
            run_code(code, path)
            turtle = sys.modules.get("turtle")
            if turtle and turtle.TurtleScreen._RUNNING:
                turtle.done()  # keep the drawing open until its window is closed
        else:
            translate = translate_mallang if mode == "to_py" else translate_python
            print(translate(code, word_list(path)))
    except Exception as error:
        print(explain_error(error, code, path), file=sys.stderr)
        return 1
    return 0


def cli():
    sys.exit(main(sys.argv[1:]))


if __name__ == "__main__":
    cli()
