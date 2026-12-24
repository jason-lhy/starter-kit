---
name: add-a-feature
description: How to add a new kind of thing to this app, like orders or repair jobs. Use it when the owner wants to store, show or change something new.
---

# Add a feature

1. Agree on the plan with the owner (skill `architect-companion`) and write `docs/plans/<feature>.md` with the headings of `docs/plans/notes.md`. If something fits into a thing that exists, extend that one instead.
2. `make new-feature NAME=<plural>`. You get a working copy of Notes under the new name.
3. Change it from the inside out, and run its tests after each step: migration, `internal/domain`, `internal/application`, `internal/adapter/sqlite`, `internal/adapter/http`, `web/src/features`.
4. Remove what the plan does not need. A copy that nobody asked for is a mistake.
5. Rewrite the tests from "How we will know it works" in the plan, not from the code: one browser test for each promise, with exactly its words as the name. Test access as an outsider and as a viewer.
6. Add the words to `docs/words.md` and the row to `docs/app-map.md`.
7. Skill `verify` with its part "When a feature is done", then skill `fresh-eyes-review`, then `make ship`.
