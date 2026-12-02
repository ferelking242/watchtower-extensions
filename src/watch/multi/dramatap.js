const watchtowerSources = [{
    "name": "DramaTap",
    "lang": "all",
    "baseUrl": "https://dramatap.app",
    "apiUrl": "https://dramatap.app",
    "iconUrl": "https://dramatap.app/favicon.ico",
    "typeSource": "single",
    "itemType": 6,
    "version": "1.0.0",
    "pkgPath": "watch/multi/dramatap.js",
    "notes": "DramaTap — short dramas with HLS episodes",
    "editableBaseUrl": true
}];

const DEFAULT_BASE = "https://dramatap.app";

class DefaultExtension extends MProvider {
    constructor() { super(); }

    getBaseUrl() {
        return (new SharedPreferences().get("base_url") || DEFAULT_BASE).replace(/\/+$/, "");
    }

    getHeaders() {
        return {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            "Accept": "text/html,application/json",
            "Referer": this.getBaseUrl() + "/"
        };
    }

    absolute(url) {
        if (!url) return "";
        return url.startsWith("http") ? url : this.getBaseUrl() + (url.startsWith("/") ? url : "/" + url);
    }

    decode(value) {
        return String(value || "")
            .replace(/&#0?39;/g, "'")
            .replace(/&#x27;/g, "'")
            .replace(/&quot;/g, "\"")
            .replace(/&amp;/g, "&")
            .trim();
    }

    mapApi(items) {
        return (items || []).map((item) => ({
            name: item.title || item.name || "",
            link: "/d/" + item.id + "/" + (item.slug || ""),
            imageUrl: item.cover || item.image || "",
            description: item.label || ""
        }));
    }

    async api(path) {
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        return JSON.parse(res.body);
    }

    async getPopular(page) {
        const html = (await new Client().get(this.getBaseUrl() + "/browse?page=" + page, this.getHeaders())).body;
        const list = [];
        const seen = {};
        const cardRe = /<a class="card[^"]*" href="(\/d\/\d+\/[^"]+)">([\s\S]*?)<\/a>/gi;
        let match;
        while ((match = cardRe.exec(html)) !== null) {
            const link = match[1];
            if (seen[link]) continue;
            const block = match[2];
            const img = (block.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || "";
            const title = (block.match(/<div class="t">([^<]+)<\/div>/i) || [])[1] ||
                (block.match(/alt="([^"]*)"/i) || [])[1] || "";
            seen[link] = true;
            list.push({
                name: this.decode(title),
                link,
                imageUrl: this.absolute(img),
                description: ""
            });
        }
        return { list, hasNextPage: html.includes("page=" + (page + 1)) };
    }

    async getLatestUpdates(page) {
        return this.getPopular(page);
    }

    async search(query, page, filters) {
        const data = await this.api("/api/search?q=" + encodeURIComponent(query));
        let list = this.mapApi(data.items);
        if (list.length === 0) {
            const html = (await new Client().get(this.getBaseUrl() + "/browse?page=1", this.getHeaders())).body;
            const needle = query.toLowerCase();
            list = this.parseCards(html).filter((item) => item.name.toLowerCase().includes(needle));
        }
        return { list, hasNextPage: false };
    }

    async getDetail(url) {
        const path = url.replace(/^https?:\/\/[^/]+/, "");
        const res = await new Client().get(this.getBaseUrl() + path, this.getHeaders());
        const html = res.body;
        const idMatch = html.match(/data-drama-id="(\d+)"/i);
        const dramaId = idMatch ? idMatch[1] : (path.match(/\/d\/(\d+)/) || [])[1];
        const totalMatch = html.match(/data-total="(\d+)"/i);
        const total = totalMatch ? Number(totalMatch[1]) : 0;
        const title = (html.match(/data-drama-title="([^"]*)"/i) || [])[1] ||
            (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] ||
            (path.split("/").pop() || "").replace(/-/g, " ");
        const description = (html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const imageUrl = (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]*)"/i) || [])[1] || "";
        const chapters = [];
        if (dramaId) {
            const data = await this.api("/api/episodes?id=" + dramaId);
            (data.items || []).forEach((ep) => {
                chapters.push({
                    name: "Episode " + ep.ep,
                    url: "/d/" + dramaId + "?ep=" + ep.ep,
                    dateUpload: ""
                });
            });
        }
        if (chapters.length === 0) {
            for (let i = 1; i <= total; i++) {
                chapters.push({ name: "Episode " + i, url: "/d/" + dramaId + "?ep=" + i, dateUpload: "" });
            }
        }
        return {
            name: title.replace(/<[^>]+>/g, "").trim(),
            description,
            imageUrl,
            genres: [],
            status: 0,
            chapters
        };
    }

    async getVideoList(url) {
        if (/^https?:\/\/.+\.(m3u8|mp4)(\?|$)/i.test(url)) {
            return [{ url, quality: "Auto", originalUrl: url }];
        }
        const dramaId = (url.match(/\/d\/(\d+)/) || [])[1];
        const ep = (url.match(/[?&]ep=(\d+)/) || [])[1];
        if (!dramaId) return [];
        const data = await this.api("/api/episodes?id=" + dramaId);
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
                dialogTitle: "DramaTap URL",
                dialogMessage: "Base URL used for catalogue and episode requests."
            }
        }];
    }
}
