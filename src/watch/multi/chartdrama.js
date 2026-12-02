const watchtowerSources = [{
    "name": "Chartdrama",
    "lang": "all",
    "baseUrl": "https://www.chartdrama.com",
    "apiUrl": "https://www.chartdrama.com",
    "iconUrl": "https://www.chartdrama.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/chartdrama.js",
    "notes": "Chartdrama — vertical short dramas, full episode catalogue",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://www.chartdrama.com";

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "application/json, text/plain, */*",
            "Referer": this.getBaseUrl() + "/"
        };
    }

    async api(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return JSON.parse(res.body);
    }

    mapItems(items) {
        return (items || []).map((item) => ({
            name: item.title || item.name || "",
            link: "/drama/" + item.slug,
            imageUrl: item.cover || item.image || "",
            description: item.synopsis || item.description || ""
        }));
    }

    async getPopular(page) {
        const data = await this.api(`/api/series?page=${page}&limit=30`);
        return { list: this.mapItems(data.items), hasNextPage: (data.items || []).length >= 30 };
    }

    async getLatestUpdates(page) {
        const data = await this.api(`/api/recent-watches?page=${page}&limit=30`);
        return { list: this.mapItems(data.items), hasNextPage: (data.items || []).length >= 30 };
    }

    async search(query, page, filters) {
        const data = await this.api(`/api/series?q=${encodeURIComponent(query)}&page=${page}&limit=30`);
        return { list: this.mapItems(data.items), hasNextPage: (data.items || []).length >= 30 };
    }

    async getDetail(url) {
        const slug = url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/drama\//, "").replace(/^\/+/, "");
        const words = decodeURIComponent(slug.split("/").pop() || "").split("-").filter(Boolean);
        const query = words.slice(0, 2).join(" ");
        const search = await this.api(`/api/series?q=${encodeURIComponent(query)}&limit=50`);
        const item = (search.items || []).find((entry) => entry.slug === slug) || {};
        let description = item.synopsis || item.description || "";
        let imageUrl = item.cover || "";
        if (!description || !imageUrl) {
            try {
                const pageRes = await new Client().get(this.getBaseUrl() + "/drama/" + slug, this.getHeaders());
                const meta = pageRes.body.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);
                const og = pageRes.body.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i);
                if (!description && meta) description = meta[1];
                if (!imageUrl && og) imageUrl = og[1];
            } catch (_) { /* detail page is client-rendered; the API data is enough */ }
        }
        const episodes = [];
        if (item.dramaId) {
            const data = await this.api(`/api/drama/${item.dramaId}/episodes`);
            (data.items || []).forEach((ep) => {
                episodes.push({
                    name: "Episode " + ep.ep,
                    url: "/episode/" + item.dramaId + "/" + ep.ep,
                    dateUpload: "",
                    description: ep.url || ""
                });
            });
        }
        return {
            name: item.title || decodeURIComponent(slug.split("/").pop() || "").replace(/-/g, " "),
            description,
            imageUrl,
            genres: item.tags || [],
            status: 0,
            chapters: episodes
        };
    }

    async getVideoList(url) {
        if (/^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(url)) {
            return [{ url, quality: "Auto", originalUrl: url }];
        }
        const parts = url.replace(/^https?:\/\/[^/]+/, "").split("/").filter(Boolean);
        const dramaId = parts[parts.length - 2];
        const ep = parts[parts.length - 1];
        const data = await this.api(`/api/drama/${dramaId}/episodes`);
        const episode = (data.items || []).find((entry) => String(entry.ep) === String(ep)) || (data.items || [])[0];
        if (!episode || !episode.url) return [];
        return [{ url: episode.url, quality: "Auto", originalUrl: episode.url }];
    }

    getFilterList() { return []; }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "Chartdrama URL",
                dialogMessage: "Base URL used for API and detail requests."
            }
        }];
    }
}
