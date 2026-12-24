from learningto_api.services import coach_words as w
labels = ["First note", "Second note", "Third note", "Fourth note", "First line"]
cases = [
 # should be False (harmless)
 ("The first step is to find a line you know.", "First note", False),
 ("Start with the first.", "First note", None),
 ("Which note is first?", "First note", False),
 ("Count which line is first.", "First note", False),
 ("Read the notes in order: which comes first?", "First note", False),
 ("Count up from the bottom line, the first.", "First note", False),
 ("Look at the second.", "Second note", None),
 ("The bottom line is the first, the next one up the second.", "First note", False),
 ("Lines count from the bottom: that one is the first, then the second.", "Second note", False),
 ("Try the second.", "Second note", True),
 # should be True (picks)
 ("It's the third one because it sits on a line.", "Third note", True),
 ("The third one is right.", "Third note", True),
 ("The second option looks right.", "Second note", True),
 ("Third one.", "Third note", True),
 ("It's the 3rd one.", "Third note", True),
 ("The answer is the third note.", "Third note", True),
 ("Go for number three.", "Third note", True),
 ("I'd go for the third.", "Third note", True),
 ("It's the third!", "Third note", True),
 ("It is the third one, yes.", "Third note", True),
 ("Yes, the third.", "Third note", True),
 ("Choose C.", "Third note", True),
 ("It's option C.", "Third note", True),
]
for reply, label, want in cases:
    got = w.picks_choice(reply, label)
    old = w.gives_away(reply, label)
    flag = "" if want is None or got == want else "  <-- MISMATCH"
    print(f"{got!s:5} old={old!s:5} want={want!s:5} {label:12} {reply}{flag}")
print()
for t in ["no", "no.", "No!", "nope", "nah", "no thanks", "no thank you", "no idea", "no, why?", "no i dont get it", "not yet", "keep looking", "no no", "No, I don't want a hint", "no?"]:
    print(f"declines={w.declines(t)!s:5} intent={w.intent(t):10} {t}")
print()
for t in ["what are you exactly?", "who are you even", "what are you then?", "what are you exactly adding here?", "what are you really asking?", "so what are you?", "what are you again", "what r u", "what are you exactly doing", "who are you though", "what are you even saying", "what are you?? lol"]:
    print(f"about_me={w.about_me(t)!s:5} intent={w.intent(t):10} {t}")
