package main

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"os"
	"time"
)

const healthcheckPatience = 3 * time.Second

func checkHealth(ctx context.Context, _ []string) (err error) {
	ctx, cancel := context.WithTimeout(ctx, healthcheckPatience)
	defer cancel()
	address := valueOr(os.Getenv("APP_ADDRESS"), "127.0.0.1:8080")
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, "http://"+address+"/api/health", nil)
	if err != nil {
		return fmt.Errorf("ask the app: %w", err)
	}
	response, err := http.DefaultClient.Do(request)
	if err != nil {
		return fmt.Errorf("ask the app: %w", err)
	}
	defer func() { err = errors.Join(err, response.Body.Close()) }()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("the app is not well: status %d", response.StatusCode)
	}
	return nil
}
