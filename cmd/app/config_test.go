package main

import "testing"

func TestUnsafeSettingsAreRefused(t *testing.T) {
	google := map[string]string{"GOOGLE_CLIENT_ID": "id", "GOOGLE_CLIENT_SECRET": "secret"}
	for _, example := range []struct {
		name     string
		settings map[string]string
		accepted bool
	}{
		{"nothing set", nil, false},
		{"google on this computer", google, true},
		{"google on a server", with(google, "APP_BASE_URL", "https://app.example.com"), true},
		{"cookies in clear text", with(google, "APP_BASE_URL", "http://app.example.com"), false},
		{"base address with a path", with(google, "APP_BASE_URL", "https://app.example.com/x"), false},
		{"local sign-in here", with(nil, "APP_LOCAL_SIGN_IN", "true"), true},
		{"local sign-in for the network", with(with(nil, "APP_LOCAL_SIGN_IN", "true"), "APP_ADDRESS", "0.0.0.0:8080"), false},
		{"local sign-in for the internet", with(with(nil, "APP_LOCAL_SIGN_IN", "true"), "APP_BASE_URL", "https://app.example.com"), false},
	} {
		_, err := readConfig(func(name string) string { return example.settings[name] })
		if accepted := err == nil; accepted != example.accepted {
			t.Errorf("%s: %v", example.name, err)
		}
	}
}

func with(settings map[string]string, name, value string) map[string]string {
	changed := map[string]string{name: value}
	for other, otherValue := range settings {
		changed[other] = otherValue
	}
	return changed
}
