# Python

> Python for people who already script in something else: the parts that behave differently, and the ones you use for tooling.

group: Shell and languages
levels: PCEP: entry level | PCAP: associate | PCPP1: professional

## Values and names

**What does `b = a` do when `a` is a list?**

It makes a second name for the same list, not a copy. Append through `b` and `a` shows it too. TypeScript arrays work the same way. For a copy use `a.copy()` or `list(a)`; for nested data, `copy.deepcopy(a)`.
level: 1, PCEP 3.1: Lists

**What is the difference between `==` and `is`?**

`==` asks whether the values are equal. `is` asks whether they are the same object in memory. Use `is` for `None`, `True`, `False` and enum members, and `==` for everything else. `x is 5` may happen to work and then fail for bigger numbers.
level: 2, PCAP 4.5: Type and identity checks

**Which values count as false in an `if`?**

`False`, `None`, zero, and anything empty: `""`, `[]`, `{}`, `()`, `set()`. Unlike JavaScript, an empty list is false. Beware: `if not count` is true for `0` as well as for `None`, so write `if count is None` when that is what you mean.
level: 1, PCEP 2.1: Conditionals

**Which built-in types can be changed in place, and which can't?**

Can change: `list`, `dict`, `set`. Can't: `int`, `float`, `str`, `bool`, `tuple`, `frozenset`, `bytes`. Only unchangeable ("hashable") values can be dict keys. `s.upper()` returns a new string; it never changes `s`.
level: 1, PCEP 3: Data Collections

**What's wrong with `def add(item, items=[])`?**

The default list is made once, when the function is defined, and shared by every call, so items pile up between calls. Use `items=None` and create the list inside. It is the same trap as `default=utcnow()` in a model, which gives every row the time the server started.
level: 2, PCAP 4.6: Safe initialization patterns

**What does an f-string's `=` do, as in `f"{x=}"`?**

It prints the name as well as the value: `x=5`. Handy for quick debugging. Format codes go after a colon: `f"{price:.2f}"`, `f"{n:,}"`.
level: 1, PCEP 3.5: Strings

## Collections

**Write a list of the squares of 0 to 9 in one line**

A list comprehension: Python's version of `.map()` and `.filter()` together. Add a condition on the end: `[n * n for n in range(10) if n % 2]`.
$ [n * n for n in range(10)]
$ [n ** 2 for n in range(10)]
$ [x * x for x in range(10)]
$ [x ** 2 for x in range(10)]
$ [i * i for i in range(10)]
$ [i ** 2 for i in range(10)]
level: 2, PCAP 5.1: Comprehensions

**`d["key"]` or `d.get("key")`?**

`d["key"]` raises `KeyError` if the key is missing; `d.get("key")` returns `None`, or a default you pass. Use brackets when a missing key is a bug you want to hear about, and `.get()` when it is normal.
level: 1, PCEP 3.4: Dictionaries

**Loop over a list with the position as well as the item**

`enumerate` gives pairs of index and item. To walk two lists together, use `zip(a, b)`; `strict=True` makes different lengths an error.
$ for i, item in enumerate(items):
level: 1, PCEP 2.2: Loops

**When would you use a `set`?**

To remove duplicates, or to ask "is it in there?" many times. Looking in a set takes the same time however big it is, while a list is searched from the start. Sets also do maths: `wanted - running` gives what is missing.
level: 1, PCEP 3.3: Sets

**What is the difference between `[...]` and `(...)` around a comprehension?**

`[...]` builds the whole list now. `(...)` makes a generator, which produces one item at a time and can only be read once. `sum(len(line) for line in file)` handles a file of any size without loading it.
level: 2, PCAP 5.1: Comprehensions

**What do `items[-1]`, `items[:3]` and `items[::-1]` give?**

The last item, the first three, and a reversed copy. A slice is `start:stop:step`, and `stop` is not included. Slices never raise an error for being out of range, but `items[99]` does.
level: 1, PCEP 3.1: Lists

