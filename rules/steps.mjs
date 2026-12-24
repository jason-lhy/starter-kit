import { cpus } from 'node:os'

const STATICCHECK = 'honnef.co/go/tools/cmd/staticcheck@v0.8.2'
const ERRCHECK = 'github.com/kisielk/errcheck@v1.30.0'
const DEADCODE = 'golang.org/x/tools/cmd/deadcode@v0.54.0'
const GOVULNCHECK = 'golang.org/x/vuln/cmd/govulncheck@v1.11.0'

export const QUICK_STEPS = [
  {
    title: 'The Go code keeps to the rules',
    command: 'go run -C rules/go . "$PWD"',
  },
  {
    title: 'The rules refuse what they should refuse',
    command: 'go -C rules/go test ./... && node --test rules/*.test.mjs',
  },
  {
    title: 'All code has one format',
    command:
      'unformatted=$(gofmt -l cmd internal web/*.go rules) && echo "$unformatted" && test -z "$unformatted" && npm --prefix web run --silent format:check',
  },
  {
    title: 'The web code fits together',
    command: 'npm --prefix web run --silent types && npm --prefix web test',
  },
  {
    title: 'Nothing is written twice',
    command: 'npm --prefix web run --silent copies',
  },
  {
    title: 'Nothing is unused in the web app',
    command: 'npm --prefix web run --silent unused',
  },
  {
    title: 'Nothing is unused in the server',
    command: `go run ${DEADCODE} ./cmd/app`,
    failsWhenItPrints: true,
  },
  {
    title: 'The Go code has no common mistakes',
    command: `go vet ./... && go run ${STATICCHECK} ./...`,
  },
  { title: 'No error is ignored', command: `go run ${ERRCHECK} ./...` },
  { title: 'go.mod is complete', command: 'go mod tidy -diff' },
  {
    title: 'No known weakness in the server code of others',
    command: `go run ${GOVULNCHECK} ./...`,
  },
  {
    title: 'No known weakness in the web code of others',
    command: 'npm --prefix web audit --audit-level=high',
  },
]

export const HEAVY_STEPS = [
  { title: 'The server does what it should', command: 'go test -race ./...' },
  { title: 'The app can be built', command: 'make --no-print-directory build' },
  {
    title: 'People can use the app in a browser',
    command: 'npm --prefix web run --silent browser',
  },
  {
    title: 'What a changed feature promises is recorded',
    command: 'node rules/record-proof.mjs',
  },
]

export const QUICK_STEPS_AT_ONCE = Math.max(1, Math.min(4, Math.floor(cpus().length / 2)))
