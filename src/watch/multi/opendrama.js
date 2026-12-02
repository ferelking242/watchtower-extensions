const watchtowerSources = [{
    "name": "OpenDrama",
    "lang": "all",
    "baseUrl": "https://opendrama.ai",
    "apiUrl": "https://opendrama.ai",
    "iconUrl": "https://opendrama.ai/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/opendrama.js",
    "notes": "OpenDrama — free vertical dramas with direct MP4 playback",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://opendrama.ai";

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml",
            "Referer": this.getBaseUrl() + "/"
        };
    }

    absolute(url) {
        if (!url) return "";
        return url.startsWith("http") ? url : this.getBaseUrl() + (url.startsWith("/") ? url : "/" + url);
    }

    parseCards(html) {
        const list = [];
        const seen = {};
        const re = /<a[^>]+href="(\/dramas\/[^"?#]+)"[^>]*class="[^"]*\bpc\b[^"]*"[\s\S]*?<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const link = match[1];
            if (link === "/dramas/free" || link === "/dramas/new" || link.startsWith("/dramas/genre/") || seen[link]) continue;
            seen[link] = true;
            const name = (match[3] || "").trim() || link.split("/").pop().replace(/-/g, " ");
            list.push({ name, link, imageUrl: this.absolute(match[2]), description: "" });
        }
        return list;
    }

    async page(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return res.body;
    }

    async getPopular(page) {
        const html = await this.page("/dramas");
        return { list: this.parseCards(html), hasNextPage: false };
    }

    async getLatestUpdates(page) {
        const html = await this.page("/dramas/new");
        return { list: this.parseCards(html), hasNextPage: false };
    }

    async search(query, page, filters) {
        const html = await this.page("/search?q=" + encodeURIComponent(query));
        return { list: this.parseCards(html), hasNextPage: false };
    }

    parseJsonLd(html, type) {
        const re = /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            try {
                const data = JSON.parse(match[1]);
                const items = Array.isArray(data) ? data : [data];
                for (const item of items) {
                    if (!type || item["@type"] === type) return item;
                }
            } catch (_) { /* ignore malformed JSON-LD */ }
        }
        return null;
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        const series = this.parseJsonLd(html, "TVSeries") || {};
        const episodes = [];
        const seen = {};
        const epRe = /href="(\/dramas\/[^"\/]+\/ep\/(\d+))"/gi;
        let match;
        while ((match = epRe.exec(html)) !== null) {
            if (seen[match[1]]) continue;
            seen[match[1]] = true;
            episodes.push({ name: "Episode " + match[2], url: match[1], dateUpload: "" });
        }
        if (episodes.length === 0 && series.numberOfEpisodes) {
            for (let i = 1; i <= Number(series.numberOfEpisodes); i++) {
                episodes.push({ name: "Episode " + i, url: path + "/ep/" + i, dateUpload: "" });
            }
        }
        episodes.sort((a, b) => Number(a.name.split(" ").pop()) - Number(b.name.split(" ").pop()));
        const genre = series.genre;
        return {
            name: series.name || (html.match(/<h1[^>]*>([^<]+)<\/h1>/i) || [])[1] || "",
            description: series.description || "",
            imageUrl: this.absolute(Array.isArray(series.image) ? series.image[0] : series.image),
            genres: Array.isArray(genre) ? genre : (genre ? [genre] : []),
            status: 0,
            chapters: episodes
        };
    }

    async getVideoList(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        const video = html.match(/https:\/\/[^"'\s]+\.(?:mp4|m3u8)(?:\?[^"'\s]*)?/i);
        if (!video) return [];
        return [{ url: video[0], quality: "Auto", originalUrl: video[0] }];
    }

    getFilterList() { return []; }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "OpenDrama URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
