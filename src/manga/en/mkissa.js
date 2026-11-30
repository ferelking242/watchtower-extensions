// MKissa manga extension for Watchtower
// MKissa (https://mkissa.to/manga) serves the same AllAnime GraphQL schema as
// AllManga, from https://api.mkissa.net/api. Chapters and page images are the
// same youtube-anime CDN as AllManga.
// v0.1.0 — initial release. POST the GraphQL body (a GET is answered 403
// cf-mitigated: challenge); read availableChaptersDetail as an untyped Object;
// fetch chapter pages through chaptersForRead and prefix the relative image
// paths with the youtube-anime CDN head.
// v0.2.3 — request reader pages from `ytimgf.youtube-anime.com` directly: `aln`
// only 301s them to `ytimgf`, and the app's Rust client rewrites `Referer` to
// the `aln` URL on that 301, which the CDN answers with 403. The reader retried
// over the Dart client and survived; the download worker (Rust client only) died
// on every page. Same fix applied to AllManga.
// v0.2.4 — getCustomList answers each home section id with its own feed
// (spotlight / popular / latest / new) instead of one list for every rail.
// v0.3.0 — the home layout uses the full AllAnime surface: a "top rated" and a
// "trending" rail plus one rail per genre (`category_<genre>`), all served by
// the `mangas(search:{genres:[…],sortBy:…})` query. `api.mkissa.net` throttles
// hard (measured 2026-11-17: a 13-request burst answers 9 with "Too many
// requests, please try again in N seconds"), so the extension now retries a
// throttled call after the advertised delay and memoises every rail for a few
// minutes: the home fires one request per section and the cache keeps a revisit
// from re-requesting them all.
// v0.4.0 — the home loads from ONE request. The app serialises the extension
// calls of a source, so 12 sections meant 12 POSTs paced 700 ms apart: a home
// took ~10 s, the tail tripped the API's throttle (measured 2026-11-29: 10
// calls in 2.5 s, then "Too many requests"), and a single dropped connection
// (ClientException "Connection closed before full header was received") left
// `getPopular` reading an empty body and throwing, so the whole home showed an
// error. GraphQL aliases answer every rail in one POST (measured 0.5 s / 11
// rails), cached for [HOME_CACHE_TTL_MS]; a transport failure is retried
// instead of parsed as an empty payload, and a popular payload without
// recommendations falls back to the ranking query, and a batch that cannot
// reach the API replays the last successful home from SharedPreferences.
// v0.5.0 — chapter dates. `availableChaptersDetail` only carries chapter
// numbers; the date lives on `chaptersForRead`, which answers at most THREE
// chapters per five seconds (measured 2026-11-29: 3 aliases answered, a 6th
// alias answered "Too many requests, please try again in 5 seconds", and the
// same batch succeeds after 5 s). A 360-chapter series would need ten minutes
// of requests, so dates are filled progressively instead of all at once:
// `lastChapterDate` dates the newest chapter for free, every detail call dates
// the two newest chapters it has not dated yet, and opening a chapter dates it
// for free from the response it already fetches. Dates are cached per manga in
// SharedPreferences, so the list fills in as the series is opened and updated.

const watchtowerSources = [{
    "name": "MKissa",
    "lang": "en",
    "id": 2000001178,
    "baseUrl": "https://mkissa.to",
    "apiUrl": "https://api.mkissa.net/api",
    "iconUrl": "https://raw.githubusercontent.com/ferelking242/watchtower-extensions/main/assets/icons/manga-2000001178.png",
    "typeSource": "single",
    "itemType": 0,
    "isNsfw": false,
    "hasCloudflare": true,
    "version": "0.5.1",
    "login": false,
    "forYou": false,
    "dateFormat": "",
    "dateFormatLocale": "",
    "pkgPath": "manga/src/en/mkissa.js",
    "isManga": true,
    "isFullData": false,
    "appMinVerReq": "0.5.0",
    "additionalParams": "",
    "sourceCodeLanguage": 1,
    "notes": "MKissa manga — AllAnime GraphQL schema via api.mkissa.net. Chapter images served via the youtube-anime CDN.",
    "requiresAccount": false,
    "hasDRM": false,
    "isAggregator": true,
    "paywall": "free",
    "subCategories": ["Multi-lang"],
    "supportsComments": false
}];

const BASE_URL   = "https://mkissa.to";
const API_URL    = "https://api.mkissa.net/api";
// Relative image paths (`mcovers/…`, `images133/<id>/<chap>/<type>/<n>.jpg`)
// are served by the youtube-anime image CDN. `pictureUrlHead` is null on every
// source seen so far, so this constant is the default head.
//
// The CDN splits the two families across hosts: `aln` serves *covers* directly
// (200) but answers every *reader page* with a 301 to `ytimgf`, which serves the
// page. That redirect is fatal in the app's Rust HTTP client: reqwest rewrites
// `Referer` to the redirecting URL on a 301, and `ytimgf` answers `403` to any
// `aln` Referer (measured 2026-11-17: `Referer: https://mkissa.to/` → 200,
// `Referer: https://aln.youtube-anime.com/…` → 403, no Referer → 403). The
// reader survives only because it retries over the plain Dart client, which
// does not rewrite the Referer; the download worker uses the Rust client alone
// and dies on the 403. Asking `ytimgf` for the page directly skips the 301, so
// the extension's `Referer` reaches the CDN intact.
const IMAGE_HEAD = "https://aln.youtube-anime.com";
const READER_HEAD = "https://ytimgf.youtube-anime.com";

