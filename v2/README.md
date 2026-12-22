# DIM Wishlist Editor

Create weapon wishlists for [Destiny Item Manager](https://destinyitemmanager.com) in the browser: pick the perks you want on a weapon, order them, mark rolls as good or trash, and load the result in DIM. Drop a random copy of a weapon to see what DIM will make of it.

Wishlists are stored in the browser. There is no account and no database. Publishing to GitHub is optional.

On the domain of the first version, the wishlists it saved in a browser are copied over on the first visit.

## Development

Needs Node 24 or newer and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:3100
```

| Command           | What it does                                                                                       |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| `pnpm check`      | Formatting, lint and types. `pnpm fix` repairs what it can                                         |
| `pnpm test`       | Unit tests, including the dataset and DIM's own parser                                             |
| `pnpm build`      | Production build                                                                                   |
| `pnpm e2e`        | Browser tests against that build, on desktop and phone. A stand-in for GitHub runs along with them |
| `pnpm data:fetch` | Downloads Bungie's manifest if there is a new one                                                  |
| `pnpm data:build` | Builds and validates the weapon dataset                                                            |

## Structure

```
data/         generated weapon dataset, committed
pipeline/     builds it from Bungie's manifest
src/
  domain/     rolls, stats, search, test drops and DIM's file format, without any framework
  storage/    wishlists in IndexedDB, undo history
  features/   the pages and windows
  server/     signing in to GitHub and publishing
  ui/         theme and shared components
  routes/     addresses
e2e/          browser tests
docs/         research behind the dataset
```

## Weapon data

The dataset is built from Bungie's manifest and committed, so the app never depends on Bungie's API while it runs. A daily workflow looks for a new manifest, builds and validates the dataset, and opens a pull request that lists new weapons and changed perks.

Bungie flags every perk as available, even impossible ones. Perks that no real weapon has are therefore marked as unlikely and hidden until asked for, based on [observed rolls](https://github.com/devinamar/d2-perk-popularity). [docs/research](docs/research/README.md) explains how the data was checked.

Enhanced perks are not perks of their own, because DIM treats both versions as the same. The dataset only keeps what the enhanced version changes, its text and its stats, and which weapons can really have it: the shared pools list it even for weapons without any upgrades.

Masterworks count in full, and on tiered weapons as on a copy of gear tier 5, where they improve several stats. The manifest does not say so in numbers, see [docs/research/masterworks.md](docs/research/masterworks.md).

## Publishing to GitHub

Users can sign in and publish a wishlist as an unlisted Gist, which gives them a permanent link for DIM. The feature stays hidden until the server has these variables:

| Variable               | Value                                                            |
| ---------------------- | ---------------------------------------------------------------- |
| `GITHUB_CLIENT_ID`     | From the GitHub OAuth app                                        |
| `GITHUB_CLIENT_SECRET` | From the GitHub OAuth app                                        |
| `SESSION_SECRET`       | Any long random text, for example from `openssl rand -base64 32` |

1. [Create an OAuth app](https://github.com/settings/applications/new) with the address of the site and the callback URL `<address>/auth/github/callback`. For development that is `http://localhost:3100/auth/github/callback`. Use separate apps for development and production.
2. Copy `.env.example` to `.env.local` and fill it in, or set the variables at your host.
3. Restart the server.

The app only asks for access to Gists. The token is kept in an encrypted cookie that scripts in the page cannot read, and nothing is stored on the server.
