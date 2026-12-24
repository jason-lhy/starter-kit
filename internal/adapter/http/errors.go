package httpadapter

import (
	"context"
	"errors"
	"net/http"

	"app/internal/domain"
	"app/internal/logging"
)

var (
	errAccountChanged = errors.New("somebody else has signed in in this browser")
	errBodyTooLarge   = errors.New("request body too large")
)

type errorAnswer struct {
	reason  error
	status  int
	code    string
	message string
}

var errorAnswers = []errorAnswer{
	{domain.ErrNotSignedIn, http.StatusUnauthorized, "not_signed_in", "You are signed out. Sign in again."},
	{domain.ErrForbidden, http.StatusForbidden, "forbidden", "You are not allowed to do this."},
	{domain.ErrNotFound, http.StatusNotFound, "not_found", "This does not exist, or you cannot see it."},
	{domain.ErrInvalidInput, http.StatusBadRequest, "invalid_input", "The server did not understand this. Reload the page and try again."},
	{domain.ErrAlreadyExists, http.StatusConflict, "already_exists", "This exists already."},
	{domain.ErrChangedMeanwhile, http.StatusConflict, "changed_meanwhile", "Somebody else changed this meanwhile."},
	{errAccountChanged, http.StatusConflict, "account_changed", "Somebody else has signed in in this browser. Nothing was saved."},
	{errBodyTooLarge, http.StatusRequestEntityTooLarge, "too_large", "This is too large to save."},
}

var unexpectedError = errorAnswer{
	status:  http.StatusInternalServerError,
	code:    "unexpected",
	message: "Something went wrong on the server. Nothing was saved. Try again in a moment.",
}

func answerFor(err error) errorAnswer {
	for _, answer := range errorAnswers {
		if errors.Is(err, answer.reason) {
			var refusal *domain.Refusal
			if errors.As(err, &refusal) {
				answer.message = refusal.Message
			}
			return answer
		}
	}
	return unexpectedError
}

func writeError(w http.ResponseWriter, pattern string, err error) {
	if errors.Is(err, context.Canceled) {
		return
	}
	answer := answerFor(err)
	if answer.status >= http.StatusInternalServerError {
		logging.Failure("request failed", err, logging.Route(pattern))
	}
	body := map[string]string{"code": answer.code, "message": answer.message}
	if err := writeJSON(w, answer.status, body); err != nil {
		logging.Failure("answer not sent", err, logging.Route(pattern))
	}
}
