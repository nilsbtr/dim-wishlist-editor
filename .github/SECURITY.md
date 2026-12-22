# Security

Only the version at <https://wishlist.punchedyou.de> and the current `main` get fixes.

## Report a problem

Please [report it in private](https://github.com/nilsbtr/dim-wishlist-editor/security/advisories/new) and not in an issue. Say what an attacker could do and how to reproduce it. This is a hobby project, so an answer can take a few days. You will be named in the advisory if you like.

## What matters most here

- **The GitHub sign-in.** Its token may only reach Gists. It stays in an encrypted cookie that scripts in the page cannot read.
- **Imported wishlists.** Files, links and backups come from strangers and must never run code.
- **The build.** Workflows, packages and the weapon data that is downloaded every day.

Not in scope: Bungie's and DIM's services, and wishlists that somebody published on purpose.
