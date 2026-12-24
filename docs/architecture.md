# How it fits together

One program and one database file. The program serves the web app and answers its requests.

```
browser  ->  internal/adapter/http  ->  internal/application  ->  internal/domain
                                              |
                                        domain.Store  <-  internal/adapter/sqlite
```

**A request**, for example "change note":

1. `routes.go` says who may use the route. `access.go` finds the signed-in person and checks that level. Everybody else gets 401, 403, or 404 for a space they must not know about.
2. The handler reads the JSON with `readJSON` and calls one method of a service.
3. The service opens one transaction with `Store.Write`, checks the access again with what is in the database now, reads, decides and writes. An error undoes everything.
4. The handler answers with what was written. An error goes through `errors.go`, which knows the status and the text. A text for people comes only from `domain.Refuse`. Everything else becomes "Something went wrong" and a line in the log.

**Two people change the same thing**: the thing has a `version`. A change names the version it started from. If somebody was faster, the answer is 409 and the page shows both texts.

**The web app** loads with `useLoad(path)`. After every change, and when the tab comes back to the front, it loads again what is on the screen.

**A feature** is one thing people work with: one file each in `domain`, `application`, `sqlite` and `http`, one folder in `web/src/features`, one browser test. `scripts/wiring.mjs` lists the lines that connect it to the app. A feature that lives in a space exports one `SpaceFeature` and becomes a tab.

**Checks**: `rules/steps.mjs` lists what `make ship` runs. `rules/go` has the rules for Go, `rules/web.mjs` for the web app, `rules/files.mjs` for files, `rules/owner.mjs` for what waits for the owner, `rules/plans.mjs` for the promises of the plans. `rules/record-proof.mjs` does the promises of every changed feature again, slowly, and records them into `proof/`.
