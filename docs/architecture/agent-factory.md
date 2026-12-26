# Agent factory

2026-12-25. Status: paused on 2026-12-26. Independent of LearningTo's own agents.

## At a glance

- **Paused.** The first role needed no agent: the plain strong model got 23 of 24 practice reviews right ([result and limits](../../factory/README.md)). Try the plain model on a few jobs before anything else here.
- **Goal.** One repeatable line that builds an agent for any role, proves what it can do, and re-proves it when a new model or method appears.
- **The exam comes before the agent.** Without one, "better" has no meaning and an agent maker stops at something that looks finished.
- **AI can write and mark the exam, under conditions.** The exam itself must be tested first, by an agent that did not write it. Untested exams failed badly here.
- **No human marks every case.** The founder sets goals, taste, spending and anything that cannot be undone.
- **Start with one product and three roles,** not a whole company. Add a role when its absence blocks work.
- **Evidence is thin.** Two fields, one small worker model, one judge model.

## What our tests showed

The judge was a strong model. It saw work by a small model and did not know which pieces the official checkers had passed.

| Question | Result |
| --- | --- |
| Can a strong model judge professional work? | Mostly. Second round: 73 of 78 right, 2 of 49 bad pieces accepted, 3 of 29 good ones rejected. |
| Can a cheap model judge? | Not alone. 60 of 78 right, 12 of 29 good pieces rejected. |
| Can it write a checking program and trust it untested? | No. Two e-book programs got 22 and 21 of 40, about a coin flip. |
| Can a human-designed answer key be trusted? | Not without a check. Ours ignored the electronic addresses in invoices. The judge noticed. |
| What did that hole hide? | A researched guide we had scored at 97% was really at about 1%. |
| Is the judge ever confidently wrong? | Yes. It accepted two invoices with the same fault, 93% and 94% sure. |

Read these with care:

- The first round scored 68 of 80, with no bad work accepted. Most of its wrong rejections came from a mistake in the instructions we gave the judge.
- The second-round figures use the corrected answer key. By the original key the judge got 62 of 78 and missed the bar set beforehand (90% right, in both fields).
- Both fields have long, public, written rules. An earlier UX test, which has no such rules, showed no gain from a guide.

## The line

| Step | Who | What comes out | Gate |
| --- | --- | --- | --- |
| 1. Order | Founder and lead | The job, who uses the result, what failure costs, what the agent may touch | One observable result is named |
| 2. Exam | Examiner | Practice jobs, sealed jobs and an answer key | Every requirement in the order has a check |
| 3. Exam audit | Auditor, a different agent | Planted faults caught, disputes settled | Below |
| 4. Baseline | Runner | The plain model's score and cost | If it already passes, stop: no agent needed |
| 5. Build | Builder, who never sees sealed jobs | The smallest guide, tool or program that fixes the failures | Beats the baseline on practice jobs |
| 6. Practice | Builder | A revised guide after each round of failures | Practice failures stop falling |
| 7. Sealed exam | Runner | One score, against a rule written beforehand | Pass, or back to step 5 with new sealed jobs |
| 8. Register | Registry | Version, model, score, cost, known limits | Only registered agents join product work |
| 9. Use | Lead | Every real failure becomes a new exam job | Re-run on a new model, tool or method; delete guides that stop helping |

## How AI makes a trustworthy golden set

A golden set is a collection of jobs with trusted answers. "The model says so" is not enough. Each answer carries a grade.

| Grade | Basis | Use |
| --- | --- | --- |
| A | Something outside the AI confirms it: a program runs, an official checker accepts, a real result came in | Can pass or fail an agent |
| B | A published rule, quoted, and two separate judges agree on its meaning | Can pass or fail an agent; sample it for errors |
| C | AI opinion only | Can compare versions; never proves expertise |

The audit in step 3 does four things:

1. Plants known faults, at least one for each requirement, and counts how many the exam catches.
2. Feeds in known good work and counts false alarms.
3. Has a judge look for faults with no sight of the exam's verdict. Every disagreement is settled from the source rule or a real run, not by a vote.
4. Uses a second model family for the judge where possible. Copies of one model share blind spots.

Exam writer, builder and judge are separate agents. The builder never sees sealed jobs.

## Limits ledger

An agent that is stuck reports it instead of working around it. Each entry names the job, the cost and what would remove the limit.

| Kind | Example | Remedy |
| --- | --- | --- |
| Access | The site blocks agents, or there is no account or key | Connector, test account, permission |
| Knowledge | The rule is new or private | Sources |
| Ability | The model fails after practice | Stronger model, a program, or wait and re-test |
| Judgement | No grade A or B answer exists | Founder, a small real trial, or advise only |

The ledger decides what to build next, and shows which limits a new model has removed.

## The virtual company

The functions of a software company are a sound map. Its job titles are not a sound design: people split work because one person has limited time and skill, and splitting connected work between agents loses information. One lead does connected work and loads the guide it needs. Separate agents are for independent work and for checking.

| Function | Best available judge | Order |
| --- | --- | --- |
| Engineering and testing | The program runs (A) | First |
| Security review | Known holes, planted or real (A) | First |
| Data analysis | Data with a known answer (A) | First |
| Architecture | Load, failure and cost tests (A for part), written trade-offs (C) | Second |
| UI and UX | Accessibility checks (A), task success by users (A), taste (C) | Second |
| Market tracking | Dated facts with sources (B) | Second |
| Marketing and sales | Real response to small trials (A, but slow) | Last |

**Access.** Prefer an official interface, then a connector, then clicking through a browser. Start each connection read-only, then drafts, then actions with a limit. Spending, publishing, deleting and customer data need the founder's yes.

## What improves by itself, and what does not

Better models raise the ability of every station. They do not supply accounts, private knowledge, goals or proof. The exams, registry, permissions and ledger are therefore the lasting parts. Guides are temporary.

## First build

Take one role, a security reviewer, through all nine steps. It has grade A answers, matters to any product, and needs no marks from the founder. The factory passes if the audit catches at least 90% of planted exam faults, and the finished agent beats the plain model on sealed jobs by a margin set beforehand. If a plain strong model already passes, record that and move to the next role.
