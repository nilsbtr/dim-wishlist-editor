# Shared wishlists

Several people can work on one wishlist and see each other's changes within a second. Nobody needs an account. This page explains how that works, what the server knows, and how to run it.

```
Browser A                       Cloudflare                      Browser B
IndexedDB ── outbox ──► worker.ts ──► one room per wishlist ──► IndexedDB
          ◄──────────── checks who     its own SQLite database
                        may connect
```

1. Every edit is saved in the browser first, shared or not. The app never waits for the server.
2. In a shared wishlist the edit also goes into an outbox. It stays there until the server has confirmed it, so nothing is lost without a connection or when the page closes.
3. The server applies the edit to the newest state and passes the result on to everybody else.
4. What arrives is written into IndexedDB, with the edits on top that are still waiting.

| Part                                        | Task                                                              |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `src/domain/sharing/changes.ts`             | Turns an edit into steps and applies them                         |
| `src/domain/sharing/merge.ts`               | Puts edits that are still waiting on top of what others changed   |
| `src/domain/sharing/messages.ts`            | What browser and server say to each other. Both check it with Zod |
| `src/domain/sharing/{keys,roles,limits}.ts` | Links, who may do what, how large things can get                  |
| `src/storage/{share,sync}.ts`               | Creating and opening links, the connection                        |
| `src/features/share/`                       | The window, the page behind a link, the status                    |
| `sync/worker.ts`                            | Entrance of the server, and the room as Cloudflare sees it        |
| `sync/room.ts`                              | What a room does. Knows nothing about Cloudflare, so tests run it |

## Edits are steps

An edit is not saved as the new rolls of a weapon, but as what was done: `add`, `move`, `set` or `remove`, each for one roll. A step still makes sense after somebody else has changed something.

| Two people at the same time                        | Result                                          |
| -------------------------------------------------- | ----------------------------------------------- |
| Edit different rolls, or different parts           | Both stay                                       |
| Change the same part of a roll                     | The one that arrives later at the server counts |
| One edits a roll that the other deletes            | The roll is gone                                |
| One adds a roll behind one that the other deletes  | It goes to the end                              |
| One moves a roll behind one that the other deletes | It stays where it is                            |

Undo only takes back your own steps, and leaves what others did since then. A roll that you added stays if somebody else has worked on it.

## Links and keys

A link looks like `/join#<room>.<key>`. Everything behind `#` stays in the browser, so neither the site nor its host sees the key.

| Key   | May                                    | Who has it                                |
| ----- | -------------------------------------- | ----------------------------------------- |
| Owner | Edit, replace the links, stop sharing  | Only the browser that shared the wishlist |
| Edit  | Edit. Can also give the view link away | Everybody with the first link             |
| View  | Look at it, always up to date          | Everybody with the second link            |

- Keys are 256 random bits. The view key is a hash of the edit key, so it can be made from it, but not the other way around.
- The server stores only hashes of the keys and compares them when somebody connects. It refuses edits of viewers itself, and does not rely on the app.
- **Replace links** makes both old links useless. Whoever used one keeps the last state as a wishlist of their own. **Stop sharing** does the same for everybody and deletes the wishlist on the server.
- If the owner's browser loses its data, nobody can replace the links or stop the sharing any more. The wishlist then goes away after a year without a visit.

## What the server stores

| Table     | Content                                                                             |
| --------- | ----------------------------------------------------------------------------------- |
| `sheets`  | The rolls of each weapon, and the version that changed them last                    |
| `meta`    | Name, description, version, size, hashes of the keys, day of the last visit         |
| `clients` | A random id for each browser with its last edit, so a repeated one counts only once |

- Names of people and the weapon they have open are only passed on and never stored. The name is kept in the browser of its owner.
- Export settings, order of the wishlists and undo history stay in each browser.
- A wishlist that nobody opened for a year is deleted on the server. The copies in the browsers stay.
- `STORAGE` in `sync/wrangler.jsonc` is `eu`, so Cloudflare keeps the data in the European Union.
- Visits are not logged, only errors.

## Limits

They are in `src/domain/sharing/limits.ts` and in `sync/wrangler.jsonc`.

| What                     | Limit                                                  |
| ------------------------ | ------------------------------------------------------ |
| Size                     | 3 million characters a wishlist, 500,000 a weapon      |
| People at the same time  | 50                                                     |
| Messages                 | 10 a second for each connection, and up to 100 at once |
| New shared wishlists     | 10 a minute for each visitor                           |
| Connections and requests | 120 a minute for each visitor                          |
| Sites that may connect   | Those in `ORIGINS`                                     |

A room sleeps while nobody edits, even if the wishlist stays open in many browsers.

If the [free limits of Cloudflare](https://developers.cloudflare.com/durable-objects/platform/pricing/) are used up, sharing pauses until midnight UTC. Edits wait in the browser until then, and everything else goes on working. The free plan cannot create a bill.

## Run it on a computer

```sh
echo 'VITE_SYNC_URL=http://localhost:3104' >> .env.local
pnpm sync       # the server, no account needed
pnpm dev        # in a second terminal
```

Use a second browser or a private window as the other person. Wishlists are kept in `sync/.wrangler`.

The browser tests start their own server on port 3103. The unit tests run a room in Node, with several simulated browsers that edit at random, lose their connection and have to agree in the end.

## Deploy it

The app hides everything about sharing until it is built with the address of a server.

1. In Cloudflare, create a Worker from this repository: root directory `/`, no build command, deploy command `pnpm exec wrangler deploy --config sync/wrangler.jsonc`.
2. Build only `main`, and only when `sync/*`, `src/domain/*` or `pnpm-lock.yaml` change.
3. Enter the site in `ORIGINS` in `sync/wrangler.jsonc`, if it is another one.
4. Set `VITE_SYNC_URL` to the address of the Worker at the host of the app, and build the app again. The address also goes into the content security policy, so changing it always needs a new build.

App and server are not updated at the same moment. If a change means that an older app could misunderstand the server, or the other way around, `PROTOCOL` in `src/domain/sharing/limits.ts` goes up. An outdated page then asks to be reloaded and keeps its edits, and a newer page waits for the server.

The tables of a room are created when a wishlist is shared. A change of them needs a migration of the rooms that already exist.
