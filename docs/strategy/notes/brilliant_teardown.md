# Brilliant.org teardown: framing, content model, AI adaptation, moat (as of Dec 2026)

## At a glance

- **Content.** Brilliant's authored progressions and interactive primitives give its exercises stable structure.
- **AI.** Generation and tutoring build on typed representations, evaluation, and review.
- **Business and evidence.** The note distinguishes company-reported reach and adoption from publicly available efficacy evidence.
- **LearningTo implication.** Reuse the verification and representation patterns. Treat polished sequencing as a separate design investment.

Research date: 2026-12-07. Every fact carries a date where one was available. **[OLD]** marks facts from before 2024; treat them as possibly outdated. **[CO]** marks company claims, and **[IND]** marks independent or third-party evidence. I did not fetch logged-in lesson pages: lessons sit behind an account. Screen-level lesson anatomy therefore comes from Brilliant's own posts, design-partner case studies and one third-party teardown, not from direct observation.

**Headline finding:** Between 2025 and 2026 Brilliant changed its framing. It now leads with an AI tutor, not with "interactive courses". The homepage headline is "Your personal tutor for math and coding", built around **Koji**, an animated AI tutor that launched on 29 May 2026. Koji is embedded in the existing hand-built interactive lessons. Brilliant also uses LLMs to *build* lesson content (puzzles and variants), but under human learning designers and automated evals. Brilliant is therefore not choosing between a fixed curriculum and AI. It is layering AI on top of a fixed curriculum.

---

## 1. How Brilliant frames its website and lessons

### Takeaway
The site now sells "a visual, interactive tutor, not a cheating machine" for math and coding, from grade 5 to college. Lessons are short, single-focus, problem-first interactive steps with immediate feedback. Lessons sit on colour-coded learning paths and are wrapped in streaks, XP leagues, celebrations and a character companion. The visual language is playful but restrained.

