"""Python's turtle for the browser.

The standard one needs a desktop window. This one has the same names and the
same geometry, and sends each step to the page, which draws it (Drawing.jsx).
Every step is a list: [kind, turtle number, ...].
"""

import json
import math
import time

from malpy_canvas import send, valid_colour

_steps, _sent_at, _next_slot = [], time.monotonic(), 0
_colormode, _animate = 1.0, True


def _add(*step):
    _steps.append(step)
    if len(_steps) >= 500 or time.monotonic() - _sent_at > 0.1:
        _flush()


def _flush():
    global _sent_at
    if _steps:
        send(json.dumps(_steps))
        _steps.clear()
    _sent_at = time.monotonic()


def _colour(args):
    """"red", "#ff0000", (r, g, b) or r, g, b -> a colour the page understands."""
    value = args[0] if len(args) == 1 else args
    if isinstance(value, str):
        name = value.replace(" ", "").lower()
        if not valid_colour(name):
            raise ValueError(f"bad color string: {value}")
        return name
    r, g, b = (round(255 * part / _colormode) for part in value)
    if not all(0 <= part <= 255 for part in (r, g, b)):
        raise ValueError(f"bad color sequence: {value}")
    return f"#{r:02x}{g:02x}{b:02x}"


class Turtle:
    _count = 0

    def __init__(self, shape="classic", visible=True):
        self._id = Turtle._count
        Turtle._count += 1
        self._start()
        self._visible = visible
        _add("show", self._id, visible)

    def _start(self):
        self._x = self._y = self._heading = 0.0
        self._pen, self._fill, self._width = "black", "black", 1
        self._down, self._visible, self._speed = True, True, 3
        self._outline = None  # points of the shape being filled
        self._slot = None

    # movement
    def _seconds(self, amount, per_second):
        return amount / (per_second * self._speed) if self._speed and _animate else 0

    def _go(self, x, y, animate=True):
        seconds = self._seconds(math.hypot(x - self._x, y - self._y), 150) if animate else 0
        _add("line", self._id, self._x, self._y, x, y, self._heading,
             self._pen if self._down else None, self._width, seconds)
        self._x, self._y = x, y
        if self._outline is not None:
            self._outline.append((x, y))

    def _turn(self, angle, show=True):
        self._heading = (self._heading + angle) % 360
        if show:
            _add("turn", self._id, self._heading, self._seconds(min(abs(angle), 360), 360))

    def forward(self, distance):
        angle = math.radians(self._heading)
        self._go(self._x + distance * math.cos(angle), self._y + distance * math.sin(angle))

    def backward(self, distance):
        self.forward(-distance)

    def right(self, angle):
        self._turn(-angle)

    def left(self, angle):
        self._turn(angle)

    def goto(self, x, y=None):
        x, y = x if y is None else (x, y)
        self._go(x, y)

    def teleport(self, x=None, y=None):
        down, self._down = self._down, False
        self._go(self._x if x is None else x, self._y if y is None else y, animate=False)
        self._down = down

    def setx(self, x):
        self._go(x, self._y)

    def sety(self, y):
        self._go(self._x, y)

    def setheading(self, angle):
        self._turn((angle - self._heading + 180) % 360 - 180)

    def home(self):
        self.goto(0, 0)
        self.setheading(0)

    def circle(self, radius, extent=None, steps=None):
        extent = 360 if extent is None else extent
        if steps is None:
            steps = 1 + int(min(11 + abs(radius) / 6, 59) * abs(extent) / 360)
        turn = extent / steps
        length = 2 * radius * math.sin(math.radians(turn / 2))
        if radius < 0:
            length, turn = -length, -turn
        self._turn(turn / 2, show=False)
        for _ in range(steps):
            self.forward(length)
            self._turn(turn, show=False)
        self._turn(-turn / 2)

    # drawing
    def dot(self, size=None, *color):
        if isinstance(size, (str, tuple)):
            size, color = None, (size, *color)
        size = size or self._width + max(self._width, 4)
        _add("dot", self._id, self._x, self._y, size, _colour(color) if color else self._pen)

    def write(self, arg, move=False, align="left", font=("Arial", 8, "normal")):
        _add("text", self._id, self._x, self._y, str(arg), self._pen, align, font[1])

    def begin_fill(self):
        global _next_slot
        _next_slot += 1
        self._slot, self._outline = _next_slot, [(self._x, self._y)]
        _add("begin", self._id, self._slot)  # the fill goes under its outline

    def end_fill(self):
        if self._outline is not None and len(self._outline) > 2:
            _add("fill", self._id, self._slot, self._fill, self._outline)
        self._outline = None

    def filling(self):
        return self._outline is not None

    def clear(self):
        _add("clear", self._id)

    def reset(self):
        self.clear()
        self.teleport(0, 0)
        self._start()
        _add("turn", self._id, 0, 0)
        _add("show", self._id, True)

    # pen
    def penup(self):
        self._down = False

    def pendown(self):
        self._down = True

    def isdown(self):
        return self._down

    def pensize(self, width=None):
        if width is None:
            return self._width
        self._width = width

    def pencolor(self, *color):
        if not color:
            return self._pen
        self._pen = _colour(color)

    def fillcolor(self, *color):
        if not color:
            return self._fill
        self._fill = _colour(color)

    def color(self, *color):
        if not color:
            return self._pen, self._fill
        pen, fill = color if len(color) == 2 else (color, color)
        self._pen = _colour(pen if len(color) != 2 else (pen,))
        self._fill = _colour(fill if len(color) != 2 else (fill,))

    # the turtle itself
    def speed(self, speed=None):
        if speed is None:
            return self._speed
        names = {"fastest": 0, "fast": 10, "normal": 6, "slow": 3, "slowest": 1}
        speed = names.get(speed, speed)
        self._speed = round(speed) if 0.5 < speed < 10.5 else 0

    def hideturtle(self):
        self._visible = False
        _add("show", self._id, False)

    def showturtle(self):
        self._visible = True
        _add("show", self._id, True)

    def isvisible(self):
        return self._visible

    def shape(self, name=None):
        """Accepted so that programs run; the page always draws an arrow."""

    def position(self):
        return self._x, self._y

    def xcor(self):
        return self._x

    def ycor(self):
        return self._y

    def heading(self):
        return self._heading

    def _point(self, x, y):
        if isinstance(x, Turtle):
            return x.position()
        return x if y is None else (x, y)

    def distance(self, x, y=None):
        x, y = self._point(x, y)
        return math.hypot(x - self._x, y - self._y)

    def towards(self, x, y=None):
        x, y = self._point(x, y)
        return math.degrees(math.atan2(y - self._y, x - self._x)) % 360

    fd, bk, back, rt, lt = forward, backward, backward, right, left
    setpos = setposition = goto
    seth, pos = setheading, position
    pu = up = penup
    pd = down = pendown
    width, ht, st = pensize, hideturtle, showturtle


class _Screen:
    _background = "white"

    def bgcolor(self, *color):
        if not color:
            return self._background
        self._background = _colour(color)
        _add("background", None, self._background)

    def colormode(self, mode=None):
        global _colormode
        if mode is None:
            return _colormode
        _colormode = mode

    def tracer(self, n=None, delay=None):
        global _animate
        _animate = bool(n)

    def _nothing(self, *args, **kwargs):
        """The page has no window to set up, update or wait for."""

    title = setup = screensize = update = _nothing
    mainloop = done = exitonclick = _nothing


_screen, _turtle = _Screen(), None


def Screen():
    return _screen


def _function(name, owner):
    def call(*args, **kwargs):
        global _turtle
        if owner is Turtle and _turtle is None:
            _turtle = Turtle()
        return getattr(_turtle if owner is Turtle else _screen, name)(*args, **kwargs)

    call.__name__ = name
    return call


__all__ = ["Turtle", "Screen"]
for _owner in (Turtle, _Screen):
    for _name in vars(_owner):
        if not _name.startswith("_"):
            globals()[_name] = _function(_name, _owner)
            __all__.append(_name)
