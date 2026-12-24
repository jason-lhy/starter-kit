---
name: fresh-eyes-review
description: Second reading of a finished change by an agent that did not write it. Use it before you ask the owner for a yes.
---

# Fresh eyes

Start one new agent. Give it the plan and the changed files, not your reasons. It answers with file and line:

1. Does each name say what the code does, and in which direction?
2. Does something like this exist already?
3. What can be removed without a loss?
4. Would a stranger understand each file in one reading?
5. Which mistake in the feature would no test notice?
6. Does each text on the screen say what happened and what to do next?
7. Who could see something here that the plan does not allow?

Repair what is right, and say why the rest is not. This can stop a change. It never makes `NOT SAFE` safe.