### Cited Findings
**Landing page, fetched Dec 2026 [CO]**
- Headline: "Your personal tutor for math and coding". Sub-line: "Start from scratch, work through homework, and prepare for tests with Koji – your visual, interactive tutor." Other sections: "Meet Koji, your personal tutor", "The best tutor you'll ever have is already here", "From grade 5 to college and beyond". — [brilliant.org](https://brilliant.org/)
- Feature headings: "A visual, interactive tutor, not a cheating machine"; "Start at the right level, with a plan that adapts"; "Get help on demand"; "Track your progress and know what to practice next"; "Learn real-world applications"; "Build the CS skills that actually matter … in the age of AI". — [brilliant.org](https://brilliant.org/)
- Trust signals: "100,000+ five-star app reviews"; "Trusted by more than 5,000 schools"; "Fully accredited by ACS WASC"; "kidSAFE COPPA certified"; "Built by learning experts from MIT and Harvard". The homepage made no "6x more effective" claim when fetched. — [brilliant.org](https://brilliant.org/)
- Catalogue categories:
  - Math: Foundations, Algebra, Calculus, Probability and Statistics, Mind-Bending Math.
  - Coding: Python, Computer Science, Technology, AI. The AI category includes topics such as "Writing specs for AI" and "Verifying AI code".
  - — [brilliant.org](https://brilliant.org/)
- Positioning in llms.txt (Dec 2026): Brilliant "combines interactive, visual learning with Koji, a digital tutor that gives learners step-by-step guidance". It also says "Learners build understanding by solving hands-on problems". The curriculum "begins with advanced arithmetic … and extends through calculus, advanced math, programming, data, AI, and science". It covers "grade 4 foundations through college-level material", and learning paths "organize related topics into structured sequences". Audiences: "students, adults, parents, homeschool families, and educators". There is a free, account-free K-5 practice library and a grant-funded "Brilliant for Educators" program. — [brilliant.org/llms.txt](https://brilliant.org/llms.txt)
- The audience has shifted toward kids, parents and schools. Koji coverage and the CEO interviews centre on children, e.g. "AI tutor that teaches kids how to think". — [The News PK, 2026](https://www.thenews.com.pk/latest/1404161-koji-worlds-first-ai-tutor-that-teaches-kids-how-to-think-not-memorize); [Creator Economy / Peter Yang interview, 2026](https://creatoreconomy.so/p/how-ai-can-help-kids-think-for-themselves-sue-khim)

**Lesson anatomy**
- [CO, Jan 2025] Brilliant describes its learning as games, not text. Learners learn from failing and retrying "not from being told what went wrong", using a Super Mario analogy. The goal is to "feel the math". Each topic has a "core game" designed over weeks, followed by "levels with a tuned difficulty curve". The named game types are circuits, gridworld, mobiles (balance) and order logic. — [Brilliant blog, "Hand-crafted, machine-made", 30 Jan 2025](https://blog.brilliant.org/hand-crafted-machine-made/)
- [CO, May 2026] "Each lesson and user interaction is built from code blocks." Koji can see wrong guesses and pauses. Koji speaks first on each lesson page: it does not read instructions aloud, but points out "what changed from the previous problem and what to notice". — [Brilliant blog, "A world-class tutor in every home", 29 May 2026](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- [CO, Feb 2025] Interaction mechanics show up in the eval post: puzzles use a "drag-and-snap" interaction and an "integer-spaced placement system", and every reachable puzzle state must be consistent. — [Brilliant blog, evals post, 27 Feb 2025](https://blog.brilliant.org/when-almost-right-is-catastrophically-wrong-evals-for-ai-learning-games/)
- [IND, third-party, unverified, 2026] An independent GitHub teardown describes:
  - A lesson as a single-focus "Step player" with instant feedback.
  - Two tries per step: a targeted hint first, then the answer is shown.
  - A vertical node-path course map, grouped into Units that each end in a review.
  - This is reported in search-result summaries only; I did not open it directly. — [GitHub issue "Brilliant.org lesson and layout teardown"](https://github.com/zhipengzhu1-dotcom/10-18-2026-Organic-Chemistry/issues/8)
- [IND, scale] An introductory pre-algebra course has "50+ core concepts" with "20+ problems per concept", for 1,000+ problems per course. — [Brilliant blog, 30 Jan 2025](https://blog.brilliant.org/hand-crafted-machine-made/). This is a company figure, but it is a structural statistic, not a marketing claim.

**Gamification and motivation layer**
- Leagues: 30 players per league, ranked by XP, weekly reset on Mondays at 03:00 UTC. The ten tiers are named after elements: Hydrogen, Lithium, Carbon, Neon, Titanium, Xenon, Barium, Neodymium, Tungsten, Einsteinium. — [Wikipedia, accessed Dec 2026](https://en.wikipedia.org/wiki/Brilliant_(website))
- Streaks and colour-coded learning paths are built in Rive.
  - Early 2023 [OLD]: Brilliant redesigned its game mechanics and moved off a Lottie/After Effects/native mix.
  - The streak animation is tied to the incrementing day count.
  - The streak was the first feature to ship on iOS, Android and web at once from one Rive file.
  - Path nodes and connecting lines are Rive assets, with a colour per topic.
  - A "User Motivation team" focuses on daily habits.
  - — [Rive blog, 2 May 2024](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations)
- ustwo case study (undated; it appears to predate Koji):
  - Goal: "boost user engagement and retention" past week one.
  - Components: a "Level Gameboard" for lesson progress, "whimsical in-lesson flourishes that celebrate success", encouragement moments when learners struggle, and a "learning companion" that guides users to the next lesson.
  - Assets: lesson and challenge tiles and progress trackers showing points.
  - Documents: game-design and narrative documents defining progression and unlocks.
  - Existing features retained: leaderboards, streaks, and "Blorb-character" courses.
  - Process: up to six concepts were prototyped with gaming and non-gaming audiences.
  - No outcome metrics are reported.
  - — [ustwo](https://ustwo.com/work/brilliant/)
- Koji character, 2026:
  - Early text-only tutors "felt dry and clunky, like customer support". An animated character made testers more willing to ask basic questions and explain their reasoning aloud.
  - Koji has states for waving, nodding and different reactions to easy versus hard wins, and has no mouth.
  - Brand persona: "patient, knowledgeable, and a bit goofy"; "mistakes are stepping stones".
  - — [Rive blog, Jun 2026](https://rive.app/blog/brilliant-builds-its-math-and-coding-tutor-character-with-rive)
  - The team nearly dropped the mascot as unserious, but user interviews showed students wanted "a character they could talk to rather than a generic sparkle button". The team explored more than 500 icons. — [Brilliant blog, 29 May 2026](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- A 2023-era course refresh [OLD] produced 18 new Logic lessons in one month. The brief was to align lessons with "the new standard of quality after Brilliant's brand refresh". — [Ji Sub Jeong portfolio case study](https://jisubjeong.com/brilliant-logic)

### Inferences
- The unit of design is a single screen with one manipulable object and one decision. Feedback is immediate. Narrative and celebration frame the step but do not replace it. Koji adds a voice-and-pointer layer on top of that same unit; it does not replace it with chat.
- Gamification follows the Duolingo playbook (streaks, element-named XP leagues, path map, companion character). It is a retention layer bolted onto the pedagogy, not the pedagogy itself.
- The repositioning ("tutor", "homework help", "test prep", "grade 5 to college", "5,000 schools") moves Brilliant from adult self-improvement toward the K-12 and parent wallet, where a tutor framing beats a course framing.

### Gaps
- I could not observe the logged-in lesson UI directly, so there is no first-hand screen-by-screen capture. Mobbin and similar screenshot libraries were not reached within the research budget.
- There is no primary documentation of hint and retry rules; only the third-party claim of "two tries, hint then answer" exists.

---

## 2. How Brilliant builds content

### Takeaway
Content is hand-designed by "learning designers" and course authors who own the objectives, progression and "aha moments". Engineers build a game engine and "code-block" interaction primitives. Since about 2023–2025, LLM pipelines generate puzzles and practice variants inside those engines, gated by automated evals and human review. The company says this cut asset work from hours to minutes, and level work from weeks to hours.

### Cited Findings
- Roles [CO, Jan 2025]: course authors and learning designers are "firmly in the driver's seat". They own the learning objective, progression and "aha moment". Engineers build tools and engine integrations. Brilliant was hiring both at the time. — [Brilliant blog, 30 Jan 2025](https://blog.brilliant.org/hand-crafted-machine-made/)
- Process [CO, Jan 2025]: each topic gets a core game designed over weeks, then level building with a tuned difficulty curve. An asset-generation pipeline takes a designer's description of the desired problem and produces "an interactive puzzle and solution in seconds", which is editable, playtestable and publishable. A practice-variant tool creates variants of a finished level with the same objective. — [same](https://blog.brilliant.org/hand-crafted-machine-made/)
- AI history [CO]:
  - GPT-2 and GPT-3 experiments began in 2019 and "didn't quite work".
  - GPT-3.5 was the first model that could drive the engine, but produced "janky, unusable assets".
  - For gear-train puzzles, the success rate rose from 0% to 93% within 48 hours by making engine representations LLM-friendly. "The breakthrough didn't come from upgrading to r1 or o3."
  - Asset configuration went from "hours per lesson" to minutes.
  - AI "can't meet the bar for level design".
  - — [same](https://blog.brilliant.org/hand-crafted-machine-made/)
- Evals [CO, Feb 2025]:
  - Generated puzzles are scored on mathematical correctness, unique solvability, visual clarity (no overlap), state consistency, impossible or breakable states, and physical plausibility.
  - Puzzles that fail never reach humans; designers refine the best candidates.
  - Foundational mobile puzzles reach 80–90% pass across all dimensions.
  - Multi-layer balance problems remain hard for frontier models.
  - Workflow went from "weeks of handcrafting and testing to hours".
  - A type system eliminates many runtime errors.
  - "For learning games, 'almost right' is completely wrong."
  - — [Brilliant blog, 27 Feb 2025](https://blog.brilliant.org/when-almost-right-is-catastrophically-wrong-evals-for-ai-learning-games/)
- 2026 interview chapters list: "Why humans design lessons while AI builds them"; "'Primitives,' the building blocks behind Brilliant's AI"; "Testing AI lessons with simulated students"; "Measuring learning rather than lesson completion". The body is paywalled, so only the chapter titles are confirmed. — [Creator Economy, 2026](https://creatoreconomy.so/p/how-ai-can-help-kids-think-for-themselves-sue-khim)
- Named staff, 2024–2026:
  - Blake Farrow, Chief Content Officer. — [ElevenLabs, 29 May 2026](https://elevenlabs.io/blog/brilliant-launches-personal-tutor-powered-by-elevenlabs)
  - Zack Davenport: Lead Product Designer in 2024, Design Director in 2026. Juliana Chen: Senior Product Illustrator in 2024. — [Rive 2024](https://rive.app/blog/how-brilliant-org-motivates-learners-with-rive-animations); [Rive 2026](https://rive.app/blog/brilliant-builds-its-math-and-coding-tutor-character-with-rive)
  - Lea Marolt Sonnenschein: author of the Koji launch post. — [Brilliant blog](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- Tooling: Rive for interactive animation, using state machines and data binding. In 2026 the team used Claude to wire live-tuning sliders to the Koji Rive file, and the Rive Agent to generate engineer handoff docs. — [Rive blog, 2026](https://rive.app/blog/brilliant-builds-its-math-and-coding-tutor-character-with-rive)
- Headcount, from third-party aggregators that conflict and are unverified: PitchBook lists 58 employees; another profile lists about 140. — [PitchBook](https://pitchbook.com/profiles/company/51664-60); [Tracxn](https://tracxn.com/d/companies/brilliant/__huXrWo4A2xkyphXTkLhRVEqJbbdhl8hh1H4ZnrqMKMY)
- Older production evidence [OLD, about 2023]: one visual designer's case study reports 18 Logic lessons refreshed in about one month. — [Ji Sub Jeong](https://jisubjeong.com/brilliant-logic)
- Curriculum is "designed by PhDs and former teachers". This is a secondary profile, undated. — [Yes Press](https://yespress.io/brilliant-org)

### Inferences
- The real asset is a typed library of interaction primitives and game engines (gears, mobiles, circuits, grids, equation manipulatives) that both humans and LLMs can author against. The LLM-friendly representation, not the model, unlocked generation. This is the most transferable lesson for an AI-native product: generate into a constrained, simulatable, checkable representation, not into free HTML or text.
- Correctness is enforced by simulation-based evals (solvability, reachable states) that free-form generated content cannot easily have. This is the "deterministic ground".
- Course production still takes weeks per core game, plus designer-led progression. Throughput is limited by human design, not by implementation.

### Gaps
- There is no public figure for content team size, for the split between designers, animators and engineers, or for the end-to-end time per course in 2025–2026.
- The internal authoring tool's name and UI are not public.
- The "simulated students" testing method is described only as a chapter title.

---

## 3. Pedagogy claims and efficacy evidence

### Takeaway
Brilliant's stated principles are: learn by doing, problem-first, visual intuition, never give the answer, and "it should feel hard". Its efficacy evidence is thin and mostly borrowed. The "6x more effective" line cites a third-party article about interactive learning in MOOCs, not a Brilliant study. I found no independent RCT or outcome study of Brilliant.

### Cited Findings
- [CO, 2026] Sue Khim's top product principle, as relayed by an Edtech Insiders host: "Never tell the learner the answer." — [Edtech Insiders podcast, 2026](https://edtechinsiders.buzzsprout.com/1877869/episodes/19457440-building-an-ai-tutor-that-gets-students-to-think-with-sue-khim-of-brilliant)
- [CO, 2026] Khim: "Cheating and explanations are closer than you'd think" and "It should feel hard to learn something new". She contrasts measuring learning with measuring lesson completion. — [Creator Economy, 2026](https://creatoreconomy.so/p/how-ai-can-help-kids-think-for-themselves-sue-khim)
- [CO, May 2026] Koji "asks instead of tells, builds confidence instead of dependency, and never, ever just hands you the answer". Help fades as competence grows ("handholds"). The evidence offered is anecdotal: student testimonials and interviews, with no outcome data. — [Brilliant blog, 29 May 2026](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- [CO, Dec 2026] llms.txt links a resource on "Active problem solving, visual models, feedback, tutoring, retrieval, spacing, and interleaving", but includes no outcome data. It also cites "interactive learning has been shown to be 6x more effective", linking to an EducationWorld article about a MOOC study. — [brilliant.org/llms.txt](https://brilliant.org/llms.txt). I could not verify the underlying study or what "6x" measures; the search summary notes it is not a Brilliant study.
- [IND] I found no independent efficacy study of Brilliant in the time available. The independent signal comes from reviews:
  - Reddit users, cited via a roundup, call it "rote" and "shallow".
  - Trustpilot reviewers say lessons are "too easy" and the content was "so-so" for kids.
  - Others praise it as "fun and intuitive".
  - Billing and auto-renew complaints dominate the negative reviews.
  - — [Brighterly roundup, 2025–26](https://brighterly.com/blog/is-brilliant-org-worth-it); [Trustpilot](https://www.trustpilot.com/review/brilliant.org?page=7)

### Inferences
- The pedagogy is coherent with learning-science basics: active retrieval, immediate feedback, worked problems before explanation, and productive struggle. But Brilliant has not published proof that its product produces learning gains. A new entrant faces no large evidence moat here.
- The "shallow / too easy" critique reflects a design trade-off: very short steps and high success rates help retention but can cap depth for advanced learners.

### Gaps
- No published Brilliant learning-outcome study was found. If one exists (e.g. an internal pre/post on Koji), it is not public.

---

## 4. Business: pricing, users, funding, pivots

### Takeaway
Brilliant is a freemium subscription business with about 10 million users (2025). Third-party funding estimates run from about $70M to $93M, with the last known round in 2022. The founding model was a community problem wiki; it was shut down in July 2021 in favour of guided interactive courses. Today's model is a Premium subscription with family plans, school grants and Koji as the upsell.

### Cited Findings
- Founded 2012 by Sue Khim (CEO), who was on the Forbes 30 Under 30 list in 2013. Early backers [OLD, 2013]: Social+Capital, 500 Startups, Kapor Capital, Learn Capital, Hyde Park Angels. Users: 100k in 2013 [OLD], about 10M in 2025. A 2019 valuation of $50M appears unsourced on Wikipedia [OLD]. Brilliant acquired Hellosaurus, an interactive kids' video platform, in December 2022 [OLD]. — [Wikipedia](https://en.wikipedia.org/wiki/Brilliant_(website))
- Funding (aggregators, conflicting):
  - PitchBook: $92.6M raised. — [PitchBook](https://pitchbook.com/profiles/company/51664-60)
  - Search-result summaries of other aggregators: $69.7M across 4 rounds, the latest a $50M Series C in May 2022; another says about $73M across Seed through Series C. — [Tracxn](https://tracxn.com/d/companies/brilliant/__huXrWo4A2xkyphXTkLhRVEqJbbdhl8hh1H4ZnrqMKMY); [Clarity](https://www.clarity.com/browse-companies/brilliant.org-stock)
  - LeadIQ: $25M (outlier). — [LeadIQ](https://leadiq.com/c/brilliantorg/5a1d913754000059007679da)
  - Treat all funding figures as unverified [OLD for the 2022 round].
- Revenue: no reliable figure. Aggregator estimates range from about $14M to an implausible $250–500M. — [LeadIQ](https://leadiq.com/c/brilliantorg/5a1d913754000059007679da)
- Pricing, Dec 2026 (US, holiday page; varies by country):
  - Individual: $20/month, or $16/month billed annually.
  - Family: $40/month, or $32/month billed annually, with 6 seats.
  - Premium includes "Unlimited learning and tutoring", "Take a pic of your homework for help 24/7", "Prep for tests with custom study plans", "Personalized practice and adaptive learning", "Tutoring by Koji" and no ads.
  - — [brilliant.org/premium](https://brilliant.org/premium/)
  - This conflicts with Wikipedia, which states $45/month as of October 2026. The difference may reflect region or promotion; unresolved. — [Wikipedia](https://en.wikipedia.org/wiki/Brilliant_(website))
- Koji access: free users get a limited preview, Premium gets full access, and "availability and usage limits depend on the learner's plan and topic". — [llms.txt](https://brilliant.org/llms.txt); [SkillScouter, 2026](https://skillscouter.com/brilliant-review-math-science-coding/)
- The community-to-courses pivot [OLD, but foundational]:
  - The community section was removed on 2 July 2021.
  - Course usage was "more than 15x the usage of community features", and community contributors had fallen by more than 80%.
  - Users had consistently found the community "confusing or intimidating".
  - Since 2014, more than 100,000 problems had been published by more than 10,000 people in 130 countries.
  - — [Brilliant community FAQ](https://brilliant.org/community-faq)
  - Earlier, Khim described "gradually let[ting] the community create the content – the problems, solutions, and wiki pages". — [learningstuff.org interview, about 2018](https://learningstuff.org/interview-with-sue-khim-f88ebf0e6739?gi=ae0d9597bad2)
- Layoffs: no reports found. — [search, Dec 2026; no results]

### Inferences
- Brilliant tried open, community-generated content, and it lost to curated, designed courses on usage. This is a direct historical data point for "open-ended learning" products: breadth from user-generated content did not beat a consistent, guided experience.
- The 2026 bundle (homework photo help, test-prep plans, family seats, schools) moves Brilliant toward the tutoring and K-12 market, which carries higher willingness to pay and competes with Photomath-, Khanmigo- and ChatGPT-style help.

### Gaps
- There are no verified revenue, subscriber, churn or conversion numbers.
- The date of the 2022 Series C is unverified, and no 2023–2026 rounds were found.
- The exact years of the "2019–2023 redesign" are not documented beyond: community removed 2021, game mechanics and brand refresh in early 2023, and the visual algebra and CS course rebuilds in 2024–25.

---

## 5. The AI era: what Brilliant has shipped and said (2024–2026)

### Takeaway
Brilliant stayed out of the 2023–24 chatbot-tutor wave. In 2025 it used AI internally to generate games, then launched Koji on 29 May 2026. Koji is a voice-plus-pointer "graphical tutor" that sees the learner's interaction state inside the fixed lessons, draws on screen, and withholds answers. Personalization is now marketed ("a plan that adapts", "personalized practice"), but the topic catalogue is still fixed: math and coding.

### Cited Findings
- [CO, Jan 2025] "Instead of using AI to explain concepts to students, we're using it to help us build better learning games, faster." Internal tests showed text-based AI tutoring was "not the right direction", with hallucinations among the concerns. — [Brilliant blog, 30 Jan 2025](https://blog.brilliant.org/hand-crafted-machine-made/)
- Koji launch [CO, 29 May 2026]:
  - Billed as the "world's first graphical tutor", built into lessons.
  - Sees wrong guesses and pauses; highlights regions, annotates graphs and poses intermediate interactive questions; speaks first on each page.
  - Help fades as the learner improves.
  - Speaks almost any language; deeper multilingual support is "coming soon".
  - Planned: tutoring on specific school assignments and guidance across a learning journey.
  - Available in "most" math and coding courses.
  - — [Brilliant blog](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- Voice stack [IND partner post, May 2026]:
  - ElevenLabs text-to-speech and ElevenAgents, chosen after months of testing providers.
  - Multiple custom voices based on staff.
  - CCO Blake Farrow: "Gemini handled math notation beautifully, but occasionally hallucinated its lines" and "Koji confidently saying 'nine' when he should have said 'five' is catastrophic in a tutoring context." It is unclear which LLM runs in production.
  - — [ElevenLabs blog](https://elevenlabs.io/blog/brilliant-launches-personal-tutor-powered-by-elevenlabs)
- Reception: launch posts on X went viral ("Brilliant just launched a real-time AI tutor … adapting to their mistakes"); Khim said it "went super viral". These are social and secondary, not usage data. — [X/Kawsar](https://x.com/Kawsar_Ai/status/2060388016934527027); [SkillScouter](https://skillscouter.com/brilliant-review-math-science-coding/)
- Homepage, Dec 2026: "AI has changed coding forever." New AI-literacy course topics ("Writing specs for AI", "Verifying AI code"). An "AI at Brilliant" page exists (not fetched). — [brilliant.org](https://brilliant.org/)
- Premium now includes photo-of-homework help and custom test-prep study plans. — [brilliant.org/premium](https://brilliant.org/premium/)
- Interview chapter: "Her approach to competing with the large AI labs" (content paywalled). — [Creator Economy, 2026](https://creatoreconomy.so/p/how-ai-can-help-kids-think-for-themselves-sue-khim)

### Inferences
- **Evidence of advantage:**
  1. Koji is grounded in structured lesson state (code-block interactions), so it can point at and manipulate real objects. A generic chatbot cannot do this. It is a strong "deterministic ground" pattern.
  2. A correct-by-construction curriculum plus eval-gated generation lowers hallucination risk, which leadership explicitly calls "catastrophic".
  3. A trusted brand with schools, accreditation and kidSAFE status supports the K-12 move.
- **Evidence of inertia:**
  1. Content depends on designer-led core games that take weeks each. AI speeds up levels and variants, not new topics.
  2. The catalogue is still math, coding and some science. Koji covers only "most" courses, and homework help is the first step outside the fixed curriculum.
  3. Text and chat were rejected for years, and multilingual in-lesson support is still "coming soon".
  4. There is no public efficacy proof to defend premium pricing against free general-purpose AI.
- Homework photo help and "tutoring on specific school assignments" are the first moves toward open-ended input. This is exactly the territory where an AI-native product competes. Brilliant will be weaker there because its strength (pre-built manipulatives) does not exist for arbitrary problems.

### Gaps
- There is no public data on Koji usage, conversion lift, learning gains, or per-session LLM cost.
- I did not fetch the "AI at Brilliant" page, the Edtech Insiders transcript, or the "primitives" and "simulated students" details.
- No independent hands-on review of Koji's quality or failure modes was found.

---

## 6. Moat, and what an AI-native product can replicate

### Takeaway
Brilliant's moat is not its pedagogy, which is public, or its AI, which is commodity models from ElevenLabs and the major labs. It rests on four things: (a) a typed library of simulatable interaction primitives and game engines; (b) about a decade of designer-authored progressions with tuned difficulty and "aha" sequencing; (c) correctness infrastructure, meaning evals and human review; (d) brand, trust and distribution (10M users, 5,000 schools, accreditation, 100k+ reviews, YouTube sponsorships). (a) and (c) are replicable by a focused AI-native team in a narrow domain. (b) and (d) are slow to replicate. Brilliant's fixed catalogue and weeks-per-game process leave long-tail, open-ended topics uncovered.

### Cited Findings
- Primitives and representations, not models, drove generation quality: gear-train puzzles went from 0% to 93% "didn't come from upgrading to r1 or o3". — [Brilliant blog, Jan 2025](https://blog.brilliant.org/hand-crafted-machine-made/)
- Eval dimensions (solvability, reachable states, visual overlap, physics) are explicit and replicable. — [Brilliant blog, Feb 2025](https://blog.brilliant.org/when-almost-right-is-catastrophically-wrong-evals-for-ai-learning-games/)
- Koji is built "on years of infrastructure for interactive learning, plus Brilliant's learning data". — [Brilliant blog, May 2026](https://blog.brilliant.org/a-world-class-tutor-in-every-home/)
- Distribution and trust signals: 5,000+ schools, ACS WASC accreditation, kidSAFE, 100k+ five-star reviews. — [brilliant.org](https://brilliant.org/). The Veritasium sponsor channel is one example of creator distribution. — [brilliant.org/s/sponsors/veritasium](https://brilliant.org/s/sponsors/veritasium)
- Historical lesson: open community-generated content (100k problems) lost to curated courses at more than 15x usage. — [community FAQ](https://brilliant.org/community-faq)

### Inferences (for LearningTo)
- **Replicable by an AI-native product:**
  - Short problem-first steps with immediate feedback.
  - Streaks, leagues and a companion character.
  - A tutor that withholds answers and is grounded in UI state.
  - LLM generation into a typed, checkable representation with automated evals (solvability, consistency, rendering).
  - Voice tutoring via off-the-shelf TTS.
- **Hard to replicate quickly:**
  - Hand-tuned difficulty curves and "aha" sequences across about 1,000 problems per course.
  - Polished bespoke simulations (physics, circuits).
  - Brand and school trust.
  - Large learning-data sets for diagnosing stuck points.
- **Brilliant's structural weakness, the opening:**
  - Topic breadth is fixed, with expansion measured in courses per year.
  - There is no user-chosen goal or subject outside STEM and coding.
  - Its tutor only works where hand-built manipulatives exist.
  - An open-ended product can win the long tail if it keeps Brilliant's discipline: generate into constrained primitives, verify deterministically, and never just hand over the answer.
- **The 2021 lesson cuts the other way:** unconstrained breadth (the community wiki) felt "confusing or intimidating" and lost. Open-endedness needs Brilliant-grade structure per step, or it repeats that failure.

### Gaps
- There is no quantitative evidence (retention, learning gains, unit economics) to say which moat component actually drives Brilliant's revenue.
