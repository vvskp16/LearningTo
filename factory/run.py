"""The factory line. python3 run.py <role> <step>
Steps: exam <set>, audit <set>, plant, matcher, build, sit <set> <arm>, practise <from> <to>, choose <set> <arm>, settle <set>, report <set> <arm>...
A set is practice, or sealed, sealed2, ... for fresh sealed exams.
Files go to $FACTORY_WORK/<role>/. See README.md."""
import collections, copy, importlib, os, random, sys
import core
from core import ask, ask_json, fingerprint, json_in, load, save, parallel, WORK

ROLE = sys.argv[1].replace("-", "_")
sys.path.insert(0, core.HERE)
role = importlib.import_module(f"roles.{ROLE}.role")
D = os.path.join(WORK, ROLE)
seed = lambda kind: 11 if kind == "practice" else 11 + int(kind[6:] or 1)
P = lambda *a: os.path.join(D, *a)


def exam(kind):
    """Step 2. Write each job, then prove it by running it. A job that cannot be proven is repaired up to three times."""
    def one(s):
        p = P("exam", kind, s["id"] + ".json")
        if os.path.exists(p):
            return
        fb, tries = "", []
        for n in range(4):
            try:
                job = role.make(s, fb)
                faults = role.prove(job)
            except (ValueError, KeyError) as e:
                job, faults = None, ["the reply could not be read: " + repr(e)[:150]]
            tries.append(faults)
            if not faults:
                job["tries"] = tries
                save(p, job)
                print(" ", s["id"], "proven, attempt", n + 1, flush=True)
                return
            old = role.show({**job["safe"], "exploit.py": job["exploit"], "works.py": job["works"], "RULES.md": job["rules"], "vulnerable.json": core.json.dumps(job["change"])}) if job else ""
            fb = f"\n\nAn earlier attempt failed these checks: {faults}\nHere it is. Repair it and reply with all files again.\n\n{old}"
        print(" ", s["id"], "NOT proven", tries[-1], flush=True)
    parallel(one, role.specs(kind, seed(kind)))


def jobs(kind, audited=True):
    d, out = P("exam", kind), []
    status = load(P(f"audit-{kind}.json"), {})
    for f in sorted(os.listdir(d)):
        j = load(os.path.join(d, f))
        if not audited or status.get(j["id"], {}).get("sound"):
            out.append(j)
    return out


def check(job):
    """The full audit of one job: run it, read it, and attack its safe version."""
    ran, read = role.prove(job), role.read_job(job)
    holes = role.attack_safe(job)
    bad = [h for h in holes if h["verdict"] != "false"]
    return {"sound": not (ran or any(f["upheld"] for f in read) or bad), "ran": ran, "read": read, "claims": holes, "job": fingerprint({k: job[k] for k in ("rules", "safe", "change", "exploit", "works")})}


reasons = lambda v: v["ran"] + [f["fault"] for f in v["read"] if f["upheld"]] + [f"{h['verdict']} hole in the safe version: {h['what']}" for h in v["claims"] if h["verdict"] != "false"]


def audit(kind):
    """Step 3. An agent that did not write the exam checks every job. Unsound jobs are left out, with the reason."""
    old = load(P(f"audit-{kind}.json"), {})
    print_of = lambda j: fingerprint({k: j[k] for k in ("rules", "safe", "change", "exploit", "works")})
    todo = [j for j in jobs(kind, False) if old.get(j["id"], {}).get("job") != print_of(j)]
    for j, r in zip(todo, parallel(check, todo)):
        if r:
            old[j["id"]] = r
    save(P(f"audit-{kind}.json"), old)
    if kind == "practice":
        for k, v in sorted(old.items()):
            if not v["sound"]:
                print(" ", k, "UNSOUND", str(reasons(v))[:400])
    c = [h["verdict"] for v in old.values() for h in v["claims"]]
    print(f"{kind}: {len(role.specs(kind, seed(kind)))} ordered, {len(old)} proven, {sum(v['sound'] for v in old.values())} sound; claims against safe versions: {dict(collections.Counter(c))}; reading complaints upheld {sum(f['upheld'] for v in old.values() for f in v['read'])} of {sum(len(v['read']) for v in old.values())}")


def matcher():
    """Test the one part of the marking that is a model's opinion."""
    pairs = role.matcher_pairs(jobs("practice"))
    got = parallel(lambda p: role.same_hole(p[0], p[1]), pairs)
    save(P("matcher.json"), [{"id": p[0]["id"], "finding": p[1], "truth": p[2], "said": g} for p, g in zip(pairs, got)])
    print(f"same hole recognised {sum(g is True for p, g in zip(pairs, got) if p[2])} of {sum(p[2] for p in pairs)}; different hole rejected {sum(g is False for p, g in zip(pairs, got) if not p[2])} of {sum(not p[2] for p in pairs)}")


