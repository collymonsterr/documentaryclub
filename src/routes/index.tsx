import { ComingSoon, UpcomingPage } from "@/components/coming-soon";
import { SupportLine } from "@/components/support";
import { createFileRoute, Link, stripSearchParams, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Heart,
  Star,
  Check,
  Grid2X2,
  Maximize2,
  ExternalLink,
  Shuffle,
  Award,
  SlidersHorizontal,
  Globe,
  MapPin,
  EyeOff,
  Search,
  Dices,
  Play,
  X,
} from "lucide-react";
import { CATEGORIES, justWatchLink, type Category } from "@/data/films";
import { CATALOGUE, SNAPSHOT, searchCatalogue } from "@/data/catalogue";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AWARDS,
  OLD_AWARD_IDS,
  byAward,
  MOODS,
  EDITORIAL,
  accolades,
  matchesFacets,
  makerIndex,
  cardCommitment,
  formatCommitment,
  moreFromDirector,
  moreLikeThis,
  documentariesLike,
  rankFilms,
  seededRandom,
  wonAward,
  youtubePlaysIn,
  awardFor,
} from "@/data/discovery-facets";
import { CopyLink } from "@/components/copy-link";
import { SORTS, SortMenu } from "@/components/sort-menu";
import { extrasOn } from "@/components/site-logo";
import { COUNTRIES, DEFAULT_COUNTRY, browserCountry, isCountry } from "@/lib/countries";
import { YT_AWARDS_PATH, documentaryCount, listHeading, pageHead, pagePath, selectionFilms } from "@/lib/site-urls";
import { softClick } from "@/lib/utils";
import { LIKE_PAGES } from "@/data/like-pages";
import { DF_ID } from "@/data/documentary-first";
import { DocumentaryFirstCredit, DocumentaryFirstListLink } from "@/components/documentary-first";
import { service } from "@/data/streaming";
import { PICK_TAGS, TAGS, TOPIC_TAGS, orderedTags, tagLabel } from "@/data/tags";
import { AwardCaption, AwardIcon, AwardIcons } from "@/components/award-icons";
import { AboutContent } from "@/components/about-content";
import { AwardsList } from "@/components/awards-list";
import type { AwardBody } from "@/data/award-bodies";
import { AwardBadges } from "@/components/award-badges";
import { DirectorHeader, DirectorsList } from "@/components/directors-list";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DocumentaryPoster } from "@/components/documentary-poster";
import { ScrollRow } from "@/components/scroll-row";
import { SiteLogo } from "@/components/site-logo";
import { SiteIndex } from "@/components/site-index";
import { NewsletterSignup } from "@/components/newsletter-signup";
import { TrailerPlayer } from "@/components/trailer-player";
import { usePreference, useTracking } from "@/hooks/use-tracking";
import { stat } from "@/lib/stats-client";
import { useCloudSync } from "@/hooks/use-cloud-sync";
import { AccountSync, SyncNudge } from "@/components/account-sync";
import { PROMPT_KEYS, canNudgeSync, nextNudgeState, readStore, showNewsletterCard, writeStore } from "@/lib/prompts";
import {
  browseSelection,
  gallerySelection,
  canNavigate,
  cardRatings,
  streamingLogos,
  inEra,
  inLength,
  orderFilms,
  shuffleIds,
  sortByScore,
  overviewSentences,
  TRACKING_KEYS,
  type Era,
  type Length,
  type Enrichment,
} from "@/lib/discovery";
import { getProviders, getVisitorCountry } from "@/lib/tmdb.functions";
const PAGE = 36;
const kind = (m?: string) => (m === "tv" ? "Series" : m === "collection" ? "Film series" : "Film");
const years = (f: { year: number; yearEnd?: number }) => (f.yearEnd ? `${f.year}–${f.yearEnd}` : String(f.year));
const ERAS: [Era, string][] = [
  ["all", "All eras"],
  ["recent", "Recent"],
  ["2020s", "2020s"],
  ["2010s", "2010s"],
  ["2000s", "2000s"],
  ["1990s", "1990s"],
  ["1980s", "1980s"],
  ["1970s", "1970s"],
  ["pre2000", "Pre-2000"],
];
const LENGTHS: [Length, string][] = [
  ["all", "Any length"],
  ["short", "Under 90 min"],
  ["standard", "90–120 min"],
  ["long", "Over 2 hours"],
  ["series", "Series & multi-part"],
];

