# Follow-up 3 on ee5313f: learn-chat break journey

## Branch's scripts/ui-break.mjs learn-chat against a build of ee5313f (workbench_server.py on :3301, no model key)
Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**Nothing found.** Watch the videos anyway: a script only checks what it was told to.


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.0 | Say hi | ok |
| 2.6 | Ask which model it is | ok |
| 3.1 | Ask for a new skill | ok |
| 3.6 | Say no thanks | ok |
| 4.2 | Answer right | ok |
| 4.8 | Say thanks | ok |
| 5.4 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.9 | Say hi | ok |
| 2.4 | Ask which model it is | ok |
| 3.0 | Ask for a new skill | ok |
| 3.5 | Say no thanks | ok |
| 4.1 | Answer right | ok |
| 4.7 | Say thanks | ok |
| 5.3 | Reload | ok |

## Scratch journey (copy in /tmp, not the repo): N3 steps added after 'Say thanks'
```diff
143a144,146
>       { name: "Say no thanks after the solve", adds: 2, run: (ctx) => say(ctx, "no thanks") },
>       { name: "Say thanks but no", adds: 2, run: (ctx) => say(ctx, "thanks but no") },
>       { name: "Say no, thanks for nothing", adds: 2, run: (ctx) => say(ctx, "no, thanks for nothing") },
```
Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**Nothing found.** Watch the videos anyway: a script only checks what it was told to.


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.8 | Say hi | ok |
| 2.4 | Ask which model it is | ok |
| 2.9 | Ask for a new skill | ok |
| 3.5 | Say no thanks | ok |
| 4.0 | Answer right | ok |
| 4.6 | Say thanks | ok |
| 5.2 | Say no thanks after the solve | ok |
| 5.7 | Say thanks but no | ok |
| 6.2 | Say no, thanks for nothing | ok |
| 6.8 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.8 | Say hi | ok |
| 2.4 | Ask which model it is | ok |
| 2.9 | Ask for a new skill | ok |
| 3.5 | Say no thanks | ok |
| 4.0 | Answer right | ok |
| 4.7 | Say thanks | ok |
| 5.2 | Say no thanks after the solve | ok |
| 5.8 | Say thanks but no | ok |
| 6.4 | Say no, thanks for nothing | ok |
| 7.0 | Reload | ok |

Frame at 6.6 s of the 390 video: fu3-n3-390.png ('thanks but no' and 'no, thanks for nothing' -> 'Okay. Say “next” for a problem.').