// The API throttles hard: a burst of a dozen calls answers most with
// "Too many requests, please try again in N seconds" (measured 2026-11-17),
// while the same calls spaced ~1 s apart all succeed. [gql] therefore paces
// requests with [MIN_REQUEST_INTERVAL_MS], retries a throttled response after
// the delay it advertises, and [memo] keeps every home rail for a few minutes
// so re-opening the home does not re-fire the whole set of sections.
const RATE_LIMIT_PATTERN = /too many requests|rate.?limit/i;
const RAIL_CACHE_TTL_MS = 5 * 60 * 1000;
const RAIL_CACHE_LIMIT = 64;
const MAX_THROTTLE_RETRIES = 3;
const MIN_REQUEST_INTERVAL_MS = 700;
// The runtime answers a dropped connection with `statusCode: 0` and an empty
// body (see `JsHttpClient`), so an empty payload is a transport failure, not an
// empty GraphQL answer. Two short retries absorb the closed-connection race
// without turning a dead API into a 60 s wait per rail.
const NETWORK_RETRIES = 2;
const NETWORK_BACKOFF_MS = 400;
// A failed home batch is remembered briefly: the app asks the next section
// immediately, and one dead request must not be replayed for every rail.
const HOME_FAILURE_TTL_MS = 60 * 1000;
// The batch is one request, so a short TTL is enough to keep a home visit to a
// single call while still letting an explicit pull-to-refresh fetch fresh data.
const HOME_CACHE_TTL_MS = 60 * 1000;
// One request for the whole home also means one failure blanks every rail, so
// the last successful payload is persisted: when the batch cannot reach the API
// the home still renders yesterday's rails instead of twelve error cards.
const HOME_SNAPSHOT_KEY = "mkissa_home_snapshot";
const HOME_SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;

// Chapter dates are only served by `chaptersForRead`, three chapters per five
// seconds, so a series is dated progressively: at most [DATE_BATCH] chapters
// per detail call, no more often than [DATE_BACKFILL_COOLDOWN_MS], and every
// date is remembered in [DATE_CACHE_KEY] so a revisit never re-requests one.
const DATE_CACHE_KEY = "mkissa_chapter_dates";
const DATE_CACHE_SERIES_LIMIT = 16;
const DATE_BATCH = 2;
const DATE_BACKFILL_COOLDOWN_MS = 10 * 60 * 1000;

// Genres the home layout renders as `category_<genre>` rails. They are part of
// the single home batch query, so the list must stay in sync with the layout.
const HOME_GENRES = ["Action", "Romance", "Fantasy", "Comedy", "Drama", "Slice of Life"];

class DefaultExtension extends MProvider {

    constructor() {
        super();
        this._railCache = new Map();
        this._requestChain = Promise.resolve();
        this._lastRequestAt = 0;
        this._home = null;
        this._homeLoading = null;
    }

    // ── HTTP helper ──────────────────────────────────────────────────────────
    // The API is behind Cloudflare: a GET with the query in the URL is answered
    // `403 cf-mitigated: challenge`, while the same payload as a JSON POST
    // returns `200`. The extension must therefore POST the body.
    //
    // `allowPartial` keeps the usable fields of a multi-alias home query when
    // only some of them failed: the rest of the home still renders and the
    // missing rails are re-requested one by one.
    async gql(query, variables, allowPartial, skipThrottleRetry) {
        return this._serialize(async () => {
            let throttleAttempt = 0;
            let networkAttempt = 0;
            for (;;) {
                await this._pace();
                let res = null;
                try {
                    res = await new Client().post(
                        API_URL,
                        {
                            "Content-Type": "application/json",
                            "Accept": "application/json",
                            "Origin": BASE_URL,
                            "Referer": BASE_URL + "/",
                            "from-app": "true"
                        },
                        { query, variables }
                    );
                } catch (_) {
                    res = null;
                }
                const status = res && typeof res.statusCode === "number" ? res.statusCode : 0;
                const body = res && typeof res.body === "string" ? res.body : "";
                if (status === 0 || status >= 500 || !body.trim()) {
                    if (networkAttempt < NETWORK_RETRIES) {
                        networkAttempt += 1;
                        await this._sleep(NETWORK_BACKOFF_MS * networkAttempt);
                        continue;
                    }
                    throw new Error(`[MKissa] API unreachable (HTTP ${status || "no response"})`);
                }
                let payload;
                try {
                    payload = JSON.parse(body);
                } catch (_) {
                    // A Cloudflare interstitial or a truncated body is not a
                    // GraphQL answer; retry once before giving up.
                    if (networkAttempt < NETWORK_RETRIES) {
                        networkAttempt += 1;
                        await this._sleep(NETWORK_BACKOFF_MS * networkAttempt);
                        continue;
                    }
                    throw new Error("[MKissa] API returned invalid JSON");
                }
                if (Array.isArray(payload.errors) && payload.errors.length) {
                    const message = payload.errors
                        .map((error) => error && error.message)
                        .filter(Boolean)
                        .join("; ");
                    // A throttled call is retried after the delay the API
                    // advertises ("… please try again in 8 seconds"), otherwise
                    // every rail that loses the race renders an error card.
                    const waitMs = this._throttleDelay(payload.errors[0] && payload.errors[0].message);
                    if (waitMs !== null && !skipThrottleRetry && throttleAttempt < MAX_THROTTLE_RETRIES) {
                        throttleAttempt += 1;
                        await this._sleep(waitMs);
                        continue;
                    }
                    if (!allowPartial || !payload.data) {
                        throw new Error(`[MKissa] GraphQL error${message ? `: ${message}` : ""}`);
                    }
                }
                return payload.data;
            }
        });
    }