**What does `a, *rest = items` do?**

Puts the first item in `a` and everything else in the list `rest`. In a call, `f(*args, **kwargs)` does the reverse, spreading a list and a dict into arguments, like JavaScript's `...`.
level: 1, PCEP 3.2: Tuples

## Functions and classes

**What do `*args` and `**kwargs` collect?**

Extra positional arguments go into the tuple `args`, and extra named ones into the dict `kwargs`. You see them most in decorators and wrappers, which have to accept whatever the real function takes.
level: 1, PCEP 4.1: Functions

**What is a decorator?**

A function that takes a function and returns a replacement. `@app.get("/x")` above a function means "pass this function to `app.get("/x")` and use what comes back". `@lru_cache` wraps yours so repeated calls return the saved answer.
level: 3, PCPP1 1.2: Decorators

**What does `@dataclass` write for you?**

`__init__`, `__repr__` and `__eq__`, from the fields you list. `frozen=True` makes instances read-only and usable as dict keys. It does not check types when the program runs; Pydantic does.
level: 3, PCPP1 3.5: Advanced dataclasses

**What is `self`?**

The instance the method was called on. Python passes it for you: `user.save()` is really `User.save(user)`. It is `this`, but written out, and it never changes meaning depending on how the function is called.
level: 2, PCAP 4.3: Instance methods

**What does a `with` block guarantee?**

That the clean-up runs when the block ends, even if an exception is raised inside. `with open(path) as f:` always closes the file. It is a tidy `try/finally`, and `@contextmanager` lets you write your own with a single `yield`.
level: 3, PCPP1 3.6: Context managers

**Do type hints change what the program does?**

No. `def f(x: int)` happily accepts a string when it runs. Hints are for your editor and for `mypy`. Libraries can choose to read them: Pydantic and FastAPI use them to validate data.
level: 3, PCPP1 3.4: Type hints and annotations

**What is a `Protocol`?**

Python's nearest thing to a TypeScript interface. Any class with the right methods fits, without inheriting from it. The type checker does the comparing; nothing is checked at run time.
level: 3, PCPP1 3.4: Type hints and annotations

## Errors

**Catch only a missing file, and carry on for anything else going wrong**

Name the exception you expect. A bare `except:` also swallows Ctrl+C and typos, and hides real bugs.
$ except FileNotFoundError:
level: 1, PCEP 4.2: Exceptions

**When do `else` and `finally` run in a `try`?**

`else` runs only if nothing was raised. `finally` runs whatever happens. Putting the "success" code in `else` keeps the `try` small, so you don't accidentally catch errors from somewhere else.
level: 2, PCAP 2.1: Flow control with else and finally

**What does `raise NewError(...) from err` add?**

It links the original error to yours, so the traceback shows both: "The above exception was the direct cause of...". `from None` hides the original, for when it would only confuse the reader.
level: 3, PCPP1 2.3: Exception chaining

**How do you read a traceback?**

From the bottom up. The last line says what went wrong. The lines above show how it got there, with the most recent call last. Look for the lowest one that is in your own code, not in a library.
level: 2, PCAP 6.1: Debugging

## Tooling and packaging

**Create a virtual environment in `.venv`**

Then `source .venv/bin/activate`. Each project gets its own packages, so two projects can need different versions of the same one. It is `node_modules`, but you have to switch it on.
$ python3 -m venv .venv
$ python -m venv .venv
level: 2, PCAP 1.3: External package management

**Why `python -m pytest` rather than `pytest`?**

`-m` runs the module with that exact Python, so you know which environment it uses. It also puts the current folder on the import path, which is often what makes `import app` work.
level: 2, PCAP 1.1: Modules and search paths

**What does `if __name__ == "__main__":` do?**

