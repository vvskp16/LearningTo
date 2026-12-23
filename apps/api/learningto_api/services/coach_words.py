"""Reading what a learner types: an answer to the open problem, or one of a few plain requests.

Deterministic on purpose. An answer is only ever taken when the words name exactly one choice, so a
misread sentence can never be graded.
"""

from __future__ import annotations

import re
from typing import Literal

Intent = Literal[
    "hint",
    "answer",
    "example",
    "more-help",
    "less-help",
    "next",
    "check",
    "stop",
    "switch",
    "back",
    "drop",
    "explain",
    "aside",
    "chat",
    "other",
    "unclear",
]

_FILLER = {
    "its",
    "is",
    "it",
    "the",
    "answer",
    "i",
    "think",
    "thats",
    "that",
    "then",
    "and",
    "note",
    "notes",
    "beat",
    "beats",
    "major",
    "maybe",
    "could",
    "might",
    "perhaps",
    "possibly",
    "guess",
    "say",
    "id",
    "my",
    "would",
    "be",
    "im",
    "going",
    "with",
    "option",
    "choice",
}
_WORDS = {"sharp": "♯", "flat": "♭", "natural": "♮"}
_ORDINALS = {
    "second": "2nd",
    "third": "3rd",
    "fourth": "4th",
    "fifth": "5th",
    "sixth": "6th",
    "seventh": "7th",
}


def _tokens(text: str) -> tuple[str, ...]:
    text = text.casefold().replace("’", "'").replace("'", "")
    text = re.sub(r"\b1/2\b", "½", text)
    text = re.sub(r"\b1/4\b", "¼", text)
    text = re.sub(r"\b3/4\b", "¾", text)
    text = re.sub(r"\b([a-g])\s*(sharp|flat|natural)\b", lambda m: m[1] + _WORDS[m[2]], text)
    text = re.sub(r"\b([a-g])#", r"\1♯", text)
    text = re.sub(r"\b([a-g])b\b", r"\1♭", text)
    text = re.sub(r"\b(first|second|third|fourth|fifth) one\b", r"\1", text)
    text = re.sub(r"(\d)\s+(?=[½¼¾])", r"\1", text)
    return tuple(re.findall(r"[a-z]+[♯♭♮]?|\d+[a-z]+|\d*[½¼¾]|\d+", text))


def _core(tokens: tuple[str, ...]) -> tuple[str, ...]:
    kept = tuple(t for t in tokens if t not in _FILLER)
    return kept or tokens


def typed_choice(text: str, choices: list[dict[str, str]]) -> str | None:
    """The one choice these words name, or None. A label always wins over a choice's letter."""
    said = _tokens(text)
    if not said or len(said) > 12:
        return None
    options = [said, _core(said)]
    # "a 3rd" is an interval, "A 3rd" never is a pair of answers.
    options += [o[1:] for o in list(options) if len(o) > 1 and o[0] == "a"]
    options += [tuple(_ORDINALS.get(t, t) for t in o) for o in list(options)]
    # Exact words first ("4 beats"), then without the filler ("it's 4").
    for read in (lambda t: t, _core):
        hits = {c["id"] for c in choices if read(_tokens(c["label"])) in options}
        if len(hits) == 1:
            return hits.pop()
        if hits:
            return None
    # A badge on its own. Note-name choices ("B", "C then G") wear 1 to 4, everything else A to D, as on
    # screen (`usesNumbers` in the web app's choice-keys.ts), so a bare letter there always means a note.
    badge = _core(said)
    if len(badge) == 1 and len(badge[0]) == 1:
        notes = any(re.match(r"[A-G][♯♭♮]?($| then )", c["label"]) for c in choices)
        index = ("1234" if notes else "abcd").find(badge[0])
        if 0 <= index < len(choices):
            return choices[index]["id"]
    return None