    _sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    // Requests run one at a time and never closer than [MIN_REQUEST_INTERVAL_MS]:
    // a detail page or a "see all" list fires several calls, and the API
    // throttles a burst.
    _serialize(task) {
        const run = this._requestChain.then(task, task);
        this._requestChain = run.then(() => undefined, () => undefined);
        return run;
    }

    async _pace() {
        const elapsed = Date.now() - this._lastRequestAt;
        const wait = MIN_REQUEST_INTERVAL_MS - elapsed;
        if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
        this._lastRequestAt = Date.now();
    }

    // Delay (ms) advertised by a throttle error, or null when the error is not
    // a throttle. The API phrases it as "Too many requests, please try again in
    // N seconds."; a small floor keeps a same-second retry from re-tripping it.
    _throttleDelay(message) {
        const text = String(message || "");
        if (!RATE_LIMIT_PATTERN.test(text)) return null;
        const match = /in (\d+(?:\.\d+)?) seconds?/i.exec(text);
        const seconds = match ? parseFloat(match[1]) : 2;
        return Math.max(seconds, 1) * 1000 + 250;
    }

    // ── Rail memoisation ─────────────────────────────────────────────────────
    // The home asks one request per section; without a cache a single visit
    // fires them all at once and the API throttles the tail. A short TTL keeps
    // the home instant on re-entry and after a refresh a moment later.
    async memo(key, ttlMs, loader) {
        const now = Date.now();
        const hit = this._railCache.get(key);
        if (hit && now - hit.at < (ttlMs || RAIL_CACHE_TTL_MS)) return hit.value;
        const value = await loader();
        if (this._railCache.size >= RAIL_CACHE_LIMIT) {
            this._railCache.delete(this._railCache.keys().next().value);
        }
        this._railCache.set(key, { at: now, value });
        return value;
    }

