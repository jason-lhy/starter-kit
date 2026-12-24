package main

import (
	"errors"
	"fmt"
	"net"
	"net/url"
)

type config struct {
	address            string
	dataDir            string
	backupDir          string
	baseURL            string
	usesLocalSignIn    bool
	googleClientID     string
	googleClientSecret string
}

func readConfig(getenv func(string) string) (config, error) {
	config := config{
		address:            valueOr(getenv("APP_ADDRESS"), "127.0.0.1:8080"),
		dataDir:            valueOr(getenv("APP_DATA_DIR"), "data"),
		backupDir:          getenv("APP_BACKUP_DIR"),
		baseURL:            valueOr(getenv("APP_BASE_URL"), "http://127.0.0.1:8080"),
		usesLocalSignIn:    getenv("APP_LOCAL_SIGN_IN") == "true",
		googleClientID:     getenv("GOOGLE_CLIENT_ID"),
		googleClientSecret: getenv("GOOGLE_CLIENT_SECRET"),
	}
	return config, config.validate()
}

func (c config) callbackURL() string {
	return c.baseURL + "/auth/callback"
}

func (c config) validate() error {
	base, err := url.Parse(c.baseURL)
	if err != nil || base.Host == "" || base.Scheme+"://"+base.Host != c.baseURL {
		return fmt.Errorf("APP_BASE_URL must look like https://app.example.com, without a path: %q", c.baseURL)
	}
	host, _, err := net.SplitHostPort(c.address)
	if err != nil {
		return fmt.Errorf("APP_ADDRESS must look like 127.0.0.1:8080: %w", err)
	}
	isLocal := isThisComputer(base.Hostname())
	if c.usesLocalSignIn {
		if !isLocal || !isThisComputer(host) {
			return errors.New("APP_LOCAL_SIGN_IN lets anybody in without a password, so it works only on 127.0.0.1")
		}
		return nil
	}
	if !isLocal && base.Scheme != "https" {
		return errors.New("APP_BASE_URL must start with https://, or cookies could be read on the way")
	}
	if c.googleClientID == "" || c.googleClientSecret == "" {
		return errors.New("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are missing: see docs/setup.md")
	}
	return nil
}

func isThisComputer(host string) bool {
	return host == "localhost" || net.ParseIP(host).IsLoopback()
}

func valueOr(value, fallback string) string {
	if value == "" {
		return fallback
	}
	return value
}
