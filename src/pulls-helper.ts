import * as core from '@actions/core'
import {Octokit} from '@octokit/core'
import {inspect} from 'util'

export class PullsHelper {
  private octokit: InstanceType<typeof Octokit>

  constructor(token: string) {
    this.octokit = new Octokit({
      auth: `${token}`,
      baseUrl: process.env['GITHUB_API_URL'] || 'https://api.github.com'
    })
  }

  async get(
    repository: string,
    head: string,
    headOwner: string,
    base: string,
    includeLabels: string[],
    excludeLabels: string[],
    excludeDrafts: boolean
  ): Promise<Pull[]> {
    const [owner, repo] = repository.split('/')
    const params: {
      owner: string
      repo: string
      head?: string
      base?: string
      cursor?: string
    } = {
      owner: owner,
      repo: repo
    }
    if (head.length > 0) params.head = head
    if (base.length > 0) params.base = base

    const pulls: Pulls = {
      repository: {
        pullRequests: {
          edges: [],
          pageInfo: {
            hasNextPage: false
          }
        }
      }
    }
    let cursor: string | undefined = undefined

    do {
      const query = `query Pulls($owner: String!, $repo: String!, $head: String, $base: String, $cursor: String) {
        repository(owner:$owner, name:$repo) {
          pullRequests(first: 100, states: OPEN, headRefName: $head, baseRefName: $base, after: $cursor) {
            edges {
              cursor
              node {
                baseRefName
                headRefName
                headRepository {
                  nameWithOwner
                  url
                }
                headRepositoryOwner {
                  login
                }
                isDraft
                labels(first: 100) {
                  nodes {
                    name
                  }
                }
                maintainerCanModify
              }
            }
            pageInfo {
              hasNextPage
            }
          }
        }
      }`
      params.cursor = cursor
      const result = await this.octokit.graphql<Pulls>(query, params)
      pulls.repository.pullRequests.edges.push(
        ...result.repository.pullRequests.edges
      )
      const pageInfo = result.repository.pullRequests.pageInfo
      cursor = pageInfo.hasNextPage
        ? result.repository.pullRequests.edges[
            result.repository.pullRequests.edges.length - 1
          ].cursor
        : undefined
    } while (cursor)

    core.debug(`Pulls: ${inspect(pulls.repository.pullRequests.edges)}`)

    const filteredPulls = pulls.repository.pullRequests.edges
      .map(p => {
        if (
          // Filter out pull requests where the head repo and/or branch has been deleted prematurely
          p.node.headRepository &&
          // Filter on head owner since the query only filters on head ref
          (headOwner.length == 0 ||
            p.node.headRepositoryOwner.login == headOwner) &&
          // Filter heads from forks where 'maintainer can modify' is false
          (p.node.headRepositoryOwner.login == owner ||
            p.node.maintainerCanModify) &&
          // Filter out pull requests that do not have labels in the include list
          (includeLabels.length == 0 ||
            p.node.labels.nodes.some(function (value: Label): boolean {
              // At least one label is in the include list
              return includeLabels.includes(value.name)
            })) &&
          // Filter out pull requests with labels in the exclude list
          p.node.labels.nodes.every(function (value: Label): boolean {
            // Every label is not in the exclude list
            return !excludeLabels.includes(value.name)
          }) &&
          // Filter out drafts if set to exclude
          (!excludeDrafts || p.node.isDraft == false)
        ) {
          return new Pull(
            p.node.baseRefName,
            p.node.headRepository.url,
            p.node.headRepository.nameWithOwner,
            p.node.headRefName
          )
        }
      })
      .filter(notUndefined)
    core.debug(`filteredPulls: ${inspect(filteredPulls)}`)

    return filteredPulls
  }
}

type Label = {
  name: string
}

type Edge = {
  cursor: string
  node: {
    baseRefName: string
    headRefName: string
    headRepository: {
      nameWithOwner: string
      url: string
    }
    headRepositoryOwner: {
      login: string
    }
    isDraft: boolean
    labels: {
      nodes: Label[]
    }
    maintainerCanModify: boolean
  }
}

type Pulls = {
  repository: {
    pullRequests: {
      edges: Edge[]
      pageInfo: {
        hasNextPage: boolean
      }
    }
  }
}

export class Pull {
  baseRef: string
  headRepoUrl: string
  headRepoName: string
  headRef: string
  constructor(
    baseRef: string,
    headRepoUrl: string,
    headRepoName: string,
    headRef: string
  ) {
    this.baseRef = baseRef
    this.headRepoUrl = headRepoUrl
    this.headRepoName = headRepoName
    this.headRef = headRef
  }
}

function notUndefined<T>(x: T | undefined): x is T {
  return x !== undefined
}
