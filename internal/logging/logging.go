package logging

import (
	"log/slog"
	"os"
)

var output = slog.New(slog.NewTextHandler(os.Stderr, nil))

type Field struct {
	attribute slog.Attr
}

func Route(pattern string) Field { return Field{slog.String("route", pattern)} }

func File(path string) Field { return Field{slog.String("file", path)} }

func Address(address string) Field { return Field{slog.String("address", address)} }

func Version(version string) Field { return Field{slog.String("version", version)} }

func Info(event string, fields ...Field) {
	output.Info(event, attributes(fields)...)
}

func Failure(event string, err error, fields ...Field) {
	output.Error(event, append(attributes(fields), slog.Any("error", err))...)
}

func attributes(fields []Field) []any {
	attributes := make([]any, 0, len(fields)+1)
	for _, field := range fields {
		attributes = append(attributes, field.attribute)
	}
	return attributes
}