The code under it runs when the file is executed, but not when it is imported. So the same file can be a script and a module that tests can import safely.
level: 2, PCAP 1.2: User-defined modules

**What are `ruff`, `mypy` and `pytest` each for?**

- `ruff` checks style and likely mistakes, and formats: ESLint and Prettier in one.
- `mypy` checks the types, like `tsc --noEmit`.
- `pytest` runs the tests.

In CI, run the cheapest first, so failures arrive fast.
level: 3, PCPP1 5.4: Linters and code quality tools

**Why pin `fastapi==0.168.0` instead of leaving out the version?**

So today's build and next month's install the same thing. Unpinned, a release overnight can break a build when you changed nothing. Let Dependabot raise the version in a PR, where the tests judge it.
level: 2, PCAP 1.3: External package management

## Scripting for infrastructure

**Run a command and raise an error if it fails**

`check=True` raises `CalledProcessError` on a non-zero exit. Pass a list, not a string with `shell=True`: then nothing in a file name can be run as a command.
$ subprocess.run(["git", "status"], check=True)
level: 3, Not in the exam spec

**Read and parse the JSON file `config.json` in one line**

`pathlib.Path` joins paths with `/`, whatever the operating system: `Path("logs") / "app.log"`.
$ json.loads(Path("config.json").read_text())
$ json.load(open("config.json"))
level: 3, PCPP1 3.3: CSV, JSON and XML processing

**How do you read an environment variable, and what if it is missing?**

`os.environ["TOKEN"]` raises `KeyError` if it is missing, and `os.environ.get("TOKEN", "x")` gives a default. For required secrets, prefer the error: failing at start-up beats failing at 3am.
level: 2, Not in the exam spec

**What should a script do to signal failure to CI?**

Exit with a non-zero code: `sys.exit(1)`, or let the exception escape, which also exits 1. Printing "ERROR" and exiting 0 gives you a green tick on a broken build.
level: 2, PCAP 6.2: Continuous integration

**`print` or `logging`?**

`print` for a small command-line tool's real output. `logging` for anything that runs as a service: it has levels, timestamps, and a setting to turn detail up without touching the code. In containers, log to stdout or stderr and let the platform collect it.
level: 3, PCPP1 6.5: Application logging

**A script calls an API over the network. What must every call have?**

A timeout. With `requests`, no timeout means it can wait for ever, and a hung cron job looks just like a busy one. Then retry with growing waits and some randomness, and only for errors that might pass (429, 502, 503), never for a 400.
level: 3, PCPP1 6.2: HTTP in Python

## Concurrency

**What is the GIL, and when does it matter?**

A lock that lets only one thread run Python code at a time in the standard build. It doesn't hurt programs that mostly wait (network, disk), because waiting threads let go of it. It does stop threads speeding up pure calculation; for that use `multiprocessing`, or a library that works outside Python such as NumPy.
level: 3, Not in the exam spec

**What does `async def` give you?**

One thread that can wait for thousands of things at once. At each `await` it goes off to do other work. The catch: one slow, ordinary call (`time.sleep`, a non-async database driver) freezes everything. FastAPI runs plain `def` routes in a thread pool for exactly that reason.
level: 3, Not in the exam spec

## Testing

**What does a pytest fixture do?**

It prepares something a test needs, and the test asks for it by naming it as an argument. Code after `yield` in the fixture is the clean-up. Fixtures can use other fixtures.
level: 2, PCAP 6.1: Unit testing

**Run one test, with the same code and several inputs**

`@pytest.mark.parametrize("n, expected", [(1, 1), (2, 4)])`. Each row is reported as its own test, so you see exactly which input failed.
level: 2, PCAP 6.1: Unit testing

**Why isn't 100% test coverage proof that the tests are good?**

Coverage says a line was run, not that anything checked the result. Mutation testing asks the harder question: change `>=` to `>` and see whether any test notices.
level: 3, PCPP1 5.5: Code coverage
