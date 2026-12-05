# AniTier

AniTier is a personal anime watchlist built with React and Vite. The goal is to turn your watchlist into a tier list by rating and ranking what you watch.

## Current features

- Browse a sample catalog of three anime.
- Add and remove titles from your watchlist. Each title can appear only once.
- See an empty-state message when your watchlist has no entries.

The watchlist resets when you reload the page. Catalog search, ratings, tier lists, and saving the watchlist are planned.

## Run locally

With Node.js and npm installed, run these commands from the project folder:

```bash
npm ci
npm run dev -- --host 127.0.0.1
```

Open the local URL printed by Vite. If you're using PowerShell on Windows, you can use `npm.cmd` in place of `npm`.
