"""Follow-up 2 probe for 70c03d2: picks_choice on pick phrasings and on method talk. Run from apps/api:
uv run --locked python ../../.reviews/coach-chat-minors/probe_picks3.py
want True = a pick that must be caught; want False = method talk (a True there is a false alarm: one extra rewrite)."""
from learningto_api.services import coach_words as w

CHOICES = ["First note", "Second note", "Third note", "Fourth note"]
earlier_missed = [
    "The fourth is right.", "It's the fourth because it sits on a line.", "It is the fourth.",
    "I'd say the fourth.", "Definitely the fourth!", "Fourth.", "The fourth!", "Choose 4.",
    "The fourth looks right to me.", "It's probably the fourth.", "The last one is right.", "It's the last one.",
    "The first is right.", "It's the first because it sits on a line.", "It is the first.", "I'd say the first.",
    "First.", "The first looks right to me.",
]
earlier_caught = [
    "The fourth one is right.", "It's the fourth one because it sits on a line.", "The fourth option looks right.",
    "Fourth one.", "It's the fourth one.", "Go with the fourth.", "It's the 4th one.", "Go for number four.",
    "I think the answer is the fourth note.", "Pick the fourth, it's on a line.", "I'd go with the fourth one.",
    "Option four.", "Number 4.", "Try the 4th.", "That's the fourth one.", "the fourth one, since it's on the top line",
]
new_picks = [
    "The fourth would be my guess.", "The fourth has to be it.", "The fourth must be right.", "The fourth fits.",
    "The fourth works.", "The fourth feels right.", "The fourth was right.", "The fourth's right.",
    "The 4th's correct.", "The fourth, I think.", "Fourth, I think.", "Fourth, definitely.", "Four.",
    "I'd say four.", "I'd say 4.", "The answers 4.", "Answer: fourth.", "Answer: 4", "I'd guess fourth",
    "The fourth is correct.", "Fourth sounds right.", "My pick: the fourth.", "The fourth, because it's on a line.",
    "Not the first; the fourth.", "The first three are wrong, so the fourth.", "Fourth?! Yes, the fourth.",
    "Go with 4.", "Pick four.", "The fourth matches.", "I reckon the fourth.", "Its the fourth, yeah.",
    "The 4th.", "#4", "Choice 4 is it.", "The fourth would be right.", "The rightmost one.",
    "The fourth can't be wrong.", "the fourth should be it", "The fourth, obviously.", "Fourth: on a line.",
]
method = [
    "First, find a line you know, then count up.", "Which note is first? Count from the left.",
    "Count which line is first, then go up.", "The first step is to name the bottom line.",
    "Start from the bottom line, the first.", "Lines are counted from the bottom: the first, then the second.",
    "Start with the first, then the second.", "The first line is E.", "Count up from the first line one step at a time.",
    "Try the first step again: name the bottom line.", "Read the first one you know, then count.",
    "Pick the first line you know and count up.", "The second space is A.", "Choose a line you know first.",
    # new method talk
    "First count the lines.", "First of all, find the bottom line.", "At first it looks hard.",
    "Count from the first.", "Start at the first.", "Look at the first for a moment.",
    "The first is always E on the bottom line.", "The second is a space, not a line.",
    "Count four lines up.", "There are four lines here.", "Try four steps up from E.",
    "Second, count up by steps.", "Look at the first one you know.", "For the first time, try naming the lines.",
    "What's the first thing you notice?", "The first and second lines are E and G.", "Then the third, then the fourth.",
    "Count: first, second, third.", "Is it the first? Check the lines.", "The first one I'd check is the bottom line.",
    "Third, compare with the clef.", "Name the first two lines first.", "Your first try was close.",
    "The second time, count slower.", "Go back to the first line and count up.", "It's the first step that matters.",
]
print("label-agnostic: True if any choice label flags it (what coach_model.read and coach.py _fits do)\n")
counts = {}
for group, items, want in (("EARLIER-MISSED", earlier_missed, True), ("EARLIER-CAUGHT", earlier_caught, True),
                           ("NEW-PICK", new_picks, True), ("METHOD", method, False)):
    for reply in items:
        new = any(w.picks_choice(reply, c) for c in CHOICES)
        old = any(w.gives_away(reply, c) for c in CHOICES)
        flag = "" if new == want else "  <-- MISS" if want else "  <-- FALSE ALARM"
        counts.setdefault(group, [0, 0])
        counts[group][0] += new == want
        counts[group][1] += 1
        print(f"{group:15} picks={new!s:5} main-trigger(gives_away)={old!s:5} {reply}{flag}")
print("\nas wanted:", {k: f"{a}/{b}" for k, (a, b) in counts.items()})
