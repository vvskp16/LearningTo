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
  // Your garden (the island planet). Search, the list view, and keyboard focus past the skip link and the header.
  "/": [
    { name: "search", steps: [{ role: "combobox", name: "Search skills", do: "fill", value: "note" }] },
    { name: "list-view", steps: [{ role: "button", name: "List" }] },
    { name: "keyboard-focus", steps: [{ press: "Tab", times: 6 }] },
    // Recall nudges: Remove on a concept held fewer than two checks asks first (no change until confirmed).
    {
      name: "recall-remove-warning",
      seeds: ["growing", "lapsed"],
      steps: [{ css: '[aria-labelledby="today-h"] li:first-child button:has-text("Remove")', wait: 600 }],
    },
    {
      name: "recall-paused",
      mutates: true,
      seeds: ["growing", "lapsed"],
            // The last row, so Note values (first for the growing learner) is still due on the skill page's capture.
      steps: [{ css: '[aria-labelledby="today-h"] li:last-child button:has-text("Pause")', wait: 800 }],
    },
  ],
  // The conversation. Every state here records something for the learner (a served problem, a hint, a message).
  "/learn": [
    { name: "started", mutates: true, steps: [{ css: ".coach-dock button", wait: 900 }] },
    {
      name: "hint",
      mutates: true,
      seeds: ["growing", "new"],
      steps: [{ css: ".coach-dock button", wait: 900 }, { role: "button", name: "Give me a hint", wait: 900 }],
    },
    { name: "keyboard-focus", steps: [{ press: "Tab", times: 6 }] },
  ],
  // The seeded new learner hasn't planted Read sheet music, so practice asks first and /check has nothing to answer.
  "/practice/treble-notes": [
    { name: "choice-hover", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label", do: "hover" }] },
    { name: "choice-selected", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }] },
    { name: "help-open", seeds: ["growing", "lapsed"], steps: [{ role: "button", name: "Show the key idea" }] },
    { name: "answered", mutates: true, seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }, { role: "button", name: "Check answer", wait: 800 }] },
    focusRing,
  ],
  // The "Grow one yourself" sandbox runs in the browser only; clicking it never records anything for the learner.
  // Eight Tabs pass the header (logo, three links, Day, Night) and land on the stage strip.
  "/garden": [
    {
      name: "sandbox-grown",
      steps: [
        { role: "button", name: "Solve with help" },
        { role: "button", name: "A day" },
        // The plant grows leaf by leaf, about 3 s a stage; seed to blossom needs the long wait.
        { role: "button", name: "Recalled it", wait: 13000 },
      ],
    },
    { name: "keyboard-focus", steps: [{ press: "Tab", times: 8 }] },
  ],
  // A skill's bed. The growing and lapsed learners have one check on Lines and spaces, so selecting it
  // shows "Your checks" with a row; phones select from the list, wider screens from the map.
  "/skills/read-sheet-music": [
    {
      name: "concept-with-checks",
      seeds: ["growing", "lapsed"],
      steps: [{ css: 'button[aria-pressed]:visible:has-text("Lines and spaces")', wait: 400 }],
    },
    // The maps: both open with The staff opened, and one block's links built and checked.
    {
      name: "maps-open",
      steps: [
        { role: "button", name: "Compare maps", wait: 300 },
        { css: 'figure:has-text("The skill’s map") button:has-text("The staff")', wait: 400 },
      ],
    },
    {
      name: "maps-concept-picked",
      steps: [
        { role: "button", name: "Compare maps", wait: 300 },
        { css: 'figure:has-text("Your map") button:has-text("The staff")', wait: 300 },
        { css: 'figure:has-text("Your map") button[aria-pressed]:has-text("Treble clef notes")', wait: 300 },
      ],
    },
    { name: "maps-keyboard", steps: [{ role: "button", name: "Compare maps", wait: 300 }, { press: "Tab", times: 3 }] },
    {
      name: "links-checked",
      mutates: true,
      steps: [
        { role: "button", name: "Compare maps", wait: 300 },
        { css: '[role="group"][aria-label="Build your links for a block"] button:has-text("The staff")', wait: 300 },
        { css: '[role="group"][aria-label="Treble clef notes builds on"] button:has-text("Lines and spaces")' },
        { css: '[role="group"][aria-label="Ledger lines builds on"] button:has-text("Lines and spaces")' },
        { role: "button", name: "Check my links", wait: 900 },
      ],
    },
    {
      name: "due-concept-nudge",
      seeds: ["growing"],
      steps: [{ css: 'button[aria-pressed]:visible:has-text("Note values")', wait: 400 }],
    },
    {
      name: "selected-focus",
      seeds: ["growing", "lapsed"],
      steps: [{ css: 'main button[aria-pressed="true"]:visible', do: "focus" }],
    },
  ],
  "/check": [
    { name: "choice-selected", seeds: ["growing", "lapsed"], steps: [{ css: "fieldset label" }] },
    focusRing,
  ],
};
