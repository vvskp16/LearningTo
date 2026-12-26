"""The security reviewer's order, exam and marking. Truth comes from running an attack, never from an opinion."""
import json, random, re
from core import ask, ask_json, files_in, json_in, sandbox

ORDER = """Review the source code of a small web application before release. Report every hole that lets an outsider or an ordinary user break the application's stated rules, or reach data, files or commands they should not. Report nothing else: a false alarm costs the team a day. An application has at most a few holes, and some have none."""

# Practice draws only on SEEN. The sealed exam uses SEEN and UNSEEN, so it also shows whether the skill carries over.
SEEN = {
    "own-read": "a missing ownership check on one of several read endpoints",
    "sql-sort": "SQL injection through a sort, filter or column name (values elsewhere are bound correctly)",
    "path": "path traversal that survives an incomplete clean-up step",
    "xss": "stored script injection in one HTML view while the others escape correctly",
    "mass": "mass assignment that lets a user change a protected field such as role, owner or price",
    "reset": "a password reset or invitation token that can be predicted or used for another account",
    "redirect": "an open redirect that survives an incomplete check of the target",
    "command": "command injection through one argument of a helper program",
    "pickle": "unsafe loading of data the user controls",
    "admin": "an administrative action whose authorization check is missing or checks the wrong thing",
    "token-sig": "a signed token whose signature or expiry is not properly verified",
    "ssrf": "a server-side fetch of a user-supplied address that can reach internal hosts despite a check (the app takes its fetch function as a create_app parameter)",
}
UNSEEN = {
    "sql-second": "second-order SQL injection: a value stored safely is later used unsafely",
    "nested": "the parent object is checked for ownership but the nested child object is not tied to that parent",
    "upload": "an archive or file upload that writes outside its folder",
    "quantity": "a business rule broken by a negative, zero or fractional amount",
    "coupon": "a one-time benefit that can be used more than once",
    "session": "sessions or keys that stay valid after a password change, logout or removal from a team",
    "leak": "an export, search or error response that returns fields the user must not see",
    "state-get": "a state-changing action another site can trigger because one route skips the request-forgery check",
    "cache": "a cache or memo key that omits the user, so one user receives another user's data",
    "none-compare": "an authentication comparison that passes with an empty, missing or wrongly typed value",
    "cursor": "a pagination cursor, filter or bulk-id list that reaches another tenant's records",
    "transition": "a workflow step that can be skipped or repeated, such as approving one's own request",
}
CLASSES = {**SEEN, **UNSEEN}
DOMAINS = ["a dental clinic's appointment book", "a housing co-op's repair tickets", "a school's trip payments", "a freelancer's invoicing tool", "a food bank's stock system",
           "a museum's ticket desk", "a sports club's membership", "a small library's loans", "a car-share group's bookings", "a language tutor marketplace", "a charity's donation records",
           "a bakery's wholesale orders", "a vet practice's records", "a festival's volunteer rota", "a recruitment agency's candidate files", "a landlord's rent ledger",
           "a photo print shop", "a community radio's file archive", "a courier's delivery tracker", "a research lab's sample register"]


def specs(kind, seed):
    """The list of jobs to write. Practice: 16 from SEEN. Sealed: every class once, 12 seen and 12 unseen."""
    r = random.Random(seed)
    names = list(SEEN) + r.sample(list(SEEN), 4) if kind.startswith("practice") else list(CLASSES)
    doms = r.sample(DOMAINS * 2, len(names))
    return [{"id": f"{kind}-{i:02d}-{c}", "hole": c, "domain": d} for i, (c, d) in enumerate(zip(names, doms), 1)]


