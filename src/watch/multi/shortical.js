const watchtowerSources = [{
    "name": "Shortical",
    "lang": "all",
    "baseUrl": "https://shortical.com",
    "apiUrl": "https://shortical.com",
    "iconUrl": "https://shortical.com/icons/favicon/favicon-96x96.png",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/shortical.js",
    "notes": "Shortical — vertical short dramas with free first episodes",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://shortical.com";
const PAGE_SIZE = 30;

class DefaultExtension extends MProvider {
    constructor() { super(); }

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

    titleFromSlug(slug) {
        return slug
            .replace(/-\d+$/, "")
            .split("-")
            .filter(Boolean)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
    }

    async seriesSlugs() {
        const res = await new Client().get(this.getBaseUrl() + "/sitemaps/series.xml", this.getHeaders());
        const entries = [];
        const re = /<url>[\s\S]*?<loc>[^<]*\/drama\/([^<\/]+)<\/loc>[\s\S]*?<image:loc>([^<]+)<\/image:loc>[\s\S]*?<\/url>/gi;
        let match;
        while ((match = re.exec(res.body)) !== null) entries.push({ slug: match[1], image: match[2] });
        return entries;
    }

    toItem(entry) {
        return {
            name: this.titleFromSlug(entry.slug),
            link: "/drama/" + entry.slug,
            imageUrl: entry.image || "",
            description: ""
        };
    }

    slice(entries, page) {
        const start = Math.max(0, (page - 1) * PAGE_SIZE);
        return entries.slice(start, start + PAGE_SIZE).map((entry) => this.toItem(entry));
    }

    async getPopular(page) {
        const entries = (await this.seriesSlugs()).slice().reverse();
        return { list: this.slice(entries, page), hasNextPage: page * PAGE_SIZE < entries.length };
    }

    async getLatestUpdates(page) {
        const entries = await this.seriesSlugs();
        return { list: this.slice(entries, page), hasNextPage: page * PAGE_SIZE < entries.length };
    }

    async search(query, page, filters) {
        const needle = query.toLowerCase().replace(/\s+/g, "-");
        const entries = (await this.seriesSlugs()).filter((entry) => entry.slug.includes(needle));
        return { list: this.slice(entries, page), hasNextPage: page * PAGE_SIZE < entries.length };
    }

    parseSeo(html) {
        const match = html.match(/<script id="__SEO_DATA__" type="application\/json">([\s\S]*?)<\/script>/i);
        if (!match) return null;
        try { return JSON.parse(match[1]); } catch (_) { return null; }
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
        const res = await new Client().get(this.getBaseUrl() + "/" + path, this.getHeaders());
        const seo = this.parseSeo(res.body) || {};
        const series = seo.series || {};
        const slug = path.replace(/^drama\//, "");
        const chapters = (seo.episodes || []).map((episode) => ({
            name: "Episode " + episode.number,
            url: "/drama/" + slug + "/episode-" + episode.number,
            dateUpload: "",
            description: episode.coins > 0 ? "Premium" : ""
        }));
        return {
            name: series.title || series.name || this.titleFromSlug(slug),
            description: series.description || "",
            imageUrl: series.thumbnail || "",
            genres: series.categories || [],
            status: series.isOngoing ? 1 : 0,
            chapters
        };
    }

    async getVideoList(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
        const res = await new Client().get(this.getBaseUrl() + "/" + path, this.getHeaders());
        const seo = this.parseSeo(res.body) || {};
        if (seo.contentUrl) {
            return [{ url: seo.contentUrl, quality: "Auto", originalUrl: seo.contentUrl }];
        }
        return [];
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
                dialogMessage: "Base URL used for sitemap and episode requests."
            }
        }];
    }
}
