# Break run

Base http://localhost:3100. Each journey starts a fresh learner. Times are seconds into the video.
**Nothing found.** Watch the videos anyway: a script only checks what it was told to.


## Learn: change help back and forth at 390px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-390.webm`, trace `learn-help-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.2 | Answer right | ok |
| 2.8 | Help: Show me one first | ok |
| 3.6 | Help: Start me off | ok |
| 4.4 | Help: Show me one first | ok |
| 5.2 | Help: Start me off | ok |
| 5.9 | Help: On my own | ok |
| 6.7 | Next one | ok |
| 7.2 | Help: Start me off | ok |
| 7.9 | Help: On my own | ok |
| 8.7 | Help: Start me off | ok |
| 9.5 | Help: Show me one first | ok |
| 10.3 | Help: On my own | ok |
| 11.0 | Help: Show me one first | ok |
| 11.8 | Reload | ok |
| 13.0 | Leave for the garden, then Back | ok |

## Learn: change help back and forth at 1440px

The founder found help notices piling up when he switched help back and forth (escape E-1).

Video `learn-help-1440.webm`, trace `learn-help-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.0 | Answer right | ok |
| 2.6 | Help: Show me one first | ok |
| 3.7 | Help: Start me off | ok |
| 4.8 | Help: Show me one first | ok |
| 5.9 | Help: Start me off | ok |
| 6.6 | Help: On my own | ok |
| 7.6 | Next one | ok |
| 8.2 | Help: Start me off | ok |
| 9.2 | Help: On my own | ok |
| 10.2 | Help: Start me off | ok |
| 11.3 | Help: Show me one first | ok |
| 12.3 | Help: On my own | ok |
| 13.3 | Help: Show me one first | ok |
| 14.3 | Reload | ok |
| 15.8 | Leave for the garden, then Back | ok |

## Learn: double-clicks and hints in a hurry at 390px

People double-click and press again while the answer is on its way.

Video `learn-double-390.webm`, trace `learn-double-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.9 | Wrong answer, Check double-clicked | ok |
| 2.5 | Hint, pressed twice fast | ok |
| 2.9 | Right answer, Check double-clicked | ok |
| 3.5 | Next one, double-clicked | ok |
| 4.0 | Reload | ok |

## Learn: double-clicks and hints in a hurry at 1440px

People double-click and press again while the answer is on its way.

Video `learn-double-1440.webm`, trace `learn-double-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.0 | Wrong answer, Check double-clicked | ok |
| 2.6 | Hint, pressed twice fast | ok |
| 3.0 | Right answer, Check double-clicked | ok |
| 3.7 | Next one, double-clicked | ok |
| 4.2 | Reload | ok |

## Moving between pages, Back and Forward at 390px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-390.webm`, trace `pages-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.4 | Learn, from the menu | ok |
| 2.2 | Garden, from the menu | ok |
| 3.0 | Back | ok |
| 3.5 | Back | ok |
| 3.9 | Forward | ok |
| 4.3 | Reload | ok |

## Moving between pages, Back and Forward at 1440px

Every page change should show a transition and land where the learner left off (escape E-2).

Video `pages-1440.webm`, trace `pages-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Home | ok |
| 1.8 | Learn, from the menu | ok |
| 2.6 | Garden, from the menu | ok |
| 3.3 | Back | ok |
| 3.9 | Back | ok |
| 4.6 | Forward | ok |
| 5.1 | Reload | ok |
