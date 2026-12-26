# LearningTo design system

Status: living specification, v0.1. Approved items describe what the app does today and should keep. Proposed items await the founder's approval. Date: 2026-12-14, brought in line with the shipped app on 2026-12-22 (island planet home, Daybreak look).

## At a glance

- **Two kinds of rule.** **Approved** rules bind all UI work now. **Proposed** rules are recommendations: maintenance work must not apply them, and a redesign may adopt them only after approval. **Defect** marks something that breaks an approved rule; fix it when you touch that screen.
- **Purpose.** Help self-directed adults build skills they can still use after time away. Every screen serves one of five journeys, and the unaided check is the moment that matters most.
- **Feel.** Calm, competent and honest. Progress is earned, a lapse is forgiven, and nothing pressures the learner to keep a streak.
- **Keep.** Plant illustrations that encode real learning state, one primary action per screen (leaf green since the Daybreak look), a separate help colour, Fraunces for display with IBM Plex Sans, the focus ring, and reduced-motion support.
- **Improve (proposed).** One page width and canvas colour, a fixed type scale with 16 px body text, three radii and three elevations, disabled states that do not rely on opacity, and retiring generic treatments (monospace caps eyebrows, middle-dot strings, arrow-suffixed buttons).
- **Home is the island planet (approved 2026-12-18).** `/` is "Your garden": a globe of skill islands where plants show each concept's earned stage, with today's task and next checks beside it. `/tree` redirects there. The Today page, its 3D tree, the night look and the saffron action are retired: their sections below are kept for history and no longer bind. See [Home: the island planet](#home-the-island-planet-approved-2026-12-18).
- **Daybreak look (approved 2026-12-18).** Warm paper pages, white cards, leaf green (`--color-action` in `app/world.css`) for the one primary action, Fraunces display type, a header with no band. Where an older rule below says saffron, read leaf green.
- **Learn is the core screen (implemented for review).** One conversation holds problems, help and checks. Its rules are in [Learn: the adaptive conversation](2026-12-learn-chat.md).
- **One stage vocabulary (approved).** Every screen takes stage words from `apps/web/lib/plant/stage-words.ts`: a picture name plus what it proves. See [Stage vocabulary](#stage-vocabulary-approved-2026-12-16).
- **Bringing learners back (decision, 2026-12-23).** Guest first; after the first sitting one offer to save the garden with Google sign-in and get phone reminders, at most one a day, only when a check is ready. Being built; see [Bringing learners back](#bringing-learners-back-phone-reminders-and-google-sign-in-decision-2026-12-23).
- **Known defects.** Several labels are 11–12 px.
- **References.** For maintenance, the running app, captured in a real browser (`scripts/ui-shot.mjs`, or CI's `screens` artifact on a pull request). There are no approved visual baselines since 2026-12-18. The founder's verdicts on real screens are in [`design/calibration/`](../../design/calibration/README.md). Farm, orchard, valley and tree studies are historical and are not design references.

## How to use this spec

| Work type | What the spec asks |
| --- | --- |
| **Maintenance** (a fix, a new state, copy, a small feature on an existing screen) | Follow **Approved** rules and existing components exactly. Fix a **Defect** on the screen you touch. Do not apply **Proposed** rules. |
| **Redesign** (a new screen, or a deliberate change of a screen's structure or look) | Start from the journeys and principles. You may challenge any rule, including approved ones. Record each change as a decision below, marked Proposed until the founder approves it. |

When this spec and the code disagree, the approved rule wins and the code is a defect. When the spec is silent, use the frontend-design skill's judgement and add the decision here.

## Product, learners and journeys

**Learner.** An adult learning on their own who wants to keep a checkable capability, such as naming notes on a staff or adding two-digit numbers in their head, weeks later ([product vision](../strategy/product-vision-and-strategy.md)).

**Job.** "When I study something I want to use later, help me practise it, find out what I can still do without help, and know when to revisit it."

| Journey | Screens | What must be obvious |
| --- | --- | --- |
| J1 First visit: find and plant a skill | `/learn` (first session; a brand-new visitor to `/` is sent there), `/skills/[id]` | What LearningTo does, and the one first step |
| J2 Practise with help | `/practice/[concept]` | The problem, the choices, and that help is allowed and costs nothing |
| J3 Return for an unaided check | `/` → `/check`, or `/learn` | That checks are ready, what a check proves, and that it is one answer with no help |
| J4 Come back after a lapse | `/`, `/check` | What faded, that nothing earned is lost, and the way back |
| J5 Browse and understand progress | `/` (Your skills), `/tree`, `/skills/[id]`, `/garden` | Where each capability stands and what to tend next |

The **check** is the product's proof. Its success measure is 30-day unaided success, so any screen that leads to a due check should make returning easy, without false urgency.

## Design principles

1. **Honest growth.** Show only progress the learner earned, and keep practice with help visibly separate from unaided proof. *Evidence:* the [recall product](../strategy/2026-12-recall-product.md) separates assistance from evidence.
2. **One next step.** Each screen has one primary action, chosen from the learner's state (new, growing, due, lapsed).
3. **Quiet during the task.** Practice and checks remove decoration and keep attention on the problem. *Evidence:* [motivation notes](../science/notes/motivation_metaphor_load.md), cognitive load and seductive details.
4. **Forgiving return.** Fading is shown gently and always paired with the way back. No streaks, no loss framing. *Evidence:* same notes, streaks and loss aversion.
5. **The metaphor carries information.** Plants and the tree show real state (stage, health, due). Their value as a progress aid is a hypothesis under test, so they must never hide plain-language status.

## Watch items (not rules)

Watch items are research findings to test in a future redesign. They are neither approved nor proposed rules and bind no work.

- **Shared control on the learner map (watch, 2026-12-22).** In [Long and Aleven 2017](https://link.springer.com/doi/10.1007/s11257-016-9186-6), an open learner model helped learning in the larger study only when students also shared control over which problem to do next. For LearningTo's learner map, that suggests letting the learner choose the next skill from two or three gaps the map highlights. It adds design complexity, so test it when the learner map or next-step flow is designed; until then it does not change principle 2 (one next step).

- **The skill maps don't yet convey their idea (watch, 2026-12-24).** The founder, on seeing the maps live in PR 23: "I don't see the point of this skill map. It is not conveying anything properly", then "the idea is important so keep it ... probably the ux or ui is not coming out more than implementation." The maps shipped on his word with a reviewer's design score of 3.25 against the 3.5 bar (`.reviews/skill-maps/followup.json`, UX-5 open). Before more work on the maps, start from the question a learner brings to them; the shared-control item above suggests "what should I learn next, and why". Until then, change no rule because of the maps.

## Agreed product decisions (2026-12-22)

The founder agreed these in review of the [LearningTo two-map research](https://claude.ai/artifact/5ucdU1xj99yAdM8KX6Yq7Q) on 2026-12-22. They set the direction for the learner map and recall nudges, which are not built yet: apply them when those features are designed or built. They do not change shipped screens on their own. Each decision carries its reason and sources here, so this section stands without the research doc (which needs a claude.ai sign-in). Figures come from that research; where it read only an abstract, the figure is from the abstract.

- **Nudge, never force.** A recall nudge offers three choices: Recall, Pause and Remove. Before removing a skill that has been recalled only once, warn the learner.
  - *As built (implemented for review, 2026-12-22):* the nudge is per concept, the unit that falls due. Recall opens the check; on home and on the skill page "Start N checks" keeps the screen's one filled button, so Recall, Pause (one week) and Remove are text actions there. Remove asks first while the concept has held fewer than two checks. Paused and removed concepts are never due; their evidence and schedule are kept, and "Bring it back" or choosing Recall undoes either. Home lists them inside the Today card, under "Start N checks" (still the page's one primary action), each row with its plant; after a choice a status line says what changed, with Undo. "Next checks" dates a paused concept from the end of its pause and leaves a removed one out. The skill page shows the same nudge for a due concept. The remove warning: "People who drop a concept this early tend to remember it less well later.", with "Keep it" as the stronger button.
  - *Calm check list (implemented for review, 2026-12-23, pull request "calm checks"):* the founder expects learners to start 10 to 30 skills over a month or two and not pursue all of them, and his day 1 to day N plan says day 30 must never show "a list of 12 things due". So:
    - **At most 3 checks are offered at once** (`DUE_LIMIT`, `services/loop.py`), on Home, in "Start N checks" and in the coach's opening, most at risk of being forgotten first. The rest are counted ("2 more can wait."), never listed. Every due plant still shows its check on the tree. **A run asks the checks it offered and ends**, on Home, a skill page (that skill's 3 most at risk) and in the coach: it never refills itself as more become due.
    - **A skill left behind asks once.** A skill with checks ready that the learner hasn't touched for 14 days while using another (`AWAY_AFTER`) shows as one row, "Away 25 days · 1 check ready", with Recall, Pause and Remove, instead of check by check. A learner back from a break with everything gets their checks, capped, not away rows: "while using another" is measured up to the learner's last earlier sitting (activity more than 6 hours ago, `SITTING`), and only an answered problem or a planted skill counts as use, never one only opened. A paused or removed skill is never suggested as "Up next" or by the coach.
    - **Pause asks how long:** a week or a month, for one concept or a whole skill. A whole skill can be paused or removed from its away row or the top of its skill page; removing warns while any of it has held fewer than two checks. Progress and each concept's own choice are kept; Recall or "Bring it back" undoes it.
    - *Why:* choice helps most with 2 to 4 options (Patall, Cooper & Robinson 2008, above), and working memory holds about 4 chunks ([Cowan 2001](https://doi.org/10.1017/S0140525X01003922)), so 3 keeps the list scannable. Removing early costs recall (Kornell & Bjork 2008, above), which is why Remove still warns. The 3 and the 14 days are judgment, not measured: watch them in the pilot.
  - *Why:* learners drop material too early. In [Kornell & Bjork 2008](https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/07/Kornell_Bjork_2008_Memory.pdf), letting learners drop flashcards cost a small but consistent amount of recall; most dropped an item after one correct recall. Choice still helps motivation, modestly: [Patall, Cooper & Robinson 2008](https://selfdeterminationtheory.org/wp-content/uploads/2019/10/2008_PatallCooperRobinson_PsychBulletin.pdf), 41 studies, d = 0.36, smaller for adults and best with 2 to 4 options. So the learner keeps the choice, and the warning targets the known mistake.
- **Adaptive map view, not always two maps.** By default the learner sees a simple progress gauge. The two maps (the AI's map of the topic and the learner's map) open on a tap, stay small and highlight only the gap between them. Guidance fades as the learner advances. The gauge follows [Honest health](#stage-vocabulary-approved-2026-12-16): no memory percentage, and no recall figure before a check has held.
  - *As built (implemented for review, 2026-12-22):* the skill page opens with "Your progress": one segment per concept (held a check, started, not started) and a sentence of counts, with no percentage. "Compare maps" opens the skill's map and the learner's map side by side from 1024 px, stacked below. In the learner's map only the gap is marked in `attn`: a concept not started stands on a short amber line of soil, drawn as in the concept list, and a link they have not built is dashed; a link of theirs that the skill's map doesn't have is solid `attn`. A key under each map says what the vines and marks mean: a vine ends in a leaf tip, a link not built yet is dashed amber with an open tip, and a link the skill's map lacks is solid amber ending in a cross, so the two amber marks differ by more than colour. A tap on a plant fades the other vines and says its links in words under the map. The hint lines show until the learner has started three concepts or built three links. Code: `components/map/SkillMap.tsx`, `lib/map/model.ts`.
  - *Why:* in [Guerra et al. 2018](https://www.lrdc.pitt.edu/Schunn/papers/guerra-et-al2018.pdf) a detailed concept-level view was often called overwhelming, and a simple gauge cut workload most for less-prepared learners. [Mayer's principles](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf): cutting extras (d = 0.86) and highlighting what matters (d = 0.70) help most for beginners, which is why the gap is the only highlight and guidance fades with skill.
- **Layered AI map.** The AI's map shows 3 to 5 top-level blocks. Deeper layers open on click. Links that cross branches stay visible between the top blocks, so hiding a layer never hides a relationship.
  - *As built (implemented for review, 2026-12-22, redrawn after the first design review):* a garden. Each top block is a bed of soil holding its concepts' own plants, in the order they build; a click opens the bed and shows the plants larger, with names, in rows by how they build: a plant stands one row below the lowest plant it builds on, so every vine inside a bed runs down to a later row. Between beds, one vine per pair of beds runs in a gutter at their left, outside every bed, and is amber if any link between them is missing or not in the skill's map; the plant's own cross-bed links are said in words when it is tapped. Each plant stands on its own small mound of soil, and each vine carries a leaf at its middle. Several vines at one plant leave and arrive side by side. A learner's own link that would run through another plant goes round it instead, along the gap between rows and the bed's margin. No vine crosses a name or a plant at any width, the learner's wrong links included (review R1, R7, 2026-12-24, guarded by `e2e/skill-map.spec.ts`). In the skill's map every plant is drawn in flower (the garden the skill grows into); in "Your map" each plant is the learner's own, drawn as in the concept list. Plants sway slowly and vines fade in when drawn, and both stop under reduced motion. The map is the skill's authored structure, not model output, so it needs no model. Every link is also listed in words for screen readers. Why plants as the nodes: the founder passed the island home when "the picture carries the meaning" and failed still, diagram-like screens (`design/calibration/examples.json`, CAL-1 and CAL-2).
  - *Why:* working memory holds about 4 chunks ([Cowan 2001](https://doi.org/10.1017/S0140525X01003922); not checked in the research, cited from general knowledge). Opening detail on demand follows Mayer's segmenting principle (same source as above). Cross-branch links stay visible because a hidden link is a hidden part of the understanding the map is meant to show.
- **Guided building, not building from scratch.** The learner builds their map by connecting a few of the AI map's own parts, then sees what matches, what is missing and what is wrong.
  - *As built (implemented for review, 2026-12-22):* the learner picks a block and, for each of its concepts, toggles what it builds on among the block's other parts and the parts the skill's map links into it from other blocks. "Check my links" saves them and marks each as matching, not in the skill's map, or missing. While the builder is open the skill's map and the page's "Builds on" lines are hidden, as Kit-Build hides the expert map, so the check tests the learner. Links are the learner's claims and change no evidence.
  - *Why:* building a concept map helps more than studying a finished one ([Schroeder et al. 2018](https://link.springer.com/doi/10.1007/s10648-017-9403-9), 142 effect sizes: g = 0.72 building vs 0.43 studying). [Kit-Build (Hirashima et al. 2015)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6302852/) shows learners can rebuild a map from an expert map's parts and get automatic match, missing and wrong-link feedback (small usability study, no learning test). Building from nothing is minimally guided, which tends to work worse for novices ([Kirschner, Sweller & Clark 2006](https://doi.org/10.1207/s15326985ep4102_1); not checked in the research).
- **Recall targets the misconception.** A nudge asks about the specific thing the learner got wrong, not about the skill in general.
  - *As built (implemented for review, 2026-12-22):* each wrong choice's feedback maps to a named slip (`apps/api/learningto_api/content/slips.py`; a test fails if new feedback maps to none). The nudge says "Last time you …" for the latest slip since the last held check, and the check it starts prefers an unseen problem that offers the same trap. The rule that corrects the slip is shown only after the check, so the check stays unaided.
  - *Why:* naming and refuting a misconception beats ordinary explanation ([Schroeder & Kucera 2022](https://link.springer.com/article/10.1007/s10648-021-09656-z): g = 0.41, 0.28 after a bias check; little evidence past a month). Recall itself is among the strongest ways to learn ([Adesope, Trevisan & Sundararajan 2017](https://education.wsu.edu/documents/2018/01/rethinking-use-tests.pdf/): 118 studies, g = 0.61). Aiming the recall at the misconception combines the two.

## Bringing learners back: phone reminders and Google sign-in (decision, 2026-12-23)

*Decision.* The founder's choice ("Yes, Google sign-in", 2026-12-23), after the day walk found that nothing brings a learner back and that the garden lives in one browser, so opening LearningTo on a phone starts a brand-new learner. Payments are planned later, so the account must be able to hold a plan. Building in progress on its own pull request; nothing here is live yet.

- **Guest first.** The first visit asks for nothing: no sign-in, no notification permission. Learners start as guests, as today.
- **One offer, after the first sitting.** When the first sitting ends (the learner presses Stop in Learn, or comes back six hours or more later), one calm offer appears in the page: "Save your garden and get reminders", with Google sign-in and "Not now". It shows in Learn where the sitting ended, beside the conversation on a wide screen and above the input on a phone, and on Home. It is not shown mid-sitting. Once seen it counts as offered for later visits, but in the visit where it showed it stays until answered, through a reload or a cancelled sign-in; "Not now" is remembered; afterwards the offer lives only in quiet places (the account entry in the sidebar), never as a pop-up. It stays within 40 words. A sign-in cancelled or refused returns the learner to the page it started from, with one plain line under the top of that page, kept in view as it scrolls (review N10, N14). A finished sign-in also returns to the page it started from, as the acceptance asks ("where they were"), with "Your garden is saved" and the reminders question at its top; on Home they sit in the right column and the question is asked again after a reload until it is answered (review F3, N6). Why: a learner who signs in from a skill page or Learn expects to stay there, as with Google sign-in elsewhere, and the saved line and question travel with them. On a phone a guest's account entry reads "Kept here · Sign in", so signing in is two taps from any page: the menu, then the entry (review F18). (Review F1, F2, F12, F13, F14, F16, N5, 2026-12-23; N6, N10, N14, F18, 2026-12-25.)
- **The garden moves into the account.** Signing in keeps everything the guest did. Signing in on another device opens the same garden there, and that device's small guest garden is merged in, with nothing lost or shown twice. Signing out returns that device to a fresh guest; the account's garden is kept. Once a garden is in an account, its old private link stops opening it.
- **Reminders are phone notifications, asked for only after a press.** LearningTo has a web app manifest (display standalone) and Home Screen icons, which iPhone needs before it allows notifications. The browser's permission prompt shows only after the learner presses a button for reminders, and the question names the day of the first reminder. A reminder comes at most once a day, at one fixed time (9 AM in India, shown in the learner's own clock elsewhere), only when a check is ready; its text names no skill, concept or person, and tapping it opens Home. Turning reminders off takes one tap. On iPhone, notifications need LearningTo added to the Home Screen first, so the option says so in one line instead of showing a button that does nothing.
- **Personal data stays small, and the wording says all of it.** LearningTo keeps the sign-in provider's user id with the garden; Supabase Auth keeps the Google name, email and picture. The line by every sign-in button says so plainly, and the founder approves it before launch. Deleting the account deletes both, and asks the learner to sign in with the same Google account once more first; sign-in stays off until the API can delete from Supabase. (Review F4, F5, F6, 2026-12-23.)
- *Why:*
  - Asking for notification permission on page load gets it blocked; asking after the learner shows interest, with context, works better ([web.dev, Permission UX](https://web.dev/articles/push-notifications-permissions-ux)).
  - Web push works on iPhone only for web apps added to the Home Screen, from iOS 16.4 ([WebKit, Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
  - Google sign-in needs no email service of our own: Supabase's built-in email sender reaches only the project's own team, at 2 messages an hour, and is not meant for production ([Supabase, Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)).
  - The free Vercel plan runs scheduled jobs once a day within an hour's window, which sets the fixed morning time ([Vercel, cron job limits](https://vercel.com/docs/cron-jobs/usage-and-pricing)).
  - Storing learners' emails brings consent and deletion duties under India's [Digital Personal Data Protection Act, 2023](https://www.indiacode.nic.in/bitstream/123456789/22037/2/a2023-22.pdf).
  - A plan that has to follow a person across devices can't ride on a shareable link: anyone holding the link would hold the plan.
  - Sites ask for the password again before deleting an account, so a leaked link or an unlocked device can't erase it ([OWASP, Re-authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#reauthentication-after-risk-events)).
- *Watch:* whether a reminder that goes unanswered for many days should ease off is open; and in iPhone Safari a Home Screen copy keeps its own storage, so a guest should save the garden before adding it. The one daily run is 9 AM in India, where LearningTo's learners are today; elsewhere the reminder comes at the same moment, so the app shows it in the learner's own clock and never calls it morning (follow-up review F9). Sending at each learner's own 9 AM needs hourly runs, a paid Vercel plan, and is the step if learners outside India grow. A saved garden's id still opens and changes it through the API, like a long private link; the app never shows it in a link once saved, and deleting needs a fresh sign-in. Moving reads and writes on a saved garden behind the sign-in token is due before a paid plan attaches to an account, or if gardens hold anything sensitive (follow-up review F6). The founder kept both the 9 AM India run and the garden id as watch items for the first release (2026-12-25).

## Visual identity

**Approved.**
- Plants are drawn from shapes by `components/plant/engine.ts`, from the learner's real lifecycle state. They are the product's distinctive element. On `/tree` the [tree screen spec](tree-screen-spec.md) replaces this with painted stage images.
- `action` (leaf green #2a6849 under `.world`) is reserved for the single primary action on a screen.
- Help uses its own teal-blue (`help`, `help-bg`), so asking for help never looks like the main action.
- Space Grotesk for display headings, IBM Plex Sans for everything else.

**Proposed.**
- **P1. Reconsider the deep-teal "deck" header.** The palette header comment says it was "carried over from TestAutopsy". The header is the strongest colour on every screen but says nothing about learning or growth. A redesign should test a quieter header that lets plants and the primary action lead.
- **P2. Retire generic treatments, keep their information.** These would be replaced:
  - monospace ALL-CAPS eyebrows ("PRACTICE · HELP ALLOWED")
  - middle-dot meta strings ("1 skill · 3 topics · 12 concepts")
  - arrows appended to buttons
  - one card style for everything

  The practice-versus-check mode label does a real job for honest growth, so it stays, in a stronger and more readable form.

## Tokens

Tokens live in `apps/web/app/globals.css` (`@theme`). Use Tailwind utilities generated from them (`bg-canvas`, `text-ink-2`, `font-display`). Add a token before inventing a value.

### Colour (approved roles)

| Token | Role |
| --- | --- |
| `canvas`, `surface`, `sunk` | Page background, raised panels, recessed areas (figures, inputs) |
| `ink`, `ink-2`, `ink-3` | Primary, secondary and tertiary text. `ink-3` is the lightest allowed on `canvas` |
| `rule`, `rule-strong` | Hairlines and dividers; control borders |
| `deck`, `deck-2`, `deck-rule`, `on-deck`, `on-deck-2` | Header band and dark surfaces (see P1) |
| `action`, `action-edge`, `on-action` | The one primary action |
| `help`, `help-bg` | Help ladder and hints |
| `link` | Text links |
| `grow` | Earned growth and success |
| `attn` | Needs attention: fading, errors the learner can fix |
| `--leaf-*`, `--soil-*`, `--fruit-*`, … | Illustration only. Never use for UI controls or text |

**Defect (fixed 2026-12-16).** `app/tree.css` overrode `--color-canvas` (`#f4f6f1`) on the skill tree. The override is gone, so every screen uses `#eef2f3`.

**Proposed.**
- **P3. One canvas colour across the app.** Chosen in the pilot.
- **P4. Add semantic status tokens.** `success` (alias of `grow`), `warning` (alias of `attn`) and `danger` (new, for errors the learner cannot fix), each with a `*-bg` tint. Status must never be shown by colour alone.

### Typography

**Approved.**
- Display font only for h1 and h2.
- Body and UI text use IBM Plex Sans.
- Monospace only for numbers that are compared (recall %, days, the garden link).

**Measured today.**
- Up to 12 sizes appear on one page (11 to 44 px).
- `text-sm` (14 px) is the most common body size (61 uses).
- `text-[11px]` appears 14 times.

**Proposed.**
- **P5. Fixed type scale.** Every size comes from this scale; no arbitrary `text-[Npx]`.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Caption (legends, metadata) | 13 / 18 | 400–500 |
| Small (secondary UI) | 14 / 20 | 400–500 |
| Body | 16 / 24 | 400 |
| Lead | 18 / 28 | 400 |
| Title (h3, card titles) | 20 / 28 | 600 |
| Heading (h2) | 24 / 32 | display 700 |
| Page title (h1) | 32 mobile, 40 desktop / 1.1 | display 700 |

Nothing under 13 px. Body copy that a learner reads in full (problems, feedback, explanations) is 16 px.

### Spacing (approved)

- Tailwind's 4 px scale.
- Use steps 1, 2, 3, 4, 6, 8, 12 and 16 (4 to 64 px). Today's code already concentrates on 1–6.
- Related items sit 8–12 px apart, groups 24 px, sections 48–64 px.
- No arbitrary spacing values.

### Radius and elevation

**Measured today.**
- Radii: 4, 6, 8, 9, 14 px and full.
- Seven distinct shadows.

**Proposed.**
- **P6. Three radii and three elevations.**
  - Radii: `sm` 6 px (controls, chips), `md` 12 px (panels), `full` (pills, avatars).
  - `flat`: border only, for panels on the canvas.
  - `raised`: popovers, the search list and map labels.
  - `overlay`: bottom sheets and dialogs.
  - Hierarchy comes from size and spacing first, then elevation.

## Layout and responsive behaviour

**Approved.**
- Mobile first.
- Review widths: 390, 768, 1280 and 1440 px.
- At 640 px the header nav joins the top row. The skill tree (`/tree`) starts in Tree view from 640 px and in List view below it.
- Main content plus a 320–360 px side column is the pattern for home, practice and check.

**Defect (fixed 2026-12-16).** The skill tree's `.tree-frame` was 78rem against the header's `max-w-6xl` (72rem). It now uses the same container and gutters, so at 1280 px the logo and the page title both sit at x≈88.

**Layout standard (implemented 2026-12-18, enforced by tests).** Every page follows these rules, and two tests fail when one is broken: `lib/layout.test.ts` checks the source on every `npm test`, and `e2e/layout.spec.ts` measures Home, How skills grow, check, a skill page and a practice page at 390, 768, 1440 and 1920 px in a real browser.

| Rule | Value | Where |
| --- | --- | --- |
| One page container for the header and every `<main>` | `.page`: max width `--page-max` 80rem (1280 px), centred | app/globals.css |
| Gutters | `--page-gutter` 16 px, 24 px from 640 px, 32 px from 1024 px | app/globals.css |
| Header to page title | `--page-top` 28 px (`.page-main`), 64 px at the bottom | app/globals.css |
| One card | `.card`: white, 1 px `--color-rule` hairline, `--card-radius` 14 px, soft shadow, `--card-pad` 20 px (24 px from 640 px) | app/globals.css |
| Cards with rows (a list, a form, a problem) | `.card-flush`: the same box with no padding; each row uses `px-(--card-pad)` | app/globals.css |
| Gap between cards in a column | 16 px | |
| Scrollbar room | `html { scrollbar-gutter: stable }`, so short and long pages draw the header at the same x | app/globals.css |
| Page title and intro | `.page-title` (Fraunces, 32 to 42 px) and `.page-lede`; no page styles its own title | app/globals.css |
| Stylesheets | Loaded once, in `app/layout.tsx`; no page imports CSS, so a page looks the same however you reach it | app/layout.tsx |
| Page columns | Grow with the page; no column gets a scroll box of its own | |

What the tests refuse:
- a `<main>` without `.page page-main`, or a header that isn't on `.page`;
- a page or section width of its own (`max-w-5xl` to `7xl`, `max-w-screen-*`, a CSS `max-width` over 48rem); text measures such as `max-w-2xl` are fine;
- padding utilities on a `.card`, a hand-made card (`rounded border border-rule bg-surface`), or a stylesheet rule that strips a card's padding (the `.tree-pane > *` reset that left "Up next" flush to its edge);
- a page that imports its own stylesheet, a page title without `.page-title`, no `scrollbar-gutter` on `html`, or a page column with a scroll box (`max-height` plus `overflow`);
- in the browser: header and page edges more than 1 px apart, sideways scroll, card content closer than 16 px to its edge, and text cut off by its own box.

**Defect (fixed 2026-12-18).** Daybreak widened Home and its header to 88rem at 1024 px and up while How skills grow, check, skill and practice stayed at 72rem, so the header jumped width between tabs. A wide-screen rule (`.tree-pane > * { padding-inline: 0 }`) also removed the "Up next" card's side padding, and the pane's 4 px inset put the search box out of line with the cards under it.

**Defect (fixed 2026-12-18, found by loading the preview in a browser).** Pages with no scrollbar (check, practice) drew the header 8 px further right than pages with one. The skill page loaded without `app/tree.css`, so its title fell back to 16 px body text, indented 24 px by a leftover `md:px-6`. Home's right column scrolled inside itself and cut its last line in half, hiding Browse areas. The example-garden note sat on top of the lowest island's name. Counts on the skill page and in the lab used the monospace face.

**Proposed.**
- **P8. Grids by width.**
  - 390 px: one column.
  - 768 px: one column with a wider measure.
  - 1024 px and up: main plus side column.
  - Reading text never wider than about 70 characters.

### Fit any window (decision, 2026-12-23)

*Decision.* The founder reported that widgets did not resize to a good width and asked for strong UX standards to be applied without further questions. Learners drag, split, zoom and rotate a window that is already open, so every screen must work at any size from 320 × 568 to 1920 px wide, including short and landscape windows, without a reload. These rules bind all UI work; `e2e/resize.spec.ts` checks the first four and the last on every page.

| Rule | How to build it |
| --- | --- |
| No sideways scroll at any width down to 320 px | Grid tracks use `minmax(0, …)`; flex children that hold text get `min-width: 0` |
| A picture that is one object (the garden map) fits the window's height, with a floor of 20rem | Size it from `100dvh`, never a fixed pixel height |
| A field a learner types in is at least 160 px wide | When its box is narrow, the field takes its own row and the menu and button go under it |
| The open problem's answer button stays above the input when the window changes size | `useStayAtFoot`; give pictures less height in short windows |
| A part adapts to the room it has, not to the screen it is on | Container queries for parts that sit in columns or beside the sidebar (the growth stages, the input) |
| Two columns only while both have room; an empty column is not kept | Between 700 and 1023 px cards under the map sit two to a row; the talk is centred when nothing sits beside it |
| A lone card (an empty or gate state) is centred | `mx-auto` with its text measure |
| Page titles wrap evenly | `text-wrap: balance` on `.page-title` |

- *Why:*
  - Content must reflow at 320 CSS px without scrolling in two directions, which is also what 400% zoom on a desktop gives ([WCAG 2.2, Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow)).
  - `vh` ignores a phone's moving browser bars; `dvh` follows the height actually visible ([web.dev, viewport units](https://web.dev/blog/viewport-units)).
  - A screen-width breakpoint cannot know that a sidebar or a second column has taken part of the screen; a container query measures the part's own box ([MDN, container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries)).
- *Adds to the layout standard above;* it changes none of its widths, gutters or card rules. It narrows proposed rule P8: the middle range may use two columns for cards under a full-width map.
- *Also in this pass (decision, 2026-12-23):* a check has the same way back as practice ([NN/g, user control and freedom](https://www.nngroup.com/articles/user-control-and-freedom/)), and answer choices take the `rule-strong` control border so their edge reads at 3:1 ([WCAG 2.2, non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast)).
- *Watch (from a design critique, not yet decided):* on a phone the due-checks card pushes the map below the first screen; the whole-garden view is mostly sea, with islands near the edge unnamed; small and large plant drawings for one stage do not look alike.
- *Watch:* at 320 px the home page's title, search and breadcrumb fill most of the first screen before the map. A redesign could fold them.

## App shell and motion (decision, founder's request, 2026-12-22)

*Decision.* The founder asked for a layout like ChatGPT, Claude and Gemini, and for no screen to snap open. Code: `components/app/AppShell.tsx`, `app/template.tsx`, `app/world.css`, `components/coach/Composer.tsx`. Acceptance tests: `e2e/shell.spec.ts`.

- **Sidebar on every page.** From 1024 px a sidebar stays open on the left: the mark, the three places (Learn, Your garden, How skills grow), Recent (the concepts worked on lately, each with its own plant, opening where it was left), Skills (the planted skills) and the learner at the foot. It folds to a rail of icons (names show on hover and on keyboard focus) and the learner's choice survives a reload; with no choice made it is a rail from 1024 to 1279 px, where the page needs the room, and open from 1280 px. Below 1024 px a slim opaque bar holds a menu button that slides the sidebar in over the page as a modal dialog: the page behind is inert, Tab goes round the drawer, and Escape, the scrim or a link closes it, with focus back on the button. The sidebar sits in the root layout, so it stays still while pages change. It replaces the header line (`AppHeader`).
- **One composer, placed the same way every time.** The input belongs to Learn. With nothing tried yet, the page is a sprout, one question, the input in the middle and the first choices under it, each with its seed. Once the conversation starts, the input docks at the foot of the screen, even while the talk is short, raised on a soft shadow with rounded corners, so the talk scrolls beneath it. No other page has a text box in its middle except search, which is a search, not a composer.
- **Motion.** Every change of screen or state moves briefly so the eye can follow it: a page fades up 6 px over 260 ms as it arrives; panels, warnings, new lines in the conversation and a new problem unfold over 200 to 240 ms; the sidebar slides or folds over 220 to 240 ms. Easing decelerates (`cubic-bezier(0.2, 0.8, 0.2, 1)`). Nothing loops. Under reduced motion all of it is skipped.
- **Why these three apps look alike, and why we follow them.** Learners spend most of their time in other apps and expect ours to work the same way, so copying a settled convention costs them nothing to learn ([Jakob's law](https://lawsofux.com/jakobs-law/), [Nielsen, "End of Web Design"](https://www.nngroup.com/articles/end-of-web-design/)). The three converged because a conversation app has the same jobs: a persistent list of past conversations and places (the sidebar) so nothing is lost between visits; one obvious first action on an empty screen (the centred input), because a blank page with one control is the shortest path to starting; and, once talking, the input next to the newest message at the foot, where reading ends and where a thumb reaches on a phone. The raised input marks it as the one control that stays while everything else scrolls.
- **Why motion this short.** Transitions of about 200 to 300 ms show what changed without making anyone wait, and decelerating easing reads as arriving ([Material Design 3, easing and duration](https://m3.material.io/styles/motion/easing-and-duration)). Motion from an interaction must be possible to switch off ([WCAG 2.2, 2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)), so `prefers-reduced-motion` removes it.
- **Rules this changes.** The layout standard's "one page container for the header and every `<main>`" now holds for the phone bar below 1024 px; from 1024 px the sidebar sits beside the page and the page is centred in the space left (`e2e/layout.spec.ts`). The approved `AppHeader` component is retired. "Motion explains a change" and "no looping" in Illustration and motion still hold.

## Navigation and components

**Approved components.**
- `AppShell`: the sidebar and phone bar on every page (see "App shell and motion"). It replaced `AppHeader` on 2026-12-22. Every page uses the Daybreak tokens in `.world`; plants use the journal look everywhere. The night look and the Day/Night switch were retired on 2026-12-18.
- Breadcrumbs.
- `lib/ui.ts` buttons:
  - `primary`: leaf green in the Daybreak look (`--color-action`), one per screen. The saffron value in `globals.css` is the retired default that `.world` overrides.
  - `secondary`.
  - `help`.
  - `quiet` (text).
- `Choices`: radio group with letter keys.
- `HelpLadder`: smallest hint first.
- `PlantCard`.
- `TreeMap` and List view: one shared selection in `?at=`.
- `TreeSearch`: combobox, `/` shortcut.
- `Loading` and `Problem` (`components/app/States.tsx`).

**Approved rules.**
- Reuse these components before writing new ones.
- No component library: the stack is Tailwind tokens plus local components.
- Icons are simple custom SVG at 16 or 20 px with `aria-hidden`, next to a text label.

**Proposed.**
- **P9. Disabled controls stop using opacity alone.** They use `sunk` fill, `rule` border and `ink-3` text. "Check answer" at 45 % saffron still reads as an active button.

## Home: the island planet (approved 2026-12-18)

The founder chose the island planet on 2026-12-17 and approved it with "Merge and go live" on 2026-12-18 (PR #16). One home followed the same day (PR #17). Code: `apps/web/app/page.tsx`, `components/tree/SkillTreeHome.tsx`, `components/planet/`, `lib/planet/`.

- **One home.** `/` is the page; its h1 is "Your garden". `/tree` redirects to `/`, keeping `?at=`. The main nav is Learn, Your garden and How skills grow.
- **The planet.** One island per area, sized by its concept count, on a globe that turns slowly and can be dragged. Selecting an island flies the globe to it; moves between islands go through the turning globe, never a sudden switch. A Map and list toggle offers the same places as a list.
- **Plants carry the state.** Each concept is a plant on its island's footpath, drawn at its earned stage with the stage vocabulary below. Words stay minimal: names, plus a need bubble (water, grow, plant) where the plant alone cannot say it. Before the first planting, an example garden shows every stage and says so.
- **Life, gently.** Plants sway in the breeze and draw themselves in when they grow; slow fish and birds appear near the focused island. Reduced motion stops all of it.
- **Beside the planet.** A side pane holds the first session (Plant on each skill card) for a new learner, otherwise today's task (h2 "Up next", "You’re caught up" or checks ready, with one action) and next checks.
- **Why.** The founder judged the painted tree "patch work" that looked "dead" (calibration example CAL-1) and asked for 10 to 15 areas; one tree could not hold that many without crowding, while islands scale and keep plants on open ground ([calibration examples](../../design/calibration/examples.json)).

## Home: Today (superseded 2026-12-18)

Kept for history. The island planet replaced this page on 2026-12-18; the rules in this section, the 3D tree and the `/tree` map rules no longer bind. Parts still in use say so in their own sections (stage vocabulary, checks, accessibility).

The founder approved a mix of pilot directions B and C ([pilot directions](../../design/samples/pilot-home/README.md)). Code: `apps/web/components/home/`, helpers in `apps/web/lib/home/today.ts`.

- **One header, one mission (2026-12-16, implemented for review).** Today opens with the approved `AppHeader` (Today, Skill tree, How plants grow) and a skip link ("Skip to today's task"). The hero has no brand, nav, task badge, avatar, evidence dialog or footer of its own, and sits inside `<main>`.
  - **Mission.** `todayMission()` in `lib/home/mission.ts` picks one of six states; "practise next" has a relearn variant. Its heading is the page's only h1 and comes first in reading order, with the date above it. Its button is the page's one saffron action, at least 44 px tall.
    - First visit: "Start a skill you can keep", one plain line about the product, and "Choose a skill", which scrolls to the first session and focuses its heading. A link that arrives as `/#first-h` or `/#skills-h` (such as the empty check's "Choose a skill") does the same once Today has loaded, smoothly unless reduced motion is on.
    - Lapsed with checks due: "Welcome back", what faded, that everything earned is kept, and "Start N checks".
    - Checks due: "N checks ready", the concepts by name, and "Start N checks".
    - Nothing due, and a check missed with no practice since: "Relearn <concept>", "Your last check missed this one. A few problems with help now; the next check opens a day after you practise.", and "Try a problem". It comes before any new concept (journey J4). A concept that is due again goes to the checks instead. `suggestedNext()` in `lib/home/today.ts` returns it with the reason `relearn`; the API's suggestion has the reason `next`.
    - Nothing due but checks scheduled: "Practise <concept>", when the next check opens, and "Try a problem".
    - Planted but no check yet: "Start with <concept>", saying the first check opens a day after the learner last practises it. It never says checks are clear.
    - Nothing due and nothing to practise: "Nothing to check today", when the next check opens, and "See your skills".
  - **Copy.** Sentence case, no arrow suffixes. Due checks are always "N checks ready" and "Start N checks", with the same count in the mission and the card below. The action card's buttons are secondary.
  - **Layout.** The hero content uses the page container (72rem) and, from 1024 px, the main column plus a 360 px side column: the tree and its key on the left, the mission and the selected-branch panel on the right. Below 1024 px the order is mission, tree, key, then the branch panel.
  - **Sizes and keys.** Hero text is at least 13 px and mission body text is 16 px. Desktop text is never smaller than phone text. Customize and Reset view are real buttons, 36 px tall on desktop and 44 px on phones. The branch labels and the concept markers are each one Tab stop; arrow keys, Home and End move within them and turn the tree. The live region announces only the selected concept or branch, with the branch's ready checks.
  - **One tree (2026-12-16).** The hero tree is the only tree on Today; the lower "Your skill tree" card is gone (`components/tree/HomeGarden.tsx` is no longer rendered). Its plain-language counts moved to a "By area" card at the top of the side column: each area links to `/tree?at=`, says "N of M practised" (or "N concepts, not planted"), and adds "N recalled later" and "N checks ready" when non-zero. "Open the full skill tree" links to `/tree`.
  - **Timing words, one source (2026-12-16).** Every sentence on Today that names when a check opens reads `checkOpensAt` (`lib/api/garden.ts`): the later of the scheduler's `due_at` and a day after the last practice or answer seen, as the API schedules it. Words come from `opensWhen` and `nextCheckLine` (`lib/home/today.ts`): "Next check: tomorrow from 8:56 AM", "Saturday 19 Dec" (weekday said once). The rule is stated as a consequence ("Practising first can move it later, to a day after you practise"; "no sooner than a day after you last practise it") and never promises "a day after" when the real date is later.
  - **Hero details (2026-12-16).** The tree opens on the branch of the mission's concept, else the first planted branch. Hyphenated concept names do not break in the mission heading. The mission panel shares the page container's width at every size. Below 576 px Customize and Reset view sit in a strip under the tree, clear of branches and rotate arrows. With nothing due, the action card names the concept to practise without repeating the mission's "Try a problem" button. Day/Night is the plant-drawing look only (`LookSwitch`), not a page theme: the hero deck is always dark and Today has no night surface tokens.
  - **Check ready on the tree.** A marker whose check is ready carries a static 2 px ring in illustration saffron (`--th-due`, the blossom centre, not the `action` token) with a dark halo. Its name says "check ready", its label adds "Check ready" where labels show, and the branch panel says how many checks are ready on that branch and that their markers are ringed. The key adds "Check ready" with the ring drawing while any check is due. Nothing animates.
  - **Labels clear the controls.** As the tree turns, a branch label that would come within 24 px across or 8 px down of Customize or Reset view steps below (top corner) or above (bottom corner) it.
- **Opening view.** The supplied mockup guides the teal layout. The canvas projects a three-dimensional tree beside the learner’s mission. The key is one row of marker drawings with one or two words each (Not planted, Planted, Practised, Recalled, Held a week, Held a month) and no usage instructions; the rotate arrows and branch labels show how to use the tree. The tree itself says Planted, not Seed. On phones the key sits directly under the tree. Drag horizontally for a continuous turn. Hover or select a branch label to bring it forward. Arrow keys turn the focused canvas by one branch. Reduced motion disables inertia and animated focus.
- **Realistic wood (2026-12-15).** The Today tree stands upright with a slight sway. Bark has lengthwise fissures between weathered plates, forks are shaded, roots flare into the ground over a soft contact shadow, and bare side shoots carry no markers. Blossoms have cupped petals and stamens, apples a blush with streaks, and leaves a toothed margin.
- **Tree appearance.** Customize adjusts branch thickness, offshoot density, and the color and size of growth markers. Appearance preferences cannot add or remove progress. This browser stores the settings locally. Reset view returns to the initial angle and zoom. Reset all styles restores the palette and growth display without changing any learner records.
- **Concepts.** On phones the panels follow the tree and a picker replaces the small concept labels. Branches come from catalog topics or a skill without topics. Each open tip represents an unplanted concept. Planting gives it a small, pale, still-folded leaf bud (the "seed" stage in the lifecycle). Practice opens it into a full leaf. Unaided checks earn a blossom after a day, green fruit after a week and ripe fruit after a month. Selecting a marker shows the concept, its stage and the evidence required.
- **A living overview.** The 3D tree shows earned progress by skill, topic and concept, and the "By area" card says it in words. Learners can browse it with buttons or by selecting a branch in the scene. The [skill tree design](2026-12-skill-tree-home.md#3d-progress-tree-on-today) has the history of the tree on Today.
- **Checks first in the action card.** When any check is due, the card lists each due concept with its plant, skill, and stage and health in words, plus a secondary "Start N checks" (the hero mission holds the saffron one). The next concept (help allowed) follows as an optional "Afterwards, if you like"; a concept to relearn says "Relearn <concept>" and the relearn line there too.
- **Nothing due.** The card says so, names when the next check comes, and offers the next concept to practise ("Up next", or "Relearn <concept>" after a missed check).
- **First visit.** The first-session card explains the session in three steps. It takes the main column from 1024 px (so skill names and Plant stay on one line) and comes first on phones; "By area" follows in the side column. The learner chooses a skill from radio cards, and Plant stays disabled until they do; the app never plants a skill the learner did not choose.
- **Welcome back.** Shown in the hero mission when 14 days or more have passed since the last attempt or review. Every fact in it comes from the learner's data, and it says earned stages are kept.
- **Your skills.** One bed per planted skill, with concepts grouped by topic as tiles (plant, stage and health in words, next check date, Check ready tag). Unplanted skills appear as dashed beds with Plant. "See them as a tree" opens `/tree`.
- **Main and side columns.** Under "Your progress" the main column holds the action card (or the first session). The side column holds By area, Next checks by day, Recently opened, Keep this garden and the demo clock. Each section hides when it is empty. On phones it stacks below.
- **Tokens added.** `--text-caption` (13/18). The stage-glyph colours (`--tree-leaf-*`, `--tree-stage-bg`) moved to `:root` so glyphs draw outside the tree.

## Conversation rules (implemented for review, 2026-12-21)

These adjust older rules where they would harm a conversation. [Full spec](2026-12-learn-chat.md)

- **One title.** The concept is the h1. A problem in the thread is an h2 with no label above it.
- **One primary action** still holds, counting the live problem and the buttons above the input together.
- **Checks may open from the conversation** when the conversation is fully folded away first.
- **Headings that take focus from code draw no ring.** The ring is for things a person can operate.
- **Note names get number badges.** Choices such as "B" wear 1 to 4, because "A: B" contradicts itself. Everything else keeps A to D.
- **Staves crop to their notes** in the thread, so the problem and its choices fit one screen.

## Learn: fewer words, one place for help (decision, 2026-12-23)

*Decision.* The founder approved it as built ("okay merge this", 2026-12-23, PR 28), including the three choices marked below. The founder asked for better UX "with spaces, text, no of buttons or clicks". Targets, baseline counts and scenarios: `.reviews/ux-pass/` (`plan.json`, `baseline.md`, `acceptance.json`). Code: `components/coach/SupportSetting.tsx`, `Coach.tsx`, `Thread.tsx`, `components/home/FirstVisit.tsx`. Acceptance tests: `e2e/ux-budget.spec.ts` (counts at 390 and 1440 px) and the coach-line cap in `apps/api/tests/test_repeats.py`.

- **Help level is one menu in the input.** "Help with each problem: Worked example / Key idea / No help" sits inside the composer and opens three choices, each with the same name and a line on what it means (Show me one first, Start me off, On my own); it closes on a pick, a click outside or Escape, and shows it is saving while a change is on its way. No help panel stands beside the problem. A change says what it means in at most one notice of 12 words or fewer, which the next change replaces; help that arrives with the open problem gets one caption, and no line is said twice. *Why:* ChatGPT and Claude put the model and effort setting in a menu by the input ([OpenAI help](https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt), [Claude help](https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings)); a setting changed rarely belongs behind one click ([NN/g, progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)).
- **One hint button that steps up.** Beside a problem there are at most two actions: the next help step ("Give me a hint", then "Walk me through it", then "Show me the answer") and "Skip this one". *Why:* Khan Academy offers one escalating "Get a Hint" ([Khan Academy support](https://support.khanacademy.org/hc/en-us/community/posts/360054875972-HInt-Option-telling-answer)); fewer choices make the decision faster ([Hick's law](https://lawsofux.com/hicks-law/)).
- **The answer button stays in view.** With a problem open, after a hint, a help change or a wrong answer, its choices, its answer button and the input are all on screen and the page does not jump. On 1024 px and wider, the example and hints for the live problem show in the side column beside it. *Why:* Duolingo keeps Check and Continue in one fixed spot ([Duolingo blog](https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/)); a control that moves has to be found again.
- **Short coach lines.** Every authored coach line is at most 25 words and two sentences (a test fails otherwise); a reply the model writes is at most three short sentences (see "The coach is a chat" below); the greeting is one question; a reply after a problem is under 40 words. Earlier turns fold under "Show earlier", and receipt details stay closed until opened. *Why:* "Get rid of half the words on each page, then get rid of half of what's left" ([Krug, Don't Make Me Think, ch. 5](https://www.oreilly.com/library/view/dont-make-me/9780135958711/xhtml/ch08.xhtml)); chat answers should lead with the answer and drop filler ([NN/g, less chat, more answer](https://www.nngroup.com/articles/less-chat-more-answer/)).
- **Short answers two to a row on phones.** When every choice is 14 characters or fewer, the choices sit two to a row, so the problem, the hint and Check fit one phone screen.
- **The opening question is the empty screen, not a message.** Once a skill is chosen, the conversation starts with one line ("Mental addition is planted. First, two-digit addition.") and the opening question is not kept, as in ChatGPT and Claude. A worked example says its answer once.
- **New-learner Home has one primary.** "Your first session" is one line, and the first skill's Plant button is the primary action; the others are secondary.
- **First visit opens Learn.** A brand-new visitor to `/` (no learner, no query string, not yet in this tab) goes to `/learn`, whose empty state is one question and the first skills under the input. It is a push, so Back from the first problem returns to the garden with the new skill, not off the site. *Founder's choice:* this replaces journey J1's first screen (now `/learn`, see the journeys table).
- **Short talk sits just above the input.** While the conversation is shorter than the screen, it sits at the foot, right above the input, as in a messaging app, so no empty band (over 64 px) separates the newest turn from the input; the space goes under the title instead. *Founder's choice.*
- **After a wrong answer, Check stays in view but grey.** The wrong choice is ruled out and Check waits, recessed, until a new pick; there is no green button until then. *Founder's choice;* acceptance scenario A6 asked for exactly one primary here.
- **Recent fills at once.** A concept appears under Recent in the sidebar as soon as it is opened in this browser, not only after progress is saved.

## Learn: the coach is a chat (decision, 2026-12-23)

*Decision.* The founder's call ("why are we not designing this to be a generic chat interface? it has to be right?", 2026-12-23), after "hi" got "I didn't follow that" and "which model are you" got "I can't do that here" on the live coach. Code: `services/coach.py` (`talk_back`, `_elsewhere`), `services/coach_model.py` (`SYSTEM`), `components/coach/Composer.tsx`; tests `tests/test_coach.py`, live cases `evals/coach_cases.json`.

- **The model words the reply to anything that isn't an answer.** Greetings, thanks, questions about the coach, questions about the topic, requests it can't do and anything unclear get a reply in one voice: warm, plain, at most three short sentences, no lists or links. Authored lines stand in only when no model is set or its reply can't be shown. *Why:* people meet a chat box with chat habits, and a bot that answers small talk with a command list reads as broken ([Nielsen Norman Group, The User Experience of Chatbots](https://www.nngroup.com/articles/chatbots/)).
- **Code still decides what happens.** The model only picks from the closed list of intents; grading, progress, help level, switching skill and stopping are code, and a model's reading never ends a problem without the learner's tap. Talk is not help: a greeting or a question about the coach never opens a hint or marks a solve as helped. *Why:* answer access without effort lowered unaided performance by 17% ([Bastani et al., PNAS 2025](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)); this is the "Attempt before help; no answer on demand" rule in `docs/strategy/2026-12-deterministic-ground.md`, unchanged.
- **Never the answer, and no tell.** A model reply that mentions any of the open problem's choices, even by an everyday word such as "first", gets one rewrite (a false alarm costs one model call; a miss can show the answer, review F1); if the rewrite still names or picks one in words the app recognises ("Fourth note", "the fourth one", "number three"), the learner sees the same line whichever choice it named ("I can't talk about the choices while this one is open. Ask me again once it's done."), so the reply never tells the right choice from a wrong one (review B1). Watch item (review N5): a pick in words the app does not recognise ("the first fits") that the model repeats after the rewrite is still shown, as before; the live eval should cover a repeat. Checks have no model.
- **Talk is not help.** Greetings, small talk and off-topic answers never open a hint or mark a solve as helped; an answer to a question about the lesson or the problem counts as help, and the model reads an off-topic question as "aside", which never does (review M4, N1). Without a model, greetings, thanks, "ok", "no thanks" and "which model are you" get short authored replies, never the command list (review M5). The first AI line in view (not folded under "Show earlier") carries "Written by AI. It can be wrong."; later ones carry a small "AI" tag at caption size (review M3, N10).
- **Next steps are one row of small chips above the input.** The order is one rule: the group of the coach's first move leads, and a hairline parts the two groups, so Skip never reads as a skill. When the learner asks to go somewhere, the places to go (other topics in this skill, then other skills) lead, so the asked-for one is in view, and this problem's moves (help, Skip) follow; otherwise this problem's moves lead, and a place offered unasked (a shaky earlier topic) follows them. The help menu stays while a problem is open. A new set starts scrolled to its start, a row wider than the screen fades on the side with more, a mouse wheel scrolls it, and a chip reached by Tab scrolls into view. Asking for "a new skill" puts the skills first, "another topic" puts this skill's topics first; "Back to" a topic replaces its skill's own chip (review M1, M2, N3, N11, F7, m1, m3). The chip row's padding is wider than the focus ring, so the ring is never cut (review N9). Descriptions show on the first screen of a sitting only. *Why:* suggestion chips are the chat apps' convention for short next steps ([Material Design 3, Chips](https://m3.material.io/components/chips/overview)).
- **Off-topic questions get a short answer, then back to practice.** "What's the capital of France?" gets one sentence and a pointer back to the problem, as a person would; it is never refused with a fixed line.
- **Other topics are offered.** Asking for another topic or skill offers the topics in this skill that are ready or already tried, then the other skills.

*Replaces:* "A model only reads free text and words short explanations" and "open questions beyond the lessons get 'I don't have an answer to that'" (`docs/design/2026-12-learn-chat.md`). *Still holds:* commands act only as whole messages; the 25-word cap for authored lines.

## Feedback and states

| State | Approved convention | Proposed change |
| --- | --- | --- |
| Loading | `Loading` with `role="status"` and a pulsing dot | Skeletons only where layout shift is visible |
| Empty | Say why it is empty and when that changes; offer the next step ("Nothing to check yet… first check opens a day later") | — |
| Error | `Problem` with `role="alert"`; say what to do next | Use `danger` for errors the learner cannot fix (P4) |
| Success | Inline at the place of action. Growth is shown on the plant, in words and drawing | — |
| Hover | Darken or tint the surface; never the only signal | — |
| Focus | 3 px `deck` outline, 2 px offset, on every focusable element | Keep, even if P1 changes the header |
| Disabled | `opacity-45` | P9 |
| Planted (Today) | After planting, the card says "<Skill> is planted" and takes focus, and a polite announcement confirms it; if checks are due, focus goes to the new skill's heading in Your skills | — |
| Selected / pressed | `aria-pressed` or `aria-current` plus a visible change other than colour | — |

Feedback on an answer appears at the choices, not in a toast. Announcements use `role="status"` (polite) or `role="alert"` (needs action).

## Accessibility (approved, WCAG 2.2 AA)

- Contrast:
  - 4.5:1 for text.
  - 3:1 for large text, control borders and focus indicators.
- Text sizes as in the type scale.
- Targets 24 × 24 px minimum. The primary action on phones is at least 44 px tall.
- Every control has an accessible name. Every page has one h1 and no skipped heading levels.
- Full keyboard use, with visible focus and a logical tab order.
- Plants and stages always have a text equivalent. Colour is never the only signal.
- `prefers-reduced-motion` is respected (`useReducedMotion`).
- `scripts/ui-shot.mjs` checks most of these mechanically (see the [review checklist](review-checklist.md)).

## Stage vocabulary (approved, 2026-12-16)

**Approved.** One module, `apps/web/lib/plant/stage-words.ts`, names every growth stage. No screen writes its own stage word.

| Stage | Picture name | Meaning (key word) | What it proves |
| --- | --- | --- | --- |
| none | (open ring) | Not planted | The skill is not in the garden yet. |
| Seed | Seed | Planted | You chose to learn it. |
| Sprout, Seedling, Sapling | same | Practised | You tried it, solved it with help, or solved a similar one alone. No check yet. |
| Blossom | Blossom | Recalled | You recalled it alone on an unseen problem a day or more later. |
| Green fruit | Green fruit | Held a week | It held for a week. |
| Ripe fruit | Ripe fruit | Held a month | It held for a month. |

- **Compact places** (both tree keys, status lines, search results, tiles) use the meaning on its own: "Recalled, holding well". **Detail places** (the concept panel, plant card, "How plants grow", the check log) use both: "Blossom — recalled".
- **One key.** Today's hero and `/tree` draw the same entries in the same order: Not planted, Planted, Tried not solved yet, Practised, Recalled, Held a week, Held a month, Faded, then Check ready for the ring (Today) or blue dot (`/tree`). Both trees list every marker they draw.
- **Next step is a goal.** "To reach Blossom: recall it on your own at least a day after you last practised it." Never past tense.
- **Honest health.** Until a check has held, nothing says "holding well" and no recall figure is shown: the words are "Practised, no check held yet". Health words and the recall gauge appear from Blossom on. Today shows no memory percentages.
- **Check counts.** "N checks ready" and "Start N checks" everywhere; no arrow suffix.
- **Tried is not practised.** A concept with only missed attempts reads "Tried, not solved yet" and does not count towards "N of M practised"; the count starts at the first solve (seedling).
- **One glyph set (approved, 2026-12-16).** `components/tree/StageGlyph.tsx` draws every stage as flat 2D art from the plant tokens, with a different silhouette per stage: open ring (not planted), seed on soil, sprout (two round leaves), seedling (stem with leaf pairs), sapling (small tree), blossom (flower on a stem), green fruit (small round apple), ripe fruit (large apple with a shine). The tree map, both keys, search, panels, concept lists and the check log all use it, so a stage looks the same everywhere. No animation, no glow.
  - **Faded** (thirsty, wilting, withering, dormant) only dulls the colours, so the stage still reads. **Needs first** (`needsFirst`) greys the drawing and adds a small arrow badge; it points to the earlier concept and is never a padlock, and the concept can still be opened.
  - `StageIcon` is hidden from assistive tech next to its stage word; with `named` it takes its name from `glyphName()` in `stage-words.ts`.
- Words only: the rules that earn a stage stay in `lifecycle.ts`.

## Illustration and motion

**Approved.**
- Illustration shows state: stage, health and due.
- Plants are drawn in code, not from stock imagery or photos. Exception: `/tree` uses a painted art kit made for the app (see the [tree screen spec](tree-screen-spec.md)).
- During a task, the only illustration is the concept's own plant beside the problem.
- Motion explains a change (growth after an earned stage, a panel opening, a page arriving) and is skipped under reduced motion. Durations and easing are under "App shell and motion".
- No looping or ambient animation.

## Checks

These rules hold on every page and every file. They are tested, so a change that breaks one fails CI
(`.github/workflows/ci.yml`, on every push and pull request) instead of waiting for someone to notice.

On the source, for every file (`apps/web/lib/design-lint.test.ts`, run by `npm test`):

- **No dead code.** Every file is imported by a page, and every CSS class is used by a component.
- **Colours come from tokens.** Interface code and stylesheets use `var(--token)` or a token class; a literal colour
  only defines a token in `globals.css` or `world.css`. Drawing code (the planet and the plants) is the exception.
- **Text sizes come from the type scale**: `text-caption`, `text-ui`, `text-sm` and up. No `text-[13px]`.
- **Mono is only for keys and code**: `<kbd>`, `<code>` and code fields. Small labels above a title use `.eyebrow`.
- **One disabled look**: every button ends in `DISABLED` from `lib/ui.ts` (sunk fill, rule edge, ink-3 text). Nothing fades.
- **Inline styles carry geometry only**, never type.

In a real browser, on every page found in `app/` at 390, 768 and 1440px (`apps/web/e2e/design-audit.spec.ts` and
`e2e/layout.spec.ts`, run by `npm run test:e2e`):

- the page loads with no script error; one `h1`, and headings never skip a level;
- the header and page share one edge, nothing scrolls sideways, card content sits at least 16px in, no text is cut off;
- text meets WCAG AA contrast (4.5:1, or 3:1 for large text) against what is behind it;
- no two pieces of text overlap;
- every control has a name and is at least 24 x 24px (WCAG 2.2), unless it is a link inside a sentence; images have alt text;
- text uses Fraunces or IBM Plex Sans, with mono only for keys and code;
- every disabled button looks the same, and buttons side by side are the same height.

A new page needs nothing extra: the audit finds it. A page with a `[param]` needs one sample value in `e2e/routes.ts`.

## Approved references

- **The running app.** Capture it with `scripts/review-stack.sh` and `scripts/ui-shot.mjs --seed=growing`.
- **Visual baselines.** None approved since 2026-12-18 (`apps/web/e2e/visual.spec.ts` lists no screens). Add screens back once the founder approves their look.
- **Founder calibration.** [`design/calibration/examples.json`](../../design/calibration/examples.json): real screens with his pass or fail and reason, read by the visual reviewer before scoring.
- **Recall-cycle flow.** [`design/samples/recall-cycle.html`](../../design/samples/recall-cycle.html) for the order of steps, not for visual style.
- **Historical, not references.**
  - [`design/samples/field.html`](../../design/samples/field.html)
  - [`design/samples/orchard.html`](../../design/samples/orchard.html)
  - [`valley-in-app.png`](valley-in-app.png)
  - `apps/web/public/orchard-*`

  They record the retired farm and orchard. Keep them for history; do not match them.

## Decisions

| Date | Decision | Status | Rationale |
| --- | --- | --- | --- |
| 2026-12-22 | Learn UX pass: help level as one menu in the input, one stepping hint button, the answer button kept in view, coach lines capped at 25 words, earlier turns folded, and first visit opening `/learn`. See [Learn: fewer words, one place for help](#learn-fewer-words-one-place-for-help-decision-2026-12-23) | Approved (founder: "okay merge this", 2026-12-23); changes J1 | Founder: "they are clean but not best ux with spaces, text, no of buttons or clicks". |
| 2026-12-26 | Quick tour (`/how`): three presses on a sample plant, run in the browser on the app's recall model, reading and changing nothing of the learner's. Optional. A sidebar entry, and one closable note for a visitor with no work yet; the note sits in the page's flow (beside the icon on the folded rail), is not a dialog, and never returns once closed or once the tour is seen. | Implemented for review | Founder: "show a simple highlighter or simple pop-up" and "design and implement that tour". |
| 2026-12-23 | The coach is a chat: the model words the reply to anything that isn't an answer, code still decides what happens and never shows the answer, next steps are one row of chips, other topics are offered. See [Learn: the coach is a chat](#learn-the-coach-is-a-chat-decision-2026-12-23) | Founder's decision, pending his yes on the PR | Founder: "why are we not designing this to be a generic chat interface? it has to be right?" |
| 2026-12-22 | App shell like ChatGPT, Claude and Gemini: a sidebar on every page (places, Recent, Skills, the learner), a drawer on phones, the Learn input centred on an empty conversation and docked and raised once it starts, and short transitions between pages and states. See [App shell and motion](#app-shell-and-motion-decision-founders-request-2026-12-22) | Implemented for review | Founder: "lets have layout like chatgpt, claude, gemini" and "no transitions whatsoever between screens". |
| 2026-12-22 | Spec brought in line with the shipped app: At a glance, Home and references describe the island planet and Daybreak; Today, the 3D tree, saffron and the old visual baselines are marked superseded | Approved (founder asked for the fix) | The summary still called the retired Today page approved, and agents are told approved rules bind, so they were being held to a design the founder dropped. |
| 2026-12-22 | Skill maps built: a progress gauge by default on the skill page, two small maps on "Compare maps" that mark only the gap, a layered skill map (blocks, then concepts) with links between blocks always drawn, and guided building of the learner's links with match, wrong and missing feedback. See [Agreed product decisions](#agreed-product-decisions-2026-12-22) | Implemented for review | Founder asked to implement the agreed decisions. The shared-control watch item is not built. |
| 2026-12-24 | Skill maps merged (PR 23) and live, with the look still below the design bar; the founder kept the idea and said the UX doesn't convey it yet. See [the watch item](#watch-items-not-rules) | Shipped, look to rethink | Founder: "keep it, push, merge and update database". |
| 2026-12-22 | Recall nudges built: Recall, Pause a week or Remove on each concept ready for recall (home and skill page), a warning before removing a concept with fewer than two held checks, and a recall aimed at the learner's last named slip. See [Agreed product decisions](#agreed-product-decisions-2026-12-22) | Implemented for review | Founder asked to implement the agreed decisions. |
| 2026-12-22 | Learner map and recall nudges: nudge never force (Recall, Pause, Remove), a gauge by default with the two maps on tap, a layered AI map of 3 to 5 top blocks, guided map building, and recall aimed at the misconception. See [Agreed product decisions](#agreed-product-decisions-2026-12-22) | Approved (founder), not built | Founder review of the [two-map research](https://claude.ai/artifact/5ucdU1xj99yAdM8KX6Yq7Q). |
| 2026-12-21 | Learn: one conversation with the live problem held by the input, a visible and overridable help setting, folded checks and a stem that marks finished problems. The UI loop now lets a combined design-and-build request proceed without a separate approval stop | Implemented for review | Founder asked for research, design and build of the core chat, and to refactor rules that block good design. [Directions compared](2026-12-learn-chat.md#directions-compared) |
| 2026-12-18 | Island planet home: one island per area on a turning globe, plants at their earned stage on each island, globe flights between islands, minimal words, an example garden before the first planting; `/` is "Your garden" and `/tree` redirects to it (One home, PR #17) | Approved (founder: "Merge and go live", PR #16) | The painted tree read as patchwork and lifeless (calibration example CAL-1) and could not hold 10 to 15 areas. The Today page and its 3D tree are superseded. |
| 2026-12-18 | Layout standard: one 80rem page container and gutter for the header and every page, one card with one padding, and source and browser tests that fail when a page breaks them | Implemented for review | Founder review: tabs changed width, the header resized between pages, and card padding was missing in places; asked for a written standard and tests for these basics. |
| 2026-12-18 | Daybreak: retire the night look. Warm paper pages (#f6f2ea), white cards with a hairline and soft shadow, leaf green for the one primary action, Fraunces display type, a header with no band, and the planet window without frames or stars so the blue globe is the one rich thing on the page | Implemented for review | Founder review: the dark header and home dominated the UI and the colours; asked for a cleaner, calmer, more creative look. |
| 2026-12-16 | Tree look matched to the founder's target image (`design/samples/tree-look/`): on Today and `/tree`, a smooth warm-brown tapered tree with few opaque, muted leaves drawn behind the wood; stage plants as gradient art (`components/tree/PlantArt.tsx`) sized about 70 px at 1280; a white name plus one stage-coloured line ("Blossom · Recalled") beside each plant, going name-only or hidden rather than drifting; area names that yield to labels; a thin warm-to-cyan lit path from the trunk to the selected plant; a teal halo and ring on the selected plant; glass card, controls bar and (on `/tree`) a mini-map. On phones `/tree` opens a non-modal peek sheet that expands with More. This supersedes the bark fissures in the 2026-12-15 realistic-wood rule and the "no glow" note on the glyph set: a static glow on the path and halo is allowed, with no animation loops or particles | Approved (founder) | The founder judged the first build far from the target and asked to fix the look itself, then set leaf density: "keep only few leaves ... opaque, just stay in background giving full tree feeling". Our stage words, "Needs X first" (no padlocks) and "Faded" (not Wilted) stay; no %, Mastered or streaks. |
| 2026-12-16 | One stage vocabulary from `lib/plant/stage-words.ts` (picture name plus meaning), one key for both trees, next steps worded as goals, no recall claim before a check holds | Approved (founder task) | The same stage had different names on Today, `/tree`, `/skills`, `/garden` and in the check log, and practice alone read as proof of recall. |
| 2026-12-16 | `/tree` takes in the approved redesign items: an info card left of the tree from 1024 px (the modal sheet on phones) with stage and meaning, "Needs first", "Opens next", the next step and one action; one controls bar (Zoom out, Zoom in, Reset view, Flat view) over the tree's bottom-right from 640 px and under it on phones, 44 px targets; soft "Needs <X> first" on the card and sign for an unpractised concept, never a lock; "Most faded" on the Today card only for a concept that had held a check and is now due | Approved (founder, redesign brief) | The founder approved the outside redesign's inspector, controls and soft prerequisites, adapted to our rules. Rotate is not built: `/tree` is a flat map with no turning view. Prerequisites come from planted skills only, so an unplanted concept shows none. |
| 2026-12-16 | One 2D stage glyph set (`components/tree/StageGlyph.tsx`): a distinct flat silhouette per stage, a gentle faded colour treatment and a muted "needs first" arrow badge (never a padlock), used by the tree map, both keys, search, panels, concept lists and the check log. A concept with only missed attempts reads "Tried, not solved yet" and is not counted as practised | Approved (founder, redesign brief) | The founder approved distinct stage drawings and soft prerequisites from the outside redesign. Review found `/tree` drew Not planted as a leaf outline while Today drew an open ring, and Today counted "1 of 4 practised" beside "Practised, not solved yet". Follow-up: the Today hero tree draws its markers as these same glyphs (HTML on the marker buttons, not canvas art), and both keys come from one list, `KEY_ENTRIES` in `stage-words.ts`: Not planted, Planted, Tried not solved yet (sprout), Practised (seedling and sapling), Recalled, Held a week, Held a month, Faded (dulled sapling), then Check ready as a ring around any marker (a state, not a stage). Marker names sit clear of the selection ring; on phones a tap on a marker scrolls the info card into view. Leaf, flower and fruit colours in Customize no longer change markers (sizes still do). |
| 2026-12-16 | Today hero takes in the approved redesign items: the branch panel is an info card (concept name, stage word and meaning, "Needs first", "Opens next", one outlined secondary action; the mission keeps the only saffron action); the selected and check-ready concepts show name and stage beside their marker; branch labels and marker labels steer clear of every marker and of each other; Rotate, Reset view, Customize and Flat view (`/tree?view=list`) sit in one controls bar (bottom-right over the tree, a strip under it on phones, 44 px targets). Copy: "faded" only for concepts that had held a check, otherwise "N checks are ready"; the action card is "Today's checks"; concept names stay unbroken in the hero line | Approved (founder, redesign brief) | Review findings: "faded" was claimed for concepts that never held a check, "3 checks ready" was both the h1 and a card h2, "clef notes" orphaned, and a branch label covered a check-ready marker. Prerequisites come from `lib/tree/concept-links.ts`; they never lock a concept. |
| 2026-12-16 | Today has one header and one mission: remove the hero's own header, nav, task badge, avatar, evidence dialog and footer; make the state-aware mission the h1 and the only saffron action; align the hero to the page container. Follow-up the same day: relearn a missed check first, one tree (the lower tree card replaced by "By area"), a check-ready ring on hero markers, branch labels clear of the stage controls | Implemented for review | Founder direction keeps the 3D tree and daily mission. The 2026-12-16 audit found that Today read as two products with two navs and two primary actions, and that the hero's text, targets and keyboard order were below the approved rules. |
| 2026-12-15 | Draw a planted concept as a small leaf bud, not a seed; replace the hero legend panel and footer hints with a one-row key; make the trees upright with realistic bark, roots, blossoms and fruit | Approved | Founder requested it: a bud reads as the leaf to come, and the tree should explain itself without instructions. The lifecycle keeps its "seed" stage name in data and other screens. |
| 2026-12-15 | Show one earned marker per planted concept in both Today trees | Approved | Every marker represents learner progress. Only branch structure may be decorative. |
| 2026-12-14 | Start Today with the illustrated tree and mission | Implemented for review | Match the supplied mockup while keeping the existing progress and practice tools accessible below. |
| 2026-12-14 | Skill tree replaces the farm valley as home | Superseded (tree kept at `/tree`) | [Skill tree home](2026-12-skill-tree-home.md) |
| 2026-12-14 | Approved/Proposed/Defect labels; maintenance vs redesign rules | Approved | Lets small fixes stay consistent while a redesign can still question the system |
| 2026-12-14 | P1–P9 above | Proposed | From the 2026-12-14 environment audit and screen measurements; awaiting the founder |
| 2026-12-14 | Home is the pilot screen for the new design workflow | Approved | It is seen on every visit and decides whether a learner starts a due check (J3, J4) |
| 2026-12-14 | Home pilot direction: a mix of B (today first) and C (skill beds as "Your skills"); the tree moves to `/tree`, one link away | Approved | Founder chose the mix after the [pilot directions](../../design/samples/pilot-home/README.md). Supersedes the skill tree as home; the tree itself stays |
| Latest home direction | Put the interactive 3D progress tree on Today beside the next action | Approved | Founder requested the natural 3D tree with configurable leaves, blossoms and fruit. The catalog and List view stay at `/tree`. |
