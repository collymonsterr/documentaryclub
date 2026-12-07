# Documentary Club

**[documentaryclub.fyi](https://documentaryclub.fyi)** — a curated documentary discovery site.

Documentary Club helps you find extraordinary true stories: survival, adventure, human psychology, and lesser-known films, rather than celebrity or tech docs. The catalogue is hand-curated. Awards, trailers and identities are verified before a title goes live; nothing is invented.

You can browse by category, tag, director, award and decade, watch official trailers, shortlist films, and see where a title is streaming in Ireland, the UK or the US. The site works fully without an account. Optional Google sign-in syncs Saved and Watched across devices.

Built by [Colin Fitzpatrick](https://colinfitzpatrick.io) with [Lovable](https://lovable.dev).

## What I built

- The product and editorial catalogue, including awards, tags and director pages
- Discovery features: filters, shortlists, "more like this", Coming Soon, and Free on YouTube
- Streaming availability snapshots (via TMDB / JustWatch) and trailer checks
- Optional account sync, a newsletter signup, and an installable PWA
- The live site at [documentaryclub.fyi](https://documentaryclub.fyi)

## Stack

- React 19, TypeScript, Vite and TanStack Start / Router
- Tailwind CSS
- Firebase (optional sign-in and Saved / Watched sync)
- Lovable for the build-and-publish workflow
- Catalogue and enrichment scripts for TMDB, trailers, YouTube and streaming data

## Local development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone https://github.com/collymonsterr/documentaryclub.git
cd documentaryclub
npm i
npm run dev
```

The project is connected to Lovable. Commits on the default branch sync back to the editor, so leave published history intact (no force-push or rebase of already-pushed commits).

## License

All rights reserved.
