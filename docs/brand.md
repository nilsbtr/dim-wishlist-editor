# Logo and icons

![The logo](../public/icon-192.png)

Three perk columns, one lit perk in each, and the part that joins them to a check: the roll you asked for. It is the line of the app's board as a sign. "Socket" is the game's own word for a perk slot.

| What                          | Where                                                                   |
| ----------------------------- | ----------------------------------------------------------------------- |
| Shape and colors              | `src/ui/logo-shape.ts`, the only place to change them                   |
| Logo in the app               | `src/ui/logo.tsx`, on the home page and next to the heading "Wishlists" |
| Icon files and shared picture | `public/`, built by `pnpm brand:build` and committed                    |
| Which file is used for what   | `src/routes/__root.tsx` and `public/site.webmanifest`                   |

| File                       | Used by                                                                           |
| -------------------------- | --------------------------------------------------------------------------------- |
| `favicon.svg`, `.ico`      | Browser tabs. Drawn flat and without columns, because they only blur at 16 px     |
| `icon-192.png`, `-512.png` | Shortcuts and everything that shows the icon as it is                             |
| `icon-maskable.png`        | Android, which may cut out a circle. The drawing is smaller, so nothing gets lost |
| `apple-touch-icon.png`     | iOS, which rounds the corners itself                                              |
| `share.png`                | The preview of a link in chats and social networks                                |

## Rules

- The logo keeps its amber tile and its colors in both themes. On its own, without the tile, it is only one check mark among many.
- Sockets stay on multiples of 16. That puts them on whole pixels at 16 px.
- Use the logo for the app itself. Plain checks, thumbs and lit perks have their own meaning in the editor.
- It must not look like the logos of DIM (an orange diamond), Bungie or Destiny.
