const watchtowerSources = [{
    "name": "Shortical",
    "lang": "all",
    "baseUrl": "https://shortical.com",
    "apiUrl": "https://shortical.com",
    "iconUrl": "https://shortical.com/icons/favicon/favicon-96x96.png",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.2.0",
    "pkgPath": "watch/multi/shortical.js",
    "notes": "Shortical — vertical short dramas with free first episodes",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://shortical.com";
const API_BASE = "https://prod.shortical.com/api/v1";
const API_V2 = "https://prod.shortical.com/api/v2";
const FIREBASE_KEY = "AIzaSyAJr-rEWWRiO4_GHPzqnbtuDWDuPljntUc";
const PAGE_SIZE = 30;

const CATEGORY_IDS = {
    "cat-against-all-odds": "Against All Odds",
    "cat-betrayal": "Betrayal",
    "cat-billionaire": "Billionaire",
    "cat-ceo": "CEO",
    "cat-contract-marriage": "Contract Marriage",
    "cat-dark-romance": "Dark Romance",
    "cat-double-lives-and-dark-secrets": "Double Lives and Dark Secrets",
    "cat-enemies-to-lovers": "Enemies to Lovers",
    "cat-fake-marriages": "Fake Marriages",
    "cat-fantasy": "Fantasy",
    "cat-female-lead": "Female lead",
    "cat-forbidden-romance": "Forbidden Romance",
    "cat-hidden-identity": "Hidden Identity",
    "cat-lost-and-found": "Lost and Found",
    "cat-mafia": "Mafia",
    "cat-paranormal": "Paranormal",
    "cat-revenge": "Revenge",
    "cat-romance": "Romance",
    "cat-rom-com": "Rom-Com",
    "cat-second-chance": "Second Chance",
    "cat-secret-baby": "Secret Baby",
    "cat-strong-heroine": "Strong Heroine",
    "cat-sweet-romance": "Sweet Romance",
    "cat-tearjerker": "Tearjerker",
    "cat-toxic-relationship": "Toxic Relationship",
    "cat-werewolf-shifter-romance": "Werewolf / shifter romance"
};

class DefaultExtension extends MProvider {
    constructor() {
        super();
        this._token = null;
        this._tokenExp = 0;
        this._tokenPromise = null;
        this._sitemap = null;
        this._sitemapExp = 0;
    }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8",
            "Referer": this.getBaseUrl() + "/"
        };
    }

    apiHeaders(token) {
        return {
            "User-Agent": this.getHeaders()["User-Agent"],
            "Accept": "application/json",
            "Origin": this.getBaseUrl(),
            "Referer": this.getBaseUrl() + "/",
            "Authorization": "Bearer " + token
        };
    }

    titleFromSlug(slug) {
        return slug
            .replace(/-\d+$/, "")
            .split("-")
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
    }

    slugify(name) {
        return String(name || "")
            .toLowerCase()
            .replace(/['’]/g, "")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    async authToken(force) {
        if (!force && this._token && Date.now() < this._tokenExp) return this._token;
        if (!force && this._tokenPromise) return this._tokenPromise;
        const promise = (async () => {
            const tokenRes = await new Client().post(
                API_BASE + "/users/token",
                {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Origin": this.getBaseUrl(),
                    "Referer": this.getBaseUrl() + "/"
                },
                "{}"
            );
            const custom = JSON.parse(tokenRes.body).token;
            const fbRes = await new Client().post(
                "https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=" + FIREBASE_KEY,
                {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "Origin": this.getBaseUrl(),
                    "Referer": this.getBaseUrl() + "/"
                },
                JSON.stringify({ token: custom, returnSecureToken: true })
            );
            const data = JSON.parse(fbRes.body);
            this._token = data.idToken;
            this._tokenExp = Date.now() + (Number(data.expiresIn || 3600) - 120) * 1000;
            return this._token;
        })();
        this._tokenPromise = promise;
        try {
            return await promise;
        } finally {
            if (this._tokenPromise === promise) this._tokenPromise = null;
        }
    }

    async request(base, path, retry) {
        const token = await this.authToken(retry === true);
        const res = await new Client().get(base + path, this.apiHeaders(token));
        if (res.statusCode === 401 && !retry) return this.request(base, path, true);
        if (res.statusCode < 200 || res.statusCode >= 300) {
            throw new Error("HTTP " + res.statusCode + " " + base + path);
        }
        return JSON.parse(res.body);
    }

    api(path, retry) { return this.request(API_BASE, path, retry); }
    apiV2(path, retry) { return this.request(API_V2, path, retry); }

    parseSeo(html) {
        const match = String(html || "").match(/<script[^>]+id="__SEO_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
        if (!match) return null;
        try { return JSON.parse(match[1]); } catch (_) { return null; }
    }

    toItem(raw) {
        const series = raw && raw.series ? raw.series : raw;
        if (!series || series.id === undefined || series.id === null) return null;
        const name = series.name || series.title || "";
        const slug = series.slug || this.slugify(name);
        return {
            name,
            link: series.path || ("/drama/" + slug + "-" + series.id),
            imageUrl: (raw && raw.thumbnail) || series.thumbnail || "",
            description: series.description || ""
        };
    }

    toItems(rows) {
        return (Array.isArray(rows) ? rows : []).map((row) => this.toItem(row)).filter(Boolean);
    }

    async sitemap() {
        if (this._sitemap && Date.now() < this._sitemapExp) return this._sitemap;
        const res = await new Client().get(this.getBaseUrl() + "/sitemaps/series.xml", this.getHeaders());
        const entries = [];
        const blocks = String(res.body || "").match(/<url>[\s\S]*?<\/url>/g) || [];
        for (const block of blocks) {
            const loc = (block.match(/<loc>([^<]+)<\/loc>/) || [])[1] || "";
            const lastmod = (block.match(/<lastmod>([^<]+)<\/lastmod>/) || [])[1] || "";
            const image = (block.match(/<image:loc>([^<]+)<\/image:loc>/) || [])[1] || "";
            const slug = (loc.match(/\/drama\/([^</]+)/) || [])[1] || "";
            if (!slug) continue;
            entries.push({
                name: this.titleFromSlug(slug),
                link: "/drama/" + slug,
                imageUrl: image,
                description: "",
                lastmod
            });
        }
        this._sitemap = entries;
        this._sitemapExp = Date.now() + 5 * 60 * 1000;
        return entries;
    }

    async sitemapPage(page, sortLatest) {
        let entries = await this.sitemap();
        if (sortLatest) {
            entries = entries.slice().sort((a, b) => {
                if (a.lastmod === b.lastmod) return 0;
                return a.lastmod < b.lastmod ? 1 : -1;
            });
        }
        const start = (page - 1) * PAGE_SIZE;
        return {
            list: entries.slice(start, start + PAGE_SIZE).map((entry) => ({
                name: entry.name,
                link: entry.link,
                imageUrl: entry.imageUrl,
                description: ""
            })),
            hasNextPage: start + PAGE_SIZE < entries.length
        };
    }

    async getPopular(page) {
        try {
            const rows = await this.api("/series?page=" + page + "&pageSize=" + PAGE_SIZE);
            const list = this.toItems(rows);
            if (list.length) return { list, hasNextPage: list.length >= PAGE_SIZE };
        } catch (_) {}
        return this.sitemapPage(page, false);
    }

    async getLatestUpdates(page) {
        try {
            return await this.sitemapPage(page, true);
        } catch (_) {
            return { list: [], hasNextPage: false };
        }
    }

    async search(query, page, filters) {
        const needle = String(query || "").toLowerCase().trim();
        const words = needle.split(/\s+/).filter(Boolean);
        let entries = await this.sitemap();
        if (words.length) {
            entries = entries.filter((entry) => {
                const haystack = (entry.name + " " + entry.link).toLowerCase();
                return words.every((word) => haystack.indexOf(word) !== -1);
            });
        }
        const start = (page - 1) * PAGE_SIZE;
        return {
            list: entries.slice(start, start + PAGE_SIZE),
            hasNextPage: start + PAGE_SIZE < entries.length
        };
    }

    async getCustomList(id, page) {
        page = Math.max(1, Number(page) || 1);
        if (id === "continue-watching" || id === "watch") {
            try {
                const data = await this.api("/series/watch");
                const rows = Array.isArray(data)
                    ? data
                    : (data && (data.items || data.series || data.data || data.continueWatching)) || [];
                const seriesRows = rows.map((row) => (row && row.series) || row);
                return { list: this.toItems(seriesRows), hasNextPage: false };
            } catch (_) {
                return { list: [], hasNextPage: false };
            }
        }
        if (id === "hero") {
            try {
                return { list: this.toItems(await this.api("/series/hero")), hasNextPage: false };
            } catch (_) {
                return { list: (await this.sitemap()).slice(0, 8), hasNextPage: false };
            }
        }
        if (id === "top") {
            try {
                return { list: this.toItems(await this.api("/series/top-recommendations")), hasNextPage: false };
            } catch (_) {
                return this.sitemapPage(1, false);
            }
        }
        if (id === "more") {
            try {
                const rows = await this.apiV2("/series/more-recommended?page=" + page + "&pageSize=24");
                const list = this.toItems(rows);
                return { list, hasNextPage: list.length >= 24 };
            } catch (_) {
                return this.sitemapPage(page + 1, false);
            }
        }
        const category = CATEGORY_IDS[id];
        if (category) {
            try {
                const rows = await this.api(
                    "/series?page=" + page + "&pageSize=15&category=" + encodeURIComponent(category)
                );
                const list = this.toItems(rows);
                return { list, hasNextPage: list.length >= 15 };
            } catch (_) {
                return { list: [], hasNextPage: false };
            }
        }
        return { list: [], hasNextPage: false };
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const idMatch = path.match(/-(\d+)(?:[/?#]|$)/) || path.match(/deep_link_sub1=(\d+)/);
        const id = idMatch ? idMatch[1] : "";
        const inputSlug = (path.match(/\/drama\/([^/?#]+)/) || [])[1] || ("series-" + id);
        let series = null;
        let episodes = null;
        let imageUrl = "";

        if (id) {
            try {
                const data = await this.api("/series/" + id);
                series = data.series || data;
                imageUrl = data.thumbnail || "";
                const rows = await this.apiV2("/series/" + id + "/episodes");
                episodes = Array.isArray(rows)
                    ? rows
                    : (rows.episodes || rows.items || rows.data || []);
            } catch (_) {}
        }

        if (!series || !episodes) {
            try {
                const res = await new Client().get(
                    this.getBaseUrl() + "/" + path.replace(/^\/+/, ""),
                    this.getHeaders()
                );
                const seo = this.parseSeo(res.body) || {};
                series = series || seo.series || {};
                episodes = episodes || seo.episodes || [];
                imageUrl = imageUrl || series.thumbnail || "";
            } catch (_) {}
        }

        series = series || {};
        episodes = episodes || [];
        const chapters = episodes.map((episode) => ({
            name: "Episode " + episode.number,
            url: "/drama/" + inputSlug + "/episode-" + episode.number,
            dateUpload: "",
            description: episode.coins > 0 ? "Premium" : ""
        }));
        return {
            name: series.name || series.title || this.titleFromSlug(inputSlug),
            description: series.description || "",
            imageUrl,
            genres: series.categories || [],
            status: series.isOngoing ? 1 : 0,
            chapters
        };
    }

    async getVideoList(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const id = (path.match(/-(\d+)(?:[/?#]|$)/) || [])[1];
        const episode = (path.match(/episode-(\d+)/) || [])[1];

        const videos = [];
        const seen = {};
        const add = (stream, quality) => {
            stream = String(stream || "").trim();
            if (!stream || seen[stream]) return;
            seen[stream] = true;
            videos.push({ url: stream, quality: quality || "Auto", originalUrl: stream });
        };

        if (id && episode) {
            try {
                const data = (await this.api("/series/" + id + "/episodes/" + episode + "/url")) || {};
                add(data.url, data.quality);
                add(data.urlLocalized, "Localized");
                add(data.hlsUrl, "HLS");
                add(data.videoUrl, "Auto");
            } catch (_) {}
        }

        if (videos.length === 0) {
            try {
                const res = await new Client().get(
                    this.getBaseUrl() + "/" + path.replace(/^\/+/, ""),
                    this.getHeaders()
                );
                const seo = this.parseSeo(res.body) || {};
                add(seo.contentUrl, "Auto");
                add(seo.url, "Auto");
                add(seo.videoUrl, "Auto");
            } catch (_) {}
        }

        if (videos.length === 0 && id && episode) {
            try {
                const rows = await this.apiV2("/series/" + id + "/episodes");
                const list = Array.isArray(rows) ? rows : (rows.episodes || rows.items || []);
                const row = list.find((item) => Number(item.number) === Number(episode));
                if (row) {
                    add(row.url, row.quality);
                    add(row.videoUrl, "Auto");
                    add(row.hlsUrl, "HLS");
                }
            } catch (_) {}
        }
        return videos;
    }

    getFilterList() { return []; }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "Shortical URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
