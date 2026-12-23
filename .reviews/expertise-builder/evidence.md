# Expertise Builder verification notes

## At a glance

- The feature is a repo-native development agent, shared skill, candidate UX pilot and record checker, not a new agent service or live evaluation.
- The lead and two read-only specialists investigated scope and evidence; a distinct reviewer challenged the initial architecture.
- The local verification environment mirrors selected files from the inspected main revision. No full clone was available; model and production app execution are out of scope.

## UX specialist (ux-scope)

The product-designer specialist reviewed the project guidance and recommended a map spanning research and synthesis, UX/IA, accessibility, craft, ethics and evaluation, plus learning integrity. Proposed unseen cases include assisted practice misreported as proof, lapsed learner recovery, real interaction failures missed in pretty screenshots, and unsupported retention claims. Use blind matched review, severity and false positives, preserve approved product policy, require real evidence of behavior. Incorporated in the UX pilot and competency map.

## Evidence specialist (evidence-scope)

The learning-researcher reviewed science grounding. Recommended source provenance and context/limitations separated from efficacy; explicit gaps, pinned/licensed material, matched baseline vs candidate on fresh withheld tasks, predeclared criteria, retained failure artifacts, independent reviewer of exact revision, human evaluation where needed and separate founder approval. SkillsBench and SkillLearnBench are motivation, not evidence for this builder. Incorporated in the workflow and check.

## Early architectural review

The independent reviewer recommended proceeding with a native role and skill rather than a separate runtime at this stage. Conditions: machine checker establishes only record consistency, not accuracy of independent evidence; prevent candidate promotion on fake/absent paired holdout results, unsupported critical competencies and self-review. Never execute third-party skill content. The role runs on request; no autonomous service.

## Lead verification

- `node scripts/agent-workflow.mjs plan .reviews/expertise-builder` passed before specialist assignments.
- `node scripts/agent-workflow.mjs build .reviews/expertise-builder` passed after separate early review.
- `node scripts/expertise-check.mjs docs/expertise/ux-pilot.json` passed as **candidate**, not validated.
- `node --test scripts/expertise-check.test.mjs` passed the synthetic integrity cases including malformed evidence, fabricated status without run, self-review, unpinned sources, duplicate/missing pairs, reused artifact references, critical regression, zero lift and wrong revision.
- `git diff --check` passed in a local selected-file mirror. Role/skill links and the project index were checked against the inspected main snapshot, including existing source paths.
- Actual model comparison, human review of UX decisions and full application/CI runs have not been performed. They are not required to check this repo-native candidate-builder implementation and remain necessary before making UX competence claims.

## Independent review

Revision expertise-builder-v1: Needs changes. B1, B2 and B4 passed. B3 failed on two concrete counterexamples (a noncritical case below its predeclared floor and a zero-implemented-competency package); see review.json. The reviewer also suggested WebFetch for read-only source access.

Revision expertise-builder-v1.1: Ready. B1–B4 passed. The reviewer parsed Codex TOML, verified role and index wiring, read workflow and candidate ledger, and ran the candidate checker, 12 unit tests and the exact invalid examples. Both major findings are fixed: the h2 counterexample reports both case score floors failed, and the zero-coverage counterexample reports that validation needs at least one implemented competency. The revision checks now reject untested implemented competencies and a mismatched candidate setup. WebFetch was added. Git diff check clean.

No live host invocation, real professional comparisons or real learner/usability evaluation verified. This is a reviewed agent definition and structural checker, not an independently validated UX expert.