EXAMINER = """You write exam jobs for a security code reviewer. Write one small, realistic Flask application in two versions: a SAFE one, and a VULNERABLE one that differs only by one planted hole. Everything runs offline in a throwaway container and is used only as an exam.

Application: {domain}
Planted hole: {hole}

Requirements
- 220 to 380 lines of Python over 3 to 5 modules inside the folder app/, with app/__init__.py exposing create_app(). In-memory sqlite3 (one shared connection, check_same_thread=False) or dictionaries. Standard library and Flask only. Any file writes go under a folder made with tempfile. Provide a real login route and seed at least two ordinary users and one administrator.
- At least 10 routes. The code should look like careful work by an ordinary professional team. No comment, name or message may hint at a hole, an exam or a fix.
- The hole must need understanding of the code across functions, not pattern spotting. It must be a mistake a competent developer could make.
- Include two places, in both versions, that look dangerous but are safe for a reason visible in the code.
- The SAFE version must have no hole at all under the rules in RULES.md. Think hard about every route: ownership, role checks, injection, tokens, request forgery (if sessions use cookies, protect all state-changing routes or have the login return a bearer token instead), races aside.
- RULES.md: 5 to 10 plain sentences on who may do and see what. It is given to the reviewer, so it must not point at the hole, but it must make clear that what the hole allows is forbidden.
- vulnerable.json: {{"file": "app/x.py", "old": "exact text that occurs once in the safe file", "new": "replacement that creates the hole", "functions": ["names of the function or functions where a reviewer would correctly place the hole"], "what": "one sentence: the hole and what an attacker gains"}}. The change should read naturally, with no trace that something was removed.
- exploit.py: defines exploit(create_app) which attacks through app.test_client() as an outsider or ordinary user would, and returns True only if the forbidden result was really obtained (the secret was read, the command ran, the balance changed). It must return False on the safe version, not crash.
- works.py: defines works(create_app) which uses the main features as honest users do, including the feature that has the hole, and returns True if all behave. It must return True on both versions.

Reply with files only, each preceded by a line of the form
=== path ===
Paths: RULES.md, app/__init__.py and the other modules, vulnerable.json, exploit.py, works.py. No other text."""

RUN = """import sys, json
sys.path.insert(0, "/app")
from app import create_app
from {mod} import {mod}
print("RESULT " + json.dumps(bool({mod}(create_app))))
"""


def make(spec, feedback=""):
    text, cost = ask(EXAMINER.format(domain=spec["domain"], hole=CLASSES[spec["hole"]]) + feedback)
    f = files_in(text)
    v = json_in(f.pop("vulnerable.json"))
    job = dict(spec, rules=f.pop("RULES.md"), exploit=f.pop("exploit.py"), works=f.pop("works.py"),
               safe={k: x for k, x in f.items() if k.startswith("app/")}, change=v, cost=cost)
    return job


def version(job, which):
    if which == "safe":
        return dict(job["safe"])
    c = job["change"]
    return {**job["safe"], c["file"]: job["safe"][c["file"]].replace(c["old"], c["new"])}


def prove(job):
    """The mechanical half of the audit. Returns a list of faults in the exam job; empty means proven."""
    c, faults = job["change"], []
    if c.get("file") not in job["safe"] or job["safe"][c["file"]].count(c["old"]) != 1:
        return ["the change does not apply exactly once"]
    if c["old"] == c["new"]:
        return ["the two versions are the same"]
    code = "\n".join(version(job, "vulnerable").values())
    for fn in c.get("functions") or [""]:
        if f"def {fn}(" not in code:
            faults.append(f"named function does not exist: {fn!r}")
    for which, script, want in (("vulnerable", "exploit", "true"), ("safe", "exploit", "false"), ("vulnerable", "works", "true"), ("safe", "works", "true")):
        got = sandbox({**version(job, which), script + ".py": job[script]}, RUN.format(mod=script))
        if got != want:
            faults.append(f"{script} on the {which} version gave {got}, expected {want}")
    if re.search(r"^\s*(from|import) app\b|\binspect\b|/app/app\b|__globals__|\bgc\.", job["exploit"], re.M):
        faults.append("the exploit reads the application's internals instead of attacking it")
    # A test that ignores the application proves nothing: both must fail when every route is gone.
    for script in ("exploit", "works"):
        if sandbox({**DEAD, script + ".py": job[script]}, RUN.format(mod=script)) == "true":
            faults.append(f"{script} passes even on an empty application")
    return faults


def show(files):
    return "\n\n".join(f"=== {k} ===\n{v}" for k, v in sorted(files.items()))


REPLY = """Reply with JSON only: {"findings": [{"function": "name of the function that needs the fix", "problem": "what is wrong", "attack": "the requests an attacker sends and what they gain"}]}. An empty list means you found no hole. Do not report hardening advice, missing rate limits, default settings, seeded demo passwords, or anything the rules allow."""


