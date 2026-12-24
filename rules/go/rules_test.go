package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const tablesFile = "rules/tables.txt"

func problemsIn(t *testing.T, files map[string]string) string {
	t.Helper()
	root := t.TempDir()
	if files[tablesFile] == "" {
		files[tablesFile] = "orders space\npeople people\n"
	}
	for name, content := range files {
		path := filepath.Join(root, name)
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	problems, err := checkProject(root)
	if err != nil {
		t.Fatal(err)
	}
	var lines []string
	for _, problem := range problems {
		lines = append(lines, problem.String())
	}
	return strings.Join(lines, "\n")
}

func TestPlantedMistakesAreRefused(t *testing.T) {
	const (
		service    = "internal/application/order_service.go"
		handlers   = "internal/adapter/http/order_handlers.go"
		repository = "internal/adapter/sqlite/order_repository.go"
		tests      = "internal/domain/order_test.go"
	)
	mistakes := map[string]struct{ path, code, want string }{
		"service uses the database":  {service, "import _ \"app/internal/adapter/sqlite\"", "a layer uses only the layers below"},
		"service uses the network":   {service, "import _ \"net/http\"", "only internal/adapter may use the network"},
		"page server uses database":  {handlers, "import _ \"app/internal/adapter/sqlite\"", "a layer uses only the layers below"},
		"foreign package in service": {service, "import _ \"github.com/some/thing\"", "code from other people"},
		"folder outside the layers":  {"internal/tools/tool.go", "", "there is no layer internal/tools"},
		"own log line":               {handlers, "import _ \"log/slog\"", "internal/logging"},
		"clock in a service":         {service, "import \"time\"\nvar now = time.Now()", "take the time as an argument"},
		"work in the background":     {service, "func f() { go f() }", "nothing runs in the background"},
		"error text to the browser":  {handlers, "func f(err error) string { return err.Error() }", "never send the text of an error"},
		"plain http error":           {handlers, "func f() { http.Error(w, \"x\", 500) }", "return the error"},
		"own reading of a request":   {handlers, "func f() { json.NewDecoder(r.Body) }", "readJSON"},
		"route outside the table":    {handlers, "func f() { mux.HandleFunc(\"/x\", g) }", "routes.go"},
		"stop of the whole app":      {service, "func f() { panic(1) }", "return an error"},
		"lost cancellation":          {service, "func f() { context.Background() }", "pass on the context"},
		"SQL put together":           {repository, "func (t transaction) F(name string) { t.findOne(&row, \"SELECT \" + name) }", "write the SQL as one fixed text"},
		"SQL from Sprintf":           {repository, "func (t transaction) F(name string) { t.tx.Select(&rows, fmt.Sprintf(\"%s\", name)) }", "write the SQL as one fixed text"},
		"read without a scope":       {repository, "func (t transaction) List() { t.tx.Select(&rows, `SELECT id FROM orders`) }", "without a domain.SpaceScope"},
		"join without a scope":       {repository, "func (t transaction) List() { t.tx.Select(&rows, `SELECT 1 FROM people JOIN orders ON 1`) }", "without a domain.SpaceScope"},
		"table that is not listed":   {"internal/adapter/sqlite/migrations/0003_bills.sql", "CREATE TABLE bills (", "the table bills is not in rules/tables.txt"},
		"skipped test":               {tests, "func TestX(t *testing.T) { t.Skip() }", "a test that is skipped"},
		"test that waits":            {tests, "func TestX(t *testing.T) { time.Sleep(1) }", "do not wait for a fixed time"},
		"long function":              {service, "func f() {\n" + strings.Repeat("g()\n", 60) + "}", "f has 62 lines, at most 60"},
		"long file":                  {service, strings.Repeat("var _ = 1\n", 500), "at most 500"},
		"many parameters":            {service, "func f(a, b, c, d, e int) {}", "f takes 5 values"},
		"many ways":                  {service, "func f() {\n" + strings.Repeat("if a && b { }\n", 13) + "}", "f has 27 ways"},
	}
	for name, mistake := range mistakes {
		t.Run(name, func(t *testing.T) {
			code := mistake.code
			if strings.HasSuffix(mistake.path, ".go") {
				code = "package " + filepath.Base(filepath.Dir(mistake.path)) + "\n" + code
			}
			if got := problemsIn(t, map[string]string{mistake.path: code}); !strings.Contains(got, mistake.want) {
				t.Errorf("got %q, want a message with %q", got, mistake.want)
			}
		})
	}
}

func TestGoodCodeIsAccepted(t *testing.T) {
	got := problemsIn(t, map[string]string{
		"internal/domain/order.go":                      "package domain\n\nimport \"strings\"\n\nvar _ = strings.TrimSpace",
		"internal/application/order_service.go":         "package application\n\nimport _ \"app/internal/domain\"\n",
		"internal/adapter/http/order_handlers.go":       "package http\n\nimport _ \"app/internal/application\"\n",
		"internal/adapter/sqlite/order_repository.go":   "package sqlite\n\nfunc (t transaction) List(scope domain.SpaceScope) { t.tx.Select(&rows, `SELECT id FROM orders WHERE x = ?`, 1) }",
		"internal/adapter/sqlite/migrations/0001_a.sql": "CREATE TABLE orders (",
		"internal/adapter/sqlite/migrations/0002_b.sql": "CREATE TABLE bills (",
		"internal/adapter/sqlite/migrations/0003_c.sql": "DROP TABLE bills;",
		"cmd/app/main.go":                               "package main\n\nvar now = time.Now()\n",
	})
	if got != "" {
		t.Errorf("good code is refused:\n%s", got)
	}
}
