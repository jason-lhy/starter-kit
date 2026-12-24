package main

import (
	"go/ast"
	"path"
	"strings"
)

type refusedCall struct {
	name    string
	except  []string
	message string
}

var refusedCalls = []refusedCall{
	{"time.Now", []string{"cmd/app/*"}, "take the time as an argument or from Dependencies.Now, so that a test can set it"},
	{"time.Sleep", nil, "do not wait for a fixed time. Wait for what should happen"},
	{"http.Error", nil, "return the error. internal/adapter/http/errors.go turns it into an answer without internal text"},
	{"json.NewDecoder", []string{"internal/adapter/http/json.go"}, "read a request with readJSON, which limits its size and refuses unknown fields"},
	{"json.Unmarshal", []string{"internal/apptest/*"}, "read a request with readJSON, which limits its size and refuses unknown fields"},
	{"fmt.Print", []string{"cmd/app/*"}, "write a log line with internal/logging"},
	{"fmt.Printf", []string{"cmd/app/*"}, "write a log line with internal/logging"},
	{"fmt.Println", []string{"cmd/app/*"}, "write a log line with internal/logging"},
	{"context.Background", []string{"cmd/app/main.go"}, "pass on the context you were given, so that a cancelled request stops"},
	{"panic", nil, "return an error"},
	{"mux.Handle", nil, "add the route to routes.go, where it says who may use it"},
	{"http.Handle", nil, "add the route to routes.go, where it says who may use it"},
	{"http.HandleFunc", nil, "add the route to routes.go, where it says who may use it"},
	{"mux.HandleFunc", []string{"internal/adapter/http/server.go"}, "add the route to routes.go, where it says who may use it"},
}

func checkCalls(file sourceFile) []problem {
	if file.isTest {
		return nil
	}
	var problems []problem
	ast.Inspect(file.tree, func(node ast.Node) bool {
		switch node := node.(type) {
		case *ast.GoStmt:
			if file.layer != "cmd/app" {
				problems = append(problems, file.problemAt(node, "nothing runs in the background outside cmd/app: its errors would be lost and a stop would cut it off"))
			}
		case *ast.CallExpr:
			problems = append(problems, checkCall(file, node)...)
		}
		return true
	})
	return problems
}

func checkCall(file sourceFile, call *ast.CallExpr) []problem {
	name := nameOf(call.Fun)
	if strings.HasSuffix(name, ".Error") && len(call.Args) == 0 && file.layer == "internal/adapter/http" {
		return []problem{file.problemAt(call, "never send the text of an error to the browser. Use domain.Refuse for a text that people may read")}
	}
	for _, refused := range refusedCalls {
		if name == refused.name && !matchesAny(refused.except, file.path) {
			return []problem{file.problemAt(call, name+": "+refused.message)}
		}
	}
	return nil
}

func matchesAny(patterns []string, name string) bool {
	for _, pattern := range patterns {
		if isMatch, err := path.Match(pattern, name); err == nil && isMatch {
			return true
		}
	}
	return false
}

func nameOf(expression ast.Expr) string {
	switch expression := expression.(type) {
	case *ast.Ident:
		return expression.Name
	case *ast.SelectorExpr:
		return nameOf(expression.X) + "." + expression.Sel.Name
	}
	return ""
}

func checkTests(file sourceFile) []problem {
	if !file.isTest {
		return nil
	}
	var problems []problem
	ast.Inspect(file.tree, func(node ast.Node) bool {
		call, isCall := node.(*ast.CallExpr)
		if !isCall {
			return true
		}
		switch nameOf(call.Fun) {
		case "t.Skip", "t.Skipf", "t.SkipNow":
			problems = append(problems, file.problemAt(call, "a test that is skipped protects nothing. Repair it, or ask the owner to delete it"))
		case "time.Sleep":
			problems = append(problems, file.problemAt(call, "do not wait for a fixed time. Wait for what should happen"))
		}
		return true
	})
	return problems
}
