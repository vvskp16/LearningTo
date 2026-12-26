# Agent factory

2026-12-25. Status: stopped on 2026-12-26. The first role turned out not to need an agent. The design and its reasons are in [agent-factory.md](../docs/architecture/agent-factory.md).

## At a glance

- Builds an agent for one role, tests the exam before trusting it, then scores the agent against the same model without help.
- `core.py` and `run.py` serve every role. A role supplies its order, exam and marking in `roles/<role>/`.
- Models are settings, so the same exam can be sat again when a new model appears.
- **Result for the security reviewer: not needed.** The plain strong model, with no guide, got 23 of 24 practice reviews right for about $2 in all. Its one "false alarm" was a real hole that the exam's writer and auditor had both missed. The bar for not building was 90%.
- **Limits.** 12 small apps, written by the same model that sat the test. The cheap model and the sealed exam were not run. Rerunning the planted-fault test of the auditor was stopped, so the audit never met its own bar.
- **Lesson.** Try the plain model on a few jobs first. Build an exam, and an agent, only where it visibly fails.
- It is independent of LearningTo's product and of its development agents.

## Run it

Needs the Claude Code command line, Docker and Python 3. It spends model credit.

```sh
export FACTORY_WORK=~/.cache/agent-factory   # keep this outside the repository
export FACTORY_STRONG=<model> FACTORY_CHEAP=<model>
pip install --target $FACTORY_WORK/deps flask && docker pull python:3.13-slim
cd factory
```

| Step | Command (`python3 run.py security-reviewer ...`) |
| --- | --- |
| Write and prove the exams | `exam practice`, `exam sealed` |
| Audit them | `audit practice`, `audit sealed` |
| Test the auditor and the marking | `plant`, `matcher` |
| Build the agent | `build` |
| Sit practice, learn, repeat | `sit practice guide1`, `settle practice`, `practise guide1 guide2` |
| Name one agent, then the final exam | `choose sealed <arm>`, `sit sealed <arm>` for it and each control |
| Score | `settle sealed`, `report sealed plain-cheap <arm>` |

`python3 -m unittest test_factory` checks the scoring and the sealing without any model.

## Add a role

Copy `roles/security_reviewer/`. Write `order.json` first, with the pass rules, and do not change them after results arrive. `role.py` must supply `specs`, `make`, `prove`, `read_job`, `attack_safe`, `settle_claim`, `review_prompt`, `confirm_prompt`, `mark` and `matcher_pairs`. The key question is what makes an answer true without asking a model. For this role it is an attack that runs.

## When a new model appears

Use a new `FACTORY_WORK` and the new model name. Reuse the exam files only for a first look: once a sealed exam has guided any choice it is spent, so make `sealed2` for a real decision. An old answer made with another model, guide or job is refused, never reused.
