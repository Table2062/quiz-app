---
title: 'Melevisione quiz type and matching corrections'
type: 'bugfix'
created: '2026-12-05'
status: 'done'
route: 'one-shot'
---

# Melevisione quiz type and matching corrections

## Intent

**Problem:** Three Melevisione matching questions had more than three pairs, making them harder to use on mobile. The question prop types also did not represent the answer and scoring shapes used by the quiz.

**Approach:** Reduce those matching questions to three valid pairs, align the shared option lists and TypeScript answer types, and regenerate the public quiz without answer or scoring data.

## Suggested Review Order

**Matching-question data**

- Start with a reduced matching question and verify the admin answer pairs remain aligned.
  [`melevisione_quiz_admin.json:74`](../../src/data/melevisione_quiz_admin.json#L74)

- Check the other reduced matching questions use three consistent choices.
  [`melevisione_quiz_admin.json:216`](../../src/data/melevisione_quiz_admin.json#L216)
  [`melevisione_quiz_admin.json:359`](../../src/data/melevisione_quiz_admin.json#L359)

**Public quiz output**

- Confirm the generated matching data is public while answer keys and scoring stay private.
  [`melevisione_quiz.json:43`](../../public/data/melevisione_quiz.json#L43)

**Type contract**

- Verify answer, response, and scoring types match the quiz payloads.
  [`QuestionProps.ts:11`](../../src/types/QuestionProps.ts#L11)
