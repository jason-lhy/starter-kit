import { useState } from 'react'
import { useSignedInPerson, useSpaces, type Person, type Space } from '../api'
import {
  CentredCard,
  Frame,
  LoadedContent,
  NavigationButton,
  NavigationLink,
  NavigationList,
  Nothing,
  Page,
  Tabs,
} from '../ds'
import { PeoplePage } from '../features/people'
import { NewSpaceSheet } from '../features/spaces'
import { usePath } from '../platform'
import { Gallery } from './Gallery'
import { ProfileMenu } from './ProfileMenu'
import { SignInPage } from './SignInPage'
import { spaceFeatures } from './spaceFeatures'

export function App() {
  const me = useSignedInPerson()
  const path = usePath()
  if (path === '/gallery') return <Gallery />
  if (me.data) return <SignedInApp me={me.data} path={path} />
  if (me.data === null) return <SignInPage />
  return (
    <CentredCard>
      <LoadedContent from={me}>{() => null}</LoadedContent>
    </CentredCard>
  )
}

function SignedInApp({ me, path }: { me: Person; path: string }) {
  const spaces = useSpaces()
  const [isCreating, setIsCreating] = useState(false)
  const [area, spaceId = spaces.data?.[0]?.id, featurePath, itemId] = path.split('/').slice(1)
  const isSpacePath = area === '' || area === 'spaces'

  const navigation = (
    <NavigationList>
      <LoadedContent from={spaces}>
        {(loaded) => (
          <NavigationList>
            {loaded.map((space) => (
              <NavigationLink
                key={space.id}
                to={`/spaces/${space.id}`}
                icon={space.visibility === 'private' ? 'lock' : 'page'}
                isCurrent={isSpacePath && space.id === spaceId}
              >
                {space.name}
              </NavigationLink>
            ))}
          </NavigationList>
        )}
      </LoadedContent>
      <NavigationButton icon="add" onPress={() => setIsCreating(true)}>
        New space
      </NavigationButton>
      <NavigationLink to="/people" icon="person" isCurrent={area === 'people'}>
        People
      </NavigationLink>
    </NavigationList>
  )

  return (
    <Frame path={path} navigation={navigation} profile={<ProfileMenu me={me} />}>
      {area === 'people' && <PeoplePage me={me} />}
      {isSpacePath && (
        <LoadedContent from={spaces}>
          {(loaded) => (
            <OpenSpace
              key={spaceId}
              me={me}
              space={loaded.find((space) => space.id === spaceId)}
              featurePath={featurePath}
              itemId={itemId}
            />
          )}
        </LoadedContent>
      )}
      {!isSpacePath && area !== 'people' && <NothingHere />}
      <NewSpaceSheet isOpen={isCreating} onClose={() => setIsCreating(false)} />
    </Frame>
  )
}

interface OpenSpaceProps {
  me: Person
  space: Space | undefined
  featurePath: string | undefined
  itemId: string | undefined
}

function OpenSpace({ me, space, featurePath, itemId }: OpenSpaceProps) {
  const feature = featurePath ? spaceFeatures.find(({ path }) => path === featurePath) : spaceFeatures[0]
  if (!space || !feature) return <NothingHere />
  const tabs = (
    <Tabs
      label={space.name}
      current={feature.label}
      tabs={spaceFeatures.map(({ path, label }) => ({ to: `/spaces/${space.id}/${path}`, label }))}
    />
  )
  return <feature.SpacePage key={feature.path} space={space} me={me} tabs={tabs} itemId={itemId} />
}

function NothingHere() {
  return (
    <Page title="Nothing here">
      <Nothing
        icon="warning"
        title="This page does not exist, or you cannot see it"
        hint="The link may be old, or somebody may have changed who can see it. Choose a space at the side."
      />
    </Page>
  )
}
