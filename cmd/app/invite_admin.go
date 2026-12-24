package main

import (
	"context"
	"errors"
	"fmt"
	"time"

	"app/internal/adapter/sqlite"
	"app/internal/application"
	"app/internal/domain"
)

func inviteAdmin(ctx context.Context, args []string) (err error) {
	if len(args) != 1 {
		return errors.New("usage: app invite-admin <email>")
	}
	store, err := sqlite.Open(ctx, dataDirFromEnvironment())
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, store.Close()) }()
	app := application.New(application.Dependencies{Store: store, Now: time.Now})
	invitation, err := app.Invitations.InviteFirstAdmin(ctx, args[0])
	if errors.Is(err, domain.ErrActiveAdminExists) {
		fmt.Println("There is an admin already. They can invite others on the page People.")
		return nil
	}
	if err != nil {
		return err
	}
	fmt.Printf("%s can sign in as the first admin until %s.\n", invitation.Email, invitation.ExpiresAt.Format(time.RFC1123))
	return nil
}
