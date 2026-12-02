const watchtowerSources = [{
    "name": "Narto Drama",
    "lang": "all",
    "baseUrl": "https://narto-drama.com",
    "apiUrl": "https://narto-drama.com",
    "iconUrl": "https://narto-drama.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/narto_drama.js",
    "notes": "Narto Drama — multi-provider short drama hub (BiliTV, CubeTV, Shortical, DramaBox and more)",
    "editableBaseUrl": true,
    "hasCloudflare": true
}];

const DEFAULT_BASE = "https://narto-drama.com";

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    cookie() {
        let value = new SharedPreferences().get("nd_cookie");
        if (!value) {
            value = "nd_ck=" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
            new SharedPreferences().set("nd_cookie", value);
        }
        return value;
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml",
            "Referer": this.getBaseUrl() + "/",
            "Cookie": this.cookie()
        };
    }

    decode(value) {
        return String(value || "")
            .replace(/&amp;/g, "&")
            .replace(/&quot;/g, "\"")
            .replace(/&#0?39;/g, "'")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/<[^>]+>/g, "")
            .trim();
    }

    absolute(url) {
        if (!url) return "";
        return url.startsWith("http") ? url : this.getBaseUrl() + (url.startsWith("/") ? url : "/" + url);
    }

    parseCards(html) {
        const list = [];
        const seen = {};
        const re = /<a[^>]+href="([^"]*\/detail\/watch\/[^"]+)"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const link = this.decode(match[1]).replace(/^https?:\/\/[^/]+/, "");
            if (seen[link]) continue;
            seen[link] = true;
            list.push({
                name: this.decode(match[3]),
                link,
                imageUrl: this.absolute(this.decode(match[2])),
                description: ""
            });
        }
        return list;
    }

    async page(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return res.body;
    }

    async getPopular(page) {
        const html = await this.page("/?lang=en-US&page=" + page);
        return { list: this.parseCards(html), hasNextPage: html.includes("page=" + (page + 1)) };
    }

    async getLatestUpdates(page) {
        return this.getPopular(page);
    }

    async search(query, page, filters) {
        const html = await this.page("/search?q=" + encodeURIComponent(query) + "&lang=en-US");
        return { list: this.parseCards(html), hasNextPage: false };
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        if (/turn off your vpn|proxy detected/i.test(html)) {
            const slug = (path.match(/\/detail\/watch\/([^/?#]+)/) || [])[1] || "Narto Drama";
            return {
                name: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
                description: "Narto Drama refused this request (VPN or proxy detected). Open the source without a VPN to load episodes.",
                imageUrl: "",
                genres: [],
                status: 0,
                chapters: []
            };
        }
        const title = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "";
        const description = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const imageUrl = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const genres = [];
        const genreRe = /href="[^"]*\/tag\/([^"?]+)[^"]*"[^>]*>([^<]+)</gi;
        let genreMatch;
        while ((genreMatch = genreRe.exec(html)) !== null) {
            const name = this.decode(genreMatch[2]).replace(/^#/, "");
            if (name && genres.indexOf(name) === -1) genres.push(name);
        }
        const chapters = [];
        const seen = {};
        const epRe = /href="([^"]*(?:\/detail\/watch\/[^"]*[?&]ep=|\/watch\/[^"]*ep=)[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi;
        let epMatch;
        while ((epMatch = epRe.exec(html)) !== null) {
            const link = this.decode(epMatch[1]).replace(/^https?:\/\/[^/]+/, "");
            if (seen[link]) continue;
            seen[link] = true;
            const label = this.decode(epMatch[2]) || ("Episode " + (chapters.length + 1));
            chapters.push({ name: label, url: link, dateUpload: "" });
        }
        if (chapters.length === 0) {
            chapters.push({ name: "Episode 1", url: path + (path.indexOf("?") === -1 ? "?" : "&") + "ep=1", dateUpload: "" });
        }
        return {
            name: this.decode(title),
            description: this.decode(description),
            imageUrl,
            genres,
            status: 0,
            chapters
        };
    }

    async getVideoList(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const html = await this.page(path);
        const videos = [];
        const seen = {};
        const re = /https:\/\/[^"'\s<>]+\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            if (seen[match[0]]) continue;
            seen[match[0]] = true;
            videos.push({ url: match[0], quality: "Auto", originalUrl: match[0] });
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
                dialogTitle: "Narto Drama URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
