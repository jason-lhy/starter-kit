package httpadapter

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"

	"app/internal/domain"
)

const maxBodyBytes = 1 << 20

func readJSON[Body any](w http.ResponseWriter, r *http.Request) (Body, error) {
	var body Body
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	decoder.DisallowUnknownFields()
	err := decoder.Decode(&body)
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		return body, errBodyTooLarge
	}
	if err != nil {
		return body, fmt.Errorf("%w: %w", domain.ErrInvalidInput, err)
	}
	return body, nil
}

func writeJSON(w http.ResponseWriter, status int, body any) error {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	return json.NewEncoder(w).Encode(body)
}

func writeNothing(w http.ResponseWriter) error {
	w.WriteHeader(http.StatusNoContent)
	return nil
}
