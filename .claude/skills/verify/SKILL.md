---
name: verify
description: Try a change in the running app like a person would. Use it after every change that somebody can see, before you say that it works.
---

# Verify

1. `make build`, then use `web/e2e/app.ts`: its `app` starts the app with an empty database, and `app.signIn` and `app.join` give you people.
2. Do what the plan says a person will do. Do it also as a viewer, as somebody outside the space, and twice in a row.
3. Look at pictures of each new page in light, dark and at phone width. Compare them with the pages beside it: same edges, same components, no cut text.
4. Break it on purpose: no connection, very long text, something that was deleted meanwhile.
5. Keep as a browser test what would hurt the owner if it broke. Tell the owner what you did and what happened.
