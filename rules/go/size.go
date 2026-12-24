package main

import (
	"fmt"
	"go/ast"
	"go/token"
)

const (
	maxFileLines     = 500
	maxFunctionLines = 60
	maxParameters    = 4
	maxPaths         = 25
)

func checkSize(file sourceFile) []problem {
	var problems []problem
	if lines := file.set.Position(file.tree.End()).Line; lines > maxFileLines {
		problems = append(problems, file.problemAt(file.tree.Name, fmt.Sprintf("the file has %d lines, at most %d. Split it by purpose", lines, maxFileLines)))
	}
	for _, declaration := range file.tree.Decls {
		if function, isFunction := declaration.(*ast.FuncDecl); isFunction && function.Body != nil {
			problems = append(problems, checkFunctionSize(file, function)...)
		}
	}
	return problems
}

func checkFunctionSize(file sourceFile, function *ast.FuncDecl) []problem {
	var problems []problem
	name := function.Name.Name
	lines := file.set.Position(function.End()).Line - file.set.Position(function.Pos()).Line + 1
	if lines > maxFunctionLines {
		problems = append(problems, file.problemAt(function, fmt.Sprintf("%s has %d lines, at most %d. Give a part of it a name of its own", name, lines, maxFunctionLines)))
	}
	if count := function.Type.Params.NumFields(); count > maxParameters {
		problems = append(problems, file.problemAt(function, fmt.Sprintf("%s takes %d values, at most %d. Pass one struct with names", name, count, maxParameters)))
	}
	if paths := countPaths(function); paths > maxPaths {
		problems = append(problems, file.problemAt(function, fmt.Sprintf("%s has %d ways through it, at most %d. Give a part of it a name of its own", name, paths, maxPaths)))
	}
	return problems
}

func countPaths(function *ast.FuncDecl) int {
	paths := 1
	ast.Inspect(function.Body, func(node ast.Node) bool {
		switch node := node.(type) {
		case *ast.IfStmt, *ast.ForStmt, *ast.RangeStmt, *ast.CaseClause, *ast.CommClause:
			paths++
		case *ast.BinaryExpr:
			if node.Op == token.LAND || node.Op == token.LOR {
				paths++
			}
		}
		return true
	})
	return paths
}
