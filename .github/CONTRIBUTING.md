# Contributing

**Pull requests from outside are closed for now.** GitHub only lets collaborators open them. The project was just rebuilt and should settle first.

What helps a lot already:

- [Report a bug](https://github.com/nilsbtr/dim-wishlist-editor/issues/new?template=bug.yml)
- [Report wrong weapon data](https://github.com/nilsbtr/dim-wishlist-editor/issues/new?template=weapon-data.yml), such as a missing perk or a wrong stat
- [Suggest an idea](https://github.com/nilsbtr/dim-wishlist-editor/issues/new?template=idea.yml)

Please report security problems [in private](SECURITY.md).

The rest of this page is for collaborators, and for everyone once pull requests are open.

## Set up

Needs Node 24 or newer and pnpm. The version of pnpm is in `package.json`.

```sh
pnpm install
pnpm dev                                # http://localhost:3100
pnpm exec playwright install chromium   # once, for the browser tests
```

The weapon data is committed, so nothing has to be downloaded from Bungie. The [README](../README.md) lists all commands and folders, and [docs/](../docs/README.md) explains the data and the stats.

## Before a pull request

```sh
pnpm fix && pnpm check && pnpm test && pnpm build:e2e && pnpm e2e
```

- One topic per pull request. For anything larger, open an issue first.
- The title says what changes, as an instruction: "Add a filter for tiered weapons". It becomes the commit on `main`, because pull requests are squashed.
- New behavior comes with a test: next to the code for `src/domain` and `pipeline`, in `e2e/` for what a player does.
- Pages work with the keyboard, on a phone, and in both themes. The accessibility tests cover part of it.
- `src/domain` stays free of React and the browser.
- App and sync server are deployed one after the other. If they could misunderstand each other, `PROTOCOL` in `src/domain/sharing/limits.ts` goes up.

## Weapon data

Never edit `data/*.json` by hand. Change the pipeline or `pipeline/overrides.ts`, run `pnpm data:fetch && pnpm data:build`, and commit the result. `pnpm data:changes` lists what is different for players. Say in the pull request how you know that it is right.

## License

Contributions are published under the [MIT license](../LICENSE) of the project.
