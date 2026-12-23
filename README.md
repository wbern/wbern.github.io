# pages.bernting.se

The index of things I make in my free time. GitHub Pages serves `docs/` from `master`.

It stores nothing about the projects. When someone opens the page, `docs/index.js` asks GitHub for my public repositories with the topic `showcase`, then reads title, text and picture from each project's own page. There is no build step, no list to edit and no scheduled job.

## Listing a project

1. Put these in the `<head>` of the project's page, and commit a 1200×630 `preview.jpg` next to it. Show the project in use, not a loading screen.

   ```html
   <meta property="og:title" content="Knightwave">
   <meta property="og:description" content="One sentence about what it is.">
   <meta property="og:image" content="https://pages.bernting.se/<repo>/preview.jpg">
   ```

2. Approve it. Add `game` only if it belongs under Games.

   ```sh
   gh repo edit wbern/<repo> --add-topic showcase --add-topic game
   ```

To take it off the list, use `--remove-topic showcase`. That hides it from the index only; the project's own page stays public.

Details:

- The link is the repository's homepage, or `https://pages.bernting.se/<repo>/` if it has none.
- The date is when the repository was created. If the project is older, add `<meta name="dcterms.created" content="2021-01-04">`.
- For a page that isn't in English (its `<html lang>`), the text is the repository description on GitHub instead, so write that one in English.
- Anything missing falls back to what GitHub knows. Without a picture, the card shows the title.
- Visitors keep the list for 10 minutes, so changes can take that long to show.

`tools/find-pages.sh` prints everything you host and whether it is listed. This repository is public, so keep the names of unlisted pages out of it.
