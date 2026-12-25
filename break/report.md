# Break run

Base http://localhost:3100. Each journey starts a fresh learner. Times are seconds into the video.
**Nothing found.** Watch the videos anyway: a script only checks what it was told to.


## Learn: change help back and forth at 390px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-390.webm`, trace `learn-help-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.8 | Answer right | ok |
| 2.3 | Help: Show me one first | ok |
| 3.1 | Help: Start me off | ok |
| 3.8 | Help: Show me one first | ok |
| 4.5 | Help: Start me off | ok |
| 5.3 | Help: On my own | ok |
| 6.0 | Next one | ok |
| 6.4 | Help: Start me off | ok |
| 7.2 | Help: On my own | ok |
| 7.9 | Help: Start me off | ok |
| 8.7 | Help: Show me one first | ok |
| 9.4 | Help: On my own | ok |
| 10.1 | Help: Show me one first | ok |
| 10.9 | Reload | ok |
| 12.0 | Leave for the garden, then Back | ok |

## Learn: change help back and forth at 1440px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-1440.webm`, trace `learn-help-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.7 | Answer right | ok |
| 2.3 | Help: Show me one first | ok |
| 3.1 | Help: Start me off | ok |
| 3.9 | Help: Show me one first | ok |
| 4.6 | Help: Start me off | ok |
| 5.4 | Help: On my own | ok |
| 6.1 | Next one | ok |
| 6.6 | Help: Start me off | ok |
| 7.4 | Help: On my own | ok |
| 8.2 | Help: Start me off | ok |
| 9.0 | Help: Show me one first | ok |
| 9.8 | Help: On my own | ok |
| 10.5 | Help: Show me one first | ok |
| 11.3 | Reload | ok |
| 12.5 | Leave for the garden, then Back | ok |

## Learn: double-clicks and hints in a hurry at 390px

People double-click and press again while the answer is on its way.

Video `learn-double-390.webm`, trace `learn-double-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.6 | Wrong answer, Check double-clicked | ok |
| 2.1 | Hint, pressed twice fast | ok |
| 2.6 | Right answer, Check double-clicked | ok |
| 3.1 | Next one, double-clicked | ok |
| 3.6 | Reload | ok |

## Learn: double-clicks and hints in a hurry at 1440px

People double-click and press again while the answer is on its way.

Video `learn-double-1440.webm`, trace `learn-double-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.7 | Wrong answer, Check double-clicked | ok |
| 2.2 | Hint, pressed twice fast | ok |
| 2.7 | Right answer, Check double-clicked | ok |
| 3.2 | Next one, double-clicked | ok |
| 3.7 | Reload | ok |

## Home and skill page: pause a check or a whole skill, undo, again at 390px

Pause now asks how long, and a whole skill can be paused or removed (calm check list, 2026-12-23); a status line must replace itself, never pile up.

Video `calm-checks-390.webm`, trace `calm-checks-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | A check is ready on Home | ok |
| 2.1 | Pause the check for a month | ok |
| 2.6 | Undo | ok |
| 3.1 | Pause the check for a week | ok |
| 3.5 | Undo again | ok |
| 4.0 | Reload | ok |
| 5.0 | Open the skill page | ok |
| 6.1 | Pause the skill for a month | ok |
| 6.6 | Undo | ok |
| 7.1 | Remove the skill: warning, Keep it | ok |
| 7.6 | Back to Home | ok |

## Home and skill page: pause a check or a whole skill, undo, again at 1440px

Pause now asks how long, and a whole skill can be paused or removed (calm check list, 2026-12-23); a status line must replace itself, never pile up.

Video `calm-checks-1440.webm`, trace `calm-checks-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | A check is ready on Home | ok |
| 2.4 | Pause the check for a month | ok |
| 3.1 | Undo | ok |
| 3.6 | Pause the check for a week | ok |
| 4.2 | Undo again | ok |
| 4.8 | Reload | ok |
| 6.0 | Open the skill page | ok |
| 7.2 | Pause the skill for a month | ok |
| 7.7 | Undo | ok |
| 8.2 | Remove the skill: warning, Keep it | ok |
| 8.9 | Back to Home | ok |

## Day 30: three checks offered, a run of three, the away row, a skill paused from its page at 390px

Review F1-F7 of the calm check list (2026-12-23): a run must end at three, Recall then Back must change nothing, and a skill pause must be said once.

