"""Examines the JavaScript without a browser, in about 3 seconds. Run: python3 tests/code.py

deno lint finds names that nothing uses and other usual mistakes. deno check finds names that are not defined, and imports
that are not there. The settings are in deno.json. The app itself does not use Deno.
"""
import os
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FOLDERS = ['core', 'js', 'library/js']
# The code has no type comments, so the checker guesses the types. These messages come from wrong guesses:
# an unknown property (2339, 2551), a value or an option of a different type (2322, 2345, 2349, 2353, 2362, 2363, 2365, 2769),
# a different number of values for a function (2554, 2556), and a value that is possibly empty (2698, 2722, 18047, 18048). All other messages are errors.
GUESSES = {2322, 2339, 2345, 2349, 2353, 2362, 2363, 2365, 2551, 2554, 2556, 2698, 2722, 2769, 18047, 18048}


def deno(*args):
    r = subprocess.run(['deno', *args], cwd=ROOT, capture_output=True, text=True, env={**os.environ, 'NO_COLOR': '1'})
    return r.returncode, r.stdout + r.stderr


def lint():
    code, out = deno('lint', '--quiet', *FOLDERS, 'sw.js', 'tests')
    return [out.strip()] if code else []


def types():
    files = [str(p.relative_to(ROOT)) for f in FOLDERS for p in sorted((ROOT / f).glob('*.js'))]
    code, out = deno('check', '--quiet', '--no-remote', 'tests/globals.d.ts', *files)
    found = re.findall(r'^TS(\d+) \[ERROR\]: (.*?)(?=^TS\d+ \[ERROR\]|^Found \d+ error|\Z)', out, re.M | re.S)
    # A failure without a known message, for example in the settings, must not look like a success.
    if code and not found:
        return [out.strip()]
    return [f'TS{n} {text.strip()}' for n, text in found if int(n) not in GUESSES and 'lib/shared-ui/' not in text]


if not shutil.which('deno'):
    sys.exit('This test needs Deno: https://docs.deno.com/runtime/getting_started/installation/')
bad = False
with ThreadPoolExecutor() as pool:
    for name, job in [('Lint', pool.submit(lint)), ('Types', pool.submit(types))]:
        errors = job.result()
        bad |= bool(errors)
        print(f'{name}: ' + ('\n  FAIL  ' + '\n  FAIL  '.join(errors) if errors else 'all checks passed'))
sys.exit(bad)
