// Interaction states that scripts/ui-shot.mjs captures with --states, keyed by route.
// Each step finds an element by { role, name } (preferred: it also proves the accessible name),
// { text } or { css }, then does click (default), hover, focus, fill (with value) or press (with key).
// A step with only { press, times } presses keys on the page, e.g. Tab to show keyboard focus.
// States marked `mutates` change the seeded learner (an answer is recorded); ui-shot runs them only
// with --mutating. Restart scripts/review-stack.sh to get the original seed back. `seeds` limits a state to
// the --seed learners it applies to.
// Add a state here when a screen gains one that a reviewer should see.
const focusRing = { name: "keyboard-focus", steps: [{ press: "Tab", times: 4 }] };

export const STATES = {
  // Today. From the top, eight Tabs pass the skip link and the header (logo, three links, Day, Night) and
  // land on the hero mission's one action: Start N checks or Try a problem (Choose a skill for a new learner).
  "/": [
    { name: "search", steps: [{ role: "combobox", name: "Find a skill", do: "fill", value: "note" }] },
    { name: "keyboard-focus", steps: [{ press: "Tab", times: 8 }] },
  ],
  "/tree": [
    { name: "list-view", steps: [{ role: "button", name: "List" }] },
    { name: "search", steps: [{ role: "combobox", name: "Search the skill tree", do: "fill", value: "note" }] },
    // Tree view names areas "… , Area"; List view (the phone default) does not, so match the start only.
    { name: "area-open", steps: [{ role: "button", name: /^Music\b/ }] },
    focusRing,
  ],
  // The seeded new learner hasn't planted Read sheet music, so practice asks first and /check has nothing to answer.
  "/practice/treble-notes": [
    { name: "choice-hover", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label", do: "hover" }] },
    { name: "choice-selected", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }] },
    { name: "help-open", seeds: ["growing", "lapsed"], steps: [{ role: "button", name: "Show the key idea" }] },
    { name: "answered", mutates: true, seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }, { role: "button", name: "Check answer", wait: 800 }] },
    focusRing,
  ],
  "/check": [
    { name: "choice-selected", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }] },
    focusRing,
  ],
};