Video `calm-day30-390.webm`, trace `calm-day30-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30: 3 offered, 2 can wait, 1 away | ok |
| 1.3 | Recall on the away row | ok |
| 2.0 | Back to Home, unchanged | ok |
| 2.4 | Start 3 checks | ok |
| 3.0 | Answer check 1 | ok |
| 3.5 | Next check | ok |
| 3.9 | Answer check 2 | ok |
| 4.5 | Next check | ok |
| 4.9 | Answer check 3: the run ends | ok |
| 5.4 | Reload | ok |
| 6.5 | Read sheet music's page | ok |
| 7.7 | Pause the skill for a month: said once | ok |
| 8.2 | Undo | ok |
| 8.6 | Back to Home | ok |

## Day 30: three checks offered, a run of three, the away row, a skill paused from its page at 1440px

Review F1-F7 of the calm check list (2026-12-23): a run must end at three, Recall then Back must change nothing, and a skill pause must be said once.

Video `calm-day30-1440.webm`, trace `calm-day30-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30: 3 offered, 2 can wait, 1 away | ok |
| 1.5 | Recall on the away row | ok |
| 2.3 | Back to Home, unchanged | ok |
| 2.8 | Start 3 checks | ok |
| 3.5 | Answer check 1 | ok |
| 4.1 | Next check | ok |
| 4.6 | Answer check 2 | ok |
| 5.1 | Next check | ok |
| 5.6 | Answer check 3: the run ends | ok |
| 6.2 | Reload | ok |
| 7.3 | Read sheet music's page | ok |
| 8.5 | Pause the skill for a month: said once | ok |
| 9.0 | Undo | ok |
| 9.5 | Back to Home | ok |

## End a sitting, save the garden with Google, see it said once on Home, sign out at 390px

