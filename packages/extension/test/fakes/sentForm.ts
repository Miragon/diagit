/** Reads the form fields of a request that the code under test sent through a fetch mock. */
export function sentForm(init: RequestInit | undefined): URLSearchParams {
  const body = init?.body
  if (typeof body !== 'string') {
    throw new TypeError('Expected a form-encoded string body')
  }
  return new URLSearchParams(body)
}
