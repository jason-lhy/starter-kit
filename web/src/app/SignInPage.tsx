import { useState } from 'react'
import { Banner, Button, CentredCard, Text } from '../ds'
import { openSignIn, takeQueryValue } from '../platform'

const REASONS: Record<string, string> = {
  expired: 'The sign-in took too long. Try again.',
  invitation_required: 'This account has no invitation. Ask an admin to invite exactly this email address.',
  suspended: 'Your access is suspended. Ask an admin.',
  email_not_verified: 'Google has not verified the email address of this account. Verify it there first.',
  provider_unavailable: 'Google does not answer at the moment. Try again in a few minutes.',
  failed: 'The sign-in did not work. Try again.',
}

export function SignInPage() {
  const [error] = useState(() => takeQueryValue('sign_in_error'))
  return (
    <CentredCard>
      <Text>Sign in with the account you were invited with.</Text>
      {error && <Banner isFailure>{REASONS[error] ?? 'The sign-in did not work. Try again.'}</Banner>}
      <Button kind="main" onPress={openSignIn}>
        Sign in
      </Button>
    </CentredCard>
  )
}
