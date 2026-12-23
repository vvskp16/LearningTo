# Learn: the adaptive conversation

**Implemented for review** · 21 December 2026

## At a glance

- **What it is.** `/learn` is the core screen. Problems, help, talk and checks happen in one conversation.
- **The problem holds still.** One live problem always sits just above the input. Talk stacks up above it, and finished problems fold to one line.
- **Help adapts in view.** A three-step setting shows how much help comes next and why. The learner can change it with one tap.
- **Checks stay honest.** During a check the conversation folds away and nothing offers help.
- **The stem.** One line runs down the conversation and gains a mark for each finished problem. It is the screen's one decorative idea, and its meaning is also written in words.
- **Awaiting the founder.** The direction was chosen by the lead because the request covered design and build together. It stays "for review" until approved.

## Who it is for

| Learner | Opens Learn to | Must be able to |
| --- | --- | --- |
| New | Start something | Pick a skill, see one worked out, solve one |
| Growing | Carry on | Get unstuck in their own words and see why the next step was chosen |
| Back after a gap | Find out what lasted | Take a check with nothing on screen giving it away, or leave it |

## Directions compared

| Direction | Gains | Costs |
| --- | --- | --- |
| A. Thread with problems inline | Familiar, keeps history | The problem scrolls away as soon as you talk about it |
| B. Workbench with a side chat | Problem never moves | Two places to look; chat becomes an accessory; poor on phones |
| C. One stage, history hidden | Strongest focus | Loses the explanation you just read |
| **Chosen: A with C's stage** | Problem stays by the input, talk is one glance up, checks get the full stage | Finished problems need folding, and scrolling needs care |

These were compared in writing and in the running build, not as three finished mockups.

## How help adapts

| Level | What comes with the problem |
| --- | --- |
| Show me one first | A worked example, then a similar problem |
| Start me off | The key idea, then the problem |
| On my own | The problem |

- A concept never tried starts with an example. One solved alone last time starts alone. Anything else starts with the key idea.
- After an example, one clean solve moves to alone. From a started problem, two in a row do. Two misses in a row add a level.
- Asking for help never lowers or raises the level.
- The learner's choice is confirmed in the conversation and never read as skill. It never takes the open problem away.
- An example is always solved the same way as the problem under it: same question, same clef, same need to carry.

These are pilot defaults. [Evidence and limits](../science/2026-12-adaptive-chat.md)

## The parts

| Part | Rule |
| --- | --- |
| Coach | Plain text on the page. No bubble, name or avatar |
| Learner | Right-aligned tinted bubble |
| Help and examples | Help tint, the same meaning as elsewhere |
| Live problem | White card with an h2; the page title stays the h1 |
| Finished problem | One line: the answer, how it was solved, and "See how". Misses open by default |
| Next steps | One row of small chips above the input; places to go sit apart from Skip. At most one is the primary green |
| Input | Takes an answer, a question or a request. Always at the foot |
| AI wording | Labelled where it appears. Grading never comes from a model |

**Marks on the stem.** Two leaves: solved alone. One outlined leaf: solved with help or on a later try. Amber ring: not there yet. Flower: recalled in a check.

## Reading what people type

- **A goal starts something.** "I'd like to read sheet music" starts that skill. A near match is offered. Anything else is told plainly that it can't be taught yet.
- **Commands are whole messages.** "Next", "stop" and "test me" act only when nothing else is said, so a question that contains "start" or "later" never costs the open problem.
- **The answer is shown only when asked for by name.** "I'm confused" stops one step short of it.
- **"Why isn't it F?"** gets the reason written for that wrong choice.
- **A question about a neighbouring concept** is answered from that concept's lesson.
- **A question the lesson can't answer is told so**, instead of spending the next step of help.
- **"Is it F?"** is graded only after a yes.

## Behaviour

- **Help setting.** Beside the problem on wide screens, and by the input on narrow ones, so it never scrolls out of reach.
- **Picking an answer** brings its button out from under the input.
- **Short windows.** With a phone keyboard open or at high zoom, the input stops being fixed.
- **Scrolling.** After a reply, its first new line goes to the top of the screen, or the page rests on the problem if everything fits.
- **Focus.** Typing keeps the input. Otherwise focus moves to the new problem, reply or feedback.
- **The coach is a chat.** With a model, it words the reply to anything that isn't an answer: greetings, questions about the coach or the topic, requests it can't do. Code still decides what happens ([decision, 2026-12-23](design-system.md#learn-the-coach-is-a-chat-decision-2026-12-23)). Without a model, requests, typed answers and authored help all work.
- **Reload.** The conversation resumes for six hours, then a new sitting starts.
- **Lost connection.** The message stays in the input with "Try again" beside it. A retry never records twice.
- **Leaving a check.** Allowed. Practising afterwards moves the check to a later day.

## Limits

- Without a model, open questions beyond the lessons get "I don't have an answer to that", and a greeting gets a short authored one.
- Staves have no spoken description of their notes, so they can't be answered with a screen reader. This was already true of practice and checks.
- Reloading keeps the problem but not an answer that was picked and not sent.
- Checks are still multiple choice, and practice choices stay visible while typing.
- Two skills have verified problems. Other goals get an honest "not yet".
- `/practice/[conceptId]` and `/check` still work; practice links from the garden now open Learn.

[Design system](design-system.md) · [Coaching requirements](../strategy/adaptive-coaching-prd.md)