Sign-in and reminders (founder's decision 2026-12-23): the offer shows once after the first sitting, saving is said once, and signing out leaves a fresh guest.

Video `sign-in-390.webm`, trace `sign-in-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Stop here in Learn: the save offer | ok |
| 2.0 | Continue with Google | ok |
| 3.3 | Reload: said once | ok |
| 4.4 | Open the account | ok |
| 5.3 | Sign out | ok |
| 6.3 | Back | ok |

## End a sitting, save the garden with Google, see it said once on Home, sign out at 1440px

Sign-in and reminders (founder's decision 2026-12-23): the offer shows once after the first sitting, saving is said once, and signing out leaves a fresh guest.

Video `sign-in-1440.webm`, trace `sign-in-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Stop here in Learn: the save offer | ok |
| 2.3 | Continue with Google | ok |
| 3.5 | Reload: said once | ok |
| 4.7 | Open the account | ok |
| 5.2 | Sign out | ok |
| 6.4 | Back | ok |

## Day 30: pause and remove from the away row, bring it back, recall it, the coach's opening run at 390px

Calm check list scenarios A3-A8 (2026-12-23): the breaker could not judge the coach, remove and bring-back paths without a recording.

Video `calm-away-390.webm`, trace `calm-away-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30 | ok |
| 1.3 | Pause on the away row: a week or a month | ok |
| 1.7 | A month: said once | ok |
| 2.2 | Undo: the away row returns | ok |
| 2.6 | Remove on the away row: the early-drop warning | ok |
| 3.0 | Keep it | ok |
| 3.5 | Remove again | ok |
| 3.9 | Remove anyway | ok |
| 4.3 | Reload: still removed, said once | ok |
| 5.5 | Mental addition's page: out of recall | ok |
| 6.6 | Bring it back | ok |
| 7.1 | Home: the away row is back | ok |
| 8.2 | Recall twice on the away row: one check | ok |
| 8.9 | Answer it | ok |
| 9.4 | Home: Mental addition no longer away | ok |
| 10.6 | Learn: the coach's opening | ok |
| 11.7 | Start the checks in the conversation | ok |
| 12.2 | Answer one | ok |
| 12.7 | Reload mid-run | ok |
| 13.8 | Home, Start pressed twice | ok |
| 15.4 | Answer the first | ok |
| 15.9 | Leave for Home: Continue, 2 left | ok |
| 17.0 | Continue: check 2 of 3 | ok |
| 17.7 | Back mid-run | ok |
| 18.1 | Forward: the same run | ok |

## Day 30: pause and remove from the away row, bring it back, recall it, the coach's opening run at 1440px

Calm check list scenarios A3-A8 (2026-12-23): the breaker could not judge the coach, remove and bring-back paths without a recording.

Video `calm-away-1440.webm`, trace `calm-away-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30 | ok |
| 1.5 | Pause on the away row: a week or a month | ok |
| 2.1 | A month: said once | ok |
| 2.6 | Undo: the away row returns | ok |
| 3.2 | Remove on the away row: the early-drop warning | ok |
| 3.8 | Keep it | ok |
| 4.3 | Remove again | ok |
| 4.9 | Remove anyway | ok |
| 5.5 | Reload: still removed, said once | ok |
| 6.9 | Mental addition's page: out of recall | ok |
| 8.0 | Bring it back | ok |
| 8.5 | Home: the away row is back | ok |
| 9.8 | Recall twice on the away row: one check | ok |
| 10.5 | Answer it | ok |
| 11.1 | Home: Mental addition no longer away | ok |
| 12.4 | Learn: the coach's opening | ok |
| 13.6 | Start the checks in the conversation | ok |
| 14.1 | Answer one | ok |
| 14.6 | Reload mid-run | ok |
| 15.8 | Home, Start pressed twice | ok |
| 17.4 | Answer the first | ok |
| 18.0 | Leave for Home: Continue, 2 left | ok |
| 19.3 | Continue: check 2 of 3 | ok |
| 20.1 | Back mid-run | ok |
| 20.6 | Forward: the same run | ok |

## Day 30: the coach's run to its end, one concept paused, a skill paused for a week, Remove then Undo, a well-held skill removed at 390px

Calm check list scenarios A3-A7 (2026-12-23): the paths the breaker had no recording for.

Video `calm-more-390.webm`, trace `calm-more-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30 | ok |
| 1.3 | Learn: the coach's opening | ok |
| 2.4 | Start the checks | ok |
| 2.9 | Check 1 | ok |
| 3.4 | Next check | ok |
| 3.9 | Check 2 | ok |
| 4.4 | Next check | ok |
| 4.9 | Check 3: the run ends | ok |
| 5.4 | Home after the coach's run | ok |
| 6.5 | Pause one concept: a week or a month | ok |
| 7.0 | A month: said once | ok |
| 7.4 | Undo | ok |
| 7.9 | Pause it for a week | ok |
| 8.4 | Reload: the same pause | ok |
| 9.5 | Read sheet music's page: the paused concept | ok |
| 10.7 | The paused concept: paused until, Bring it back | ok |
| 11.2 | Pause the whole skill for a week | ok |
| 11.7 | Home: the skill rests, nothing of it in next checks | ok |
| 12.8 | Learn: the coach's opening with the skill paused | ok |
| 13.9 | The skill page: Bring it back | ok |
| 15.4 | Home: its checks are back | ok |
| 16.6 | Keyboard: Remove, focus moves to the warning | ok |
| 17.6 | Keyboard: Tab to Keep it, Enter, focus back on Remove | ok |
| 19.1 | Remove Mental addition, anyway | ok |
| 20.4 | Undo after remove | ok |
| 20.9 | Remove it again, anyway | ok |
| 22.2 | Learn: the coach's opening with Mental addition removed | ok |
| 23.4 | A learner whose skill has held: Home | ok |
| 24.5 | Their skill page | ok |
| 25.6 | Remove skill: no warning | ok |

## Day 30: the coach's run to its end, one concept paused, a skill paused for a week, Remove then Undo, a well-held skill removed at 1440px

Calm check list scenarios A3-A7 (2026-12-23): the paths the breaker had no recording for.

Video `calm-more-1440.webm`, trace `calm-more-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home on day 30 | ok |
| 1.5 | Learn: the coach's opening | ok |
| 2.7 | Start the checks | ok |
| 3.2 | Check 1 | ok |
| 3.7 | Next check | ok |
| 4.2 | Check 2 | ok |
| 4.7 | Next check | ok |
| 5.2 | Check 3: the run ends | ok |
| 5.7 | Home after the coach's run | ok |
| 7.1 | Pause one concept: a week or a month | ok |
| 7.7 | A month: said once | ok |
| 8.3 | Undo | ok |
| 8.9 | Pause it for a week | ok |
| 9.6 | Reload: the same pause | ok |
| 11.0 | Read sheet music's page: the paused concept | ok |
| 12.1 | The paused concept: paused until, Bring it back | ok |
| 12.6 | Pause the whole skill for a week | ok |
| 13.2 | Home: the skill rests, nothing of it in next checks | ok |
| 14.5 | Learn: the coach's opening with the skill paused | ok |
| 15.8 | The skill page: Bring it back | ok |
| 17.3 | Home: its checks are back | ok |
| 18.7 | Keyboard: Remove, focus moves to the warning | ok |
| 19.8 | Keyboard: Tab to Keep it, Enter, focus back on Remove | ok |
| 21.4 | Remove Mental addition, anyway | ok |
| 22.4 | Undo after remove | ok |
| 23.0 | Remove it again, anyway | ok |
| 24.0 | Learn: the coach's opening with Mental addition removed | ok |
| 25.3 | A learner whose skill has held: Home | ok |
| 26.7 | Their skill page | ok |
| 27.8 | Remove skill: no warning | ok |

## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.6 | Say hi | ok |
| 2.1 | Ask which model it is | ok |
| 2.6 | Ask for a new skill | ok |
| 3.0 | Say no thanks | ok |
| 3.5 | Answer right | ok |
| 4.1 | Say thanks | ok |
| 4.5 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.7 | Say hi | ok |
| 2.1 | Ask which model it is | ok |
| 2.6 | Ask for a new skill | ok |
| 3.1 | Say no thanks | ok |
| 3.6 | Answer right | ok |
| 4.1 | Say thanks | ok |
| 4.6 | Reload | ok |

## Moving between pages, Back and Forward at 390px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-390.webm`, trace `pages-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.1 | Learn, from the menu | ok |
| 2.0 | Garden, from the menu | ok |
| 2.8 | Back | ok |
| 3.2 | Back | ok |
| 3.6 | Forward | ok |
| 4.1 | Reload | ok |

## Moving between pages, Back and Forward at 1440px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-1440.webm`, trace `pages-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.3 | Learn, from the menu | ok |
| 2.0 | Garden, from the menu | ok |
| 2.5 | Back | ok |
| 2.9 | Back | ok |
| 3.5 | Forward | ok |
| 3.9 | Reload | ok |
