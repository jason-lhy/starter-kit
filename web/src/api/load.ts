import { QueryCache, QueryClient, useQuery } from '@tanstack/react-query'
import { request, RequestError } from './client'

export const SIGNED_IN_PERSON = 'signed-in person'

const PAUSE_BEFORE_RETRY = 1500

function isRefusal(error: Error | null): boolean {
  return error instanceof RequestError && error.isRefusal
}

function leaveWhenSignedOut(error: Error): void {
  if (error instanceof RequestError && error.status === 401) forgetSignedInPerson()
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: leaveWhenSignedOut }),
  defaultOptions: {
    queries: {
      retry: (failures, error) => failures < 2 && !isRefusal(error),
      retryDelay: PAUSE_BEFORE_RETRY,
      networkMode: 'always',
    },
  },
})

export function forgetSignedInPerson(): void {
  queryClient.setQueryData([SIGNED_IN_PERSON], null)
  queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== SIGNED_IN_PERSON })
}

export interface Load<Data> {
  data: Data | undefined
  error: Error | null
  refetch: () => Promise<unknown>
}

export function useLoad<Data>(path: `/api/${string}`): Load<Data> {
  const { data, error, refetch } = useQuery({ queryKey: [path], queryFn: () => request<Data>('GET', path) })
  return { data: isRefusal(error) ? undefined : data, error, refetch }
}

type ChangeMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function change<Result = void>(
  method: ChangeMethod,
  path: `/api/${string}`,
  body?: object,
): Promise<Result> {
  try {
    return await request<Result>(method, path, body)
  } finally {
    await queryClient.invalidateQueries()
  }
}
