import { reloadApp } from '../platform'

export class RequestError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }

  get isRefusal(): boolean {
    return this.status >= 400 && this.status < 500
  }
}

const NO_CONNECTION = 'The server cannot be reached. Check your connection and try again.'

let tabPersonId = ''

export function setTabPerson(personId: string): void {
  tabPersonId = personId
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export async function request<Result>(method: Method, path: `/api/${string}`, body?: object): Promise<Result> {
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-App-Person': tabPersonId },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => {
    throw new RequestError(0, 'no_connection', NO_CONNECTION)
  })
  if (response.status === 204) return undefined as Result
  const answer: unknown = await response.json().catch(() => ({}))
  if (response.ok) return answer as Result
  const { code = 'unexpected', message = 'Something went wrong. Try again in a moment.' } = answer as {
    code?: string
    message?: string
  }
  if (code === 'account_changed') reloadApp()
  throw new RequestError(response.status, code, message)
}