    // ── Image URL ────────────────────────────────────────────────────────────
    // The API returns covers and reader pages as relative CDN paths.
    //
    // `coverOnly` must stay on for covers and off for reader pages: the CDN
    // stores *covers* as WebP even when the API still reports a legacy
    // `.jpg`/`.jpeg`/`.png` suffix (those 404), but it serves *reader pages* in
    // exactly the extension the API reports — a chapter is `.png`, another is
    // `.webp`, another is `.jpg`. Rewriting a reader page to `.webp` therefore
    // 404s every chapter that is not stored as WebP.
    imageUrl(path, head, coverOnly) {
        const raw = String(path || "").trim();
        if (!raw) return "";
        if (raw.startsWith("//")) return `https:${raw}`;
        if (/^https?:\/\//i.test(raw)) return raw;
        const base = String(head || IMAGE_HEAD).replace(/\/$/, "");
        let rel = raw.replace(/^\//, "");
        if (coverOnly && /youtube-anime\.com$/i.test(base)) {
            rel = rel.replace(/\.(jpe?g|png|gif|bmp|avif)$/i, ".webp");
        }
        return `${base}/${rel}`;
    }

    // Cover variant of [imageUrl]: applies the legacy-suffix → WebP rewrite.
    coverUrl(path) {
        return this.imageUrl(path, null, true);
    }

    // Reader-page head. `aln` only 301s reader pages to `ytimgf`, and the app's
    // Rust client turns that 301 into a `Referer: aln…` request that the CDN
    // answers with 403, so the page is requested from `ytimgf` directly. A real
    // (non-null) `pictureUrlHead` is respected unless it is the `aln` head.
    readerHead(head) {
        const base = String(head || IMAGE_HEAD).replace(/\/$/, "");
        if (/^https?:\/\/aln\.youtube-anime\.com$/i.test(base)) return READER_HEAD;
        return base;
    }

    // ── Request headers for the image CDN ────────────────────────────────────
    // The youtube-anime CDN is hotlink-protected: it answers `403` to any request
    // that arrives without the reader site's `Referer`. The reader renders covers
    // and page images with these headers, so the Referer must be declared here.
    // The User-Agent is deliberately omitted: the app injects the browser UA of
    // the Cloudflare-cleared session (the `cf_clearance` cookie is bound to it),
    // and a hard-coded UA here would replace it and break that binding.
    getHeaders() {
        return { "Referer": BASE_URL + "/" };
    }

    // ── Title preference ─────────────────────────────────────────────────────
    pickTitle(item, pref) {
        if (pref === "romaji") return item.name || item.englishName || "";
        if (pref === "eng")    return item.englishName || item.name || "";
        return item.nativeName || item.name || "";
    }

    // ── Slug helper ──────────────────────────────────────────────────────────
    slugify(s) {
        return (s || "")
            .replace(/[^a-zA-Z0-9]/g, "-")
            .replace(/-{2,}/g, "-")
            .toLowerCase();
    }

    // ── Parse manga list from API edges ─────────────────────────────────────
    parseMangaList(edges, pref, hasNextPage) {
        const list = [];
        for (const m of edges) {
            const name     = this.pickTitle(m, pref);
            const imageUrl = this.coverUrl(m.thumbnail);
            const link     = `/manga/${m._id}/${this.slugify(m.name)}`;
            list.push({ name, imageUrl, link });
        }
        return { list, hasNextPage };
    }

    // ── Home batch ───────────────────────────────────────────────────────────
    // The app serialises the extension calls of one source, so a 12-section home
    // used to issue 12 POSTs one after another. At [MIN_REQUEST_INTERVAL_MS]
    // each that is ~10 s before the last rail starts, and the API throttles the
    // tail (measured 2026-11-29: the 11th call in a 2.5 s run is answered "Too
    // many requests"). GraphQL aliases let one POST answer every rail: measured
    // 0.5 s and 53 KB for the 11 fields below. `home()` is shared by
    // `getPopular`, `getLatestUpdates` and `getCustomList`, so whichever section
    // the app asks first warms all of them and the other 11 calls are cache hits.
    homeQuery() {
        const card = "{edges{_id name englishName nativeName thumbnail}}";
        const rail = (alias, extra) =>
            `${alias}: mangas(search:{query:"",allowAdult:false,allowUnknown:false${extra}},limit:26,page:1)${card}`;
        const fields = [
            "popular: queryPopular(type:$type,size:26,dateRange:1,page:1)" +
                "{recommendations{anyCard{_id name englishName nativeName thumbnail}}}",
            rail("latest", ""),
            rail("top_rated", ",sortBy:Top,sortDirection:DSC"),
            rail("trending", ",sortBy:Trending,sortDirection:DSC"),
            'new: formatHome(format:"manga",sections:[newSeries],previewLimit:24)' +
                "{newSeries{_id name englishName nativeName thumbnail}}"
        ];
        for (const genre of HOME_GENRES) {
            fields.push(rail(
                this.homeAlias(this.genreListId(genre)),
                `,genres:["${genre}"],sortBy:Popular,sortDirection:DSC`
            ));
        }
        return `query($type:VaildPopularTypeEnumType!){${fields.join(" ")}}`;
    }

    // A GraphQL alias may only contain `[_0-9A-Za-z]`, while a section id is
    // hyphenated (`category_slice-of-life`); both sides go through this.
    homeAlias(listId) {
        return String(listId || "").replace(/[^0-9A-Za-z_]/g, "_");
    }

    genreListId(genre) {
        return `category_${String(genre || "").toLowerCase().replace(/\s+/g, "-")}`;
    }

    homePages(data) {
        const pref = new SharedPreferences().get("preferred_title_style") || "eng";
        const pages = {};
        const fromCards = (cards) => {
            const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
            return this.parseMangaList(list, pref, list.length === 26);
        };
        if (data.popular && Array.isArray(data.popular.recommendations)) {
            pages.popular = fromCards(
                data.popular.recommendations.map((entry) => entry && entry.anyCard).filter(Boolean)
            );
        }
        if (data.latest) pages.latest = fromCards(data.latest.edges);
        if (data.top_rated) pages.top_rated = fromCards(data.top_rated.edges);
        if (data.trending) pages.trending = fromCards(data.trending.edges);
        if (data.new) pages.new = fromCards(data.new.newSeries);
        for (const genre of HOME_GENRES) {
            const alias = this.homeAlias(this.genreListId(genre));
            if (data[alias]) pages[alias] = fromCards(data[alias].edges);
        }
        if (pages.popular) {
            pages.spotlight = { list: pages.popular.list.slice(0, 8), hasNextPage: false };
        }
        return pages;
    }

    // Resolves the whole home with one request. A transport failure is cached
    // for [HOME_FAILURE_TTL_MS] so the next rail does not replay it; callers
    // then fall back to their own query, which keeps the home usable even when
    // the batch is what the network refused.
    async home() {
        const now = Date.now();
        if (this._home) {
            const ttl = this._home.pages ? HOME_CACHE_TTL_MS : HOME_FAILURE_TTL_MS;
            if (now - this._home.at < ttl) return this._home.pages;
        }
        if (this._homeLoading) return this._homeLoading;
        this._homeLoading = this.gql(this.homeQuery(), { type: "manga" }, true).then(
            (data) => {
                this._home = { at: Date.now(), pages: this.homePages(data || {}) };
                this._homeLoading = null;
                this.writeHomeSnapshot(this._home.pages);
                return this._home.pages;
            },
            () => {
                this._home = { at: Date.now(), pages: this.readHomeSnapshot() };
                this._homeLoading = null;
                return this._home.pages;
            }
        );
        return this._homeLoading;
    }

    // ── Home snapshot ────────────────────────────────────────────────────────
    // Best effort: a failed write must never fail the home, and a stale or
    // corrupt payload is dropped rather than rendered.
    readHomeSnapshot() {
        try {
            const raw = new SharedPreferences().getString(HOME_SNAPSHOT_KEY, "");
            if (!raw) return null;
            const snapshot = JSON.parse(raw);
            if (!snapshot || !snapshot.pages) return null;
            if (Date.now() - (snapshot.at || 0) > HOME_SNAPSHOT_TTL_MS) return null;
            return snapshot.pages;
        } catch (_) {
            return null;
        }
    }

    writeHomeSnapshot(pages) {
        if (!pages) return;
        try {
            new SharedPreferences().setString(
                HOME_SNAPSHOT_KEY,
                JSON.stringify({ at: Date.now(), pages })
            );
        } catch (_) {}
    }

    // ── Popular ──────────────────────────────────────────────────────────────
    async getPopular(page) {
        const p = Number(page) || 1;
        if (p === 1) {
            const pages = await this.home();
            if (pages && pages.popular) return pages.popular;
        }
        return this.memo(`popular:${p}`, RAIL_CACHE_TTL_MS, () => this.fetchPopular(p));
    }

    async fetchPopular(page) {
        try {
            const data = await this.gql(
                "query($type:VaildPopularTypeEnumType!,$size:Int!,$dateRange:Int,$page:Int){" +
                "queryPopular(type:$type,size:$size,dateRange:$dateRange,page:$page){" +
                "recommendations{anyCard{_id name englishName nativeName thumbnail}}}}",
                { type: "manga", size: 26, dateRange: 1, page }
            );
            const recommendations = data && data.queryPopular && data.queryPopular.recommendations;
            if (Array.isArray(recommendations)) {
                const pref = new SharedPreferences().get("preferred_title_style") || "eng";
                return this.parseMangaList(
                    recommendations
                        .map((entry) => entry && entry.anyCard)
                        .filter(Boolean),
                    pref,
                    recommendations.length === 26
                );
            }
            // The API answered without `recommendations`. That used to throw and
            // blank the home hero; the ranking query serves the same catalogue.
            return await this.getRanked({ sortBy: "Popular", sortDirection: "DSC" }, page);
        } catch (error) {
            try {
                return await this.getRanked({ sortBy: "Popular", sortDirection: "DSC" }, page);
            } catch (_) {
                throw error;
            }
        }
    }

    // ── Latest updates ───────────────────────────────────────────────────────
    async getLatestUpdates(page) {
        const p = Number(page) || 1;
        if (p === 1) {
            const pages = await this.home();
            if (pages && pages.latest) return pages.latest;
        }
        return this.search("", p, []);
    }

    // ── Search ───────────────────────────────────────────────────────────────
    async search(query, page, filters) {
        let countryOrigin = "ALL";
        let allowAdult    = false;
        for (const f of (filters || [])) {
            if (!f) continue;
            // The app models a SelectFilter with `type_name`; accept `type` too
            // so the extension keeps working if the runtime ever sends it.
            const kind = f.type_name || f.type;
            if (kind !== "SelectFilter") continue;
            if (f.name === "Country") {
                const options = Array.from(f.values || []);
                const picked = options[f.state];
                countryOrigin = (picked && picked.value) || "ALL";
            } else if (f.name === "Adult") {
                const options = Array.from(f.values || []);
                const picked = options[f.state];
                allowAdult = picked && picked.value === "true";
            }
        }

        const data = await this.gql(
            "query($search:SearchInput,$limit:Int,$countryOrigin:VaildCountryOriginEnumType,$page:Int){" +
            "mangas(search:$search,limit:$limit,countryOrigin:$countryOrigin,page:$page){" +
            "edges{_id name englishName nativeName thumbnail}}}",
            {
                search: { query: query || "", allowAdult, allowUnknown: false },
                countryOrigin,
                limit: 26,
                page
            }
        );
        const edges = data && data.mangas && data.mangas.edges;
        if (!Array.isArray(edges)) {
            throw new Error("[MKissa] Search response did not contain manga results");
        }
        const pref = new SharedPreferences().get("preferred_title_style") || "eng";
        return this.parseMangaList(edges, pref, edges.length === 26);
    }

    // ── Detail (manga info + chapter list) ───────────────────────────────────
    async getDetail(url) {
        const id = url.includes("mkissa.to")
            ? url.split("/manga/")[1].split("/")[0]
            : url.replace(/^\/manga\//, "").split("/")[0];

        // `availableChaptersDetail` is an untyped Object: selecting subfields
        // (`{sub raw}`) is a GraphQL validation error. Reading it whole returns
        // `{sub:[…], raw:[…]}`.
        const data = await this.gql(
            "query($id:String!){manga(_id:$id){name englishName nativeName thumbnail description genres status score availableChaptersDetail lastChapterDate lastChapterInfo}}",
            { id }
        );
        const manga = data && data.manga;
        if (!manga) {
            throw new Error(`[MKissa] Manga not found for id ${id}`);
        }

        const genre       = manga.genres || [];
        const status      = this.parseStatus(manga.status);
        const pref        = new SharedPreferences().get("preferred_title_style") || "eng";
        const name        = this.pickTitle(manga, pref);
        const imageUrl    = this.coverUrl(manga.thumbnail);
        const description = [
            manga.description || "",
            manga.score ? `\nScore: ${manga.score}★` : ""
        ].join("").trim();

        const detail   = manga.availableChaptersDetail || {};
        const subList  = Array.isArray(detail.sub) ? detail.sub : [];
        const rawList  = Array.isArray(detail.raw) ? detail.raw : [];
        const chapNums = subList.length > 0 ? subList : rawList;
        const chapType = subList.length > 0 ? "sub" : "raw";

        const sorted = [...chapNums].sort((a, b) => parseFloat(a) - parseFloat(b));

        const dateCache = this.readDateCache();
        const dates = dateCache[id] || { at: 0, d: {} };
        dateCache[id] = dates;
        // `lastChapterDate` names the newest chapter for free, so the first row
        // is dated even when the throttled backfill cannot run yet.
        const lastInfo = manga.lastChapterInfo && manga.lastChapterInfo[chapType];
        const lastMs = this.uploadDateToMs(
            manga.lastChapterDate && manga.lastChapterDate[chapType]
        );
        if (lastInfo && lastInfo.chapterString != null && lastMs > 0) {
            dates.d[String(lastInfo.chapterString)] = lastMs;
        }
        await this.backfillChapterDates(id, chapType, chapNums, dates);
        this.writeDateCache(dateCache);

        const chapters = sorted.map((chapNum) => {
            const ms = dates.d[String(chapNum)];
            return {
                name: `Chapter ${chapNum}`,
                url:  JSON.stringify({ mangaId: id, chapterString: String(chapNum), chapType }),
                dateUpload: ms ? String(ms) : ""
            };
        });

        return { name, imageUrl, description, author: "", status, genre, chapters };
    }

    // ── Page list (images for one chapter) ───────────────────────────────────
    async getPageList(url) {
        let mangaId, chapterString, chapType;
        try {
            const obj = JSON.parse(url);
            mangaId       = obj.mangaId;
            chapterString = String(obj.chapterString ?? obj.chapNum);
            chapType      = obj.chapType || "sub";
        } catch (_) { return []; }

        // `chaptersForRead` returns the reader pages of one chapter. Its
        // `pictureUrls[].url` values are relative to the image CDN head.
        const data = await this.gql(
            "query($mangaId:String!,$chapterString:String!,$translationType:VaildTranslationTypeMangaEnumType!){" +
            "chaptersForRead(mangaId:$mangaId,chapterString:$chapterString,translationType:$translationType){" +
            "edges{pictureUrls pictureUrlHead uploadDate}}}",
            { mangaId, chapterString, translationType: chapType }
        );
        const edges = data && data.chaptersForRead && data.chaptersForRead.edges;
        if (!Array.isArray(edges) || edges.length === 0) {
            throw new Error("[MKissa] Chapter response did not contain page images");
        }
        // The reader call already carries the chapter date, so reading a
        // chapter dates it in the list for free.
        const chapterMs = this.firstUploadDate(edges);
        if (chapterMs > 0) this.cacheChapterDate(mangaId, chapterString, chapterMs);
        // `chaptersForRead` answers with several mirrors of the SAME chapter (an
        // `images133/…` edge plus a `file/imghub/…` one). Concatenating them
        // doubles the page count and appends a dead mirror; keep the first edge
        // that actually yields pages. `pictureUrlHead` is null on every source
        // seen so far, so IMAGE_HEAD is the default head. Reader pages are
        // requested from the `ytimgf` head (see [readerHead]) and each page
        // carries the CDN Referer so the request is not answered with 403.
        const headers = this.getHeaders();
        const pages = [];
        for (const edge of edges) {
            const head = this.readerHead(edge && edge.pictureUrlHead);
            for (const picture of ((edge && edge.pictureUrls) || [])) {
                const url = this.imageUrl(picture && picture.url, head);
                if (url) pages.push({ url, headers });
            }
            if (pages.length > 0) break;
        }
        if (pages.length === 0) {
            throw new Error("[MKissa] Chapter response did not contain page images");
        }
        return pages;
    }

    // ── Chapter dates ────────────────────────────────────────────────────────
    // `chaptersForRead` answers at most three chapters per five seconds, so a
    // series is dated a little at a time; every date is remembered in
    // SharedPreferences so a revisit never spends a request on a known chapter.
    readDateCache() {
        try {
            const raw = new SharedPreferences().getString(DATE_CACHE_KEY, "");
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === "object") return parsed;
            }
        } catch (_) {}
        return {};
    }

    writeDateCache(cache) {
        try {
            const ids = Object.keys(cache);
            if (ids.length > DATE_CACHE_SERIES_LIMIT) {
                ids.sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0));
                for (const id of ids.slice(0, ids.length - DATE_CACHE_SERIES_LIMIT)) {
                    delete cache[id];
                }
            }
            new SharedPreferences().setString(DATE_CACHE_KEY, JSON.stringify(cache));
        } catch (_) {}
    }

    cacheChapterDate(mangaId, chapterString, ms) {
        const cache = this.readDateCache();
        const entry = cache[mangaId] || { at: 0, d: {} };
        if (entry.d[String(chapterString)] === ms) return;
        entry.d[String(chapterString)] = ms;
        cache[mangaId] = entry;
        this.writeDateCache(cache);
    }

    async backfillChapterDates(mangaId, chapType, chapNums, entry) {
        const now = Date.now();
        if (entry.at && now - entry.at < DATE_BACKFILL_COOLDOWN_MS) return;
        const missing = chapNums
            .filter((num) => !entry.d[String(num)])
            .sort((a, b) => parseFloat(b) - parseFloat(a))
            .slice(0, DATE_BATCH);
        if (missing.length === 0) return;
        const aliases = missing.map((num, index) =>
            `c${index}: chaptersForRead(mangaId:${JSON.stringify(String(mangaId))},` +
            `chapterString:${JSON.stringify(String(num))},translationType:${chapType})` +
            `{edges{uploadDate}}`
        );
        let data = null;
        try {
            data = await this.gql(`{ ${aliases.join(" ")} }`, {}, true, true);
        } catch (_) {
            data = null;
        }
        // The stamp is set even when nothing came back: a throttled window must
        // not be re-spent by the next detail call.
        entry.at = now;
        for (let index = 0; index < missing.length; index += 1) {
            const connection = data && data[`c${index}`];
            const ms = this.firstUploadDate(connection && connection.edges);
            if (ms > 0) entry.d[String(missing[index])] = ms;
        }
    }

    firstUploadDate(edges) {
        if (!Array.isArray(edges)) return 0;
        for (const edge of edges) {
            const ms = this.uploadDateToMs(edge && edge.uploadDate);
            if (ms > 0) return ms;
        }
        return 0;
    }

    // `uploadDate` arrives as `{year, month, date, hour, minute, second}` (the
    // day of the month is `date`); an epoch number or a date string is accepted
    // too, because the same field is typed differently across the mirrors.
    uploadDateToMs(value) {
        if (value == null) return 0;
        if (typeof value === "object") {
            const year = value.year, month = value.month, day = value.date;
            if (!year || !month || !day) return 0;
            return Date.UTC(
                year, month - 1, day,
                value.hour || 0, value.minute || 0, value.second || 0
            );
        }
        if (typeof value === "number") {
            if (value <= 0) return 0;
            return value < 1e12 ? value * 1000 : value;
        }
        const parsed = Date.parse(String(value));
        return isNaN(parsed) ? 0 : parsed;
    }

    // ── Status parser ────────────────────────────────────────────────────────
    parseStatus(s) {
        switch ((s || "").toLowerCase()) {
            case "releasing":        return 0;
            case "finished":         return 1;
            case "not yet released": return 0;
            case "hiatus":           return 2;
            case "discontinued":     return 3;
            default:                 return 5;
        }
    }

    // ── Filters ──────────────────────────────────────────────────────────────
    getFilterList() {
        return [
            {
                type_name: "SelectFilter",
                name: "Country",
                state: 0,
                values: [
                    ["All Countries", "ALL"],
                    ["Japan (Manga)",     "JP"],
                    ["South Korea (Manhwa)", "KR"],
                    ["China (Manhua)",    "CN"],
                    ["Taiwan",            "TW"],
                    ["Hong Kong",         "HK"],
                    ["USA",               "US"],
                ].map((x) => ({ type_name: "SelectOption", name: x[0], value: x[1] }))
            },
            {
                type_name: "SelectFilter",
                name: "Adult",
                state: 0,
                values: [
                    ["No adult content", "false"],
                    ["Include adult",    "true"],
                ].map((x) => ({ type_name: "SelectOption", name: x[0], value: x[1] }))
            }
        ];
    }

    // ── Preferences ──────────────────────────────────────────────────────────
    getSourcePreferences() {
        return [
            {
                key: "preferred_title_style",
                listPreference: {
                    title: "Preferred title language",
                    summary: "",
                    valueIndex: 1,
                    entries: ["Romaji", "English", "Native"],
                    entryValues: ["romaji", "eng", "native"]
                }
            }
        ];
    }

    // ── New series ───────────────────────────────────────────────────────────
    // `formatHome` returns the site's "new series" rail. `previewLimit` sizes
    // it; there is no paging on this rail, so `hasNextPage` is always false.
    async getNewSeries() {
        const data = await this.gql(
            "query($format:String!,$size:Int!){formatHome(format:$format," +
            "sections:[newSeries],previewLimit:$size){newSeries{" +
            "_id name englishName nativeName thumbnail}}}",
            { format: "manga", size: 24 }
        );
        const items = data && data.formatHome && data.formatHome.newSeries;
        if (!Array.isArray(items)) {
            throw new Error("[MKissa] New series response did not contain items");
        }
        const pref = new SharedPreferences().get("preferred_title_style") || "eng";
        const list = items.map((m) => ({
            name:     this.pickTitle(m, pref),
            imageUrl: this.coverUrl(m.thumbnail),
            link:     `/manga/${m._id}/${this.slugify(m.name)}`
        }));
        return { list, hasNextPage: false };
    }

    // ── Custom lists ─────────────────────────────────────────────────────────
    // The home layout asks for one rail per section id. Every id must resolve
    // to its OWN feed, otherwise the home shows the same list three times:
    //   spotlight        → the hero slice of the weekly ranking
    //   popular          → the weekly ranking
    //   top_rated        → the all-time ranking (`sortBy: Top`)
    //   trending         → the site's trending ranking
    //   latest           → the latest chapter updates
    //   new              → the new-series rail
    //   category_<genre> → the most popular titles of one genre
    // Page 1 of every rail is served by the single [home] request; only a
    // "see all" page (page > 1) or an id outside the batch queries the API
    // on its own.
    async getCustomList(listId, page) {
        const id = String(listId || "");
        const p = Number(page) || 1;
        if (p === 1) {
            const pages = await this.home();
            const hit = pages && pages[this.homeAlias(id)];
            if (hit) return hit;
        }
        return this.memo(`list:${id}:${p}`, RAIL_CACHE_TTL_MS, () => this.fetchRail(id, p));
    }

    async fetchRail(id, page) {
        if (id === "spotlight") {
            const popular = await this.getPopular(page);
            return { list: popular.list.slice(0, 8), hasNextPage: false };
        }
        if (id === "popular") return this.getPopular(page);
        if (id === "new") return this.getNewSeries();
        const genre = this.genreFromListId(id);
        if (genre) {
            return this.getRanked(
                { genres: [genre], sortBy: "Popular", sortDirection: "DSC" },
                page
            );
        }
        const sort = this.sortFromListId(id);
        if (sort) {
            return this.getRanked(
                { sortBy: sort[0], sortDirection: sort[1] },
                page
            );
        }
        return this.getLatestUpdates(page);
    }

    // `category_<genre>` (the layout convention) or the bare genre name. Section
    // ids are lowercase and hyphenated (`category_slice-of-life`), so both sides
    // are normalised to lowercase words and the API's canonical spelling wins.
    genreFromListId(listId) {
        const id = String(listId || "");
        const value = this._genreKey(
            id.startsWith("category_") ? id.slice("category_".length) : id
        );
        if (!value) return "";
        return this.knownGenres().find((g) => this._genreKey(g) === value) || "";
    }

    _genreKey(value) {
        return String(value || "").toLowerCase().replace(/[-_]+/g, " ").trim();
    }

    sortFromListId(listId) {
        const map = {
            top_rated: ["Top", "DSC"],
            trending: ["Trending", "DSC"],
            popular_weekly: ["Popular", "DSC"]
        };
        return map[String(listId || "")] || null;
    }

    // Genres the API's `genres:[…]` filter actually answers with results. The
    // vocabulary is measured from the popular set, not invented: a name the API
    // does not know returns an empty list rather than an error, so an unknown
    // genre would silently render an empty rail.
    knownGenres() {
        return [
            "Action", "Adventure", "Comedy", "Drama", "Fantasy", "Horror",
            "Mystery", "Romance", "Sci-Fi", "Slice of Life", "Supernatural",
            "Thriller", "Isekai", "Shounen", "Seinen", "Shoujo", "Josei",
            "Harem", "Ecchi", "Historical", "Mecha", "Music", "Psychological",
            "School", "Sports", "Tragedy", "Vampire", "Demons", "Magic",
            "Martial Arts", "Military", "Reincarnation", "Super Power",
            "Time Travel", "Webtoons", "Manhwa"
        ];
    }

    // Ranking query: `mangas(search:{…,sortBy,sortDirection})` is the only
    // surface that sorts and filters at once, and it is what powers the genre
    // rails (`genres:[…]`) and the top/trending rails (`sortBy`).
    async getRanked(search, page) {
        const data = await this.gql(
            "query($search:SearchInput,$limit:Int,$page:Int){" +
            "mangas(search:$search,limit:$limit,page:$page){" +
            "edges{_id name englishName nativeName thumbnail}}}",
            {
                search: Object.assign(
                    { query: "", allowAdult: false, allowUnknown: false },
                    search
                ),
                limit: 26,
                page
            }
        );
        const edges = data && data.mangas && data.mangas.edges;
        if (!Array.isArray(edges)) {
            throw new Error("[MKissa] Ranking response did not contain manga results");
        }
        const pref = new SharedPreferences().get("preferred_title_style") || "eng";
        return this.parseMangaList(edges, pref, edges.length === 26);
    }
}
