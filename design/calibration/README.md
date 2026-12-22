# Design calibration

## At a glance

- **What this is.** Real LearningTo screens with the founder's pass or fail and his reason, in [`examples.json`](examples.json). The visual reviewer reads them before scoring a screen, so its judgement leans toward the founder's taste instead of a generic one.
- **Why.** Anthropic found that a separate design evaluator only became useful once it was calibrated with scored examples and its calls were compared with a person's ([Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)). Hamel Husain recommends binary labels with a written reason, and tracking agreement between the model judge and the person ([Your AI Product Needs Evals](https://hamel.dev/blog/posts/evals/)).
- **How it stays honest.** [`agreement.md`](agreement.md) logs the reviewer's verdict next to the founder's on each reviewed screen. The weekly agent setup review reads it. When agreement drops, change the reviewer's instructions or add an example.

## Adding an example

1. When the founder gives a verdict on a screen that had a visual review, add a row to `agreement.md`.
2. If the reviewer got it wrong, or the screen teaches something new, add it to `examples.json`: an image under this folder (WebP, under 100 KB), the verdict, his exact words, and one lesson in plain words.
3. Keep both kinds: passes show what good looks like here, fails show what to avoid. Keep the set small enough to read before every review (about 10).
