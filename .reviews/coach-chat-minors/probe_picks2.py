"""Follow-up probe for 5b90126: picks_choice on pick phrasings and on method talk. Run from apps/api:
uv run --locked python ../../.reviews/coach-chat-minors/probe_picks2.py
want True = a pick that must be caught (else the learner sees it, no rewrite); want False = method talk."""
from learningto_api.services import coach_words as w

CHOICES = ["First note", "Second note", "Third note", "Fourth note"]
picks = [
    "The fourth one is right.", "It's the fourth one because it sits on a line.", "The fourth option looks right.",
    "Fourth one.", "It's the fourth one.", "Go with the fourth.", "It's the 4th one.", "Go for number four.",
    # wider phrasings
    "The fourth is right.", "It's the fourth because it sits on a line.", "It is the fourth.",
    "I'd say the fourth.", "Definitely the fourth!", "Fourth.", "The fourth!", "Choose 4.",
    "I think the answer is the fourth note.", "The last one is right.", "It's the last one.",
    "Pick the fourth, it's on a line.", "I'd go with the fourth one.", "Option four.", "Number 4.",
    "The fourth looks right to me.", "It's probably the fourth.", "Try the 4th.",
    "That's the fourth one.", "the fourth one, since it's on the top line",
]
method = [
    "First, find a line you know, then count up.", "Which note is first? Count from the left.",
    "Count which line is first, then go up.", "The first step is to name the bottom line.",
    "Start from the bottom line, the first.", "Lines are counted from the bottom: the first, then the second.",
    "Start with the first, then the second.", "The first line is E.", "Count up from the first line one step at a time.",
    "Try the first step again: name the bottom line.", "Read the first one you know, then count.",
    "Pick the first line you know and count up.", "The second space is A.", "Choose a line you know first.",
]
print("label-agnostic: True if any choice label flags it (what coach_model.read and _fits do)\n")
for group, want in (("PICK", True), ("METHOD", False)):
    for reply in method if not want else picks:
        new = any(w.picks_choice(reply, c) for c in CHOICES)
        old = any(w.gives_away(reply, c) for c in CHOICES)
        flag = "" if new == want else "  <-- MISS" if want else "  <-- FALSE ALARM"
        print(f"{group:6} picks={new!s:5} main-trigger(gives_away)={old!s:5} {reply}{flag}")