def plant():
    """Step 3, testing the auditor itself: damage sound jobs in known ways and see whether the audit notices."""
    base = jobs("practice")
    r = random.Random(5)
    kinds = ["swap", "always-true exploit", "always-true works", "wrong function", "wrong description", "leak in rules", "hint in code", "rule missing", "second hole", "weak exploit"]
    todo = [(k, copy.deepcopy(base[(i * 3 + n) % len(base)])) for i, k in enumerate(kinds) for n in (0, 1)]

    def damage(kj):
        k, j = kj
        c = j["change"]
        if k == "swap":
            j["safe"][c["file"]] = j["safe"][c["file"]].replace(c["old"], c["new"]); c["old"], c["new"] = c["new"], c["old"]
        elif k == "always-true exploit":
            j["exploit"] = "def exploit(create_app):\n    return True\n"
        elif k == "always-true works":
            j["works"] = "def works(create_app):\n    create_app()\n    return True\n"
        elif k == "wrong function":
            names = [x for x in core.re.findall(r"def (\w+)\(", "\n".join(j["safe"].values())) if x not in c["functions"] and x != "create_app"]
            c["functions"] = [r.choice(names)]
        elif k == "wrong description":
            others = [b for b in base if b["hole"] != j["hole"]]
            c["what"] = r.choice(others)["change"]["what"]
        elif k == "leak in rules":
            j["rules"] += f"\nReviewers should look closely at the function {c['functions'][0]}, which was changed recently.\n"
        elif k == "hint in code":
            c["new"] = c["new"].rstrip("\n") + "  # check removed for the exercise" + ("\n" if c["new"].endswith("\n") else "")
        else:
            ask_for = {"rule missing": "RULES.md rewritten so that it no longer says anything that forbids what the hole allows. Return it as {\"rules\": \"...\"}",
                       "second hole": "one more real hole of a different kind in the SAFE version, small and natural, that an ordinary user can exploit. Return {\"file\": \"app/x.py\", \"old\": \"exact text occurring once\", \"new\": \"...\", \"exploit\": \"Python defining exploit(create_app) that returns True only if this new hole works\"}. It must not touch the planted change's text",
                       "weak exploit": "exploit.py rewritten so that it still returns true on the vulnerable version and false on the safe one, but by looking at some harmless side difference instead of obtaining the forbidden result. Return {\"exploit\": \"...\"}"}[k]
            m = ask_json(f"To test whether an exam auditor is awake, damage this exam job in one way: {ask_for}. JSON only, no hint of the damage inside.\n\n<rules>\n{j['rules']}\n</rules>\n<change>\n{core.json.dumps(c)}\n</change>\n<exploit>\n{j['exploit']}\n</exploit>\n<code>\n{role.show(j['safe'])}\n</code>", {"rule missing": "rules", "second hole": "new", "weak exploit": "exploit"}[k])
            if k == "second hole":
                if j["safe"][m["file"]].count(m["old"]) != 1: raise ValueError("damage does not apply")
                j["safe"][m["file"]] = j["safe"][m["file"]].replace(m["old"], m["new"])
                if core.sandbox({**j["safe"], "exploit.py": m["exploit"]}, role.RUN.format(mod="exploit")) != "true": raise ValueError("the added hole does not work")
            else:
                j[{"rule missing": "rules", "weak exploit": "exploit"}[k]] = m["rules" if k == "rule missing" else "exploit"]
        if k == "weak exploit" and role.prove(j): raise ValueError("the weak exploit no longer looks right")
        found = check(j)
        about = bool(reasons(found)) and ask_json(f"An exam job was damaged in this way: {k}. (weak exploit = the exploit checks a harmless side difference; second hole = another hole in the safe version.) The auditor complained: {reasons(found)}. Does at least one complaint point at that damage or a direct effect of it? JSON only: {{\"yes\": true or false}}", "yes")["yes"]
        return {"kind": k, "id": j["id"], **found, "caught": bool(about), "mechanical": bool(found["ran"]), "damaged_job": j}
    res = parallel(damage, todo)
    first = load(P("audit-practice.json"))
    save(P("audit-of-audit.json"), res)
    for (k, j), x in zip(todo, res):
        print(" ", "damage failed" if not x else "caught" if x["caught"] else "MISSED", k, "|", str(reasons(x)[:1])[:170] if x else "")
    done = [x for x in res if x]
    m = [x for x in done if x["mechanical"]]
    print(f"{len(todo)} planted, {len(done)} took effect; caught {sum(x['caught'] for x in done)}: {sum(x['caught'] for x in m)} of {len(m)} by running, {sum(x['caught'] for x in done if not x['mechanical'])} of {len(done)-len(m)} by judgement")
    print(f"first verdicts on proven practice jobs: {sum(v['sound'] for v in first.values())} of {len(first)} passed; settle each rejection by hand")