# These end or replace what is on screen, so the whole message has to be the request. A question that
# merely contains "start" or "later" must never cost someone the problem they are asking about.
_POLITE = set(
    [
        "a",
        "an",
        "the",
        "please",
        "ok",
        "okay",
        "yes",
        "yeah",
        "can",
        "could",
        "would",
        "you",
        "i",
        "we",
        "us",
        "me",
        "lets",
        "just",
        "now",
        "id",
        "im",
        "like",
        "want",
        "to",
        "do",
        "give",
        "get",
        "have",
        "for",
        "one",
        "ones",
        "problem",
        "question",
        "thanks",
        "thank",
        "and",
        "ill",
        "think",
        "need",
    ]
)
_COMMANDS: tuple[tuple[Intent, frozenset[str], frozenset[str]], ...] = (
    (
        "stop",
        frozenset(
            [
                "stop",
                "done",
                "enough",
                "bye",
                "goodbye",
                "break",
                "pause",
                "finished",
                "tired",
                "later",
                "quit",
            ]
        ),
        frozenset(["today", "tonight", "here", "take", "thats", "all", "see", "day", "not", "it"]),
    ),
    (
        "check",
        frozenset(["check", "checks", "test", "quiz"]),
        frozenset(["my", "start", "take", "on"]),
    ),
    (
        "next",
        frozenset(
            [
                "next",
                "another",
                "again",
                "more",
                "continue",
                "carry",
                "go",
                "start",
                "ready",
                "skip",
                "different",
                "new",
                "going",
            ]
        ),
        frozenset(["on", "this", "it", "with", "try", "something", "keep", "move"]),
    ),
)
_RULES: tuple[tuple[Intent, str], ...] = (
    (
        "answer",
        (
            r"\b((show|tell|give) (me )?the (worked )?(answer|solution)|just tell me|what(s| is) the"
            r" answer)\b"
        ),
    ),
    ("example", r"\b(show me (one|how|an example)|worked (one|example)|(an|another) example)\b"),
    ("less-help", r"\b(harder|too easy|less help|no help|on my own|by myself|bored|challenge)\b"),
    ("more-help", r"\b(easier|simpler|too hard|more help|slow(er)? down|start me off)\b"),
    (
        "hint",
        r"\b(hints?|help|stuck|clue|dont know|no idea|not sure|dunno|lost|confus(ed|ing)|mix(ed|ing)"
        r"|dont (get|understand)|do not (get|understand)|struggling|hard)\b",
    ),
)
# Asks to move somewhere else, checked before anything else: "new skill" is not "a new one" (founder's report,
# 2026-12-23: "lets try new skill" fell through to the key idea on the live coach).
_SUBJECT = r"(skills?|topics?|subjects?|lessons?)"
_MOVES: tuple[tuple[Intent, str], ...] = (
    ("drop", rf"\b(pause|remove|delete|drop|get rid of|unplant)\b.*\b({_SUBJECT}|this one)\b"),
    (
        "back",
        r"\b(go(ing)? back|take me back|back to (what|where)|previous (skill|topic)"
        r"|where i (was|left off))\b",
    ),
    (
        "switch",
        rf"\b(new|another|different|other|change|switch)\b.*\b{_SUBJECT}\b|\bswitch\b|\bsomething else\b",
    ),
)
_ASKS = r"^(why|how|what|whats|when|where|which|who|is|are|does|do|did|explain)\b"


def intent(text: str) -> Intent:
    plain = re.sub(r"[’']", "", text.casefold()).strip()
    words = set(re.findall(r"[a-z]+", plain))
    for name, pattern in _MOVES:
        if re.search(pattern, plain):
            return name
    for name, keys, allowed in _COMMANDS:
        if words & keys and words <= keys | allowed | _POLITE:
            return name
    if re.search(r"\b(dont|do not) (want|need) (any |a )?(help|hints?)\b", plain):
        return "less-help"
    if re.search(_RULES[0][1], plain):
        return "answer"
    # "Can it be easier?" asks for something; "is a higher line harder?" asks about something.
    request = re.match(r"(can|could|would|may)\b", plain)
    if not request and (plain.endswith("?") or re.search(_ASKS, plain)):
        return "explain"
    for name, pattern in _RULES:
        if re.search(pattern, plain):
            return name
    return "explain" if plain.endswith("?") else "unclear"


