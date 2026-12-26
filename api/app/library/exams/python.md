? 1 | PCEP 3.1: Lists | What does this print? `a = [1, 2]; b = a; b.append(3); print(a)`
* `[1, 2, 3]`
- `[1, 2]`
- `[3]`
- It raises an error, because `a` is still in use
> `b = a` gives the same list a second name. There is only one list, so both names see the change.
? 1 | PCEP 4.2: Exceptions | Which line should stand in the gap, to carry on only if the file isn't there? `try: text = open(p).read()` / `____: text = ""`
* `except FileNotFoundError`
- `except`
- `except Exception`
- `finally`
> The two wider ones would also hide a permission problem or a typo in your own code. `finally` runs every time, error or not.
? 1 | PCEP 3.4: Dictionaries | `config = {"port": 0}`. What does `config.get("port") or 8080` give?
* `8080`
- `0`
- `None`
- A `KeyError`
> 0 counts as false, so `or` moves on to the default. `config.get("port", 8080)` gives 0, because the key exists.
? 2 | PCAP 4.6: Safe initialization patterns | `def add(x, items=[]): items.append(x); return items`. What does the second call, `add(2)`, return after `add(1)`?
* `[1, 2]`
- `[2]`
- `[1]`
- `[2, 1]`
> The default list is made once, when the function is defined, and shared by every call. Use `items=None` and make a new list inside.
? 2 | PCAP 5.1: Comprehensions | You sum a column of a 20 GB file with `sum(int(l) for l in f)`. Why round brackets rather than square ones?
* Lines are handled one at a time instead of building a 20 GB list first
- Square brackets can't be used inside `sum`
- It spreads the work over all CPU cores
- Square brackets would read the whole file twice, once to count the lines
> Round brackets make a generator, which holds one value at a time.
? 2 | PCAP 1.2: User-defined modules | You import `tool.py` to test one function, and the whole script runs. What is missing?
* `if __name__ == "__main__":` around the part that starts it
- An `__init__.py` file next to it
- `from tool import my_function` instead of plain `import tool`
- A `#!/usr/bin/env python3` line at the top
> Importing runs the file from top to bottom. `__name__` is `"__main__"` only when the file is started directly.
? 2 | PCAP 2.1: Flow control with else and finally | In a `try` statement, when does the `else` block run?
* When the `try` block finished without raising anything
- When none of the `except` lines matched the error
- Always, after `finally`
- When the `try` block returned a value
> It keeps code that isn't meant to be protected out of the `try`, so you don't catch its errors by accident.
? 2 | PCAP 1.3: External package management | `pip install requests` worked, but your script says `ModuleNotFoundError: requests`. What is the usual cause?
* `pip` and the script belong to different Pythons
- The package has to be compiled first
- Python has to be restarted after an installation
- `requests` can only be imported inside a function
> A virtual environment that isn't active does this. `python -m pip install requests` always installs into the `python` you name.
? 3 | PCPP1 6.2: HTTP in Python | A script calls `requests.get(url)` in a nightly job. One night it hangs until morning. What should the call have had?
* `timeout=`
- `verify=False`
- `stream=True`
- `allow_redirects=False`
> `requests` waits for ever by default. Every network call needs a time limit, and usually a few retries with a pause.
? 3 | PCPP1 1.2: Decorators | After adding your own decorator, every function shows up as `wrapper` in tracebacks. What fixes it?
* `@functools.wraps(func)` on the inner function
- Returning `func` instead of `wrapper`
- Naming the inner function `__name__`
- Calling the decorator with brackets, `@timed()`
> It copies the name, docstring and signature details from the original. Returning `func` would remove the decorator's effect.
? 3 | Not in the exam spec | Four threads each do heavy arithmetic in pure Python, on the usual build of CPython with four cores. How fast is it compared with one thread?
* About the same
- About four times faster
- About twice as fast
- It fails, because threads can't share numbers
> The GIL lets one thread run Python code at a time. Use processes for arithmetic; threads help when the time goes into waiting. The separate free-threaded build has no GIL.
? 3 | Not in the exam spec | `subprocess.run(["terraform", "apply"])` fails, and your script prints "Deployed!". Why?
* `run` doesn't raise an error for a bad exit code unless you pass `check=True`
- The arguments should have been one string
- Output has to be captured before errors can be seen
- `subprocess` can't see another program's exit code unless you capture its output
> Without `check=True` you have to look at `result.returncode` yourself.