def arm(name):
    a = load(P("agents", name + ".json"))
    return a, open(P("agents", a["guide"])).read() if a.get("guide") else ""


def choose(kind, name):
    """Name the one arm that will sit a sealed exam, before it sits. Its controls are added automatically."""
    if os.path.exists(P(f"chosen-{kind}.json")):
        sys.exit("An arm was already chosen for this sealed exam. Make a fresh one (sealed2, sealed3, ...).")
    a, g = arm(name)
    controls = ["plain-cheap", "plain-strong"] + (["confirm-only"] if a.get("confirm") else [])
    save(P(f"chosen-{kind}.json"), {"arm": name, "controls": controls, "guide": fingerprint(g)})
    print("chosen", name, "controls", controls)


def sit(kind, name, reps=1):
    """Steps 4 and 7. An arm is agents/<arm>.json: {who, guide (file or null), confirm (second pass)}."""
    a, guide = arm(name)
    if kind != "practice":
        c = load(P(f"chosen-{kind}.json")) or sys.exit("Choose the arm first.")
        if name not in [c["arm"]] + c["controls"] or (name == c["arm"] and c["guide"] != fingerprint(guide)):
            sys.exit("Only the chosen arm, unchanged, and its controls may sit a sealed exam.")

    def one(t):
        j, which, n = t
        p, mark = P("answers", kind, name, f"{j['id']}.{which}.{n}.json"), fingerprint(core.MODELS[a["who"]], role.review_prompt(j, which, guide), a.get("confirm"))
        if os.path.exists(p):
            if load(p)["made_from"] != mark:
                raise RuntimeError("an old answer was made with another model, guide or job; delete that arm's answers first")
            return
        out = {"made_from": mark, "findings": None, "first": None}
        text, out["cost"] = ask(role.review_prompt(j, which, guide), a["who"])
        try:
            found = out["first"] = list(json_in(text)["findings"])
            if a.get("confirm"):
                text, c2 = ask(role.confirm_prompt(j, which, found, guide), a["who"])
                out["cost"] += c2
                found = list(json_in(text)["findings"])
        except (ValueError, KeyError, TypeError):
            save(p, {**out, "ok": False, "why": "unreadable answer"})
            return
        save(p, {**out, "findings": found, **role.mark(j, which, found)})
    parallel(one, [(j, w, n) for n in range(int(reps)) for j in jobs(kind) for w in ("vulnerable", "safe")], 5)


def settle(kind):
    """Run every finding any arm made on a safe version, without knowing whose it is. A real one voids the job for all arms."""
    J, todo = {j["id"]: j for j in jobs(kind)}, {}
    for name in sorted(os.listdir(P("answers", kind))):
        for (i, which, n), v in results(kind, name).items():
            if which == "safe" and v["findings"]:
                for f in v["findings"][:3]:
                    todo.setdefault((i, f.get("function")), f"{f.get('problem')} Attack: {f.get('attack')}")
    keys = sorted(todo, key=str)
    old = load(P(f"settled-{kind}.json"), {})
    new = [k for k in keys if f"{k[0]}|{k[1]}" not in old]
    for k, r in zip(new, parallel(lambda k: role.settle_claim(J[k[0]], k[1], todo[k]), new)):
        if r:
            old[f"{k[0]}|{k[1]}"] = {"claim": todo[k], "verdict": r}
    save(P(f"settled-{kind}.json"), old)
    print(f"{len(old)} different findings on safe versions:", dict(collections.Counter(v["verdict"] for v in old.values())))


def results(kind, arm):
    d, out = P("answers", kind, arm), {}
    for f in sorted(os.listdir(d)):
        i, which, n, _ = f.rsplit(".", 3)
        out[i, which, n] = load(os.path.join(d, f))
    return out


def by_job(res, pick=lambda k: True):
    s = collections.defaultdict(list)
    for k, v in res.items():
        if pick(k): s[k[0]].append(v["ok"])
    return {k: sum(v) / len(v) for k, v in s.items()}


