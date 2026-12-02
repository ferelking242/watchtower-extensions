const watchtowerSources = [{
    "name": "Rumble",
    "lang": "all",
    "baseUrl": "https://rumble.com",
    "apiUrl": "https://rumble.com",
    "iconUrl": "https://rumble.com/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/rumble.js",
    "notes": "Rumble — free video platform; short clips and full shows via HLS",
    "editableBaseUrl": true,
    "hasCloudflare": true
}];

const DEFAULT_BASE = "https://rumble.com";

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
        if (url.startsWith("//")) return "https:" + url;
        return url.startsWith("http") ? url : this.getBaseUrl() + (url.startsWith("/") ? url : "/" + url);
    }

    parseCards(html) {
        const list = [];
        const seen = {};
        const re = /<a[^>]+href="(\/v[a-z0-9]+[^"]*\.html)"[^>]*>[\s\S]{0,2500}?<img[^>]+src="([^"]+)"[\s\S]{0,1200}?(?:<h3[^>]*>([\s\S]*?)<\/h3>|title="([^"]+)")/gi;
        let match;
        while ((match = re.exec(html)) !== null) {
            const link = match[1];
            if (seen[link]) continue;
            seen[link] = true;
            const name = String(match[3] || match[4] || "").replace(/<[^>]+>/g, "").trim();
            list.push({ name, link, imageUrl: this.absolute(match[2]), description: "" });
        }
        return list;
    }

    async page(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return res.body;
    }

    async getPopular(page) {
        const html = await this.page("/?page=" + page);
        return { list: this.parseCards(html), hasNextPage: html.includes("page=" + (page + 1)) };
    }

    async getLatestUpdates(page) {
        return this.getPopular(page);
    }

    async search(query, page, filters) {
        const html = await this.page("/search/video?q=" + encodeURIComponent(query) + "&page=" + page);
        return { list: this.parseCards(html), hasNextPage: false };
    }

    embedUrl(url) {
        const id = (url.match(/\/v([a-z0-9]+)/i) || [])[1];
        return id ? this.getBaseUrl() + "/embed/v" + id + "/" : url;
    }

    async getDetail(url) {
        const embed = this.embedUrl(url.replace(/^https?:\/\/[^/]+/, ""));
        const html = await this.page(embed.replace(/^https?:\/\/[^/]+/, ""));
        const title = (html.match(/<title>([^<]*)<\/title>/i) || [])[1] || "";
        const description = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const imageUrl = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i) || [])[1] || "";
        return {
            name: title.replace(/\s*-\s*Rumble\s*$/i, "").trim(),
            description,
            imageUrl,
            genres: [],
            status: 0,
            chapters: [{ name: "Watch", url, dateUpload: "" }]
        };
    }

    async getVideoList(url) {
        const embed = this.embedUrl(url.replace(/^https?:\/\/[^/]+/, ""));
        const html = await this.page(embed.replace(/^https?:\/\/[^/]+/, ""));
        const output = [];
        const seen = {};
        const hlsRe = /"hls":\{"url":"([^"]+)"/gi;
        let match;
        while ((match = hlsRe.exec(html)) !== null) {
            const stream = match[1].replace(/\\\//g, "/");
            if (seen[stream]) continue;
            seen[stream] = true;
            output.push({ url: stream, quality: "Auto", originalUrl: stream });
        }
        if (output.length === 0) {
            const mp4 = html.match(/https:\\?\/\\?\/[^"'\s]+\.mp4/i);
            if (mp4) {
                const stream = mp4[0].replace(/\\\//g, "/");
                output.push({ url: stream, quality: "Auto", originalUrl: stream });
            }
        }
        return output;
    }

    getFilterList() { return []; }

    getSourcePreferences() {
        return [{
            key: "base_url",
            editTextPreference: {
                title: "Site URL",
                summary: DEFAULT_BASE,
                value: DEFAULT_BASE,
                dialogTitle: "Rumble URL",
                dialogMessage: "Base URL used for catalogue and embed requests."
            }
        }];
    }
}
