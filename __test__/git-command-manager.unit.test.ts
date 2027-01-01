import {logStream} from '../lib/git-command-manager'

describe('git command manager tests', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('logs text that is split between chunks as plain text', () => {
    const writeSpy = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true)
    const stream = logStream()

    for (const chunk of [':', ':a::b', '#', '#', '[c]']) stream.write(chunk)

    const log = writeSpy.mock.calls.map(([text]) => text.toString()).join('')
    expect(log).toEqual(': :a: :b## [c]')
  })
})