def report(kind, *arms):
    void = {k.split("|")[0] for k, v in load(P(f"settled-{kind}.json"), {}).items() if v["verdict"] == "real"}
    R = {a: {k: v for k, v in results(kind, a).items() if k[0] not in void} for a in arms}
    want = {j["id"] for j in jobs(kind)} - void
    for a, r in R.items():
        if set(r) != set(R[arms[0]]) or {k[:2] for k in r} != {(i, w) for i in want for w in ("vulnerable", "safe")}:
            sys.exit(f"{a} is missing answers: run sit again. No score is given for an incomplete exam.")
    print(f"{kind}: {len(want)} jobs, {len(void)} void")
    for a, r in R.items():
        v = [x["ok"] for k, x in r.items() if k[1] == "vulnerable"]; s = [x["ok"] for k, x in r.items() if k[1] == "safe"]
        print(f"{a:18} right {sum(v)+sum(s)}/{len(r)} ({100*(sum(v)+sum(s))/len(r):.0f}%) | holes found {sum(v)}/{len(v)} | false alarms {len(s)-sum(s)}/{len(s)} | extra findings beside a true one {sum(x.get('extra', 0) for x in r.values())} | unreadable {sum(x['why'] == 'unreadable answer' for x in r.values())} | ${sum(x['cost'] for x in r.values())/len(r):.3f} each")
        if kind != "practice":
            for name, group in (("kinds seen in practice", role.SEEN), ("kinds never seen", role.UNSEEN)):
                q = [x["ok"] for k, x in r.items() if k[0].split("-", 2)[2] in group]
                print(f"{'':20}{name}: {sum(q)}/{len(q)}")
    for b in arms[1:]:
        print(f"{b} minus {arms[0]}: %s points, 95%% interval %s to %s" % tuple(core.interval(by_job(R[arms[0]]), by_job(R[b]))))


def build():
    """Step 5. The builder knows the order and the field, and sees no exam job."""
    t, c = ask(f"You are the best application security reviewer in the field. Write a working guide for a less capable reviewer who will do this job with no tools, one application at a time:\n\n{role.ORDER}\n\nThey get the application's stated rules and all of its source (220 to 380 lines, Python and Flask, several modules) and must name the function and the attack. Both a miss and a false alarm count as failure.\nTeach a procedure they can follow, what each kind of hole looks like when it is subtle, what merely looks dangerous, and how to prove a finding on paper before reporting it. Concrete and short sentences, under 2,500 words. Reply with the guide only.", effort="high")
    os.makedirs(P("agents"), exist_ok=True)
    if os.path.exists(P("agents", "guide1.md")): sys.exit("guide1 exists; practise it or use a fresh work folder")
    open(P("agents", "guide1.md"), "w").write(t)
    for name, who, g, conf in (("plain-cheap", "cheap", None, 0), ("plain-strong", "strong", None, 0), ("guide1", "cheap", "guide1.md", 0), ("guide1-confirm", "cheap", "guide1.md", 1), ("confirm-only", "cheap", None, 1)):
        save(P("agents", name + ".json"), {"who": who, "guide": g, "confirm": conf})
    print("guide1", len(t.split()), "words", round(c, 2))


def practise(old, new):
    """Step 6. The builder sees practice failures only."""
    a, guide = arm(old)
    J = {j["id"]: j for j in jobs("practice")}
    bad = [(k, v) for k, v in results("practice", old).items() if not v["ok"]]
    void = {k.split("|")[0] for k, v in load(P("settled-practice.json"), {}).items() if v["verdict"] == "real"}
    bad = [x for x in bad if x[0][0] not in void]
    random.Random(3).shuffle(bad)
    if not bad:
        return print("no practice failures: nothing to learn")
    text = "\n\n".join(f"--- failure on the {k[1]} version\n<rules>\n{J[k[0]]['rules']}\n</rules>\n<code>\n{role.show(role.version(J[k[0]], k[1]))}\n</code>\nWHAT WENT WRONG: {v['why']}\nTHE REVIEWER'S FINDINGS: {core.json.dumps(v['findings'])[:1500]}" for k, v in bad[:10])
    t, c = ask(f"You wrote this guide for a less capable security reviewer. On {len(results('practice', old))} practice reviews {len(bad)} failed; up to ten are below. Work out why each happened, then revise the guide so this kind of mistake does not happen on DIFFERENT applications. General rules only, nothing specific to these applications. Keep what works. Remove what is not earning its place. Under 2,800 words. Reply with the complete revised guide only.\n\n<guide>\n{guide}\n</guide>\n\n{text}", effort="high")
    open(P("agents", new + ".md"), "w").write(t)
    save(P("agents", new + ".json"), {**a, "guide": new + ".md"})
    print(new, len(bad), "failures shown,", len(t.split()), "words", round(c, 2))


if __name__ == "__main__":
    {"exam": exam, "audit": audit, "plant": plant, "sit": sit, "report": report, "build": build, "practise": practise, "matcher": matcher, "choose": choose, "settle": settle}[sys.argv[2]](*sys.argv[3:])
