# LearningTo Adaptive Coaching PRD

**Pilot scope, partly built** · 12 December 2026, updated 21 December 2026

## At a glance

- **Practice.** Offer one relevant, attainable task. Use the learner's recent attempts and preferences to calibrate the next hint or worked step.
- **Challenge.** Fade help after independent success. Offer a low-stakes stretch when the prerequisite is visible and the learner wants it.
- **Learner control.** Let learners choose pace, pause, or decline. Keep competence separate from confidence and willingness.
- **Evidence and preferences.** Preserve unaided delayed-check rules. Save optional preferences across sessions with permission and edit or delete controls.
- **Built.** [Learn](../design/2026-12-learn-chat.md) suggests one task, fades help with independent success and lets the learner override it. Stretch, saved preferences across sittings and the pilot comparison are not built.
- **Pilot.** Compare rules-based coaching with a fixed help sequence on delayed recall, burden, and task fit. Test stretch separately.

## Product goal

Help the learner do the next useful piece of work at a level they can engage with. Give them enough support to begin, enough independent practice to grow, and the option to approach a harder task they care about. Keep their effort connected to a capability they want to use later. [Product Vision and Strategy](product-vision-and-strategy.md) · [Research dossier](../science/2026-12-learner-centered-coaching.md)

> When practice feels too easy or too difficult, help me find an attainable next step. Let me tell you what matters and how much I want to take on today.

The pilot targets adults in the first chosen use case. It uses the existing attempt, help, and delayed-check loop. Coaching changes the next practice recommendation and the support available. Learners retain control over help, pace, and stretch invitations.

## Features and priorities

| Feature | Learner experience | Rule |
| --- | --- | --- |
| **A goal and a manageable session** · pilot | Pick a concrete outcome and, if useful, give an example of when you want to use it or how much time you have. Start with one next task. | Make these optional. Use interests for examples within the same learning objective. Explain how the task connects to the goal. |
| **Help that responds to an attempt** · pilot | Try the task. Ask for the smallest useful hint, a worked step, or a worked example. If you are still stuck, choose a simpler piece or a different explanation. | Use the first response and help history to suggest a next move. Restore independence with a fresh task after help. For a novice who lacks a starting point, offer a model example before practice. |
| **Simple challenge controls** · pilot | Choose “Make it smaller”, “Keep this level”, or “Try something harder”. Pause or skip freely. A short reason explains a recommendation when useful. | Keep controls available without asking for a rating on every item. Slow answers and skipped items are ambiguous. A challenge setting changes practice demand. The evidence check retains its own scoring rules. |
| **Optional stretch** · pilot experiment | After an independent success, see an occasional offer for one more meaningful step, such as explaining a choice in a familiar context. Choose “Try it”, “With help”, or “Skip”. | Offer only when there is an observed prerequisite and a relevant learner goal. Keep it low-stakes and allow a stop mid-task. A decline suppresses that invitation for the session or the stated boundary, keeps progress intact, and leaves assessment and affect records untouched. |
| **Progress feedback and a fresh check** · pilot | See what you demonstrated and one possible next move. Return later to show what held without help. | Give specific feedback on the work. A lesson result, a confidence report, and a valid delayed unaided check contribute different evidence. Apply the existing fresh-task and elapsed-exposure requirements before awarding a milestone. |
| **Editable preferences** · before retaining across sessions | See and change the pace, example preferences, and challenge boundaries the app uses. Reset recommendations or disable invitations. | Save durable preferences only with explicit permission. Use session-only settings for current effort or mood. Limit stored notes to information needed to serve the learner. Provide controls to edit or delete optional preferences and retain the option to use the core loop without them. |
| **Learned personalization** · after pilot evidence | Guidance becomes more useful with repeat use. The app can explain when it offers more or less support. | Add a model only if it improves held-out decisions and outcomes compared with the rules-based approach. Use the roadmap's later personalization gate. |

## The next recommendation

Respond to the learner's explicit request and boundaries first. Use the last few comparable attempts and help used to suggest a small change.

| Signal | Response |
| --- | --- |
| Too much right now, no clear starting point, or an identified prerequisite gap | Reduce task scope or prerequisites. Offer a worked step, another explanation, a pause, or an accessible alternative. |
| Partial progress | Give a specific cue when helpful, then return the next inference to the learner. |
| Success only with substantial help | Acknowledge the step learned and serve a fresh practice sibling with less help. |
| Repeated first-pass success and the learner wants more | Fade the scaffold or offer a harder, relevant task. Change one dimension, such as explanation, context, or number of steps. |
| Correct work and low confidence | Point to concrete evidence of the skill. Offer a small optional stretch only if it serves the learner’s stated goal. |
| High confidence and a wrong rule | Explain the key distinction with evidence, then offer an unseen example. |
| Pause, skip, slow response, or no rating | Honor the action. Use a neutral offer for help if useful. Leave competence and emotional state unchanged until there is relevant evidence. |

A learner who can compute unit prices but hesitates to explain a comparison can try choosing a better offer privately and giving one sentence of reasoning. They can try it with a hint or skip. The content tests the actual skill they chose. No disclosure about the reason for their hesitation is required.

## Data and trust

- **Skill evidence.** Store the concept, comparable item or variant, first response outcome, help used, exposure time and actual gap for a scheduled check, and grading uncertainty when relevant.
- **Preference evidence.** Keep self-reported effort, confidence, goals, and stretch choices distinct from scores. Collect only the signals used in a decision. Optional session input can expire after the session. Keep a saved preference inspectable and editable.
- **Recommendation evidence.** Record the action offered, a coarse reason code such as prerequisite or learner-selected pace, and the learner’s choice. Check whether suggestions increase burden or keep some learners at an easy level indefinitely. Keep sensitive narrative out of routine analytics, exports, and prompts.
- **Privacy and assessment.** Use learner-stated boundaries and collect only the preference needed to honor them. Treat reports of effort or comfort as optional session inputs. A pause leaves the check open. A committed “I don’t know yet” records a recall miss. When coaching reveals a clue during recall, treat further activity as practice or schedule a fresh assessment.

## Pilot and acceptance criteria

Start with manual walkthroughs in the first use case. Define the task, the rubric, and what a learner must demonstrate for a fresh check. Use the existing workbench and generic controls. Keep scheduled assessments outside coaching prompts so their format and evidence requirements remain comparable. [Product Roadmap](product-roadmap.md) · [Research validation plan](../science/2026-12-learner-centered-coaching.md#how-to-validate)

- A learner can complete practice, ask for more or less help, or leave without being asked to disclose personal concerns.
- A coach can demonstrate how the recommendation changes after an assisted success, a fresh independent success, a low-confidence correct response, or repeated mistakes. A skip alone produces no label or score.
- A learner can decline or stop an optional stretch and see their existing progress and next practice option. Turning invitations off suppresses future offers.
- The evidence log distinguishes assistance from unused support and from unaided delayed recall. A same-session assisted solve cannot earn a recall milestone.
- Learners can tell why a recommendation appeared and override it. Optional lasting preferences can be inspected and removed.
- The pilot reports delayed success, actual practice burden, perceived task fit, and return rates. Test recommendations against a fixed help sequence with the same options. A claim of comparable recall with lower burden requires a prespecified acceptable recall margin and a confidence interval that clears it. Evaluate the stretch invitation separately.

[Reusable coaching skill for chats](../../.agents/skills/learner-centered-coaching/SKILL.md)
