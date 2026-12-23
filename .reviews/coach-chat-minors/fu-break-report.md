# Follow-up on 5b90126: learn-chat break journey, branch's scripts/ui-break.mjs

## Against a build of main 19fb7ee
# Break run

Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**2 problem(s) found.**


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.1 | Say hi | ok |
| 2.7 | Ask which model it is | ok |
| 3.3 | Ask for a new skill | ok |
| 3.9 | Say no thanks | step failed: "no thanks" got a fixed line: I don't have an answer to that in this lesson. The key idea is above; “Walk me through it” is the next step of help if you want it. |
| 4.1 | Answer right | ok |
| 5.0 | Say thanks | ok |
| 5.5 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.9 | Say hi | ok |
| 2.5 | Ask which model it is | ok |
| 3.1 | Ask for a new skill | ok |
| 3.6 | Say no thanks | step failed: "no thanks" got a fixed line: I don't have an answer to that in this lesson. The key idea is above; “Walk me through it” is the next step of help if you want it. |
| 3.8 | Answer right | ok |
| 4.7 | Say thanks | ok |
| 5.3 | Reload | ok |

## Against a build of the branch 5b90126
# Break run

Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**Nothing found.** Watch the videos anyway: a script only checks what it was told to.


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.3 | Say hi | ok |
| 3.0 | Ask which model it is | ok |
| 3.6 | Ask for a new skill | ok |
| 4.2 | Say no thanks | ok |
| 4.7 | Answer right | ok |
| 5.4 | Say thanks | ok |
| 6.0 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.9 | Say hi | ok |
| 2.5 | Ask which model it is | ok |
| 3.1 | Ask for a new skill | ok |
| 3.7 | Say no thanks | ok |
| 4.2 | Answer right | ok |
| 4.9 | Say thanks | ok |
| 5.6 | Reload | ok |
