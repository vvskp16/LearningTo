# UX conventions: ChatGPT, Claude, Duolingo, Khan Academy

Read-only, 22 Dec 2026. [n] = source list. "(seen)" = my own logged-out phone screenshot (360×800) today.

## Moment × product

| Moment | ChatGPT | Claude | Duolingo | Khan Academy |
|---|---|---|---|---|
| 1. First visit | (seen) 4-word heading, one input ("Ask ChatGPT") with +, mic, voice, one chip ("What can you do?"); Log in and menu at top. Primary action: type [1]. "Send it right away. ChatGPT has already selected a model" [2] | Empty state not verified (sign-in). Sidebar: New chat, Pinned, Sections, Recents, Projects, library, Explore [4] | Onboarding: language, goals, reminder opt-in, then "Where would you like to start?" with **2** options [5]. Course page: "just one action" [6] | (seen) Logged out, a donation banner and cookie dialog cover the problem [10]; not representative |
| 2. Practising one problem | n/a | n/a | "Check" then "Continue" in the same right-hand spot; progress bar on top; "only one action to do on that page" [6]. Answers: 3 choices or 7 tiles [5] | Problem, answer box, **Skip**, **Check**, "Do 4 problems" counter, related video, "Report a problem" [10]: 2 buttons + 2 links. Phone placement not verified |
| 3. Help mid-problem | n/a (user types) | n/a | No in-exercise hint button found; help comes after answering [7] | **One "Get a Hint" button that escalates**: first step, later steps, "eventually the final answer"; a hint marks the item incorrect. Teachers call it "Show me (the answer)" [11]. Khanmigo "Tutor me" opens "alongside their exercises", no answers given [12] |
| 4. After answering | n/a | n/a | Green "Correct!" / red "Incorrect" pop-up with **one** optional "Explain My Answer" button; explanation ≈2 sentences (+2 examples when wrong) [7]. Continue replaces Check [6] | Feedback "whether or not an answer is correct and why" [14]; confetti when correct [11]. Next actions not verified |
| 5. Returning / review | n/a | Recents shows the last day; older behind "Show more", "Show all" [4] | **No separate review decision**: practice on "content that it's time to review and specific mistakes" is built into the path [5][8]; floating arrow jumps back [8]; old units via unit label [9] | 2027 practice redesign: "simpler, more accessible" [13]. Review offer not found |
| 6. Chat chrome | "Select the model name in the message box": menu + reasoning slider [2]. Past chats behind menu icon [1] | "The model menu next to the send button controls three settings" (model, effort, thinking); thinking is "an expandable… section" [3] | n/a | Khanmigo beside the exercise [12] |

## Principles and the targets they imply

Quotes come from the sources. The numbers in each target are my own proposals, not figures from the sources.

1. **Hick's law** [15]. "Minimize choices… highlight recommended options." **Target:** garden home: 1 primary "Continue <skill>" + ≤3 other choices. Practice: ≤2 actions besides answers (Check, Help), like Khan [10] and Duolingo [6].
2. **Progressive disclosure, NN/g** [16]. "Show users only a few of the most important options"; "beyond 2 disclosure levels typically have low usability." **Target:** settings in one menu by the input [2][3], ≤2 levels. Help = one button: hint 1 → hint 2 → worked example, last step labelled "Show solution" [11].
3. **Krug's third law** [17]. "Get rid of half the words… then get rid of half of what's left." **Target:** feedback banner ≤12 words, explanation behind a tap [7]; hint step ≤2 sentences.
4. **Thumb reach, Hoober** [18], and **Fitts** ("time to acquire a target is a function of the distance to and size of the target", [15]). Hoober: 49% one-handed, 36% cradled, 15% two-handed; don't assume one grip. **Target:** Check/Continue full-width, pinned bottom, visible without scrolling at 360×800.
5. **NN/g on AI chatbots** [19][20]. "A longer answer was not a better answer"; "paragraphs to no more than 2–3 sentences"; first answer "only what the user asked for"; keep scroll "at the top of the new message." **Target:** coach turn ≤3 sentences before the problem, detail behind chips, no auto-scroll past a message's start.

## Could not verify

- Claude's and signed-in ChatGPT's empty states (sign-in needed).
- Duolingo: Enter-to-continue, other buttons beside Continue, in-exercise hints, return-to-review nudges.
- Khan: phone placement of Check, hint length, post-answer actions, review offers, 2027 design. [11] is a ~7-year-old staff reply.
- ChatGPT/Claude reply length: no product source; NN/g studied site chatbots.
- Hoober data is 2013; Pratt critique [6] is a 2021 student review. Krug [17] read only as a search excerpt (paywalled book).

## Sources

1. https://chatgpt.com/ (seen, phone screenshot)
2. https://help.openai.com/en/articles/20001354-choosing-a-model-in-chatgpt
3. https://support.claude.com/en/articles/8664678-change-the-model-effort-and-thinking-settings
4. https://support.claude.com/en/articles/18694317-get-started-with-the-new-look-in-claude
5. https://blog.duolingo.com/duolingo-101-how-to-learn-a-language-on-duolingo/
6. https://ixd.prattsi.org/2021/09/design-critique-duolingo-web-app/
7. https://blog.duolingo.com/explain-my-answer-now-free/
8. https://blog.duolingo.com/new-duolingo-home-screen-design/
9. https://blog.duolingo.com/how-to-review-lessons-on-duolingo/
10. https://www.khanacademy.org/math/algebra/x2f8bb11595b61c86:solve-equations-inequalities/x2f8bb11595b61c86:linear-eqns-unknown-coefficients/e/solving_for_a_variable
11. https://support.khanacademy.org/hc/en-us/community/posts/360054875972-HInt-Option-telling-answer
12. https://www.khanacademy.org/khan-for-educators/k4e-us-demo/xb78db74671c953a7:engage-from-preparation-to-pedagogy/xb78db74671c953a7:purposeful-use-of-ai-with-students/v/introducing-students-to-khanmigo
13. https://support.khanacademy.org/hc/en-us/articles/50921910588557-An-updated-practice-experience-and-retiring-our-social-features
14. https://blog.khanacademy.org/how-khan-academy-helps-people-learn/
15. https://lawsofux.com/hicks-law/
16. https://www.nngroup.com/articles/progressive-disclosure/
17. https://www.oreilly.com/library/view/dont-make-me/9780135958711/xhtml/ch08.xhtml
18. https://www.uxmatters.com/mt/archives/2013/02/how-do-users-really-hold-mobile-devices.php
19. https://www.nngroup.com/articles/less-chat-more-answer/
20. https://www.nngroup.com/articles/ai-chatbots-design-guidelines/
