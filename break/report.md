# Break run

Base http://localhost:3100. Each journey starts a fresh learner. Times are seconds into the video.
**8 problem(s) found.**


## Learn: change help back and forth at 390px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-390.webm`, trace `learn-help-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.3 | Answer right | ok |
| 3.1 | Help: Show me one first | ok |
| 3.9 | Help: Start me off | ok |
| 4.6 | Help: Show me one first | ok |
| 5.4 | Help: Start me off | ok |
| 6.1 | Help: On my own | ok |
| 6.9 | Next one | ok |
| 7.4 | Help: Start me off | ok |
| 8.1 | Help: On my own | ok |
| 8.9 | Help: Start me off | ok |
| 9.7 | Help: Show me one first | ok |
| 10.4 | Help: On my own | ok |
| 11.2 | Help: Show me one first | ok |
| 11.9 | Reload | ok |
| 13.2 | Leave for the garden, then Back | ok |

## Learn: change help back and forth at 1440px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-1440.webm`, trace `learn-help-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.1 | Answer right | ok |
| 2.8 | Help: Show me one first | ok |
| 3.5 | Help: Start me off | ok |
| 4.1 | Help: Show me one first | ok |
| 4.7 | Help: Start me off | ok |
| 5.3 | Help: On my own | ok |
| 5.9 | Next one | ok |
| 6.5 | Help: Start me off | ok |
| 7.2 | Help: On my own | ok |
| 7.8 | Help: Start me off | ok |
| 8.5 | Help: Show me one first | ok |
| 9.1 | Help: On my own | ok |
| 9.7 | Help: Show me one first | ok |
| 10.4 | Reload | ok |
| 11.8 | Leave for the garden, then Back | ok |

## Learn: double-clicks and hints in a hurry at 390px

People double-click and press again while the answer is on its way.

Video `learn-double-390.webm`, trace `learn-double-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.9 | Wrong answer, Check double-clicked | ok |
| 2.6 | Hint, pressed twice fast | ok |
| 3.1 | Right answer, Check double-clicked | ok |
| 3.8 | Next one, double-clicked | ok |
| 4.3 | Reload | ok |

## Learn: double-clicks and hints in a hurry at 1440px

People double-click and press again while the answer is on its way.

Video `learn-double-1440.webm`, trace `learn-double-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.0 | Wrong answer, Check double-clicked | ok |
| 2.6 | Hint, pressed twice fast | ok |
| 3.1 | Right answer, Check double-clicked | ok |
| 3.8 | Next one, double-clicked | ok |
| 4.3 | Reload | ok |

## Moving between pages, Back and Forward at 390px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-390.webm`, trace `pages-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.3 | Learn, from the menu | step failed: locator.click: Timeout 30000ms exceeded. |
| 31.4 | Garden, from the menu | step failed: locator.click: Timeout 30000ms exceeded. |
| 61.4 | Back | the page changed with no transition (no animation or view transition started) |
| 62.4 | Back | the page changed with no transition (no animation or view transition started) |
| 62.8 | Forward | ok |
| 64.0 | Reload | ok |

## Moving between pages, Back and Forward at 1440px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-1440.webm`, trace `pages-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.8 | Learn, from the menu | the page changed with no transition (no animation or view transition started) |
| 2.7 | Garden, from the menu | the page changed with no transition (no animation or view transition started) |
| 3.5 | Back | the page changed with no transition (no animation or view transition started) |
| 4.6 | Back | the page changed with no transition (no animation or view transition started) |
| 5.1 | Forward | ok |
| 6.4 | Reload | ok |
