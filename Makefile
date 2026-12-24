.PHONY: help setup dev ship approve format build pictures new-feature remove-example init

help:
	@echo "make setup                    once, after you copied this project"
	@echo "make dev                      start the app on this computer"
	@echo "make ship                     is it safe to ship? Runs every check"
	@echo "make approve                  the owner says yes to what only the owner decides"
	@echo "make new-feature NAME=orders  start a feature from its plan"
	@echo "make pictures                 take new pictures of the look, for the owner to compare"
	@echo "make format                   put all code in the one format"
	@echo "make init                     give the app its name and colour"
	@echo "make remove-example           take out the example feature Notes"

setup:
	node scripts/setup.mjs

dev:
	node scripts/dev.mjs

ship:
	@node rules/ship.mjs

approve:
	@node rules/approve.mjs

format:
	gofmt -w cmd internal web/*.go rules/go
	npm --prefix web run --silent format

build:
	npm --prefix web run --silent build -- --logLevel warn
	go build -trimpath -o bin/app ./cmd/app

pictures: build
	npm --prefix web run --silent pictures

new-feature:
	@node scripts/new-feature.mjs "$(NAME)"

remove-example:
	@node scripts/remove-example.mjs

init:
	@node scripts/init.mjs
