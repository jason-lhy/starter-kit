package sqlite

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"app/internal/domain"
)

func (t transaction) findOne(row any, query string, args ...any) error {
	err := t.tx.Get(row, query, args...)
	if errors.Is(err, sql.ErrNoRows) {
		return domain.ErrNotFound
	}
	return err
}

func (t transaction) change(query string, args ...any) error {
	_, err := t.tx.Exec(query, args...)
	return err
}

func (t transaction) changeOne(query string, args ...any) error {
	result, err := t.tx.Exec(query, args...)
	if err != nil {
		return err
	}
	changed, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if changed == 0 {
		return domain.ErrNotFound
	}
	return nil
}

func mapRows[Row, Value any](rows []Row, toValue func(Row) Value) []Value {
	values := make([]Value, 0, len(rows))
	for _, row := range rows {
		values = append(values, toValue(row))
	}
	return values
}

func scopeArgument(scope domain.SpaceScope) (string, error) {
	spaceIDs, err := json.Marshal(append([]string{}, scope.SpaceIDs()...))
	if err != nil {
		return "", fmt.Errorf("write scope: %w", err)
	}
	return string(spaceIDs), nil
}

func toMillis(moment time.Time) int64 {
	return moment.UnixMilli()
}

func fromMillis(millis int64) time.Time {
	return time.UnixMilli(millis).UTC()
}