def agrees(text: str) -> bool:
    words = re.findall(r"[a-z]+", text.casefold())
    return 0 < len(words) <= 3 and words[0] in (
        "yes",
        "yep",
        "yeah",
        "yup",
        "sure",
        "ok",
        "okay",
        "please",
    )


def wonders(text: str) -> bool:
    """ "Is it F?", "might be F" and "maybe F" try an answer out; they don't give it."""
    return text.rstrip().endswith("?") or bool(
        re.search(r"\b(could|might|maybe|perhaps|possibly)\b|^\s*(is|would) (it|that)\b", text.casefold())
    )


def declines(text: str) -> bool:
    """A plain no. "No idea" asks for help instead."""
    words = " ".join(re.findall(r"[a-z]+", text.casefold()))
    more = "not yet|keep looking"
    return bool(re.fullmatch(rf"(no|nope|nah|{more})( (no|nope|nah))*( (thanks|thank you|{more}))?", words))


_AFTER_YOU = "exactly|even|really|again|then|though|anyway|lol|haha"


def about_me(text: str) -> bool:
    """A question about the coach itself: what it is, who made it, which model it runs on."""
    plain = re.sub(r"[’']", "", text.casefold())
    return bool(
        re.search(rf"\b(who|what) (are|r) (you|u)(\W+({_AFTER_YOU}))*\W*$", plain)
        or re.search(r"\bwhich (model|ai)\b", plain)
        or re.search(r"\bwho (made|built) (you|this)\b", plain)
        or re.search(r"\bare you (an? )?(ai|bot|robot|human|person|chatgpt|gpt|claude)\b", plain)
    )


def thanks(text: str) -> bool:
    words = re.findall(r"[a-z]+", text.casefold())
    return (
        0 < len(words) <= 5
        and not declines(text)
        and not {"no", "nope", "nah"} & set(words)
        and ("thanks" in words or "thank" in words or "thx" in words or "ty" in words)
    )


def acknowledges(text: str) -> bool:
    """A bare "ok", "cool", "got it": nothing to act on, but it deserves a word back."""
    words = re.findall(r"[a-z]+", text.casefold())
    plain = {"ok", "okay", "cool", "got", "it", "alright", "nice", "right", "k"}
    return 0 < len(words) <= 3 and set(words) <= plain


def greets(text: str) -> bool:
    words = re.findall(r"[a-z]+", text.casefold())
    return 0 < len(words) <= 3 and words[0] in ("hi", "hello", "hey", "morning", "evening", "good")


# Everyday words for a domain, so a goal needn't use a skill's own name.
_RELATED = {
    "math": ["maths", "mathematics", "arithmetic", "add", "adding", "addition", "sum", "number"],
    "music": ["musical", "note", "piano", "score", "rhythm"],
}


def related_words(domain: str) -> set[str]:
    return {domain.casefold(), *_RELATED.get(domain.casefold(), [])}


def names(text: str, label: str) -> bool:
    """True when the message mentions this label, whatever else it says."""
    wanted, said = _core(_tokens(label)), _tokens(text)
    n = len(wanted)
    return any(said[i : i + n] == wanted for i in range(len(said) - n + 1))


_SMALL = (
    _FILLER
    | _POLITE
    | set(
        [
            "a",
            "of",
            "in",
            "on",
            "at",
            "to",
            "are",
            "was",
            "what",
            "why",
            "how",
            "does",
            "this",
            "there",
            "read",
            "mental",
        ]
    )
)


def topic_words(text: str) -> set[str]:
    """The words that carry a topic, in the singular, so "a ledger line" finds "Ledger lines"."""
    return {
        t if len(t) < 4 or t.endswith("ss") else t.removesuffix("s")
        for t in _tokens(text)
        if t.isalpha() and t not in _SMALL and len(t) > 2
    }


_EVERYDAY = {"first", "second", "third", "fourth", "fifth", "sixth", "last", "one", "two", "three", "four"}


