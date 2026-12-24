package main

import (
	"slices"
	"strconv"
	"strings"
)

const module = "app/"

type layer struct {
	own     []string
	foreign []string
	refused map[string]string
}

var (
	noNetwork = map[string]string{
		"net/http":     "only internal/adapter may use the network",
		"database/sql": "only internal/adapter/sqlite may use the database",
		"os":           "only adapters and cmd may touch files",
	}
	onlyLogging = map[string]string{
		"log":      "write a log line with internal/logging, which cannot log a cookie or a password",
		"log/slog": "write a log line with internal/logging, which cannot log a cookie or a password",
	}
)

var layers = map[string]layer{
	"internal/domain":           {refused: noNetwork},
	"internal/application":      {own: []string{"internal/domain"}, refused: noNetwork},
	"internal/logging":          {},
	"internal/adapter/sqlite":   {own: []string{"internal/domain"}, foreign: []string{"github.com/jmoiron/sqlx", "github.com/pressly/goose", "modernc.org/sqlite"}, refused: onlyLogging},
	"internal/adapter/identity": {own: []string{"internal/domain"}, foreign: []string{"github.com/coreos/go-oidc", "golang.org/x/oauth2"}, refused: onlyLogging},
	"internal/adapter/http":     {own: []string{"internal/domain", "internal/application", "internal/logging", "internal/adapter/identity"}, refused: onlyLogging},
	"cmd/app":                   {own: []string{"internal/domain", "internal/application", "internal/logging", "internal/adapter/http", "internal/adapter/identity", "internal/adapter/sqlite", "web"}, refused: onlyLogging},
	"web":                       {},
}

const testWorld = "internal/apptest"

func checkImports(file sourceFile) []problem {
	if file.isTest || file.layer == testWorld {
		return nil
	}
	allowed, isKnown := layers[file.layer]
	if !isKnown {
		return []problem{file.problemAt(file.tree.Name, "there is no layer "+file.layer+". Put the file in domain, application or an adapter. A new layer is a decision of the owner, in rules/go/layers.go")}
	}
	var problems []problem
	for _, spec := range file.tree.Imports {
		name, err := strconv.Unquote(spec.Path.Value)
		if err != nil {
			continue
		}
		if reason := refusal(allowed, name); reason != "" {
			problems = append(problems, file.problemAt(spec, file.layer+" cannot import "+name+": "+reason))
		}
	}
	return problems
}

func refusal(allowed layer, name string) string {
	if reason := allowed.refused[name]; reason != "" {
		return reason
	}
	if own, isOwn := strings.CutPrefix(name, module); isOwn {
		if slices.Contains(allowed.own, own) {
			return ""
		}
		return "a layer uses only the layers below it. Ask through an interface in internal/domain"
	}
	if !strings.Contains(strings.Split(name, "/")[0], ".") {
		return ""
	}
	for _, prefix := range allowed.foreign {
		if strings.HasPrefix(name, prefix) {
			return ""
		}
	}
	return "code from other people is used only in the adapter that needs it"
}
