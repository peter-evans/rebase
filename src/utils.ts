import * as core from '@actions/core'
import * as fs from 'fs'

// Puts a space inside '::' and '##[', so that the runner never takes the text for a workflow command.
// Use it for anything in the log that comes from somewhere else, such as commit messages.
export function escapeCommands(text: string): string {
  return text.replace(/:(?=:)|##(?=\[)/g, '$& ')
}

export function fileExistsSync(path: string): boolean {
  if (!path) {
    throw new Error("Arg 'path' must not be empty")
  }

  let stats: fs.Stats
  try {
    stats = fs.statSync(path)
  } catch (error) {
    if (hasErrorCode(error) && error.code === 'ENOENT') {
      return false
    }

    throw new Error(
      `Encountered an error when checking whether path '${path}' exists: ${getErrorMessage(
        error
      )}`
    )
  }

  if (!stats.isDirectory()) {
    return true
  }

  return false
}

export function getInputAsArray(
  name: string,
  options?: core.InputOptions
): string[] {
  return getStringAsArray(core.getInput(name, options))
}

function getStringAsArray(str: string): string[] {
  return str
    .split(/[\n,]+/)
    .map(s => s.trim())
    .filter(x => x !== '')
}

/* eslint-disable  @typescript-eslint/no-explicit-any */
function hasErrorCode(error: any): error is {code: string} {
  return typeof (error && error.code) === 'string'
}

// Octokit gives no reason when it can't connect to any of a host's addresses
function isBlankConnectionError(error: any): error is {request: {url: string}} {
  return error?.message === '' && !!error.request && !error.response
}

export function getErrorMessage(error: unknown): string {
  if (isBlankConnectionError(error)) {
    return `Failed to connect to ${error.request.url}`
  }
  if (error instanceof Error) return error.message
  return String(error)
}
