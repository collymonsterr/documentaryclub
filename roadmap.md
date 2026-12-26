# Documentary Club roadmap

Last updated 9 Dec 2026. The site is live at [documentaryclub.fyi](https://documentaryclub.fyi) with 615 titles, 189 with awards and 104 free on YouTube.

**Status: proposed.** These priorities come from the docs and the 9 Dec review. Colin to confirm or reorder them; nothing here is agreed until he does.

## Next priorities (proposed)

1. **Refresh streaming and Coming Soon data.** Both snapshots are from early November (`streaming-availability.json` checked 2 Nov, `coming-soon.json` 4 Nov), so some "coming soon" films are already out. Rerun `npm run streaming-availability` and `npm run coming-soon`, republish, then run `npm run indexnow`.
2. **Make those refreshes monthly.** The scheduled task on the 1st only runs the YouTube check. Add the streaming and Coming Soon refreshes to it so the data can't go stale again.
3. **Free YouTube links for the remaining 484 films.** Hark works through `docs/youtube-to-find.csv` in rank order (brief in `docs/youtube-to-find.md`). Each batch that comes back is verified with the API before it goes live.
4. **Keep the weekly email going.** Only `docs/newsletter/issue-1.html` is in the repo. Write and send further issues from Editor's Choice, using the CSV and snapshot for any facts.

## Monthly upkeep

| Job | Command | Scheduled now? |
|---|---|---|
| Drop dead YouTube links | `npm run youtube -- check` | Yes, 1st of each month |
| Streaming pages | `npm run streaming-availability` | No (priority 2) |
| Coming Soon | `npm run coming-soon` | No (priority 2) |

After any refresh: publish in Lovable, then run `npm run indexnow`.

## Risks to keep in mind

- **Stale data.** Streaming and Coming Soon pages show whatever the last snapshot said; until priority 2 is done, they depend on someone remembering to rerun them.
- **/admin edits go straight to main.** Each save commits to the live branch. The CSV rules catch bad values, but a mistaken edit still reaches the site at the next publish, so check the site after a batch of admin edits.

## Done

Earlier work, newest first. The detailed history is in git.

- **Dec 2026:** Documentary First guest picks page and film-page credits; first monthly YouTube check (3 links removed); README rewritten.
- **Nov 2026:** Awards audit of every film against official lists (189 films now with awards); /admin Stats tab; SEO fixes; Coming Soon pages; Free on YouTube award-winners page.
- **Before Nov 2026:** Catalogue grown from 17 films through four approved batches to 458, then to 615; TMDB/OMDb matching, trailers, director and award pages, streaming pages, optional Google sign-in, weekly email signup, Ko-fi tips and the installable web app.