// Shareable state lives in the URL: ?film= opens Spotlight, ?list=shortlist|watched, ?q= search, plus cat/era/len/type/sort filters.
const searchDefaults = {
  film: "",
  q: "",
  list: "",
  cat: "all",
  era: "all",
  len: "all",
  type: "all",
  sort: "random",
  award: "",
  mood: "",
  pick: "",
  maker: "",
  tag: "",
  like: "",
  soon: "",
  browse: "topics",
};
const text = (value: unknown, fallback = "") => (typeof value === "string" && value ? value : fallback);

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>) => ({
    film: text(search["film"]),
    q: text(search["q"]),
    list: text(search["list"]),
    cat: text(search["cat"], "all"),
    era: text(search["era"], "all"),
    len: text(search["len"], "all"),
    type: text(search["type"], "all"),
    sort: text(search["sort"], "random"),
    award: text(search["award"]),
    mood: text(search["mood"]),
    pick: text(search["pick"]),
    maker: text(search["maker"]),
    tag: text(search["tag"]),
    like: text(search["like"]),
    soon: text(search["soon"]),
    // Optional, so the other routes that link here needn't name it.
    ...(search["won"] === "1" || search["won"] === 1 ? { won: "1" } : {}),
    browse: text(search["browse"], "topics"),
  }),
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  head: ({ match }) => pageHead(match.search),
  component: Index,
});
type Filter = "all" | Category | "awards";
const AWARDED = CATALOGUE.filter((f) => accolades(f).length > 0);
// Every award with a page gets a pill, however few films; the overview rows still need three.
const AWARD_PILLS = AWARDS.map((a) => ({ ...a, count: AWARDED.filter((f) => accolades(f).some((x) => x.body === a.id)).length })).filter((a) => a.count > 0);
const NOTES: Record<string, string> = {
  "beyond-utopia":
    "The escape unfolds through an underground network, with the family’s safety at stake at every border.",
  "fire-of-love": "Their extraordinary archive brings a shared life of scientific discovery into view.",
  ibelin: "His online friendships reveal a side of their son they never knew.",
  skywalkers: "Trust becomes as precarious as the climb itself.",
  mariupol: "Their footage preserves a firsthand record of the siege.",
  "eternal-memory": "Their daily routines become an intimate portrait of love and memory.",
  territory: "Indigenous voices and cameras shape this account of resistance.",
  daughters: "The preparations reveal the emotional distance between prison and home.",
  sugarcane: "Survivors and families confront the enduring consequences of the residential school system.",
  "four-daughters": "Reenactment becomes a way to explore grief, memory and family bonds.",
  "pez-outlaw": "A colourful collecting obsession turns into an unlikely international caper.",
  "perfect-neighbor": "The recordings reveal how everyday tensions can become deadly.",
  contestant: "The experiment raises unsettling questions about entertainment and consent.",
  mission: "The film examines the beliefs behind his fatal expedition.",
  "greatest-night": "The film revisits the collaboration behind the charity single.",
  whakaari: "Survivor accounts place human choices at the centre of the disaster.",
  "fantastic-fungi": "The film explores the relationship between fungi, forests and people.",
};
// Watch in Ireland as one row: subscription first, else rent/buy, else a discreet JustWatch link. Missing data = unknown.
function WatchStrip({
  loading,
  providers,
  fallback,
  country,
  onCountry,
  onYouTube = false,
}: {
  loading: boolean;
  providers?: Enrichment["providers"] | undefined;
  fallback: string;
  country: string;
  onCountry: (country: string) => void;
  onYouTube?: boolean;
}) {
  const streaming = streamingLogos(providers?.flatrate);
  const countryName = COUNTRIES.find(([code]) => code === country)?.[1] ?? country;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 text-xs">
      {loading ? (
        <span className="text-muted-foreground" role="status">
          Checking…
        </span>
      ) : streaming.length ? (
        <span className="inline-flex items-center gap-1.5 font-medium">
          Stream on
          {streaming.map((p) =>
            p.logo ? (
              <img key={p.id} src={p.logo} alt={p.name} title={p.name} className="size-7 rounded-md" />
            ) : (
              <span key={p.id}>{p.name}</span>
            ),
          )}
        </span>
      ) : (
        <span className="text-muted-foreground">{onYouTube ? "Not on other streaming services" : "No streaming found"} in {countryName}</span>
      )}
      <Popover>
        <PopoverTrigger className="inline-flex min-h-7 items-center gap-1 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
          All options
          <ChevronDown className="size-3" />
        </PopoverTrigger>
        <PopoverContent className="w-64 space-y-3" align="start">
          <label className="block text-xs text-muted-foreground">
            Country
            <select
              aria-label="Streaming country"
              className="discovery-select mt-1 w-full"
              value={country}
              onChange={(e) => onCountry(e.target.value)}
            >
              {COUNTRIES.map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <a
            href={providers?.link ?? fallback}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
          >
            See all ways to watch
            <ExternalLink className="size-3" />
          </a>
        </PopoverContent>
      </Popover>
    </div>
  );
}
// IMDb / RT pills open the source directly in a new tab (their pages block embedding).
function RatingPill({
  site,
  film,
  score,
}: {
  site: "imdb" | "rt";
  film: { title: string; imdbId?: string | undefined };
  score?: number | undefined;
}) {
  const imdb = site === "imdb";
  if (score === undefined || (imdb && !film.imdbId)) return null;
  const href = imdb
    ? `https://www.imdb.com/title/${film.imdbId}/`
    : `https://www.rottentomatoes.com/search?search=${encodeURIComponent(film.title)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${imdb ? "IMDb" : "Rotten Tomatoes"} ${imdb ? score.toFixed(1) : `${score}%`} — open in new tab`}
      className="relative inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs font-medium hover:border-primary after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-['']"
    >
      {imdb ? (
        <span className="rounded-sm bg-primary px-1 text-[10px] font-bold text-primary-foreground">IMDb</span>
      ) : (
        <span className="text-[10px] font-bold text-destructive">RT</span>
      )}
      {imdb ? score.toFixed(1) : `${score}%`}
      <ExternalLink className="size-3 opacity-60" />
    </a>
  );
}
const RATING_NAMES = { imdb: "IMDb", rt: "Rotten Tomatoes", tmdb: "TMDB" };
// Generic icons rather than the sites' logos; the name is in the label and tooltip.
function CardRating({ site, value }: { site: "imdb" | "rt" | "tmdb"; value: string }) {
  const name = `${RATING_NAMES[site]} ${value}`;
  return (
    <span role="img" aria-label={name} title={name} className="inline-flex items-center gap-0.5">
      {site === "rt" ? (
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden>
          <path d="M3.4 3.2 2.6 1.9l1.9.5L6 1l1.5 1.4 1.9-.5-.8 1.3z" fill="#4ade80" />
          <circle cx="6" cy="7.2" r="4.3" fill="#ef4444" />
        </svg>
      ) : (
        <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden />
      )}
      {value}
    </span>
  );
}
// The full film, free on YouTube. A link that only plays in some of Ireland, the UK and the US says where, but only to visitors elsewhere.
const REGION_NAMES: Record<string, string> = { IE: "Ireland", GB: "UK", US: "US" };
const REGION_PLACES: Record<string, string> = { IE: "Ireland", GB: "the UK", US: "the US" };
// Two switches: which films (all or award winners) and where they play. The region one names the visitor's country
// and both counts, so it's plain that the list is narrowed and how many more there are elsewhere.
function YouTubeListControls({ awards, onAwards, shown, blocked, allRegions, onAllRegions, country }: { awards: boolean; onAwards: (on: boolean) => void; shown: number; blocked: number; allRegions: boolean; onAllRegions: (on: boolean) => void; country: string }) {
  const place = REGION_PLACES[country] ?? country;
  const plays = allRegions ? shown - blocked : shown, total = allRegions ? shown : shown + blocked;
  const on = "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary";
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          <Button asChild size="sm" variant={awards ? "ghost" : "default"} aria-pressed={!awards}>
            <a href={pagePath({ tag: "free-on-youtube" }) ?? "/"} onClick={softClick(() => onAwards(false))}>All</a>
          </Button>
          <Button asChild size="sm" variant={awards ? "default" : "ghost"} aria-pressed={awards}>
            <a href={YT_AWARDS_PATH} onClick={softClick(() => onAwards(true))}>Award winners</a>
          </Button>
        </div>
        {blocked > 0 && (
          <div className="flex gap-1 rounded-md border border-border p-0.5" role="group" aria-label="Where the films play">
            <Button size="sm" variant="ghost" className={`h-7 ${allRegions ? "text-muted-foreground" : on}`} aria-pressed={!allRegions} onClick={() => onAllRegions(false)}>
              <MapPin /> Plays in {place} · {plays}
            </Button>
            <Button size="sm" variant="ghost" className={`h-7 ${allRegions ? on : "text-muted-foreground"}`} aria-pressed={allRegions} onClick={() => onAllRegions(true)}>
              <Globe /> All regions · {total}
            </Button>
          </div>
        )}
      </div>
      {blocked > 0 && (
        <p className="text-xs text-muted-foreground">
          {allRegions
            ? `Showing every free upload. ${blocked} of these only play outside ${place}, so check the film's page before you press play.`
            : `Showing the ${plays} that play free in ${place}. ${blocked} more only play in other countries.`}
        </p>
      )}
    </div>
  );
}
function WatchOnYouTube({ film, country }: { film: { youtubeId?: string; youtubeRegions?: string[] }; country: string }) {
  if (!film.youtubeId) return null;
  const only = film.youtubeRegions?.length && !film.youtubeRegions.includes(country) ? film.youtubeRegions.map((c) => REGION_NAMES[c] ?? c).join(" & ") : "";
  // The page's main action when there is one: YouTube red, first in the row.
  return (
    <Button asChild className="border-transparent bg-[#FF0000] font-semibold text-white hover:bg-[#FF0000]/85">
      <a href={`https://www.youtube.com/watch?v=${film.youtubeId}`} target="_blank" rel="noreferrer">
        <Play className="fill-current" />
        Watch free on YouTube
        {only && <span className="text-xs font-normal text-white/80">{only} only</span>}
      </a>
    </Button>
  );
}
// Free, legal viewing searches only (no piracy sources).
function FreeLegal({ film }: { film: { title: string; year: number; youtubeId?: string } }) {
  const q = encodeURIComponent(film.title);
  // Personal extras: only shown in a browser switched on by triple-clicking the logo.
  const [extras, setExtras] = useState(false);
  // A known YouTube link has its own button, so the search is only offered without one.
  const links = [
    ...(film.youtubeId
      ? []
      : ([
          [
            "YouTube (full length)",
            `https://www.youtube.com/results?search_query=${encodeURIComponent(`${film.title} ${film.year} full documentary`)}`,
          ],
        ] as const)),
    ["Internet Archive", `https://archive.org/search?query=${q}&and%5B%5D=mediatype%3A%22movies%22`],
    ["Kanopy (library card)", `https://www.kanopy.com/en/search?query=${q}`],
    ...(extras
      ? ([
          ["Download", `https://kickasstorrents.to/usearch/${q}`],
          ["Download 2", `https://yts.gg/browse-movies/${q}/all/all/0/latest/0/all`],
        ] as const)
      : []),
  ] as const;
  return (
    <Popover onOpenChange={(open) => open && setExtras(extrasOn())}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <Search />
          Find it free
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64">
        <p className="mb-1 text-xs text-muted-foreground">Free sources — results not verified.</p>
        {links.map(([label, href]) => (
          <Button key={label} asChild variant="link" size="sm" className="h-auto w-full justify-start px-0 py-1">
            <a href={href} target="_blank" rel="noreferrer">
              {label}
              <ExternalLink />
            </a>
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
type CatalogueFilm = (typeof CATALOGUE)[number];
function RelatedCard({ film }: { film: CatalogueFilm }) {
  return (
    <Link
      to="/"
      search={(prev) => ({ ...searchDefaults, ...prev, film: film.id })}
      className="group w-[min(36vw,10rem)] shrink-0 sm:w-40"
    >
      <div className="relative">
        <DocumentaryPoster film={film} src={SNAPSHOT[film.id]?.poster} small />
        <AwardIcons film={film} />
      </div>
      <h3 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium leading-5 group-hover:text-primary">{film.title}</h3>
      <div className="mt-1 flex items-center justify-between gap-2 text-xs leading-4 text-muted-foreground">
        <p className="min-w-0 truncate">
          {years(film)}
          {cardCommitment(film) ? ` · ${cardCommitment(film)}` : ""}
        </p>
        <div className="flex shrink-0 items-center gap-2 tabular-nums">
          {cardRatings(SNAPSHOT[film.id]).map((r) => (
            <CardRating key={r.site} {...r} />
          ))}
        </div>
      </div>
    </Link>
  );
}
function RelatedRow({ title, films }: { title: ReactNode; films: CatalogueFilm[] }) {
  return (
    <section className="mt-8" aria-label={typeof title === "string" ? title : undefined}>
      <h2 className="mb-3 font-display text-xl font-semibold">{title}</h2>
      <ScrollRow label="Documentaries" className="related-row">
        <div className="flex gap-3">
          {films.map((f) => (
            <RelatedCard key={f.id} film={f} />
          ))}
        </div>
      </ScrollRow>
    </section>
  );
}
// Below the trailer: the director's other titles, then similar ones. The picks are seeded by the film, so they're server-rendered links.
function RelatedRows({ film, onDirector, onLike }: { film: CatalogueFilm; onDirector: (name: string) => void; onLike: (id: string) => void }) {
  const director = useMemo(() => moreFromDirector(film), [film]);
  // Films with their own "Documentaries like" page show that list and link to it; the rest get seeded similar picks.
  const page = LIKE_PAGES[film.id] ? `/documentaries-like/${film.id}` : undefined;
  const like = useMemo(() => {
    const exclude = new Set(director?.films.map((f) => f.id));
    return page ? documentariesLike(film).filter((f) => !exclude.has(f.id)) : moreLikeThis(film, exclude, seededRandom(film.id));
  }, [film, director, page]);
  return (
    <>
      {director && (
        <RelatedRow
          title={
            <>
              More from{" "}
              <a
                href={pagePath({ maker: director.name }) ?? "/directors"}
                className="hover:text-primary hover:underline"
                onClick={softClick(() => onDirector(director.name))}
              >
                {director.name}
              </a>
            </>
          }
          films={director.films}
        />
      )}
      {like.length > 0 && (
        <RelatedRow
          title={
            page ? (
              <a href={page} className="hover:text-primary hover:underline" onClick={softClick(() => onLike(film.id))}>
                If you liked {film.title} →
              </a>
            ) : (
              "More like this"
            )
          }
          films={like}
        />
      )}
    </>
  );
}
function Index() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const view = search.film ? "spotlight" : "gallery";
  const listFilter = search.list === "shortlist" || search.list === "watched" ? search.list : "";
  const [order, setOrder] = useState<string[] | null>(null);
  const heading = listHeading({ tag: search.tag, cat: search.cat, maker: search.maker, mood: search.mood, award: OLD_AWARD_IDS[search.award] ?? search.award, like: search.like, era: search.era, pick: search.pick, won: search.won });
  // A "Documentaries like X" page lists exactly its picks, in their own order.
  const likeIds = useMemo(() => {
    const film = LIKE_PAGES[search.like] ? CATALOGUE.find((f) => f.id === search.like) : undefined;
    return film ? documentariesLike(film).map((f) => f.id) : undefined;
  }, [search.like]);
  useEffect(() => {
    setOrder(shuffleIds(CATALOGUE.map((f) => f.id)));
  }, []);
  // Return anchor: clicked/visible card ID plus its viewport offset, restored after layout (no timers).
  const anchor = useRef<{ id: string; offset: number } | null>(null);
  const restore = useRef(false);
  const saveAnchor = (id?: string) => {
    const cards = [...document.querySelectorAll<HTMLElement>("[data-film-card]")];
    const el =
      (id && cards.find((c) => c.dataset["filmCard"] === id)) ||
      cards.find((c) => c.getBoundingClientRect().bottom > 0);
    anchor.current = el ? { id: el.dataset["filmCard"] ?? "", offset: el.getBoundingClientRect().top } : null;
  };
  const setFilm = (id: string) => navigate({ search: (prev) => ({ ...prev, film: id }) });
  const openSpotlight = (id?: string, anchorId?: string) => {
    if (view === "gallery") saveAnchor(anchorId ?? id);
    const target = id ?? (search.film || list[0]?.id);
    if (target) setFilm(target);
  };
  const backToGallery = () => {
    if (view === "gallery") return;
    restore.current = true;
    navigate({ search: (prev) => ({ ...prev, film: "" }) });
  };
  useLayoutEffect(() => {
    if (view === "spotlight") {
      document.getElementById("spotlight-top")?.scrollIntoView({ block: "start" });
      return;
    }
    if (!restore.current) return;
    restore.current = false;
    const apply = () => {
      const a = anchor.current;
      const el = a && document.querySelector<HTMLElement>(`[data-film-card="${CSS.escape(a.id)}"]`);
      if (el && a) window.scrollBy(0, el.getBoundingClientRect().top - a.offset);
      else window.scrollTo(0, 0);
    };
    apply();
    const r = requestAnimationFrame(apply);
    return () => cancelAnimationFrame(r);
  }, [view, search.film]); // A related-film card opens its film at the top.
  // Filters live in the URL so refresh/bookmarks restore the same view.
  const facet = {
    award: AWARDS.find((a) => a.id === (OLD_AWARD_IDS[search.award] ?? search.award))?.id ?? "",
    mood: MOODS.some((m) => m.id === search.mood) ? search.mood : "",
    pick: service(search.pick) || search.pick === DF_ID ? search.pick : "",
    maker: makerIndex().some((m) => m.name === search.maker) ? search.maker : "",
    tag: TAGS.some((t) => t.id === search.tag) ? search.tag : "",
  };
  const browse = ["topics", "awards", "directors", "moods", "tags", "soon", "about"].includes(search.browse) ? search.browse : "topics";
  const filterIds = new Set<string>(["all", "awards", ...CATEGORIES.map((c) => c.id)]);
  const filter = (filterIds.has(search.cat) ? search.cat : "all") as Filter;
  const era = (ERAS.some(([id]) => id === search.era) ? search.era : "all") as Era;
  const len = (LENGTHS.some(([id]) => id === search.len) ? search.len : "all") as Length;
  const type = (["movie", "tv"].includes(search.type) ? search.type : "all") as "all" | "movie" | "tv";
  const sort = SORTS.includes(search.sort) ? search.sort : "random";
  const setParam = (patch: Partial<typeof searchDefaults>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  const setDiscovery = (patch: Partial<typeof searchDefaults>) => {
    restore.current = false;
    navigate({ search: (prev) => gallerySelection(prev, patch), replace: true });
  };
  const setFilter = (cat: Filter) => setDiscovery({ cat });
  const setBrowse = (patch: Partial<typeof searchDefaults>) => {
    restore.current = false;
    setQuery("");
    navigate({ search: (prev) => browseSelection(prev, patch), replace: true });
  };
  const setEra = (e: Era) => setParam({ era: e });
  const setType = (t: string) => setParam({ type: t });
  const setSort = (s: string) => setParam({ sort: s });
  const reshuffle = () => {
    setOrder(shuffleIds(CATALOGUE.map((f) => f.id)));
    setSort(heading?.ranked ? "shuffle" : "random");
    setShown(PAGE);
    window.scrollTo(0, 0);
  };
  const [query, setQuery] = useState(search.q);
  useEffect(() => {
    setQuery(search.q);
  }, [search.q]);
  const updateQuery = (value: string) => {
    setQuery(value);
    navigate({ search: (prev) => ({ ...prev, q: value, film: "" }), replace: true });
  };
  const [shown, setShown] = useState(PAGE);
  const [shortlist, toggleShortRaw, shortOps] = useTracking(TRACKING_KEYS.shortlist);
  const [watched, toggleWatchedRaw, watchedOps] = useTracking(TRACKING_KEYS.watched);
  // Saves and watched marks are counted anonymously for the owner's Stats page (only when added).
  const toggleShort = (id: string) => {
    if (!shortlist.has(id)) stat("save", id);
    toggleShortRaw(id);
  };
  // Marking watched clears Saved (one direction only).
  const toggleWatched = (id: string) => {
    if (!watched.has(id)) { stat("watched", id); shortOps.remove(id); }
    toggleWatchedRaw(id);
  };
  // Optional Google account that syncs both lists across devices; Firebase loads only on these lists or for account holders.
  const lists = useMemo(() => ({ shortlist: [...shortlist], watched: [...watched] }), [shortlist, watched]);
  // The sign-in note under Save on a film page (see SyncNudge); showing it also starts loading Firebase.
  const [nudge, setNudge] = useState<"save" | "watched" | null>(null);
  const sync = useCloudSync(lists, (next) => { shortOps.replace(next.shortlist); watchedOps.replace(next.watched); }, Boolean(listFilter) || nudge !== null);
  useEffect(() => { if (sync.account) writeStore(PROMPT_KEYS.syncNudge, "done"); }, [sync.account]);
  const maybeNudge = (kind: "save" | "watched") => {
    if (nudge || sync.account) return;
    const state = readStore(PROMPT_KEYS.syncNudge);
    if (!canNudgeSync(state)) return;
    writeStore(PROMPT_KEYS.syncNudge, nextNudgeState(state));
    setNudge(kind);
  };
  const closeNudge = () => { if (!sync.account) writeStore(PROMPT_KEYS.syncNudge, "dismissed"); setNudge(null); };
  const [hideWatched, setHideWatched] = usePreference("dc-hide-watched", true);
  const [trailerOpen, setTrailerOpen] = useState(false);
  // The tools render twice (header on desktop, phone row on phones), so each copy needs its own open state:
  // with one shared flag both dropdowns opened together and each closed the other as an outside click.
  const [filtersOpen, setFiltersOpen] = useState<"header" | "phone" | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const fetchProviders = useServerFn(getProviders);
  const fetchCountry = useServerFn(getVisitorCountry);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  // Free on YouTube: show what plays for this visitor and, optionally, only award winners. The server renders the whole list.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [ytAllRegions, setYtAllRegions] = useState(false);
  const ytPage = facet.tag === "free-on-youtube";
  // Award winners is its own page (/free-on-youtube/award-winners), so the choice lives in the URL.
  const ytAwards = ytPage && search.won === "1";
  // On phones the tab row scrolls sideways: keep the selected tab in view (About is off the right edge).
  useEffect(() => {
    const nav = document.querySelector<HTMLElement>(".browse-tabs");
    const tab = nav?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!nav || !tab) return;
    const left = tab.offsetLeft - nav.offsetLeft, right = left + tab.offsetWidth;
    if (right > nav.scrollLeft + nav.clientWidth - 36) nav.scrollLeft = right - nav.clientWidth + 40;
    else if (left < nav.scrollLeft) nav.scrollLeft = left;
  }, [browse, ytPage]);
  const ytRegionOnly = ytPage && hydrated && !ytAllRegions;
  // A saved choice wins, then the visitor's location, then their browser's language region.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("dc-country");
    } catch {
      saved = null;
    }
    if (isCountry(saved)) return setCountry(saved);
    const fromBrowser = browserCountry();
    if (fromBrowser) setCountry(fromBrowser);
    void fetchCountry().then((found) => found && setCountry(found), () => undefined);
  }, [fetchCountry]);
  const chooseCountry = (code: string) => {
    setCountry(code);
    try {
      localStorage.setItem("dc-country", code);
    } catch {
      // The choice still applies for this visit.
    }
  };
  const list = useMemo(() => {
    const base =
      listFilter === "shortlist"
        ? CATALOGUE.filter((f) => shortlist.has(f.id))
        : listFilter === "watched"
          ? CATALOGUE.filter((f) => watched.has(f.id))
          : hideWatched
            ? CATALOGUE.filter((f) => !watched.has(f.id))
            : CATALOGUE;
    const filtered = searchCatalogue(sort === "random" ? orderFilms(base, order) : base, query, type)
      .filter((f) => inEra(f.year, era) && inLength(f, SNAPSHOT[f.id]?.runtime ?? f.minutes, len))
      .filter((f) =>
        filter === "all" ? true : filter === "awards" ? accolades(f).length > 0 : f.categories.includes(filter),
      )
      .filter((f) => matchesFacets(f, facet))
      .filter((f) => !likeIds || likeIds.includes(f.id))
      .filter((f) => !ytPage || ((!ytRegionOnly || youtubePlaysIn(f, country)) && (!ytAwards || wonAward(f))));
    if (sort === "random" && likeIds) return [...filtered].sort((a, b) => likeIds.indexOf(a.id) - likeIds.indexOf(b.id));
    if (sort === "random" && facet.award) return byAward(filtered, facet.award);
    if (sort === "random" && heading?.ranked) return rankFilms(filtered);
    if (sort === "score") return sortByScore(filtered, SNAPSHOT);
    if (sort === "shuffle") return orderFilms(filtered, order);
    if (sort === "newest") return [...filtered].sort((a, b) => b.year - a.year);
    if (sort === "oldest") return [...filtered].sort((a, b) => a.year - b.year);
    return filtered;
  }, [
    filter,
    listFilter,
    shortlist,
    watched,
    hideWatched,
    sort,
    query,
    type,
    era,
    len,
    order,
    facet.award,
    facet.mood,
    facet.pick,
    facet.maker,
    facet.tag,
    heading?.ranked,
    likeIds,
    ytPage,
    ytRegionOnly,
    ytAwards,
    country,
  ]);
  // A search that finds nothing in the whole catalogue hints at what to add next: counted once the visitor stops typing.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3 || searchCatalogue(CATALOGUE, q, "all").length) return;
    const t = window.setTimeout(() => stat("nosearch", q, { unique: true }), 2000);
    return () => window.clearTimeout(t);
  }, [query]);
  const ytBlocked = ytPage && hydrated ? selectionFilms({ tag: "free-on-youtube" }).filter((f) => !youtubePlaysIn(f, country) && (!ytAwards || wonAward(f))).length : 0;
  const ytNarrowed = ytAwards || (ytRegionOnly && ytBlocked > 0);
  useEffect(() => {
    setShown(PAGE);
  }, [filter, listFilter, query, type, sort, era, len, hideWatched, facet.award, facet.mood, facet.pick, facet.maker, facet.tag]);
  // A shared link may name a film outside the current filters; show it anyway.
  const [directorQuery, setDirectorQuery] = useState("");
  const film = list.find((f) => f.id === search.film) ?? CATALOGUE.find((f) => f.id === search.film) ?? list[0];
  const idx = list.findIndex((f) => f.id === film?.id);
  // Baseline metadata ships in the snapshot; only Irish availability is fetched live, for the selected title.
  const providers = useQuery({
    queryKey: ["providers", film?.id, country],
    queryFn: () => fetchProviders({ data: { id: film?.id ?? "", country } }),
    enabled: view === "spotlight" && Boolean(film?.tmdbId) && film?.mediaType !== "collection",
    staleTime: 6 * 60 * 60_000,
    retry: false,
  });
  const snap = film ? SNAPSHOT[film.id] : undefined;
  const extra = snap ? { ...snap, rating: snap.tmdbRating, providers: providers.data } : undefined;
  const go = useCallback(
    (direction: number) => {
      if (!list.length) return;
      const next = list[(Math.max(idx, 0) + direction + list.length) % list.length];
      if (next) setFilm(next.id);
    },
    [list, idx],
  ); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setTrailerOpen(false);
  }, [film?.id]);
  // Count film pages opened in this browser; from the third, a weekly-email card sits under the buttons until they sign up or close it.
  const [newsletterAsk, setNewsletterAsk] = useState({ engaged: false, quiet: false });
  const spotlightId = view === "spotlight" ? (film?.id ?? "") : "";
  useEffect(() => {
    setNudge(null);
    if (!spotlightId) return;
    const views = (Number(readStore(PROMPT_KEYS.views)) || 0) + 1;
    writeStore(PROMPT_KEYS.views, String(views));
    const state = readStore(PROMPT_KEYS.newsletter);
    setNewsletterAsk({ engaged: showNewsletterCard(views, state), quiet: state === "subscribed" || state === "dismissed" });
  }, [spotlightId]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (view !== "spotlight" || !canNavigate(e.target, trailerOpen) || document.querySelector('[role="dialog"]'))
        return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(e.key === "ArrowRight" ? 1 : -1);
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [go, view, trailerOpen]);
  const touch = useRef<{ x: number; y: number } | null>(null);
  // Spotlight labels start a fresh browse rather than narrowing whatever filters led here.
  const browseFrom = (patch: Partial<typeof searchDefaults>) => navigate({ search: { ...searchDefaults, sort: search.sort, ...patch } });
  const toggleList = (which: "shortlist" | "watched") =>
    navigate({ search: (prev) => ({ ...prev, film: "", list: prev.list === which ? "" : which }) });
  // Director links: open that filmmaker's own page.
  const searchDirector = (name: string) => navigate({ search: { ...searchDefaults, maker: name, browse: "directors" } });
  const clearFilters = () => {
    setQuery("");
    navigate({
      search: (prev) => ({
        ...prev,
        film: "",
        q: "",
        list: "",
        cat: "all",
        era: "all",
        type: "all",
        sort: "random",
        len: "all",
        award: "",
        mood: "",
        pick: "",
        maker: "",
        tag: "",
        browse: "topics",
      }),
      replace: true,
    });
  };
  // Surprise me: random title from the current selection (Saved, filters, search), never the one already open.
  // The film Surprise me last opened, so its page can offer the weekly email in place of the usual one.
  const [surprised, setSurprised] = useState("");
  const surprise = () => {
    const pool = list.length > 1 ? list.filter((f) => f.id !== search.film) : list;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) {
      stat("surprise", pick.id);
      setSurprised(pick.id);
      openSpotlight(pick.id);
    }
  };
  // A decade page's era is its selection, not a dropdown filter.
  const decadePage = heading?.key.startsWith("decade:") === true;
  const selections = [facet.award, facet.mood, facet.pick, facet.maker, facet.tag, likeIds ? search.like : "", filter === "all" ? "" : filter, decadePage ? era : ""].filter(Boolean).length;
  // The tab's own selection is not a dropdown filter, so it doesn't count here.
  const activeFilters = [
    type !== "all",
    era !== "all",
    len !== "all",
    listFilter === "watched",
    !!facet.award,
    !!facet.mood,
    !!facet.pick,
    !!facet.maker,
    !!facet.tag,
    !!likeIds,
    filter !== "all",
  ].filter(Boolean).length - Math.min(selections, 1);
  const filters: { id: Filter; label: string }[] = [{ id: "all", label: "All" }, ...CATEGORIES];
  // Rank badges follow the page's whole ranked list, so they only show while nothing else reorders or narrows it.
  const ranks = useMemo(
    () =>
      view === "gallery" && heading?.ranked && sort === "random" && !query && activeFilters === 0 && !listFilter && !ytNarrowed
        ? new Map(selectionFilms({ tag: search.tag, cat: search.cat, maker: search.maker, mood: search.mood, like: search.like, era: search.era, pick: search.pick }).map((f, i) => [f.id, i + 1]))
        : undefined,
    [view, heading?.ranked, sort, query, activeFilters, listFilter, ytNarrowed, search.tag, search.cat, search.maker, search.mood, search.like, search.era, search.pick],
  );
  // The Oscars page splits into Winners (newest ceremony first) and Nominees while it's in its own order.
  const oscarWins = facet.award === "oscar" ? list.filter((f) => awardFor(f, "oscar")?.result === "Won").length : 0;
  const oscarSplit = view === "gallery" && facet.award === "oscar" && sort === "random" && !query && oscarWins > 0 && oscarWins < list.length;
  // Every tab opens on something: its first entry, or the whole collection for Categories.
  const tabDefaults = {
    topics: {},
    moods: { mood: MOODS[0].id },
    directors: {},
    awards: {},
    tags: { tag: TAGS[0].id },
    soon: {},
    about: {},
  };
  const filtersControl = (where: "header" | "phone") => (
    <Popover open={filtersOpen === where} onOpenChange={(open) => setFiltersOpen(open ? where : null)}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="filter-trigger" aria-label="More filters">
          <SlidersHorizontal />
          <span className="desktop-label">Filters</span>
          {activeFilters > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
              {activeFilters}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <div className="filters-scroll max-h-[70vh] space-y-3 overflow-y-auto">
          <label className="block text-xs text-muted-foreground">
            Category
            <select
              aria-label="Category"
              className="discovery-select mt-1 w-full"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
            >
              {filters.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Award
            <select
              aria-label="Award"
              className="discovery-select mt-1 w-full"
              value={facet.award}
              onChange={(e) => setParam({ award: e.target.value })}
            >
              <option value="">Any award</option>
              {AWARDS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Mood
            <select
              aria-label="Mood"
              className="discovery-select mt-1 w-full"
              value={facet.mood}
              onChange={(e) => setParam({ mood: e.target.value })}
            >
              <option value="">Any mood</option>
              {MOODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Tag
            <select
              aria-label="Tag"
              className="discovery-select mt-1 w-full"
              value={facet.tag}
              onChange={(e) => setParam({ tag: e.target.value })}
            >
              <option value="">Any tag</option>
              {[
                { label: "Picks", tags: PICK_TAGS },
                { label: "Topics", tags: TOPIC_TAGS },
              ].map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.tags.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Director
            <select
              aria-label="Director"
              className="discovery-select mt-1 w-full"
              value={facet.maker}
              onChange={(e) => setParam({ maker: e.target.value, q: "" })}
            >
              <option value="">Any director</option>
              {makerIndex().map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} ({m.films.length})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Type
            <select
              aria-label="Film or series"
              className="discovery-select mt-1 w-full"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="all">Films & series</option>
              <option value="movie">Films</option>
              <option value="tv">Series</option>
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Era
            <select
              aria-label="Era"
              className="discovery-select mt-1 w-full"
              value={era}
              onChange={(e) => setEra(e.target.value as Era)}
            >
              {ERAS.map(([id, label]) => (
                <option key={id} value={id}>
                  {id === "recent" ? "Recent (last 2 years)" : label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-muted-foreground">
            Length
            <select
              aria-label="Length"
              className="discovery-select mt-1 w-full"
              value={len}
              onChange={(e) => setParam({ len: e.target.value })}
            >
              {LENGTHS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant={listFilter === "watched" ? "default" : "outline"}
              aria-pressed={listFilter === "watched"}
              onClick={() => toggleList("watched")}
            >
              <Check />
              Watched · {watched.size}
            </Button>
            <Button size="sm" variant="outline" onClick={reshuffle}>
              <Shuffle />
              Shuffle
            </Button>
            <Button
              size="sm"
              variant={hideWatched ? "default" : "outline"}
              aria-pressed={hideWatched}
              onClick={() => setHideWatched(!hideWatched)}
            >
              <EyeOff />
              Hide watched
            </Button>
          </div>
          {activeFilters > 0 && (
            <Button size="sm" variant="ghost" className="w-full" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
  const toolControls = (where: "header" | "phone") => (
    <>
      {filtersControl(where)}
      <Button
        size="sm"
        variant="outline"
        className="surprise-trigger"
        aria-label="Surprise me"
        disabled={!list.length}
        onClick={surprise}
        title="Open a random title from this selection"
      >
        <Dices />
        <span className="desktop-label">Surprise me</span>
      </Button>
    </>
  );
  return (
    <main className="discovery-shell mx-auto max-w-6xl px-4 pb-5 sm:px-6">
      <div className="discovery-navigation">
        <header className="contents">
          <div className="header-brand min-w-0">
            <SiteLogo />
          </div>
          <div className={`header-search ${searchOpen ? "is-open" : ""}`}>
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              aria-label="Search title, alias or director"
              type="search"
              placeholder={`Search ${CATALOGUE.length} documentaries`}
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              className="h-9 min-w-0 border-0 bg-transparent shadow-none focus-visible:ring-0"
            />
            <Button
              size="icon"
              variant="ghost"
              className="mobile-search-close"
              aria-label="Close search"
              onClick={() => setSearchOpen(false)}
            >
              <X />
            </Button>
          </div>
          <div className="header-tools">{toolControls("header")}</div>
          <div className="header-views" role="group" aria-label="Browsing view">
            <Button
              size="icon"
              variant="ghost"
              className="mobile-search-toggle"
              aria-label="Open search"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen(!searchOpen)}
            >
              <Search />
            </Button>
            <div className="desktop-view-toggle">
              <Button
                size="icon"
                variant={view === "spotlight" ? "secondary" : "ghost"}
                aria-label="Spotlight"
                title="Spotlight"
                aria-pressed={view === "spotlight"}
                onClick={() => openSpotlight()}
              >
                <Maximize2 />
              </Button>
              <Button
                size="icon"
                variant={view === "gallery" ? "secondary" : "ghost"}
                aria-label="Gallery"
                title="Gallery"
                aria-pressed={view === "gallery"}
                onClick={backToGallery}
              >
                <Grid2X2 />
              </Button>
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="mobile-view-toggle"
              aria-label={view === "gallery" ? "Switch to Spotlight" : "Switch to Gallery"}
              onClick={() => (view === "gallery" ? openSpotlight() : backToGallery())}
            >
              {view === "gallery" ? <Maximize2 /> : <Grid2X2 />}
            </Button>
          </div>
          <Button
            size="sm"
            variant={listFilter === "shortlist" ? "secondary" : "ghost"}
            className="header-saved"
            aria-label={`Saved · ${shortlist.size}`}
            aria-pressed={listFilter === "shortlist"}
            onClick={() => toggleList("shortlist")}
          >
            <Heart className={listFilter === "shortlist" ? "fill-save text-save" : "text-save"} />
            <span className="desktop-label">Saved</span>
            <span className="text-xs text-muted-foreground">{shortlist.size}</span>
          </Button>
        </header>
        <nav
          aria-label="Browse by"
          className="browse-tabs flex gap-5 overflow-x-auto border-b border-border no-scrollbar"
        >
          {(
            [
              ["topics", "Categories"],
              ["moods", "Moods"],
              ["directors", "Directors"],
              ["awards", "Awards"],
              ["tags", "Tags"],
              ["youtube", "YouTube"],
              ["soon", "Coming soon"],
              ["about", "About"],
            ] as const
          ).map(([id, label]) => id === "youtube" ? (
            // Free on YouTube is a tag page, but it gets its own tab so people see it straight away.
            <Button key={id} asChild size="sm" variant="ghost" className="browse-tab" aria-pressed={ytPage}>
              <a
                href={pagePath({ tag: "free-on-youtube" }) ?? "/"}
                onClick={softClick(() => (ytPage ? setDiscovery({}) : setBrowse({ browse: "tags", tag: "free-on-youtube" })))}
              >
                <span><span className="desktop-label">Free on </span>YouTube</span>
              </a>
            </Button>
          ) : (
            <Button key={id} asChild size="sm" variant="ghost" className={`browse-tab browse-tab-${id}`} aria-pressed={browse === id && !(id === "tags" && ytPage)}>
              <a
                href={pagePath({ browse: id, ...tabDefaults[id] }) ?? "/"}
                onClick={softClick(() =>
                  browse === id && !ytPage && id !== "directors" && id !== "awards" && id !== "soon" && id !== "about"
                    ? setDiscovery({})
                    : setBrowse({ browse: id, ...tabDefaults[id] }),
                )}
              >
                {label}
              </a>
            </Button>
          ))}
        </nav>
        {browse === "directors" ? (
          <div className="discovery-chips">
            <Input
              type="search"
              aria-label="Find a director"
              placeholder="Find a director"
              value={directorQuery}
              onChange={(e) => {
                setDirectorQuery(e.target.value);
                if (facet.maker) setBrowse({ browse: "directors" });
              }}
              className="h-9 w-full sm:w-64"
            />
          </div>
        ) : browse === "tags" || browse === "soon" || browse === "about" ? null : (
        <ScrollRow label="Discovery options" className="discovery-chips">
          {browse === "topics" ? (
            filters.map((f) => (
              <Button key={f.id} asChild size="sm" variant={filter === f.id ? "default" : "ghost"} aria-pressed={filter === f.id}>
                <a href={pagePath({ cat: f.id }) ?? "/"} onClick={softClick(() => setBrowse({ cat: f.id }))}>
                  {f.label}
                </a>
              </Button>
            ))
          ) : browse === "awards" ? (
            [{ id: "", label: "All", count: AWARDED.length }, ...AWARD_PILLS].map((a) => (
              <Button key={a.id} asChild size="sm" variant={facet.award === a.id ? "default" : "ghost"} aria-pressed={facet.award === a.id}>
                <a href={pagePath({ award: a.id, browse: "awards" }) ?? "/awards"} onClick={softClick(() => setBrowse({ award: a.id }))}>
                  {a.id && <AwardIcon body={a.id as AwardBody} />}
                  {a.label}
                  <span className="opacity-70">{a.count}</span>
                </a>
              </Button>
            ))
          ) : (
            MOODS.map((m) => (
              <Button key={m.id} asChild size="sm" variant={facet.mood === m.id ? "default" : "ghost"} aria-pressed={facet.mood === m.id}>
                <a href={pagePath({ mood: m.id }) ?? "/"} onClick={softClick(() => setBrowse({ mood: m.id }))}>
                  {m.label}
                </a>
              </Button>
            ))
          )}
        </ScrollRow>
        )}
      </div>
      {browse === "tags" && !ytPage && (
        <nav aria-label="Tags" className="discovery-tags">
          {TAGS.filter((t) => t.id !== "free-on-youtube").flatMap((t) => [
            <Button key={t.id} asChild size="sm" variant={facet.tag === t.id ? "default" : "ghost"} aria-pressed={facet.tag === t.id}>
              <a href={pagePath({ tag: t.id }) ?? "/"} onClick={softClick(() => setBrowse({ tag: t.id }))}>
                {t.label}
              </a>
            </Button>,
            // The Documentary First guest picks sit beside Editor's Choice so the partner list is easy to find.
            ...(t.id === "editors-choice"
              ? [
                  <Button key={DF_ID} asChild size="sm" variant="ghost">
                    <a href={pagePath({ pick: DF_ID }) ?? "/"} onClick={softClick(() => browseFrom({ pick: DF_ID }))}>
                      Documentary First picks
                    </a>
                  </Button>,
                ]
              : []),
          ])}
          <Button asChild size="sm" variant="ghost" className="text-primary">
            <Link to="/best">All lists →</Link>
          </Button>
        </nav>
      )}
      {(query || activeFilters > 0 || listFilter) && (
        <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span>{list.length} titles</span>
          <span>·</span>
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={clearFilters}>
            Clear
          </Button>
        </div>
      )}
      {view === "spotlight" && <div className="phone-tools mb-3">{toolControls("phone")}</div>}
      {view === "gallery" && heading && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 md:flex-nowrap">
          {facet.maker ? (
            <DirectorHeader name={facet.maker} count={list.length} />
          ) : (
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold">{heading.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {ytRegionOnly && ytBlocked > 0 ? `${list.length} of ${list.length + ytBlocked} play free in ${REGION_PLACES[country] ?? country}` : documentaryCount(list.length)}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">{heading.description}</p>
              {heading.intro && <p className="mt-2 max-w-2xl text-sm leading-relaxed">{heading.intro}</p>}
              {heading.key === `collection:${DF_ID}` && <DocumentaryFirstListLink />}
              {ytPage && (
                <YouTubeListControls
                  awards={ytAwards}
                  onAwards={(on) => navigate({ search: (prev) => { const { won: _won, ...rest } = gallerySelection(prev, {}); return on ? { ...rest, won: "1" } : rest; }, replace: true })}
                  shown={list.length}
                  blocked={ytBlocked}
                  allRegions={ytAllRegions}
                  onAllRegions={setYtAllRegions}
                  country={country}
                />
              )}
            </div>
          )}
          <div className="flex shrink-0 items-center gap-2">
            <div className="phone-tools">{toolControls("phone")}</div>
            <SortMenu value={sort} onChange={setSort} defaultLabel={facet.award ? "Winners first" : heading.ranked ? "Best first" : "Shuffled"} />
            <CopyLink />
          </div>
        </div>
      )}
      {view === "gallery" && !heading && browse !== "directors" && browse !== "awards" && browse !== "soon" && browse !== "about" && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="sr-only">Extraordinary true stories: {CATALOGUE.length} of the best documentaries to watch</h1>
          <div className="phone-tools">{toolControls("phone")}</div>
          <div className="ml-auto"><SortMenu value={sort} onChange={setSort} /></div>
        </div>
      )}
      {selections > 1 && (
        <div className="mb-3 flex flex-wrap gap-1" aria-label="Active discovery filters">
          {[
            ...(filter !== "all" ? [{ key: "cat", label: filters.find((f) => f.id === filter)?.label ?? filter }] : []),
            ...(facet.award ? [{ key: "award", label: AWARDS.find((a) => a.id === facet.award)?.label }] : []),
            ...(facet.mood ? [{ key: "mood", label: MOODS.find((m) => m.id === facet.mood)?.label }] : []),
            ...(facet.maker ? [{ key: "maker", label: facet.maker }] : []),
            ...(facet.tag ? [{ key: "tag", label: tagLabel(facet.tag) }] : []),
          ].map((f) => (
            <Button
              key={f.key}
              size="sm"
              variant="secondary"
              onClick={() => setParam({ [f.key]: f.key === "cat" ? "all" : "" })}
              aria-label={`Remove ${f.label} filter`}
            >
              {f.label} ×
            </Button>
          ))}
        </div>
      )}
      {listFilter && (
        <p className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {listFilter === "shortlist" ? "Your saved films" : "Watched"}
          </span>
          <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => toggleList(listFilter)}>
            Show everything
          </Button>
        </p>
      )}
      {listFilter && view === "gallery" && (
        <AccountSync
          ready={sync.ready}
          account={sync.account}
          synced={sync.synced}
          error={sync.error}
          onSignIn={() => sync.signIn("list")}
          onSignOut={sync.signOut}
        />
      )}
      {listFilter === "shortlist" && view === "gallery" && (
        <NewsletterSignup
          source="saved"
          title="Never run out of things to watch"
          body="Get one new pick every week by email, plus the best new releases."
          className="mb-5"
        />
      )}
      {browse === "about" && view === "gallery" && !query ? (
        <AboutContent />
      ) : browse === "soon" && view === "gallery" && !query && search.soon ? (
        <UpcomingPage
          slug={search.soon}
          country={country}
          onCountry={chooseCountry}
          onOpen={(slug) => browseFrom({ browse: "soon", soon: slug })}
          onBack={() => browseFrom({ browse: "soon" })}
          onFilm={(id) => browseFrom({ film: id })}
        />
      ) : browse === "soon" && view === "gallery" && !query ? (
        <ComingSoon country={country} onCountry={chooseCountry} onOpen={(slug) => browseFrom({ browse: "soon", soon: slug })} />
      ) : browse === "directors" && !facet.maker && view === "gallery" ? (
        <DirectorsList query={directorQuery} />
      ) : browse === "awards" && !facet.award && view === "gallery" ? (
        <>
          <AwardsList films={list} onSeeAll={(award) => setBrowse({ award })} />
          <p className="mt-6 text-sm">
            <Link to="/best" className="text-primary underline-offset-4 hover:underline">
              Browse every list on the site →
            </Link>
          </p>
        </>
      ) : !film ? (
        <div className="py-16 text-center">
          <p className="text-muted-foreground">No films in this selection.</p>
          <Button variant="ghost" className="mt-3" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      ) : view === "gallery" ? (
        <>
          <section
            aria-label="Film gallery"
            className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
          >
            {list.slice(0, shown).map((f, i) => (
              <Fragment key={f.id}>
                {oscarSplit && (i === 0 || i === oscarWins) && (
                  <h2 className="col-span-full -mb-2 mt-2 font-display text-lg font-semibold first:mt-0">
                    {i < oscarWins ? `Winners · ${oscarWins}` : `Nominees · ${list.length - oscarWins}`}
                  </h2>
                )}
                <div data-film-card={f.id} className="film-card min-w-0">
                  <div className="group relative">
                    <Button asChild variant="ghost" className="h-auto w-full p-0">
                      <a href={`/film/${f.id}`} aria-label={`Open ${f.title}`} onClick={softClick(() => openSpotlight(f.id))}>
                        <DocumentaryPoster film={f} src={SNAPSHOT[f.id]?.poster} small />
                      </a>
                    </Button>
                    {ranks?.has(f.id) && (
                      <span className="pointer-events-none absolute left-2 top-2 flex size-7 items-center justify-center rounded-full bg-background/90 text-xs font-semibold tabular-nums">
                        {ranks.get(f.id)}
                      </span>
                    )}
                    <AwardIcons film={f} />
                    <div className="card-hover-actions absolute right-2 top-2 gap-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                      <Button
                        size="icon"
                        variant="secondary"
                        className="size-8"
                        aria-label={`${shortlist.has(f.id) ? "Unsave" : "Save"} ${f.title}`}
                        aria-pressed={shortlist.has(f.id)}
                        onClick={() => toggleShort(f.id)}
                      >
                        <Heart className={shortlist.has(f.id) ? "fill-save text-save" : "text-save"} />
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="size-8"
                        aria-label={`Mark ${f.title} ${watched.has(f.id) ? "unwatched" : "watched"}`}
                        aria-pressed={watched.has(f.id)}
                        onClick={() => toggleWatched(f.id)}
                      >
                        <Check className={watched.has(f.id) ? "text-success" : "text-muted-foreground"} />
                      </Button>
                    </div>
                  </div>
                  <h2 className="mt-2 line-clamp-2 min-h-10 text-sm font-medium leading-5">
                    <a href={`/film/${f.id}`} className="hover:text-primary" onClick={softClick(() => openSpotlight(f.id))}>
                      {f.title}
                    </a>
                  </h2>
                  {facet.award && <AwardCaption film={f} body={facet.award as AwardBody} />}
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs leading-4 text-muted-foreground">
                    <p className="min-w-0 truncate">
                      {years(f)}
                      {cardCommitment(f) ? ` · ${cardCommitment(f)}` : ""}
                      {f.pending ? " · Pending" : ""}
                    </p>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      {cardRatings(SNAPSHOT[f.id]).map((r) => (
                        <CardRating key={r.site} {...r} />
                      ))}
                      {shortlist.has(f.id) && <Heart className="size-3 fill-save text-save" aria-label="Saved" />}
                      {watched.has(f.id) && <Check className="size-3 text-success" aria-label="Watched" />}
                    </div>
                  </div>
                </div>
              </Fragment>
              ))}
          </section>
          {shown < list.length && (
            <div className="mt-6 text-center">
              <Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>
                Show more · {list.length - shown} left
              </Button>
            </div>
          )}
          {heading && (
            <p className="mt-8 text-center text-sm text-muted-foreground">
              Know one that belongs here?{" "}
              <Link to="/suggest" className="underline">
                Suggest a documentary
              </Link>
            </p>
          )}
        </>
      ) : (
        <>
          <section
            id="spotlight-top"
            aria-label="Selected documentary"
            className="spotlight-grid"
            onTouchStart={(e) => {
              if (!canNavigate(e.target, trailerOpen)) return;
              const t = e.touches[0];
              if (t) touch.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches[0],
                start = touch.current;
              touch.current = null;
              if (
                t &&
                start &&
                !trailerOpen &&
                Math.abs(t.clientX - start.x) > 60 &&
                Math.abs(t.clientX - start.x) > Math.abs(t.clientY - start.y)
              )
                go(t.clientX < start.x ? 1 : -1);
            }}
          >
            <div className="spotlight-poster">
              <DocumentaryPoster film={film} src={extra?.poster} />
            </div>
            <div className="min-w-0">
              <Button size="sm" variant="ghost" className="-ml-2 w-fit" onClick={backToGallery}>
                <ArrowLeft />
                Back to Gallery
              </Button>
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-medium uppercase text-primary">
                  {film.mediaType === "collection" ? (
                    <span className="rounded-sm border border-primary/40 px-1.5 py-0.5">{kind(film.mediaType)}</span>
                  ) : (
                    <button
                      type="button"
                      title={`Browse all ${film.mediaType === "tv" ? "series" : "films"}`}
                      className="rounded-sm border border-primary/40 px-1.5 py-0.5 uppercase hover:border-primary hover:underline"
                      onClick={() => browseFrom({ type: film.mediaType === "tv" ? "tv" : "movie" })}
                    >
                      {kind(film.mediaType)}
                    </button>
                  )}
                  <a
                    href={pagePath({ cat: film.categories[0] ?? "all" }) ?? "/"}
                    title={`Browse ${film.genre}`}
                    className="uppercase hover:underline"
                    onClick={softClick(() => browseFrom({ cat: film.categories[0] ?? "all", browse: "topics" }))}
                  >
                    {film.genre}
                  </a>
                  {film.pending && <span className="text-muted-foreground">· Identity pending</span>}
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" aria-label="Previous film" onClick={() => go(-1)}>
                    <ArrowLeft />
                  </Button>
                  <span className="min-w-10 text-center text-xs text-muted-foreground">
                    {idx >= 0
                      ? `${idx + 1} of ${list.length}${filter !== "all" ? ` in ${filters.find((f) => f.id === filter)?.label ?? ""}` : ""}`
                      : ""}
                  </span>
                  <Button variant="ghost" size="icon" aria-label="Next film" onClick={() => go(1)}>
                    <ArrowRight />
                  </Button>
                </div>
              </div>
              <h1 className="font-display text-3xl leading-tight sm:text-4xl">{film.title}</h1>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {years(film)}
                {film.director && (
                  <>
                    {" "}
                    ·{" "}
                    {film.director.split(", ").map((d, i, arr) => (
                      <span key={d}>
                        <Button
                          asChild
                          variant="link"
                          size="sm"
                          title={`See all catalogue titles by ${d}`}
                          className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground"
                        >
                          <a href={pagePath({ maker: d }) ?? "/directors"} onClick={softClick(() => searchDirector(d))}>
                            {d}
                          </a>
                        </Button>
                        {i < arr.length - 1 ? ", " : ""}
                      </span>
                    ))}
                  </>
                )}
                {film.presenter && (
                  <>
                    {" "}
                    · Presented by{" "}
                    <Button
                      variant="link"
                      size="sm"
                      title={`See all catalogue titles with ${film.presenter}`}
                      className="h-auto p-0 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        if (film.presenter) searchDirector(film.presenter);
                      }}
                    >
                      {film.presenter}
                    </Button>
                  </>
                )}
                {formatCommitment(film, extra?.runtime ?? film.minutes)
                  ? ` · ${formatCommitment(film, extra?.runtime ?? film.minutes)}`
                  : ""}
              </p>
              {!!film.aliases?.length && (
                <p className="mt-1 text-xs text-muted-foreground">Also known as {film.aliases.join(", ")}</p>
              )}
              {!!film.parts?.length && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {film.parts.length} films: {film.parts.join(", ")}
                </p>
              )}
              <AwardBadges film={film} onAward={(award) => browseFrom({ award, browse: "awards" })} />
              <div className="mt-2 flex flex-wrap items-center gap-2.5">
                <RatingPill site="imdb" film={film} score={extra?.omdb?.imdb} />
                <RatingPill site="rt" film={film} score={extra?.omdb?.rottenTomatoes} />
                {extra?.omdb?.imdb === undefined && extra?.rating !== undefined && (
                  <span className="text-xs text-accent-foreground">TMDB {extra.rating.toFixed(1)}</span>
                )}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-foreground/90">
                {extra?.overview
                  ? overviewSentences(
                      `${extra.overview}${(extra.overview.match(/[.!?](?:\s|$)/g)?.length ?? 0) < 2 ? ` ${NOTES[film.id] ?? ""}` : ""}`,
                    )
                  : `${film.synopsis} ${NOTES[film.id] ?? ""}`}
              </p>
              {/* Three kinds of label, styled apart: Editor's Choice (amber, starred), moods (outlined, what it feels like), topic tags (filled, what it's about). */}
              <div className="mt-3 flex flex-wrap gap-1" aria-label="Moods and tags">
                {orderedTags(film.tags).filter((t) => t === "editors-choice").map((t) => (
                  <Button asChild size="sm" variant="outline" key={t} className="gap-1 border-amber-400/50 bg-amber-400/10 hover:bg-amber-400/20">
                    <a href={pagePath({ tag: t }) ?? "/"} onClick={softClick(() => browseFrom({ tag: t, browse: "tags" }))}>
                      <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden />
                      {tagLabel(t)}
                    </a>
                  </Button>
                ))}
                {MOODS.filter((m) => EDITORIAL[film.id]?.moods.includes(m.id)).map((m) => (
                  <Button asChild size="sm" variant="outline" key={m.id} className="rounded-full shadow-none">
                    <a href={pagePath({ mood: m.id }) ?? "/"} onClick={softClick(() => browseFrom({ mood: m.id, browse: "moods" }))}>
                      {m.label}
                    </a>
                  </Button>
                ))}
                {orderedTags(film.tags).filter((t) => t !== "editors-choice").map((t) => (
                  <Button asChild size="sm" variant="secondary" key={t}>
                    <a href={pagePath({ tag: t }) ?? "/"} onClick={softClick(() => browseFrom({ tag: t, browse: "tags" }))}>
                      {tagLabel(t)}
                    </a>
                  </Button>
                ))}
              </div>
              <DocumentaryFirstCredit filmId={film.id} onAll={() => browseFrom({ pick: DF_ID })} />

              <div className="mt-4 flex flex-wrap gap-2">
                <WatchOnYouTube film={film} country={country} />
                <Button
                  variant="outline"
                  aria-pressed={shortlist.has(film.id)}
                  onClick={() => {
                    if (!shortlist.has(film.id)) maybeNudge("save");
                    toggleShort(film.id);
                  }}
                >
                  <Heart className={shortlist.has(film.id) ? "fill-save text-save" : "text-save"} />
                  {shortlist.has(film.id) ? "Saved" : "Save"}
                </Button>
                <Button
                  variant="outline"
                  aria-pressed={watched.has(film.id)}
                  onClick={() => {
                    if (!watched.has(film.id)) maybeNudge("watched");
                    toggleWatched(film.id);
                  }}
                >
                  <Check />
                  {watched.has(film.id) ? "Watched" : "Mark watched"}
                </Button>
                {film.netflixId && extra?.providers?.flatrate.some((p) => /^Netflix/.test(p.name)) && (
                  // A plain https link: phones with the Netflix app open it there, everyone else gets the web page.
                  <Button asChild className="border-transparent bg-netflix text-white hover:bg-netflix/85">
                    <a href={`https://www.netflix.com/title/${film.netflixId}`} target="_blank" rel="noreferrer">
                      <Play className="fill-current" />
                      Watch on Netflix
                    </a>
                  </Button>
                )}
                {!film.youtubeId && <FreeLegal film={film} />}
                <CopyLink path={`/film/${film.id}`} className="h-9" />
              </div>
              {nudge && (
                <SyncNudge
                  ready={sync.ready}
                  account={sync.account}
                  error={sync.error}
                  watched={nudge === "watched"}
                  onSignIn={() => sync.signIn("save")}
                  onClose={closeNudge}
                />
              )}
              <WatchStrip
                loading={providers.isFetching}
                providers={extra?.providers}
                fallback={justWatchLink(film, country)}
                country={country}
                onCountry={chooseCountry}
                onYouTube={Boolean(film.youtubeId)}
              />
              {surprised === film.id ? (
                <NewsletterSignup compact source="surprise" title="Liked the surprise? Get one every week" className="mt-4" />
              ) : (
                newsletterAsk.engaged && (
                  <NewsletterSignup
                    compact
                    source="engaged"
                    title="Enjoying these? Get one great documentary a week"
                    body="One pick every week by email, plus the best new releases. No spam."
                    className="mt-4"
                    onDismiss={() => {
                      writeStore(PROMPT_KEYS.newsletter, "dismissed");
                      setNewsletterAsk({ engaged: false, quiet: true });
                    }}
                  />
                )
              )}
            </div>
          </section>
          <TrailerPlayer
            film={film}
            trailer={extra?.trailer}
            backdrop={extra?.backdrops?.[0]}
            playing={trailerOpen}
            onPlay={() => { setTrailerOpen(true); stat("trailer", film.id); }}
          />
          <RelatedRows film={film} onDirector={searchDirector} onLike={(id) => browseFrom({ like: id })} />
          {surprised !== film.id && !newsletterAsk.engaged && !newsletterAsk.quiet && (
            <NewsletterSignup source="film" className="mt-10" />
          )}
        </>
      )}
      {view === "gallery" && listFilter !== "shortlist" && browse !== "soon" && <NewsletterSignup source="footer" className="mt-10" />}
      {browse !== "about" && <SupportLine />}
      <SiteIndex />
      <footer className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-[10px] leading-relaxed text-muted-foreground">
        <span>{CATALOGUE.length} curated true stories.</span>
        <Link to="/best" className="underline">
          Best documentary lists
        </Link>
        <Link to="/list" className="underline">
          All titles by category
        </Link>
        <Link to="/" search={{ ...searchDefaults, browse: "directors" }} className="underline">
          Directors
        </Link>
        <Link to="/" search={{ ...searchDefaults, browse: "about" }} className="underline">
          About
        </Link>
        <Link to="/suggest" className="underline">
          Suggest a documentary
        </Link>
        <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer" className="underline">
          Film data & images: TMDB
        </a>
        <a href="https://www.justwatch.com/" target="_blank" rel="noreferrer" className="underline">
          Availability: JustWatch
        </a>
        <a href="https://www.omdbapi.com/" target="_blank" rel="noreferrer" className="underline">
          IMDb & Rotten Tomatoes: OMDb
        </a>
        <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
        {providers.isError && <span>Live availability temporarily unavailable.</span>}
      </footer>
    </main>
  );
}
