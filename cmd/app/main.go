package main

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"syscall"
)

var version = "development"

type command struct {
	name string
	hint string
	run  func(ctx context.Context, args []string) error
}

var commands = []command{
	{"serve", "start the app", serve},
	{"invite-admin", "invite the first admin: invite-admin <email>", inviteAdmin},
	{"backup", "write a checked copy of all data: backup <folder>", backUp},
	{"restore", "put a backup into an empty data folder: restore <backup file>", restore},
	{"healthcheck", "ask the running app whether it is well", checkHealth},
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	if err := runCommand(ctx, os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func runCommand(ctx context.Context, args []string) error {
	if len(args) > 0 {
		for _, command := range commands {
			if command.name == args[0] {
				return command.run(ctx, args[1:])
			}
		}
	}
	fmt.Fprintln(os.Stderr, "Commands:")
	for _, command := range commands {
		fmt.Fprintf(os.Stderr, "  %-13s %s\n", command.name, command.hint)
	}
	return fmt.Errorf("choose one of these commands")
}
