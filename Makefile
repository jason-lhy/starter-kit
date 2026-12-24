.PHONY: help setup dev ship format build pictures proof pull-request new-feature remove-example init

help:
	@echo "make setup                    once, after you copied this project"
	@echo "make dev                      start the app on this computer"
	@echo "make ship                     is it safe to ship? Runs every check"
	@echo "make new-feature NAME=orders  start a feature from its plan"
	@echo "make proof                    record what every feature does, to watch it"
	@echo "make pull-request TITLE=...   send this branch to GitHub or GitLab, with the proof attached"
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

format:
	gofmt -w cmd internal web/*.go rules/go
	npm --prefix web run --silent format

build:
	npm --prefix web run --silent build -- --logLevel warn
	go build -trimpath -o bin/app ./cmd/app

pictures: build
	npm --prefix web run --silent pictures

proof: build
	@node rules/record-proof.mjs --all

pull-request:
	@node scripts/pull-request.mjs "$(TITLE)"

new-feature:
	@node scripts/new-feature.mjs "$(NAME)"

remove-example:
	@node scripts/remove-example.mjs

init:
	@node scripts/init.mjs
