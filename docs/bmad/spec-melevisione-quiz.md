---
title: 'Create a Melevisione and curiosities quiz'
type: 'feature'
created: '2026-12-05'
status: 'in-progress'
baseline_commit: '329392ae4669e768cee12d5b34fe0c19c3a34eef'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The app has no selectable Melevisione quiz, although its existing question renderer supports several formats and the audience (20–30-year-olds) has nostalgia for the show.

**Approach:** Add a 25-question quiz named `melevisione_quiz`, with a researched, playful mix of Melevisione and related curiosities. Present each question and its evidence to the user and insert it only after explicit approval; generate a public JSON without answers or other answer-key material.

## Boundaries & Constraints

**Always:** Use only supported question types. Target the revised mix: 7 `MULTIPLE_CHOICE`, 5 `MULTIPLE_SELECT`, 5 `ORDERING`, 4 `MATCHING`, and 4 `AUDIO_MULTIPLE_CHOICE`. Keep about 17 questions focused on Melevisione and 8 on closely related curiosities (its world, fairy tales, or children's TV); do not make a standalone unrelated franchise the question topic. Aim for obvious, iconic, easy-to-recall childhood details and playful wording; avoid obscure episode-specific trivia. Use clearly wrong, humorous distractors drawn from pop culture and similar-era references. Research factual claims online and retain sources/explanations in admin-only data. Ask for approval before inserting each question. Audio questions require user-provided MP3s; their `timeLimit` must be no shorter than the supplied file's duration. Interleave question types in the final order, with the Tonio farewell audio question last.

**Ask First:** Obtain the MP3 files and their measured durations before finalizing each audio question. If a proposed question's fact, source, answer, wording, type, or options are disputed, resolve it with the user before writing it.

**Never:** Put correct answers, scoring fields, answer explanations, or other answer-key material in public JSON. Do not invent audio assets or fabricate research sources. Leave the existing untracked worktree items untouched.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Approved question | User explicitly approves sourced question | Add it to the admin quiz exactly once | Do not insert before approval |
| Unapproved or revised question | User rejects or asks for changes | Revise and resubmit; admin JSON remains unchanged | Wait for approval |
| Audio not supplied | Audio slot reached without MP3/duration | Defer that slot; do not invent asset metadata | Ask user for the missing file and duration |
| Public generation | Complete admin JSON selected for generation | Public JSON omits answers, points, bonuses, and answer explanations | Fail clearly for missing/invalid input |

</frozen-after-approval>

## Code Map

- `src/data/` -- admin quiz JSON sources and examples of all supported question types.
- `public/data/` -- participant-facing quiz JSON files.
- `src/components/admin/AdminDashboard.tsx` -- list of quizzes available to start.
- `scripts/generate-public-quiz.js` -- strips admin-only fields and writes public JSON.
- `src/utils/renderQuestion.tsx` -- supported question-type dispatch.
- `src/components/questions/` -- behavior and data shape for each supported question type.

## Tasks & Acceptance

**Execution:**
- [x] `src/data/melevisione_quiz_admin.json` -- add only user-approved, sourced questions with the agreed total, type counts, theme balance, answer keys, explanations, and audio paths/durations.
- [x] `src/components/admin/AdminDashboard.tsx` -- make the new quiz selectable with a clear label.
- [x] `scripts/generate-public-quiz.js` -- accept the new quiz identifier while preserving the existing default behavior; remove all answer-key and scoring fields from public output.
- [x] `public/data/melevisione_quiz.json` -- generate from the approved admin source.

**Acceptance Criteria:**
- Given all 25 questions have been individually approved, when the admin quiz is loaded, then it contains exactly 7 multiple-choice, 5 multiple-select, 5 ordering, 4 matching, and 4 audio multiple-choice questions.
- Given the new quiz is selected in the admin dashboard, when it is started, then participants can load the matching public JSON and use only supported renderers.
- Given public JSON has been generated, when its questions are inspected, then no correct answers, answer explanations, points, or speed bonuses are present.
- Given an audio question has a supplied MP3, when its duration is compared with `timeLimit`, then the question timer is at least as long as the file.

## Spec Change Log

- 2026-12-05 — The first proposed question was rejected as too specific. Refined the style to favor iconic, easy-to-recall nostalgia and playful, clearly wrong pop-culture distractors; avoid obscure episode details.
- 2026-12-05 — A standalone Pokémon question was rejected as off-topic. Keep curiosity topics tied to Melevisione, fairy tales, or children's TV; use unrelated pop-culture references as distractors only.
- 2026-12-05 — User reduced the quiz from 30 to 25 questions. Preserve the 14 already approved and rebalance to 6 multiple choice, 5 multiple select, 5 ordering, 4 matching, and 5 audio; target about 17 show questions and 8 related curiosities.
- 2026-12-05 — User requested no further audio questions, replacing the final audio slot with a simple multiple-choice question. Revised the mix to 7/5/5/4/4 and asked to interleave question formats, with the Tonio farewell audio last.

## Verification

**Commands:**
- `npm run generate:quiz -- melevisione_quiz` -- expected: writes `public/data/melevisione_quiz.json` from the admin source.
- `npm run lint -- src/components/admin/AdminDashboard.tsx scripts/generate-public-quiz.js` -- expected: no lint errors.
- `npx tsc --noEmit` -- expected: no TypeScript errors.

**Manual checks:**
- Confirm the admin source has 25 individually approved questions with counts 7/5/5/4/4; question types are interleaved and the Tonio farewell audio is last.
- Confirm generated public data has matching prompt/option structures and contains no answer or scoring fields.
