<img src="public/icon-192.png" width="88" alt="">

# DIM Wishlist Editor

Create weapon wishlists for [Destiny Item Manager](https://destinyitemmanager.com) in the browser: pick the perks you want on a weapon, order them, mark rolls as good or trash, and load the result in DIM. Drop a random copy of a weapon to see what DIM will make of it.

**[Open the editor](https://wishlist.punchedyou.de)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/editor-dark.jpg">
  <img src="docs/images/editor-light.jpg" alt="A weapon in the editor: its perks in columns with the chosen ones highlighted, its stats below, and the saved rolls beside them">
</picture>

Wishlists are stored in the browser, and there is no account. Only what you share or publish leaves it: a link lets friends work on a wishlist with you or look at it, and publishing to GitHub gives you a permanent link for DIM.

On the domain of the first version, the wishlists it saved in a browser are copied over on the first visit.

## Development

Needs Node 24 or newer and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:3100
```

| Command            | What it does                                                                                                          |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`       | Formatting, lint and types. `pnpm fix` repairs what it can                                                            |
| `pnpm test`        | Unit tests, including the dataset and DIM's own parser                                                                |
| `pnpm build`       | Production build                                                                                                      |
| `pnpm build:e2e`   | The same for the browser tests, with the address of their sync server                                                 |
| `pnpm e2e`         | Browser tests against that build, on desktop and phone. A stand-in for GitHub and the sync server run along with them |
| `pnpm sync`        | The sync server for shared wishlists, on this computer. Its address belongs into `.env.local`, see `.env.example`     |
| `pnpm data:fetch`  | Downloads Bungie's manifest if there is a new one                                                                     |
| `pnpm data:build`  | Builds and validates the weapon dataset                                                                               |
| `pnpm brand:build` | Builds the icon files and the picture for shared links from the logo                                                  |

## Structure

```
data/         generated weapon dataset, committed
pipeline/     builds it from Bungie's manifest
brand/        builds the icon files
src/
  domain/     rolls, stats, search, test drops and DIM's file format, without any framework
  storage/    wishlists in IndexedDB, undo history
  features/   the pages and windows
  server/     signing in to GitHub and publishing
  ui/         theme and shared components
  routes/     addresses
sync/         server for shared wishlists, a Cloudflare Worker
e2e/          browser tests
docs/         where the weapon data comes from, how stats are calculated, how sharing works, logo, settings of the repository
```

## Weapon data

The dataset is built from Bungie's manifest and committed, so the app never depends on Bungie's API while it runs. A daily workflow looks for a new manifest, builds and validates the dataset, and opens a pull request that lists new weapons and changed perks.

[docs](docs/README.md) describes all of it: the sources, how each field is filled, how stats are calculated, where they differ from destiny.report and DIM, and what to do if an update of the game stops the build.

## Sharing wishlists

Several people can work on one wishlist and see each other's changes right away. The server for it is a small Cloudflare Worker in `sync/`, and its free plan is enough. The feature stays hidden until the app is built with the address of that server in `VITE_SYNC_URL`.

[docs/sharing.md](docs/sharing.md) explains how it works, what the server stores, and how to run and deploy it.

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

## Contributing

Bug reports, corrections of weapon data and ideas are welcome as [issues](https://github.com/nilsbtr/dim-wishlist-editor/issues/new/choose). Pull requests from outside are closed for now, see [CONTRIBUTING](.github/CONTRIBUTING.md). Please report security problems [in private](.github/SECURITY.md).

## Credits and license

The code is available under the [MIT license](LICENSE). It builds on the work of others:

- [Destiny Item Manager](https://github.com/DestinyItemManager/DIM) (MIT): its parser for wishlists runs in the tests, and [d2-additional-info](https://github.com/DestinyItemManager/d2-additional-info) confirms which perks have an enhanced version.
- [d2-perk-popularity](https://github.com/devinamar/d2-perk-popularity) (MIT): perks seen on real weapons.

This is a fan project and not affiliated with Bungie or Destiny Item Manager. Destiny, its weapon data, icons and pictures belong to Bungie.
