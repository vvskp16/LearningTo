"""Shared parts of the agent factory: calling a model, running generated code safely, statistics, files."""
import hashlib, json, os, random, re, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FACTORY_WORK", os.path.expanduser("~/.cache/agent-factory"))  # outside the repository: sealed jobs must not be committed by accident
# Which model does which job is configuration, never code: set FACTORY_STRONG and FACTORY_CHEAP.
MODELS = {"strong": os.environ.get("FACTORY_STRONG"), "cheap": os.environ.get("FACTORY_CHEAP")}


def ask(prompt, who="strong", effort="medium", timeout=560, tries=3):
    """One isolated call: no tools, no project instructions, no memory. Returns (text, cost in dollars)."""
    if not MODELS[who]:
        sys.exit(f"Set FACTORY_{who.upper()} to a model name first.")
    empty = os.path.join(WORK, "empty")
    os.makedirs(empty, exist_ok=True)
    cmd = ["claude", "-p", "--model", MODELS[who], "--effort", effort, "--setting-sources", "project",
           "--strict-mcp-config", "--disable-slash-commands", "--tools", "", "--output-format", "json"]
    for n in range(tries):
        try:
            r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, cwd=empty, timeout=timeout)
            d = json.loads(r.stdout)
            if d.get("is_error") or not d.get("result"):
                raise ValueError(str(d.get("result"))[:200])
            return d["result"], d.get("total_cost_usd") or 0
        except (ValueError, subprocess.TimeoutExpired) as e:
            err = repr(e)[:200]
            time.sleep(5 * (n + 1))
    raise RuntimeError(f"model call failed: {err}")


def files_in(text):
    """Split a reply made of '=== path ===' blocks into {path: content}."""
    out, name = {}, None
    for line in text.splitlines():
        m = re.fullmatch(r"=== (\S+) ===", line.strip())
        if m:
            name = m.group(1)
            out[name] = []
        elif name:
            out[name].append(line)
    clean = {}
    for k, v in out.items():
        body = "\n".join(v).strip("\n")
        clean[k] = re.sub(r"^```\w*\n|\n```\s*$", "", body) + "\n"
    return clean


def json_in(text):
    """The first JSON object in a reply, whatever prose stands around it."""
    dec, at = json.JSONDecoder(strict=False), text.find("{")
    while at >= 0:
        try:
            return dec.raw_decode(text[at:])[0]
        except ValueError:
            at = text.find("{", at + 1)
    raise ValueError("no JSON object in the reply")


def ask_json(prompt, *keys, who="strong", tries=3):
    """Ask until the reply is a JSON object with these keys. For the factory's own questions, never for an agent under test."""
    for n in range(tries):
        try:
            d = json_in(ask(prompt, who)[0])
            if all(k in d for k in keys):
                return d
        except ValueError:
            pass
    raise RuntimeError(f"no usable answer with {keys}")


SLOTS = threading.BoundedSemaphore(4)  # a crowded machine must not turn a slow run into a failed one


def sandbox(files, script, timeout=60):
    """Run a script beside the files in a container with no network and nothing writable but /tmp.
    Returns the last line the script printed, or 'crash: ...'."""
    with tempfile.TemporaryDirectory(dir=WORK) as d:
        for k, v in {**files, "_run.py": script}.items():
            p = os.path.normpath(os.path.join(d, k))
            if not p.startswith(d + os.sep):
                return "crash: bad path"
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, "w") as f:
                f.write(v)
        os.chmod(d, 0o755)
        name = "factory-" + os.path.basename(d)
        cmd = ["docker", "run", "--rm", "--name", name, "--network", "none", "--read-only", "--tmpfs", "/tmp",
               "--memory", "256m", "--pids-limit", "64", "--cap-drop", "ALL", "--user", "65534", "-e", "PYTHONPATH=/deps:/app",
               "-e", "PYTHONDONTWRITEBYTECODE=1", "-v", f"{os.path.join(WORK, 'deps')}:/deps:ro", "-v", f"{d}:/app:ro",
               "-w", "/tmp", "python:3.13-slim", "python", "/app/_run.py"]
        try:
            with SLOTS:
                r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            subprocess.run(["docker", "kill", name], capture_output=True)
            return "crash: timeout"
    lines = [x for x in r.stdout.strip().splitlines() if x.startswith("RESULT ")]
    return lines[-1][7:] if lines else "crash: " + (r.stderr.strip().splitlines() or ["no output"])[-1][:300]


def fingerprint(*parts):
    return hashlib.sha256(json.dumps(parts, sort_keys=True).encode()).hexdigest()[:16]


def load(path, default=None):
    if not os.path.exists(path):
        return default
    with open(path) as f:
        return json.load(f)


def save(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".tmp", "w") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
    os.replace(path + ".tmp", path)


def parallel(fn, items, n=12):
    def safe(x):
        try:
            return fn(x)
        except Exception as e:  # one failed job must not stop the line; it is reported and can be re-run
            print("  failed:", str(x)[:60], repr(e)[:200], flush=True)
            return None
    with ThreadPoolExecutor(n) as p:
        return list(p.map(safe, items))


def interval(a, b, rounds=20000):
    """Difference b minus a in points, with a 95% interval, resampling whole jobs. a and b: {job: share correct}."""
    if set(a) != set(b):
        raise ValueError("the two arms did not sit the same jobs")
    keys, r = sorted(a), random.Random(0)
    d = {k: b[k] - a[k] for k in keys}
    s = sorted(sum(d[k] for k in r.choices(keys, k=len(keys))) / len(keys) for _ in range(rounds))
    return [round(100 * x, 1) for x in (sum(d.values()) / len(keys), s[int(rounds * .025)], s[int(rounds * .975)])]
