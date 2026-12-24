package application

import (
	"crypto/rand"
	"time"

	"app/internal/domain"
)

type Dependencies struct {
	Store    domain.Store
	Provider domain.IdentityProvider
	Now      func() time.Time
}

type App struct {
	SignIn      *SignInService
	People      *PeopleService
	Invitations *InvitationService
	Spaces      *SpaceService
	Notes       *NoteService
}

func New(deps Dependencies) *App {
	return &App{
		SignIn:      &SignInService{deps},
		People:      &PeopleService{deps},
		Invitations: &InvitationService{deps},
		Spaces:      &SpaceService{deps},
		Notes:       &NoteService{deps},
	}
}

func newID(prefix string) string {
	return prefix + "_" + rand.Text()
}
