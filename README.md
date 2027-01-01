# Rebase
[![CI](https://github.com/peter-evans/rebase/workflows/CI/badge.svg)](https://github.com/peter-evans/rebase/actions?query=workflow%3ACI)
[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-Rebase%20Pulls-blue.svg?colorA=24292e&colorB=0366d6&style=flat&longCache=true&logo=data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAA4AAAAOCAYAAAAfSC3RAAAABHNCSVQICAgIfAhkiAAAAAlwSFlzAAAM6wAADOsB5dZE0gAAABl0RVh0U29mdHdhcmUAd3d3Lmlua3NjYXBlLm9yZ5vuPBoAAAERSURBVCiRhZG/SsMxFEZPfsVJ61jbxaF0cRQRcRJ9hlYn30IHN/+9iquDCOIsblIrOjqKgy5aKoJQj4O3EEtbPwhJbr6Te28CmdSKeqzeqr0YbfVIrTBKakvtOl5dtTkK+v4HfA9PEyBFCY9AGVgCBLaBp1jPAyfAJ/AAdIEG0dNAiyP7+K1qIfMdonZic6+WJoBJvQlvuwDqcXadUuqPA1NKAlexbRTAIMvMOCjTbMwl1LtI/6KWJ5Q6rT6Ht1MA58AX8Apcqqt5r2qhrgAXQC3CZ6i1+KMd9TRu3MvA3aH/fFPnBodb6oe6HM8+lYHrGdRXW8M9bMZtPXUji69lmf5Cmamq7quNLFZXD9Rq7v0Bpc1o/tp0fisAAAAASUVORK5CYII=)](https://github.com/marketplace/actions/rebase-pulls)

A GitHub action to rebase pull requests in a repository.

## Usage

The default behaviour of the action with no configured inputs is to check the current repository for rebaseable pull requests and rebase them.
Pull requests from forks are rebaseable only if they [allow edits from maintainers](https://docs.github.com/en/github/collaborating-with-issues-and-pull-requests/allowing-changes-to-a-pull-request-branch-created-from-a-fork).

```yml
      - uses: peter-evans/rebase@v4
```

### Token and permissions

For rebasing in the current repository, use the built-in `GITHUB_TOKEN` by default.
Grant the job `contents: write` to push rebased branches and `pull-requests: read` to list open pull requests.
Leave the `token` input unset to use `${{ github.token }}`.

```yml
name: Rebase
on: workflow_dispatch
jobs:
  rebase:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: read
    steps:
      - uses: peter-evans/rebase@v4
```

Use a fine-grained personal access token or a GitHub App installation token when rebasing in another repository, when a rebase push changes files under `.github/workflows`, or when pushes must trigger other workflows. Pushes made with `GITHUB_TOKEN` do not trigger `push` workflows.

Scope the custom token to the target repository and grant it **Contents: Read and write** and **Pull requests: Read-only**. Also grant **Workflows: Read and write** if the push updates workflow files. The job's `permissions` block only controls `GITHUB_TOKEN`, not the custom token.

This example uses a fine-grained personal access token stored as the `REBASE_TOKEN` secret. For a GitHub App, generate an installation token in an earlier step and pass its output to `token` instead.

```yml
name: Rebase with a custom token
on: workflow_dispatch
jobs:
  rebase:
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/rebase@v4
        with:
          token: ${{ secrets.REBASE_TOKEN }}
```

### Periodically rebase all pull requests

The simplest way to use this action is to schedule it to run periodically.

```yml
name: Rebase
on:
  schedule:
    - cron:  '0 0 * * *'
jobs:
  rebase:
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/rebase@v4
```

### Rebase all pull requests on push to the base branch

```yml
name: Rebase
on:
  push:
    branches: [main]
jobs:
  rebase:
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/rebase@v4
        with:
          base: main
```

### Exclude pull requests with specific labels

```yml
      - uses: peter-evans/rebase@v4
        with:
          exclude-labels: |
            no-rebase
            dependencies
```

### Exclude pull request forks with head filter

```yml
      - uses: peter-evans/rebase@v4
        with:
          head: 'my-org:*'
```

### Drop commits that were empty from the start

Pass `--no-keep-empty` through `rebase-options` to drop commits originally created with no changes when replaying a branch onto its updated base.
This option requires [Git 2.27 or later](https://github.com/git/git/blob/v2.27.0/Documentation/RelNotes/2.27.0.txt).

```yml
name: Rebase and drop empty commits
on: workflow_dispatch
jobs:
  rebase:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: read
    steps:
      - uses: peter-evans/rebase@v4
        with:
          rebase-options: --no-keep-empty
```

This option alone does not force a rebase. If Git determines that the branch is already up to date and skips the rebase, its empty commits remain.
If the rebase drops all commits from the pull request and the head branch ends up at the base commit, GitHub can leave the pull request open with no commits or changed files. If it stays open, close it manually only if no more commits are expected.
For example, this can happen to a new Copilot pull request that contains only its initial empty commit.

### Action inputs

| Name | Description | Default |
| --- | --- | --- |
| `token` | Token used to list pull requests and push rebased branches. See [Token and permissions](#token-and-permissions). | `GITHUB_TOKEN` (`github.token`) |
| `repository` | The target GitHub repository containing the pull request. | `github.repository` (Current repository) |
| `head` | Filter pull requests by head user or head organization and branch name in the format `user:ref-name` or `organization:ref-name`. Use the `*` wildcard match any ref. e.g. `my-org:new-script-format` or `octocat:*`. | |
| `base` | Filter pull requests by base branch name. Example: `gh-pages`. | |
| `include-labels` | A comma or newline separated list of pull request labels to include. Allows any labels if unspecified. | |
| `exclude-labels` | A comma or newline separated list of pull request labels to exclude. | |
| `exclude-drafts` | Exclude draft pull requests. | `false` |
| `rebase-options` | A comma or newline separated list of options to pass to the git rebase command. For example, `-Xtheirs`. | |

### Handling failures

Pull requests that cannot be rebased due to conflicts are skipped and must be rebased manually.
This does not cause the action to fail.

If any other error occurs for a pull request, such as a push being rejected because the token cannot update workflow files, the error is reported and the action continues with the remaining pull requests.
The action then fails once all pull requests have been processed.

### Rebase slash command

Use the following two workflows to add a `/rebase` slash command to pull request comments. The examples use a PAT stored as `secrets.PAT` to dispatch the command and add a reaction; those steps have their own permission requirements.
The [slash-command-dispatch](https://github.com/peter-evans/slash-command-dispatch) action makes sure that the command is only executable by users with `write` access to the repository.

```yml
name: Slash Command Dispatch
on:
  issue_comment:
    types: [created]
jobs:
  slashCommandDispatch:
    runs-on: ubuntu-latest
    steps:
      - name: Slash Command Dispatch
        uses: peter-evans/slash-command-dispatch@v3
        with:
          token: ${{ secrets.PAT }}
          commands: rebase
          permission: write
          issue-type: pull-request
```

```yml
name: rebase-command
on:
  repository_dispatch:
    types: [rebase-command]
jobs:
  rebase:
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/rebase@v4
        id: rebase
        with:
          head: ${{ github.event.client_payload.pull_request.head.label }}
      - name: Add reaction
        if: steps.rebase.outputs.rebased-count == 1
        uses: peter-evans/create-or-update-comment@v1
        with:
          token: ${{ secrets.PAT }}
          repository: ${{ github.event.client_payload.github.payload.repository.full_name }}
          comment-id: ${{ github.event.client_payload.github.payload.comment.id }}
          reaction-type: hooray
```

### Target other repositories

To rebase pull requests in another repository, use a custom token with the access described in [Token and permissions](#token-and-permissions).
This example uses a PAT stored as `secrets.PAT` with access to every repository in the matrix.

```yml
name: Rebase
on:
  schedule:
    - cron:  '0 0 * * *'
jobs:
  rebase:
    strategy:
      matrix:
        repo: ['my-org/repo1', 'my-org/repo2', 'my-org/repo3']
    runs-on: ubuntu-latest
    steps:
      - uses: peter-evans/rebase@v4
        with:
          token: ${{ secrets.PAT }}
          repository: ${{ matrix.repo }}
```

## Updating vendored checkout

Update the checkout tag in `package.json` and run `npm run vendor`. This
overwrites a local change that replaces the `uuid` package with
`crypto.randomUUID()`, so make it again. Keep the checkout runtime dependencies
in the root `package.json` at least as new as those in the vendored manifest,
then run `npm install --ignore-scripts`. Run `npm run build-checkout` before
`npm run build` and commit the rebuilt `dist/`.

## License

[MIT](LICENSE)
