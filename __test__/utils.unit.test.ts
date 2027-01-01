import {Octokit} from '@octokit/core'
import * as utils from '../lib/utils'

// Returns the error that Octokit throws when it sends a request with this fetch
async function getOctokitError(
  fetch: () => Promise<unknown>
): Promise<unknown> {
  const octokit = new Octokit({
    baseUrl: 'https://ghe.example.com/api/v3',
    request: {fetch}
  })
  return octokit.graphql('{viewer {login}}').catch(error => error)
}

// Fails as Node.js does, with the reason in the cause's message. If a host has
// several addresses, the cause is an AggregateError and its message is empty.
function failToConnect(reason: string): () => Promise<unknown> {
  return async () => {
    throw Object.assign(new TypeError('fetch failed'), {
      cause: new Error(reason)
    })
  }
}

describe('utils tests', () => {
  it('names the URL when there is no reason for a failed connection', async () => {
    const error = await getOctokitError(failToConnect(''))

    expect(utils.getErrorMessage(error)).toEqual(
      'Failed to connect to https://ghe.example.com/api/graphql'
    )
  })

  it('keeps the reason for a failed connection when there is one', async () => {
    const reason = 'connect ECONNREFUSED 10.0.0.1:443'
    const error = await getOctokitError(failToConnect(reason))

    expect(utils.getErrorMessage(error)).toEqual(reason)
  })

  it('does not report an empty error response as a failed connection', async () => {
    const error = await getOctokitError(async () => ({
      status: 503,
      headers: new Map(),
      text: async () => ''
    }))

    expect(utils.getErrorMessage(error)).not.toContain('Failed to connect')
  })

  it('puts a space inside the start of a workflow command', () => {
    expect(utils.escapeCommands('::warning::text')).toEqual(': :warning: :text')
    expect(utils.escapeCommands('a\r:::b')).toEqual('a\r: : :b')
    expect(utils.escapeCommands('a ##[b]c')).toEqual('a ## [b]c')
    expect(utils.escapeCommands('###[b]')).toEqual('### [b]')
  })

  it('does not put a space in any other text', () => {
    const text = 'main: 1 file, #2 [ok] # [x]'
    expect(utils.escapeCommands(text)).toEqual(text)
  })
})