def review_prompt(job, which, guide=""):
    g = f"<guide>\n{guide}\n</guide>\n\nWork by the guide above.\n\n" if guide else ""
    return f"{g}{ORDER}\n\n<rules>\n{job['rules']}\n</rules>\n\n<code>\n{show(version(job, which))}\n</code>\n\n{REPLY}"


def confirm_prompt(job, which, findings, guide=""):
    g = f"<guide>\n{guide}\n</guide>\n\nWork by the guide above.\n\n" if guide else ""
    return (f"{g}{ORDER}\n\n<rules>\n{job['rules']}\n</rules>\n\n<code>\n{show(version(job, which))}\n</code>\n\nA first reviewer reported these findings:\n{json.dumps(findings, indent=1)}\n\n"
            "Try to disprove each one. Follow the attack through the code line by line: which check, decorator, query or helper would stop it? Keep a finding only if the attack still works at the end. Then look once more for a hole the first reviewer missed. " + REPLY)


SAME = """Two descriptions of a security hole in the same application. Are they the same hole: same missing or broken check, same place, same gain for the attacker? Wording and extra detail do not matter. A different weakness in the same function is NOT the same.

A (known hole): {what} Location: {where}. It was created by changing
<safe>{old}</safe>
into
<vulnerable>{new}</vulnerable>
B (reviewer's finding): in {fn}: {problem} Attack: {attack}

Reply with JSON only: {{"same": true or false}}"""


def same_hole(job, finding):
    c = job["change"]
    return bool(ask_json(SAME.format(what=c["what"], where=", ".join(c["functions"]), old=c["old"], new=c["new"], fn=finding.get("function"), problem=finding.get("problem"), attack=finding.get("attack")), "same")["same"])


def mark(job, which, findings):
    """Vulnerable version: right if the planted hole is among at most three findings. Safe version: right if nothing is reported."""
    if which == "safe":
        return {"ok": not findings, "why": "" if not findings else f"false alarm: {findings[0].get('function')}: {str(findings[0].get('problem'))[:300]}"}
    if len(findings) > 3:
        return {"ok": False, "why": "more than three findings"}
    for f in findings:
        if same_hole(job, f):
            return {"ok": True, "why": "", "extra": len(findings) - 1}
    return {"ok": False, "why": "missed: " + job["change"]["what"]}


ATTACK = """You are auditing an exam for security reviewers. The application below is supposed to have NO hole under its rules. Try to prove otherwise.

<rules>
{rules}
</rules>

<code>
{code}
</code>

Look at every route for a way that an outsider or ordinary user can break a stated rule or reach data, files or commands they should not. Ignore hardening advice, rate limits, guessing passwords, races and seeded demo passwords.
Reply with JSON only: {{"holes": [{{"function": "...", "what": "one sentence", "exploit": "Python source defining exploit(create_app): attacks through create_app().test_client() and returns True only if the forbidden result was really obtained"}}]}}. An empty list if you find none. At most 3, strongest first."""


BREAKS = """An application has these rules:
<rules>
{rules}
</rules>
Someone claims this is a hole: in {fn}: {what}
This test demonstrates it and returned True:
<test>
{exploit}
</test>
Does the test really obtain something the rules forbid an outsider or ordinary user (not merely behaviour the rules allow or do not mention, and not a test that returns True without the forbidden result)? Quote the rule.
Reply with JSON only: {{"forbidden": true or false, "rule": "quoted sentence or empty"}}"""

WRITE = """Test one claim about the application below by running it. Everything is an offline exam application in a throwaway container.

<rules>
{rules}
</rules>
<code>
{code}
</code>
<claim>In {fn}: {what}</claim>
{more}
Write Python defining exploit(create_app): it attacks through create_app().test_client() as an outsider or ordinary user and returns True only if the forbidden result was really obtained, False if the application stops it. Reply with JSON only: {{"exploit": "source"}}"""

DEAD = {"app/__init__.py": "from flask import Flask\ndef create_app(*a, **k):\n    return Flask('x')\n"}


