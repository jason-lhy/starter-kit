package main

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
)

type sourceFile struct {
	path   string
	layer  string
	isTest bool
	set    *token.FileSet
	tree   *ast.File
}

type problem struct {
	path    string
	line    int
	message string
}

func (p problem) String() string {
	return fmt.Sprintf("%s:%d: %s", p.path, p.line, p.message)
}

func (f sourceFile) problemAt(node ast.Node, message string) problem {
	return problem{path: f.path, line: f.set.Position(node.Pos()).Line, message: message}
}

type rule func(sourceFile) []problem

func checkProject(root string) ([]problem, error) {
	files, err := parseFiles(root)
	if err != nil {
		return nil, err
	}
	tables, problems, err := readTables(root)
	if err != nil {
		return nil, err
	}
	rules := []rule{checkImports, checkCalls, checkTests, checkSize, checkSQL(tables)}
	for _, file := range files {
		for _, rule := range rules {
			problems = append(problems, rule(file)...)
		}
	}
	return problems, nil
}

func parseFiles(root string) ([]sourceFile, error) {
	var files []sourceFile
	err := filepath.WalkDir(root, func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() && name != root && slices.Contains([]string{"node_modules", "rules", ".git", "dist"}, entry.Name()) {
			return filepath.SkipDir
		}
		if entry.IsDir() || !strings.HasSuffix(name, ".go") {
			return nil
		}
		relative, err := filepath.Rel(root, name)
		if err != nil {
			return err
		}
		set := token.NewFileSet()
		tree, err := parser.ParseFile(set, name, nil, parser.ParseComments)
		if err != nil {
			return err
		}
		relative = filepath.ToSlash(relative)
		files = append(files, sourceFile{
			path: relative, layer: path.Dir(relative), isTest: strings.HasSuffix(relative, "_test.go"), set: set, tree: tree,
		})
		return nil
	})
	return files, err
}

func readTables(root string) (map[string]string, []problem, error) {
	const list = "rules/tables.txt"
	content, err := os.ReadFile(filepath.Join(root, list))
	if err != nil {
		return nil, nil, err
	}
	tables := map[string]string{}
	var problems []problem
	for index, line := range strings.Split(strings.TrimSpace(string(content)), "\n") {
		table, kind, _ := strings.Cut(line, " ")
		if !slices.Contains([]string{"space", "people", "secret"}, kind) {
			problems = append(problems, problem{list, index + 1, `write "<table> space", "<table> people" or "<table> secret"`})
		}
		tables[table] = kind
	}
	migrations, err := filepath.Glob(filepath.Join(root, "internal/adapter/sqlite/migrations/*.sql"))
	if err != nil {
		return nil, nil, err
	}
	created := map[string]problem{}
	for _, name := range migrations {
		if err := followTables(name, created); err != nil {
			return nil, nil, err
		}
	}
	for table, place := range created {
		if tables[table] == "" {
			problems = append(problems, place)
		}
	}
	return tables, problems, nil
}

func followTables(name string, created map[string]problem) error {
	content, err := os.ReadFile(name)
	if err != nil {
		return err
	}
	forward, _, _ := strings.Cut(string(content), "-- +goose Down")
	for index, line := range strings.Split(forward, "\n") {
		if match := createdTable.FindStringSubmatch(line); match != nil {
			created[match[1]] = problem{
				"internal/adapter/sqlite/migrations/" + filepath.Base(name), index + 1,
				"the table " + match[1] + ` is not in rules/tables.txt. Add "` + match[1] + ` space" if its rows belong to a space`,
			}
		}
		if match := droppedTable.FindStringSubmatch(line); match != nil {
			delete(created, match[1])
		}
	}
	return nil
}