def names_choice(reply: str, label: str) -> bool:
    """True when a reply names this choice. A choice whose core is an everyday word ("First note" -> "first")
    must be named in full, or every "First, find a line" would count (review N4, 2026-12-23)."""
    core = _core(_tokens(label))
    if len(core) == 1 and core[0] in _EVERYDAY:
        full, said = _tokens(label), _tokens(reply)
        return any(said[i : i + len(full)] == full for i in range(len(said) - len(full) + 1))
    return gives_away(reply, label)


_ORDINAL_FORMS = {
    "first": ("1st", "one", "1"),
    "second": ("2nd", "two", "2"),
    "third": ("3rd", "three", "3"),
    "fourth": ("4th", "four", "4"),
    "fifth": ("5th", "five", "5"),
    "sixth": ("6th", "six", "6"),
}


_PICK_NEXT = {
    *("one", "ones", "option", "choice", "answer"),
    *("is", "looks", "seems", "sounds", "because", "it", "for"),
}


def picks_choice(reply: str, label: str) -> bool:
    """names_choice, plus a choice picked by its everyday word: "the fourth one", "the first is right",
    "First.", "number three". Errs towards True: an ordinal counts as a pick unless it plainly orders steps or
    lines ("First, find a line", "the first line", "which note is first?", "the first, then the second").
    A false alarm costs one rewrite; a miss can show the answer (review N8, F1, F2, 2026-12-23)."""
    if names_choice(reply, label):
        return True
    core = _core(_tokens(label))
    if len(core) != 1 or core[0] not in _EVERYDAY:
        return False
    word = core[0]
    ordinal, cardinal = word, word
    if word in _ORDINAL_FORMS:
        digit, cardinal, number = _ORDINAL_FORMS[word]
        ordinal = f"(?:{word}|{digit})"
        cardinal = f"(?:{cardinal}|{number})"
    plain = re.sub(r"[’']", "", re.sub(r"[’']s\b", " is", reply.casefold()))
    verbs = r"go with|go for|pick|choose|try|its|answer is|thats"
    if re.search(rf"\b(number|option|choice)\s+{cardinal}\b|\b({verbs})\s+{cardinal}\b(?!\s+[a-z])", plain):
        return True
    nouns = _PICK_NEXT | set(_tokens(label))
    for found in re.finditer(rf"\b{ordinal}\b", plain):
        before, after = plain[: found.start()], plain[found.end() :]
        follow = re.match(r"\s*([a-z]+|[^\sa-z])?", after).group(1) or ""
        if follow == "?" or re.match(r"\s*,\s*then\b", after) or re.search(r"\bthen\s+(the\s+)?$", before):
            continue  # a question, or steps in order
        if follow == "," and re.search(r"(^|[.!?:;]\s*)$", before):
            continue  # "First, find a line"
        if follow.isalpha() and follow not in nouns:
            continue  # "the first line", "the first step"
        return True
    return False


def may_name_choice(reply: str, label: str) -> bool:
    """The rewrite trigger: any mention of a choice's words, as gives_away, or a pick picks_choice finds.
    Wider than what is held back from the learner: a false alarm costs one model call, a miss can show the
    answer (review F1, 2026-12-23)."""
    return gives_away(reply, label) or picks_choice(reply, label)


def thanks_but_no(text: str) -> bool:
    """ "thanks but no", "no, thanks for nothing": a polite no, nothing to act on (review N3, 2026-12-23)."""
    words = re.findall(r"[a-z]+", text.casefold())
    said = set(words)
    return 0 < len(words) <= 6 and bool(said & {"thanks", "thank", "thx"} and said & {"no", "nope", "nah"})


def gives_away(reply: str, answer_label: str) -> bool:
    """True when a reply names the answer to a problem the learner is still on. Errs towards True."""
    answer, said = _core(_tokens(answer_label)), _tokens(reply)
    n = len(answer)
    return any(said[i : i + n] == answer for i in range(len(said) - n + 1))
