# Settings of the repository

What is configured on GitHub, so it can be checked and restored. Everything else is in `.github/`.

## Who can do what

| Action              | Who                                                                                                      |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| Open an issue       | Everyone, with a form                                                                                    |
| Open a pull request | Collaborators, Dependabot and the workflow for weapon data                                               |
| Merge into `main`   | The owner. Collaborators need the owner's review                                                         |
| Push to `main`      | Nobody                                                                                                   |
| Fork                | Everyone. GitHub cannot turn that off for a public repository, but a fork cannot open pull requests here |

## Rulesets

Each file in `.github/rulesets` is one ruleset. GitHub does not read them by itself, so apply a change with the command below.

| File                 | What it does                                                                                     | Exceptions                                            |
| -------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `main.json`          | Changes only come through squashed pull requests with passing checks. No force push, no deletion | None, also not for the owner                          |
| `review.json`        | One review by the code owner, again after new commits, and all conversations resolved            | The owner, who cannot review their own pull requests  |
| `code-scanning.json` | CodeQL finds no errors and no security problems rated high or worse                              | The owner can skip it on a pull request, with a click |
| `release-tags.json`  | Tags such as `v2.0.0` can neither be moved nor deleted                                           | None                                                  |

CI reports to `main.json` as one check, "All checks". Jobs in `ci.yml` can change without touching the ruleset.

```sh
repo=repos/nilsbtr/dim-wishlist-editor
gh api $repo/rulesets --jq '.[] | "\(.id) \(.name)"'                       # find the id
gh api -X PUT $repo/rulesets/<id> --input .github/rulesets/main.json       # change one
gh api -X POST $repo/rulesets --input .github/rulesets/main.json           # create one
```

## Other settings

- **Merging:** squash only. The title of the pull request becomes the commit. Branches are deleted afterwards, and auto-merge is allowed.
- **Actions:** only those by GitHub and `pnpm/action-setup`, pinned to a full commit hash. Dependabot keeps the hashes up to date. The token can only read unless a job asks for more. Workflows of outsiders always wait for approval.
- **Weapon data:** Actions may create pull requests, which `weapon-data.yml` needs. CI only starts there after a click on "Approve workflows to run".
- **Security:** CodeQL for the code and the workflows, Dependabot alerts and updates, secret scanning that blocks a push, private reports.
- **Off:** wiki, projects, discussions.

## Open it for contributions

1. Let everyone open pull requests: `gh api -X PATCH repos/nilsbtr/dim-wishlist-editor -f pull_request_creation_policy=all`
2. Remove the first paragraph of `.github/CONTRIBUTING.md` and the sentence about it in the `README.md`.
3. Label a few issues with `good first issue`.

Reviews, checks and the approval of workflows are already set up for it. If it gets too much, `-f pull_request_creation_policy=collaborators_only` closes it again.
