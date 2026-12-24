package main

import (
	"go/ast"
	"go/token"
	"regexp"
	"slices"
	"strings"
)

var (
	createdTable = regexp.MustCompile(`(?i)CREATE TABLE (?:IF NOT EXISTS )?(\w+)`)
	droppedTable = regexp.MustCompile(`(?i)DROP TABLE (?:IF EXISTS )?(\w+)`)
	readTable    = regexp.MustCompile(`(?i)\b(?:FROM|JOIN)\s+(\w+)`)
)

var queryArgument = map[string]int{
	"findOne": 1, "change": 0, "changeOne": 0,
	"Get": 1, "Select": 1, "Exec": 0, "Query": 0, "QueryRow": 0, "Queryx": 0, "QueryRowx": 0,
	"GetContext": 2, "SelectContext": 2, "ExecContext": 1, "QueryContext": 1, "QueryRowContext": 1,
	"MustExec": 0, "NamedExec": 0, "NamedQuery": 0, "Prepare": 0, "Preparex": 0,
}

var sqlHelpers = []string{"findOne", "change", "changeOne"}

func checkSQL(tables map[string]string) rule {
	return func(file sourceFile) []problem {
		if file.layer != "internal/adapter/sqlite" || file.isTest {
			return nil
		}
		var problems []problem
		for _, declaration := range file.tree.Decls {
			function, isFunction := declaration.(*ast.FuncDecl)
			if !isFunction || function.Body == nil || slices.Contains(sqlHelpers, function.Name.Name) {
				continue
			}
			problems = append(problems, checkFixedSQL(file, function)...)
			problems = append(problems, checkScope(file, function, tables)...)
		}
		return problems
	}
}

func checkFixedSQL(file sourceFile, function *ast.FuncDecl) []problem {
	var problems []problem
	ast.Inspect(function.Body, func(node ast.Node) bool {
		call, isCall := node.(*ast.CallExpr)
		if !isCall {
			return true
		}
		selector, isSelector := call.Fun.(*ast.SelectorExpr)
		if !isSelector {
			return true
		}
		index, isQuery := queryArgument[selector.Sel.Name]
		if !isQuery || len(call.Args) <= index {
			return true
		}
		if literal, isLiteral := call.Args[index].(*ast.BasicLit); !isLiteral || literal.Kind != token.STRING {
			problems = append(problems, file.problemAt(call, "write the SQL as one fixed text in the call and give values as ?. SQL that is put together can be abused"))
		}
		return true
	})
	return problems
}

func checkScope(file sourceFile, function *ast.FuncDecl, tables map[string]string) []problem {
	if takesScope(function) {
		return nil
	}
	var problems []problem
	ast.Inspect(function.Body, func(node ast.Node) bool {
		literal, isLiteral := node.(*ast.BasicLit)
		if !isLiteral || literal.Kind != token.STRING || !strings.Contains(strings.ToUpper(literal.Value), "SELECT") {
			return true
		}
		for _, match := range readTable.FindAllStringSubmatch(literal.Value, -1) {
			if tables[match[1]] == "space" {
				problems = append(problems, file.problemAt(literal, function.Name.Name+" reads "+match[1]+" without a domain.SpaceScope, so it could show rows of a space that the person cannot see"))
			}
		}
		return true
	})
	return problems
}

func takesScope(function *ast.FuncDecl) bool {
	for _, parameter := range function.Type.Params.List {
		if nameOf(parameter.Type) == "domain.SpaceScope" {
			return true
		}
	}
	return false
}
