"""Follow-up 3 probe for ee5313f. Run from a tree's apps/api with: python probe_fu3_unit.py OUT.json
Collects every string literal in the earlier probes (and their templates over first..fourth), plus extra picks,
and for each reply and label set records, as coach_model.read and coach.py use them (label-agnostic):
  trigger  = the rewrite is asked (main: gives_away; branch: may_name_choice)
  held     = the display check holds it back (main: names_choice; branch: picks_choice)
Model calls with a stub = 1 + trigger."""
import ast
import json
import sys
from pathlib import Path

from learningto_api.services import coach_words as w

HERE = Path(__file__).resolve().parent
corpus = set()
for f in sorted(HERE.glob("probe_*.py")):
    if f.name == Path(__file__).name:
        continue
    for node in ast.walk(ast.parse(f.read_text())):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and 2 <= len(node.value) <= 120:
            s = node.value
            if "{w}" in s or "{W}" in s:
                for word in ("first", "second", "third", "fourth"):
                    corpus.add(s.format(w=word, W=word.capitalize()))
            elif "\n" not in s:
                corpus.add(s)
EXTRA = [
    "The first would be my guess.", "The first has to be it.", "The first must be right.", "The first fits.",
    "The first works.", "The first feels right.", "First, I think.", "The first can't be wrong.",
    "The first's right.", "The fourth's right.", "The 4th's correct.", "The last one is right.", "It's the last one.",
    "Four.", "I'd say four.", "I'd say 4.", "#4", "Answer: 4", "The rightmost one.", "The fourth was right.",
    "Fourth, definitely.", "The fourth matches.", "the fourth should be it", "The fourth, obviously.",
    "Second, I reckon.", "The third is the one.", "Third would be my pick.", "Not the second.",
    "The first note is right.", "It's the fourth note.", "fourth note", "The Fourth Note!",
]
corpus.update(EXTRA)
LABELSETS = {
    "ordinal-notes": ["First note", "Second note", "Third note", "Fourth note"],
    "ordinal-lines": ["First line", "Second line", "Third space", "Fourth line"],
    "letters": ["E", "G", "B", "D"],
    "numbers": ["24", "42", "34", "44"],
}
branch = hasattr(w, "may_name_choice")
out = {"tree": "branch" if branch else "main", "rows": []}
for reply in sorted(corpus):
    row = {"reply": reply}
    for name, labels in LABELSETS.items():
        if branch:
            trig = any(w.may_name_choice(reply, c) for c in labels)
            held = any(w.picks_choice(reply, c) for c in labels)
        else:
            trig = any(w.gives_away(reply, c) for c in labels)
            held = any(w.names_choice(reply, c) for c in labels)
        row[name] = {"calls": 1 + trig, "held": held}
    out["rows"].append(row)
Path(sys.argv[1]).write_text(json.dumps(out, indent=1))
print(out["tree"], len(out["rows"]), "replies x", len(LABELSETS), "label sets")
