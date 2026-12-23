# Follow-up 2 on 70c03d2: learn-chat break journey

## Branch's scripts/ui-break.mjs learn-chat against a build of the branch 70c03d2 (workbench_server.py on :3301)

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
| 3.7 | Say no thanks | ok |
| 4.2 | Answer right | ok |
| 4.8 | Say thanks | ok |
| 5.4 | Reload | ok |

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
| 4.6 | Say thanks | ok |
| 5.2 | Reload | ok |

## Scratch journey (copy in /tmp, not the repo): learn-chat with 'no thanks' and 'thanks but no' after the solve, branch's say()
```diff
141d140
<       { name: "Say no thanks", adds: 2, run: (ctx) => say(ctx, "no thanks") },
143c142,143
<       { name: "Say thanks", adds: 2, run: (ctx) => say(ctx, "thanks") },
---
>       { name: "Say no thanks after the solve", adds: 2, run: (ctx) => say(ctx, "no thanks") },
>       { name: "Say thanks but no", adds: 2, run: (ctx) => say(ctx, "thanks but no") },
```

### Against a build of the branch 70c03d2

Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**2 problem(s) found.**


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.7 | Say hi | ok |
| 2.3 | Ask which model it is | ok |
| 2.8 | Ask for a new skill | ok |
| 3.3 | Answer right | ok |
| 3.9 | Say no thanks after the solve | ok |
| 4.4 | Say thanks but no | step failed: "thanks but no" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.5 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.8 | Say hi | ok |
| 2.3 | Ask which model it is | ok |
| 2.9 | Ask for a new skill | ok |
| 3.4 | Answer right | ok |
| 4.0 | Say no thanks after the solve | ok |
| 4.6 | Say thanks but no | step failed: "thanks but no" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.7 | Reload | ok |

### Against a build of main 19fb7ee (temporary worktree, main's API, removed afterwards)

Base http://127.0.0.1:3300. Each journey starts a fresh learner. Times are seconds into the video.
**4 problem(s) found.**


## Learn: small talk, asking to go elsewhere, and staying at 390px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-390.webm`, trace `learn-chat-390-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 2.0 | Say hi | ok |
| 2.6 | Ask which model it is | ok |
| 3.2 | Ask for a new skill | ok |
| 3.7 | Answer right | ok |
| 4.3 | Say no thanks after the solve | step failed: "no thanks" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.4 | Say thanks but no | step failed: "thanks but no" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.5 | Reload | ok |

## Learn: small talk, asking to go elsewhere, and staying at 1440px

The founder found "hi" and "which model are you" got fixed lines, and next steps wrapped into tall cards (2026-12-23).

Video `learn-chat-1440.webm`, trace `learn-chat-1440-trace.zip` (npx playwright show-trace).

| Time | Step | Found |
| --- | --- | --- |
| 0.0 | Start mental addition | ok |
| 1.8 | Say hi | ok |
| 2.4 | Ask which model it is | ok |
| 2.9 | Ask for a new skill | ok |
| 3.4 | Answer right | ok |
| 4.0 | Say no thanks after the solve | step failed: "no thanks" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.2 | Say thanks but no | step failed: "thanks but no" got a fixed line: I didn't follow that. Say “next” for a problem, or ask about Two-digit addition. |
| 4.4 | Reload | ok |