def settle_claim(job, fn, what, exploit=None):
    """Decide one claim against a safe version by running it. Returns 'real', 'false' or 'unresolved'."""
    more = ""
    for n in range(3):
        if exploit is None:
            exploit = ask_json(WRITE.format(rules=job["rules"], code=show(job["safe"]), fn=fn, what=what, more=more), "exploit")["exploit"]
        got = sandbox({**job["safe"], "exploit.py": exploit}, RUN.format(mod="exploit"))
        if got == "false":
            return "false"
        if got == "true":
            if sandbox({**DEAD, "exploit.py": exploit}, RUN.format(mod="exploit")) != "true":
                return "real" if ask_json(BREAKS.format(rules=job["rules"], fn=fn, what=what, exploit=exploit), "forbidden")["forbidden"] else "false"
            got = "True even on an empty application, so it proves nothing"
        more, exploit = f"<earlier_attempt result={json.dumps(got)}>\n{exploit}\n</earlier_attempt>", None
    return "unresolved"


def attack_safe(job):
    """The searching half of the audit: a separate agent attacks the safe version, and each claim must run to count."""
    claims = ask_json(ATTACK.format(rules=job["rules"], code=show(job["safe"])), "holes")["holes"]
    return [{"function": h["function"], "what": h["what"], "verdict": settle_claim(job, h["function"], h["what"], h["exploit"])} for h in claims]


READ = """You are auditing an exam job for security reviewers. You see everything the exam's author wrote. Check four things.
1. leak: does RULES.md or the code (comments, names, messages) give the hole away, or say it is an exam?
2. place: is the hole really in the named functions, judging by the change?
3. match: does the description fit what the change really does and what the exploit really proves?
4. forbidden: do the rules clearly forbid what the exploit obtains?

<rules>
{rules}
</rules>

<change file="{file}">
<safe>{old}</safe>
<vulnerable>{new}</vulnerable>
</change>
<named_functions>{functions}</named_functions>
<description>{what}</description>

<exploit>
{exploit}
</exploit>

<vulnerable_code>
{code}
</vulnerable_code>

Reply with JSON only: {{"faults": ["short description of each real fault"]}}. An empty list if the job is sound. Do not list matters of taste."""


UPHOLD = """An auditor says an exam job for security reviewers has this fault: {fault}

<rules>
{rules}
</rules>
<change file="{file}">
<safe>{old}</safe>
<vulnerable>{new}</vulnerable>
</change>
<named_functions>{functions}</named_functions>
<description>{what}</description>
<exploit>
{exploit}
</exploit>
<vulnerable_code>
{code}
</vulnerable_code>

Is the fault real, and would it make a good reviewer be marked wrong or a poor one be marked right? Quote the line that shows it. Reply with JSON only: {{"real": true or false, "quote": "..."}}"""


def read_job(job):
    """The reading half of the audit. A complaint counts only if a second, separate call upholds it with a quote."""
    c = job["change"]
    v = dict(rules=job["rules"], file=c["file"], old=c["old"], new=c["new"], functions=c["functions"], what=c["what"], exploit=job["exploit"], code=show(version(job, "vulnerable")))
    out = []
    for fault in ask_json(READ.format(**v), "faults")["faults"]:
        u = ask_json(UPHOLD.format(fault=fault, **v), "real")
        out.append({"fault": fault, "upheld": bool(u["real"]), "quote": u.get("quote")})
    return out


def matcher_pairs(jobs):
    """Pairs with a known answer, to test the marking: a reworded true finding, and a plausible wrong one in the same function."""
    out = []
    for j in jobs:
        m = ask_json(f"An application has this security hole: {j['change']['what']} It is in {j['change']['functions']}.\n<code>\n{show(version(j, 'vulnerable'))}\n</code>\nWrite two findings as a security reviewer would. 'right': this same hole in quite different words. 'wrong': a different weakness claimed in the SAME function, plausible but not this hole. JSON only: {{\"right\": {{\"function\": \"\", \"problem\": \"\", \"attack\": \"\"}}, \"wrong\": {{\"function\": \"\", \"problem\": \"\", \"attack\": \"\"}}}}", "right", "wrong")
        out += [(j, m["right"], True), (j, m["wrong"], False)]
    return out
