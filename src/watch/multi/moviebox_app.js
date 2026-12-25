const watchtowerSources = [{
    "name": "MovieBox App",
    "lang": "multi",
    "baseUrl": "https://themoviebox.xyz",
    "apiUrl": "https://api3.aoneroom.com",
    "iconUrl": "https://h5-static.aoneroom.com/oneroomProject/icon/moviebox-official.jpg",
    "typeSource": "single",
    "isManga": false,
    "itemType": 1,
    "version": "3.7.1",
    "login": false,
    "forYou": false,
    "dateFormat": "",
    "dateFormatLocale": "",
    "isNsfw": false,
    "hasCloudflare": false,
    "pkgPath": "watch/multi/moviebox_app.js",
    "requiresAccount": false,
    "hasDRM": false,
    "isAggregator": false,
    "paywall": "free",
    "hasSubtitles": true,
    "hasDub": true,
    "notes": "MovieBox App v3.7.0 — accueil complet (hero, parcourir, catégories, plateformes, direct sport, ~40 étagères serveur), filtres serveur réels (genre/pays/année/langue/tri), onglets de recherche, pagination corrigée."
}];

// ══════════════════════════════════════════════════════════════
//  MovieBox App  v3.7.0
//  Nouveautés vs v3.6.x :
//   - Accueil déclaratif (ui-layouts/moviebox_app.json) : hero,
//     parcourir, catégories, plateformes, direct sport et toutes
//     les étagères éditoriales du serveur (films, séries, anime,
//     Nollywood, K/C-Drama, shorts, kids, musique…)
//   - Résolution par slug + index : une étagère renommée côté
//     serveur garde son contenu au lieu de devenir vide
//   - Filtres réels POST /subject/filter : catalogue, genre,
//     pays, année, langue et tri (ForYou / Latest / Rating)
//   - Collections (HOME_CATEGORY) cliquables, titres résolus
//   - Recherche : pagination page/perPage corrigée, X-Client-Token
//     retiré quand le jeton de session est envoyé, onglets de
//     recherche par catalogue, suggestions via search-suggest
//   - Direct sport : matchs et lecture HLS depuis h5-sport-api
//   - Détails : repli subjectId/detailPath et erreurs explicites
// ══════════════════════════════════════════════════════════════

// ── Serveurs natifs — le premier qui répond avec code=0 gagne ──
var MB_MOBILE_SERVERS = [
    "https://api3.aoneroom.com",
    "https://api4.aoneroom.com",
    "https://api5.aoneroom.com",
    "https://api6.aoneroom.com",
    "https://api7.aoneroom.com",
    "https://api8.aoneroom.com"
];
var MB_MOBILE_API = MB_MOBILE_SERVERS[0]; // mis à jour au premier serveur qui répond

// ── Tag de langue (scanlator) pour la box langue dans l'app ────
var MB_LANG_TAG = {
    fr: "French",    en: "English",   ja: "Japanese",  zh: "Chinese",
    ko: "Korean",    es: "Spanish",   pt: "Portuguese",ru: "Russian",
    ar: "Arabic",    de: "German",    it: "Italian",   pl: "Polish",
    tr: "Turkish",   vi: "Vietnamese",th: "Thai",      id: "Indonesian",
    hi: "Hindi",     nl: "Dutch",     sv: "Swedish",   fi: "Finnish",
    no: "Norwegian", da: "Danish",    cs: "Czech",     sk: "Slovak",
    ro: "Romanian",  hu: "Hungarian", bg: "Bulgarian", hr: "Croatian",
    sr: "Serbian",   uk: "Ukrainian", he: "Hebrew",    fa: "Persian",
    ur: "Urdu",      bn: "Bengali",   pa: "Punjabi",   ku: "Kurdish",
    ms: "Malay",     ta: "Tamil",     te: "Telugu",    sw: "Swahili",
    tl: "Tagalog",   fil: "Filipino", esla: "Español (Latino)", ptbr: "Português (Brasil)"
};
function mbLangTag(lang) {
    var k = (lang || "").toLowerCase().replace(/[\s\-_]/g, "");
    // Normalise les variantes composées → clé compacte
    if (/^es(la|419)$/.test(k)) k = "esla";
    if (/^pt.{0,2}br$/.test(k)) k = "ptbr";
    return MB_LANG_TAG[k] || "Multi";
}
// Normalise dubEntry.lanName : "DUB", codes bruts ("ku","tl"…) → nom lisible
// Retourne toujours une chaîne propre, jamais un code nu ou "DUB".
function mbNormalizeLanName(lanCode, lanName) {
    var n = (lanName || "").trim();
    // "DUB" générique ou absent → utiliser le code
    if (!n || n.toUpperCase() === "DUB") return mbLangTag(lanCode);
    // Code brut (2-5 chars alpha) → normaliser via le map
    if (/^[a-zA-Z]{2,5}$/.test(n)) {
        var mapped = mbLangTag(n);
        if (mapped !== "Multi") return mapped;
    }
    // Sinon garder le lanName tel quel (ex: "Español (Latino)")
    return n;
}

var MB_H5_API    = "https://h5-api.aoneroom.com";
var MB_SPORT_API = "https://h5-sport-api.aoneroom.com";
var MB_ORIG      = "https://themoviebox.xyz";
var MB_HOME_TTL  = 5 * 60 * 1000; // 5 minutes

// Canaux de navigation du site (channelId de /subject/filter)
var MB_TAB_CHANNELS = {
    movie: 1, series: 2, music: 6, education: 5, shorttv: 7,
    kids: 1001, nollywood: 1003, anime: 1006
};

// ── MD5 compact (X-Client-Token) ──────────────────────────────
function mbMD5(str) {
    function sl(n,c){return(n<<c)|(n>>>(32-c));}
    function add(a,b){var m=(a&0xffff)+(b&0xffff),h=(a>>16)+(b>>16)+(m>>16);return(h<<16)|(m&0xffff);}
    function cmn(q,a,b,x,s,t){return add(sl(add(add(a,q),add(x,t)),s),b);}
    function ff(a,b,c,d,x,s,t){return cmn((b&c)|((~b)&d),a,b,x,s,t);}
    function gg(a,b,c,d,x,s,t){return cmn((b&d)|(c&(~d)),a,b,x,s,t);}
    function hh(a,b,c,d,x,s,t){return cmn(b^c^d,a,b,x,s,t);}
    function ii(a,b,c,d,x,s,t){return cmn(c^(b|(~d)),a,b,x,s,t);}
    var m=[], i, s=str;
    for(i=0;i<s.length*8;i+=8)m[i>>5]|=(s.charCodeAt(i/8)&0xff)<<(i%32);
    m[s.length*8>>5]|=0x80<<((s.length*8)%32);
    m[(((s.length*8+64)>>>9)<<4)+14]=s.length*8;
    var a=1732584193,b=-271733879,c=-1732584194,d=271733878;
    for(i=0;i<m.length;i+=16){
        var oa=a,ob=b,oc=c,od=d;
        a=ff(a,b,c,d,m[i],7,-680876936);d=ff(d,a,b,c,m[i+1],12,-389564586);c=ff(c,d,a,b,m[i+2],17,606105819);b=ff(b,c,d,a,m[i+3],22,-1044525330);
        a=ff(a,b,c,d,m[i+4],7,-176418897);d=ff(d,a,b,c,m[i+5],12,1200080426);c=ff(c,d,a,b,m[i+6],17,-1473231341);b=ff(b,c,d,a,m[i+7],22,-45705983);
        a=ff(a,b,c,d,m[i+8],7,1770035416);d=ff(d,a,b,c,m[i+9],12,-1958414417);c=ff(c,d,a,b,m[i+10],17,-42063);b=ff(b,c,d,a,m[i+11],22,-1990404162);
        a=ff(a,b,c,d,m[i+12],7,1804603682);d=ff(d,a,b,c,m[i+13],12,-40341101);c=ff(c,d,a,b,m[i+14],17,-1502002290);b=ff(b,c,d,a,m[i+15],22,1236535329);
        a=gg(a,b,c,d,m[i+1],5,-165796510);d=gg(d,a,b,c,m[i+6],9,-1069501632);c=gg(c,d,a,b,m[i+11],14,643717713);b=gg(b,c,d,a,m[i],20,-373897302);
        a=gg(a,b,c,d,m[i+5],5,-701558691);d=gg(d,a,b,c,m[i+10],9,38016083);c=gg(c,d,a,b,m[i+15],14,-660478335);b=gg(b,c,d,a,m[i+4],20,-405537848);
        a=gg(a,b,c,d,m[i+9],5,568446438);d=gg(d,a,b,c,m[i+14],9,-1019803690);c=gg(c,d,a,b,m[i+3],14,-187363961);b=gg(b,c,d,a,m[i+8],20,1163531501);
        a=gg(a,b,c,d,m[i+13],5,-1444681467);d=gg(d,a,b,c,m[i+2],9,-51403784);c=gg(c,d,a,b,m[i+7],14,1735328473);b=gg(b,c,d,a,m[i+12],20,-1926607734);
        a=hh(a,b,c,d,m[i+5],4,-378558);d=hh(d,a,b,c,m[i+8],11,-2022574463);c=hh(c,d,a,b,m[i+11],16,1839030562);b=hh(b,c,d,a,m[i+14],23,-35309556);
        a=hh(a,b,c,d,m[i+1],4,-1530992060);d=hh(d,a,b,c,m[i+4],11,1272893353);c=hh(c,d,a,b,m[i+7],16,-155497632);b=hh(b,c,d,a,m[i+10],23,-1094730640);
        a=hh(a,b,c,d,m[i+13],4,681279174);d=hh(d,a,b,c,m[i],11,-358537222);c=hh(c,d,a,b,m[i+3],16,-722521979);b=hh(b,c,d,a,m[i+6],23,76029189);
        a=hh(a,b,c,d,m[i+9],4,-640364487);d=hh(d,a,b,c,m[i+12],11,-421815835);c=hh(c,d,a,b,m[i+15],16,530742520);b=hh(b,c,d,a,m[i+2],23,-995338651);
        a=ii(a,b,c,d,m[i],6,-198630844);d=ii(d,a,b,c,m[i+7],10,1126891415);c=ii(c,d,a,b,m[i+14],15,-1416354905);b=ii(b,c,d,a,m[i+5],21,-57434055);
        a=ii(a,b,c,d,m[i+12],6,1700485571);d=ii(d,a,b,c,m[i+3],10,-1894986606);c=ii(c,d,a,b,m[i+10],15,-1051523);b=ii(b,c,d,a,m[i+1],21,-2054922799);
        a=ii(a,b,c,d,m[i+8],6,1873313359);d=ii(d,a,b,c,m[i+15],10,-30611744);c=ii(c,d,a,b,m[i+6],15,-1560198380);b=ii(b,c,d,a,m[i+13],21,1309151649);
        a=ii(a,b,c,d,m[i+4],6,-145523070);d=ii(d,a,b,c,m[i+11],10,-1120210379);c=ii(c,d,a,b,m[i+2],15,718787259);b=ii(b,c,d,a,m[i+9],21,-343485551);
        a=add(a,oa);b=add(b,ob);c=add(c,oc);d=add(d,od);
    }
    function hex(n){var r="",H="0123456789abcdef",j;for(j=0;j<4;j++){var v=(n>>>(j*8))&0xff;r+=H[(v>>4)&0xf]+H[v&0xf];}return r;}
    return hex(a)+hex(b)+hex(c)+hex(d);
}

function mbClientToken() {
    var e = Math.floor(Date.now() / 1000);
    return e + "," + mbMD5(String(e).split("").reverse().join(""));
}

// ── Constructeur de headers — inclut tous les headers natifs APK ──
// familyMode : true → X-Family-Mode: 1 (filtrage 18+ côté serveur)
// country    : code ISO 3166-1 alpha-2 (ex: "NG") → Accept-Country (bypass géo)
// timezone   : IANA tz (ex: "Africa/Lagos") → Accept-Timezone
// authToken  : Bearer JWT (depuis login ou x-user header)
function mbHeaders(lang, detailPath, familyMode, country, timezone, authToken) {
    var tz = timezone || "UTC";
    var h = {
        "Accept":           "application/json",
        "Origin":           MB_ORIG,
        "Referer":          detailPath ? (MB_ORIG + "/movies/" + detailPath) : (MB_ORIG + "/"),
        "User-Agent":       "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
        "X-Client-Info":    JSON.stringify({ timezone: tz }),
        "X-Client-Token":   mbClientToken(),
        // ── Headers langue ──
        "X-Language":       lang || "en",   // header natif APK
        "X-Request-Lang":   lang || "en",   // header H5 BFF
    };
    // Family Mode — filtre 18+ côté serveur
    h["X-Family-Mode"] = familyMode ? "1" : "0";
    // Bypass géolocalisation
    if (country) {
        h["Accept-Country"] = country.toUpperCase();
    }
    // Fuseau horaire
    if (tz && tz !== "UTC") {
        h["Accept-Timezone"] = tz;
    }
    // Bearer JWT (login utilisateur ou session anonyme)
    if (authToken) {
        h["Authorization"] = "Bearer " + authToken;
    }
    return h;
}

// ── Couleurs cycliques pour les sections dynamiques ─────────────
var MB_SECTION_COLORS = [
    "#FF6F00","#1CB7FF","#1CB7FF","#FF6F00","#8E44AD","#00BCD4","#8E44AD",
    "#1CB7FF","#1CB7FF","#E53935","#00897B","#E91E63","#E53935","#8E44AD",
    "#1CB7FF","#E91E63","#FF6F00","#1CB7FF","#8E44AD","#FF6F00","#1CB7FF",
    "#FF6F00","#1CB7FF","#1CB7FF","#E91E63","#1CB7FF","#1CB7FF","#FF6F00",
    "#E53935","#E53935","#1CB7FF","#8E44AD","#8E44AD","#1CB7FF","#FF6F00",
    "#8E44AD","#8E44AD","#E91E63","#1CB7FF","#1CB7FF","#E53935","#FF6F00"
];

class DefaultExtension extends MProvider {

    // ── Raccourci headers avec toutes les préférences ─────────────
    // Utiliser this._h() dans tous les appels HTTP internes à la place
    // de mbHeaders() pour injecter automatiquement Family Mode / pays / tz / token.
    _h(lang, detailPath) {
        return mbHeaders(
            lang || this._prefLang(),
            detailPath,
            this._prefFamilyMode(),
            this._prefCountry(),
            this._prefTimezone(),
            this._authToken || this._sessionToken || null
        );
    }

    // ── Cache home brut (bannerList + operatingList) ──────────────
    // Extrait aussi le Bearer JWT depuis le header x-user.
    async _fetchHomeRaw() {
        var now = Date.now();
        if (this._homeRawCache && (now - (this._homeRawAt || 0)) < MB_HOME_TTL) {
            return this._homeRawCache;
        }
        try {
            var res = await new Client().get(
                MB_H5_API + "/wefeed-h5api-bff/home",
                this._h()
            );
            // Extraire le JWT Bearer depuis x-user : {"token":"<jwt>",...}
            try {
                var xu = res.headers && (res.headers["x-user"] || res.headers["X-User"]);
                if (xu) {
                    var xuObj = JSON.parse(xu);
                    if (xuObj && xuObj.token) {
                        this._sessionToken   = xuObj.token;
                        this._sessionTokenAt = now;
                    }
                }
            } catch (_) {}
            var j;
            try { j = JSON.parse(res.body); } catch (_) {
                return this._homeRawCache || null;
            }
            if (!j || j.code !== 0 || !j.data) return this._homeRawCache || null;
            this._homeRawCache = j.data;
            this._homeRawAt    = now;
            return j.data;
        } catch (err) {
            // Erreur réseau → on retourne le cache expiré plutôt que rien
            return this._homeRawCache || null;
        }
    }

    // ── Liste plate dédupliquée (pour catégories / fallback local) ─
    async _fetchHome() {
        var data = await this._fetchHomeRaw();
        if (!data || !data.operatingList) return this._homeFlat || [];
        var seen = {}, all = [];
        for (var i = 0; i < data.operatingList.length; i++) {
            var subs = data.operatingList[i].subjects || [];
            for (var k = 0; k < subs.length; k++) {
                var sid = subs[k].subjectId != null ? String(subs[k].subjectId) : "";
                if (sid && !seen[sid]) { seen[sid] = 1; all.push(subs[k]); }
            }
        }
        this._homeFlat = all;
        return all;
    }

    // ── Préférences ───────────────────────────────────────────────
    _pref(key, fallback) {
        // Lit les préférences via le pont SharedPreferences de Watchtower.
        // (L'ancien code lisait this.source.prefs, jamais injecté par l'app :
        //  toutes les préférences restaient donc à leur valeur par défaut.)
        try {
            var v = new SharedPreferences().get(key);
            return (v !== undefined && v !== null && v !== "") ? String(v) : fallback;
        } catch (_) {}
        return fallback;
    }

    // Préférences existantes
    _prefLang()       { return this._pref("mb_content_lang",     "en");    }
    _prefSub()        { return this._pref("mb_sub",              "en");    }
    _prefDub()        { return this._pref("mb_dub",              "");      }
    _prefBilingual()  { return this._pref("mb_bilingual",        "false") === "true"; }
    _prefBilingual2() { return this._pref("mb_bilingual_second", "en");    }

    // Nouvelles préférences
    /** Family Mode — filtre contenu 18+ côté serveur (X-Family-Mode: 1) */
    _prefFamilyMode() { return this._pref("mb_family_mode", "false") === "true"; }

    /** Pays/région pour bypass géo-blocage (Accept-Country header) */
    _prefCountry()    { return this._pref("mb_country",   "");   }

    /** Fuseau horaire IANA (Accept-Timezone header) */
    _prefTimezone()   { return this._pref("mb_timezone",  "");   }

    /** Mode d'affichage : "standard" | "compact" | "confort" */
    _prefDisplayMode(){ return this._pref("mb_display_mode", "standard"); }

    // ── Compte MovieBox ──────────────────────────────────────────
    /** Identifiant (email ou numéro de téléphone) */
    _prefEmail()    { return this._pref("mb_account_id",  ""); }
    /** Mot de passe */
    _prefPassword() { return this._pref("mb_account_pwd", ""); }
    /** Code pays pour le login téléphone (ex: "+33") */
    _prefPhoneCC()  { return this._pref("mb_phone_cc",    "+1"); }

    /**
     * Taille de page pour catalogue / recherche.
     * compact → 20 | standard → 30 | confort → 40
     */
    _prefPageSize() {
        var m = this._prefDisplayMode();
        if (m === "compact")  return 20;
        if (m === "confort")  return 40;
        return 30; // standard
    }

    // ── Rendu des items ───────────────────────────────────────────
    _cover(s) {
        if (s.cover && s.cover.url) return s.cover.url;
        if (s.cover && typeof s.cover === "string") return s.cover;
        if (s.coverUrl)        return s.coverUrl;
        if (s.posterUrl)       return s.posterUrl;
        if (s.poster)          return s.poster;
        if (s.verticalCover)   return s.verticalCover;
        if (s.horizontalCover) return s.horizontalCover;
        if (s.thumbnail)       return s.thumbnail;
        if (s.imageUrl)        return s.imageUrl;
        return "";
    }

    _toItem(s) {
        // subjectId peut valoir 0 (falsy) — ne jamais utiliser || ""
        var sid = (s.subjectId !== undefined && s.subjectId !== null)
            ? String(s.subjectId)
            : (s.id !== undefined && s.id !== null ? String(s.id) : "");
        return {
            name:        s.title || s.subjectName || s.name || "Unknown",
            imageUrl:    this._cover(s),
            link:        JSON.stringify({
                subjectId:   sid,
                detailPath:  s.detailPath  || s.detail_path  || "",
                subjectType: s.subjectType || s.subject_type || 1
            }),
            description: s.description || [
                s.genre || "",
                (s.releaseDate || "").substring(0, 4),
                s.countryName || s.country || ""
            ].filter(function(x) { return !!x; }).join(" · ")
        };
    }

    _page(items, page) {
        var per   = this._prefPageSize();
        var p     = (page && page > 0) ? page : 1;
        var start = (p - 1) * per, end = p * per, slice = [];
        for (var i = start; i < end && i < items.length; i++) slice.push(this._toItem(items[i]));
        return { list: slice, hasNextPage: end < items.length };
    }

    // ── Catalogue paginé (GET /catalog) ───────────────────────────
    async _apiCatalog(page, typeVal, sortVal, genreVal, countryVal, lang) {
        var per = this._prefPageSize();
        var p   = (page && page > 0) ? page : 1;
        var url = MB_H5_API + "/wefeed-h5api-bff/catalog"
            + "?pageNum=" + p + "&pageSize=" + per;
        if (typeVal)    url += "&subjectType=" + encodeURIComponent(typeVal);
        if (sortVal)    url += "&sortType="    + encodeURIComponent(sortVal);
        if (genreVal)   url += "&genre="       + encodeURIComponent(genreVal);
        if (countryVal) url += "&country="     + encodeURIComponent(countryVal);
        try {
            var res = await new Client().get(url, this._h(lang));
            var j;
            try { j = JSON.parse(res.body); } catch (_) { return null; }
            if (!j || j.code !== 0 || !j.data) return null;
            var d     = j.data;
            var items = d.subjects || d.list || d.data || [];
            var total = d.total || d.totalCount || 0;
            var list  = [];
            for (var i = 0; i < items.length; i++) list.push(this._toItem(items[i]));
            return {
                list:        list,
                hasNextPage: total > 0 ? (p * per < total) : (items.length >= per)
            };
        } catch (_) { return null; }
    }

    // ── Session Bearer token (depuis header x-user de GET /home) ──
    async _getSessionToken(lang, forceRefresh) {
        var now = Date.now();
        var TTL = 25 * 60 * 1000;
        if (!forceRefresh && this._sessionToken && (now - (this._sessionTokenAt || 0)) < TTL) {
            return this._sessionToken;
        }
        // Force un vrai GET /home pour récupérer le header x-user
        this._homeRawAt = 0;
        await this._fetchHomeRaw();
        return this._sessionToken || null;
    }

    // ── Login compte MovieBox ─────────────────────────────────────
    // Appelé par Watchtower quand requiresAccount: true.
    // Stocke le accessToken dans this._authToken et refreshToken dans this._refreshToken.
    // Accepte email OU téléphone+indicatif.
    async login(username, password) {
        if (!username || !password) return { success: false, message: "Identifiant et mot de passe requis." };
        var isEmail = username.indexOf("@") !== -1;
        var payload;
        if (isEmail) {
            payload = { emailAddress: username, password: password };
        } else {
            var cc = this._prefPhoneCC() || "+1";
            payload = { countryCode: cc, phone: username, password: password };
        }
        for (var si = 0; si < MB_MOBILE_SERVERS.length; si++) {
            try {
                var hdrs = this._h(this._prefLang());
                hdrs["Content-Type"] = "application/json";
                var res = await new Client().post(
                    MB_MOBILE_SERVERS[si] + "/wefeed-mobile-bff/user-api/login",
                    hdrs,
                    JSON.stringify(payload)
                );
                var j; try { j = JSON.parse(res.body); } catch(_) {}
                if (j && j.code === 0 && j.data) {
                    this._authToken    = j.data.accessToken  || j.data.token || null;
                    this._refreshToken = j.data.refreshToken || null;
                    this._authTokenAt  = Date.now();
                    this._authUserId   = j.data.userId || "";
                    this._authNick     = j.data.nickName || j.data.username || "";
                    return { success: true, message: "Connecté en tant que " + (this._authNick || username) };
                }
                if (j && j.code !== 0) {
                    return { success: false, message: j.msg || j.message || ("Erreur " + j.code) };
                }
            } catch(_) { continue; }
        }
        return { success: false, message: "Connexion impossible — vérifiez vos identifiants." };
    }

    // ── Tentative de login automatique depuis les préférences ─────
    async _autoLogin() {
        if (this._authToken && (Date.now() - (this._authTokenAt || 0)) < 3 * 3600 * 1000) return;
        var id  = this._prefEmail();
        var pwd = this._prefPassword();
        if (id && pwd) await this.login(id, pwd);
    }

    // ── Recherche via POST /subject/search ────────────────────────
    async _apiSearch(query, page, typeVal, sortVal, genreVal, countryVal, lang) {
        var per     = this._prefPageSize();
        var p       = (page && page > 0) ? page : 1;
        // L'API ne lit que page/perPage : pageNum/pageSize renvoyait
        // toujours la première page (pagination infinie cassée).
        var payload = { keyword: query || "", page: p, perPage: per };
        if (typeVal) payload.subjectType = parseInt(typeVal, 10) || undefined;

        // Deux tentatives : la 2ème force un refresh de token sur 401/403
        for (var attempt = 0; attempt < 2; attempt++) {
            var token = await this._getSessionToken(lang, attempt > 0);
            if (!token && lang !== "en") token = await this._getSessionToken("en", attempt > 0);
            if (!token) return null;
            try {
                var hdrs = this._h(lang);
                hdrs["content-type"]  = "application/json";
                hdrs["Authorization"] = "Bearer " + token;
                // /subject/search refuse "invalid token" quand le jeton de
                // session et X-Client-Token sont envoyés ensemble.
                delete hdrs["X-Client-Token"];
                // Passer payload comme objet : le runtime Dart encode en JSON.
                // JSON.stringify + json.encode = double-encodage → corps invalide.
                var res = await new Client().post(
                    MB_H5_API + "/wefeed-h5api-bff/subject/search",
                    hdrs,
                    payload
                );
                var j;
                try { j = JSON.parse(res.body || ""); } catch (_) { return null; }
                if (j && (j.code === 401 || j.code === 403) && attempt === 0) {
                    this._sessionToken   = null;
                    this._sessionTokenAt = 0;
                    continue;
                }
                if (!j || j.code !== 0 || !j.data) return null;
                var d     = j.data;
                var items = d.items || d.subjects || d.subjectList || d.list || d.data || d.results || d.content || d.records || [];
                var pager = d.pager || {};
                var total = pager.totalCount || d.total || d.totalCount || d.count || 0;
                var hasMore = pager.hasMore !== undefined
                    ? !!pager.hasMore
                    : (total > 0 ? (p * per < total) : items.length >= per);
                var list = [];
                for (var i = 0; i < items.length; i++) list.push(this._toItem(items[i]));
                return { list: list, hasNextPage: hasMore };
            } catch (_) { return null; }
        }
        return null;
    }

    // ── Filtrage local (fallback sans réseau) ─────────────────────
    _sortLatest(all) {
        var dated = [], undated = [];
        for (var i = 0; i < all.length; i++) {
            if (all[i].releaseDate) dated.push(all[i]); else undated.push(all[i]);
        }
        dated.sort(function(a, b) {
            return b.releaseDate > a.releaseDate ? 1 : b.releaseDate < a.releaseDate ? -1 : 0;
        });
        undated.reverse();
        return dated.concat(undated);
    }
    _sortRating(all) {
        var s = all.filter(function(x) { return x.imdbRatingValue && parseFloat(x.imdbRatingValue) > 0; });
        s.sort(function(a, b) { return parseFloat(b.imdbRatingValue) - parseFloat(a.imdbRatingValue); });
        return s;
    }

    // ── Lecture des filtres (format SelectFilter Watchtower) ───────
    _readFilters(filterList) {
        var out = { channelId: 0, genre: "", country: "", year: "", sort: "Latest", classify: "" };
        if (!filterList || !filterList.length) return out;
        for (var i = 0; i < filterList.length; i++) {
            var f = filterList[i];
            if (!f || f.state === undefined || f.state === null) continue;
            var idx  = typeof f.state === "number" ? f.state : parseInt(f.state, 10);
            var vals = f.values || [];
            var sel  = (vals.length > idx && vals[idx]) ? String(vals[idx].value || "") : "";
            var nm   = String(f.name || "");
            if (nm === "Catalogue" || nm === "Type") {
                var ch = parseInt(sel, 10);
                out.channelId = isNaN(ch) ? 0 : ch;
            } else if (nm === "Genre") {
                out.genre = sel;
            } else if (nm === "Pays") {
                out.country = sel;
            } else if (nm === "Année") {
                out.year = sel;
            } else if (nm === "Tri") {
                out.sort = sel || "Latest";
            } else if (nm === "Langue") {
                out.classify = sel;
            }
        }
        if (out.sort === "Populaire") out.sort = "Rating";
        else if (out.sort === "Récent") out.sort = "Latest";
        if (!out.sort) out.sort = "Latest";
        return out;
    }

    _itemSubjectType(item) {
        try {
            var p = JSON.parse((item && item.link) || "{}");
            return parseInt(p.subjectType, 10) || 0;
        } catch (_) { return 0; }
    }

    // Filtre local d'un onglet de recherche (l'API search n'a que subjectType).
    _filterSearchTab(list, tabId, channelId) {
        var out = [];
        for (var i = 0; i < list.length; i++) {
            var it   = list[i] || {};
            var text = ((it.description || "") + " " + (it.name || "")).toLowerCase();
            var type = this._itemSubjectType(it);
            var keep = true;
            if (tabId === "movie")          keep = type === 1;
            else if (tabId === "series")    keep = type === 2;
            else if (tabId === "shorttv")   keep = type === 7;
            else if (tabId === "anime")     keep = type === 4 || text.indexOf("animation") >= 0 || text.indexOf("anime") >= 0;
            else if (tabId === "kids")      keep = /family|animation|kids|children/.test(text);
            else if (tabId === "nollywood") keep = text.indexOf("nigeria") >= 0;
            else if (tabId === "music")     keep = type === 6 || text.indexOf("music") >= 0;
            if (keep) out.push(it);
        }
        return out;
    }

    // Filtres de la page recherche appliqués aux résultats texte.
    _filterSearchResults(list, f) {
        if (!list || !list.length) return list;
        var ch      = f.channelId;
        var genre   = (f.genre   || "").toLowerCase();
        var country = (f.country || "").toLowerCase();
        var year    = f.year || "";
        var hasFilter = (genre && genre !== "all") || (country && country !== "all")
            || (year && year !== "all") || ch;
        if (!hasFilter) return list;
        var out = [];
        for (var i = 0; i < list.length; i++) {
            var it   = list[i] || {};
            var text = ((it.description || "") + " " + (it.name || "")).toLowerCase();
            var type = this._itemSubjectType(it);
            var keep = true;
            if (genre && genre !== "all")     keep = keep && text.indexOf(genre) >= 0;
            if (country && country !== "all") keep = keep && text.indexOf(country) >= 0;
            if (year && year !== "all" && /^\d{4}$/.test(year)) keep = keep && text.indexOf(year) >= 0;
            if (ch === 1)         keep = keep && type === 1;
            else if (ch === 2)    keep = keep && type === 2;
            else if (ch === 7)    keep = keep && type === 7;
            else if (ch === 1006) keep = keep && (type === 4 || text.indexOf("animation") >= 0 || text.indexOf("anime") >= 0);
            else if (ch === 1001) keep = keep && /family|animation|kids|children/.test(text);
            else if (ch === 1003) keep = keep && text.indexOf("nigeria") >= 0;
            if (keep) out.push(it);
        }
        return out.length ? out : list;
    }

    // ─────────────────────────────────────────────────────────────
    //  ACCUEIL — sections déclaratives (ui-layouts/moviebox_app.json)
    //  Chaque section du layout porte un id stable résolu ici. Les ids
    //  "s<n>_<slug>" / "c<n>_<slug>" / "l<n>_<slug>" gardent l'index
    //  d'origine : si le serveur renomme une étagère, l'index sert de
    //  repli pour ne pas laisser une section vide.
    // ─────────────────────────────────────────────────────────────

    _slug(s) {
        var t = String(s == null ? "" : s).toLowerCase();
        t = t.replace(/[àâäáãåā]/g, "a").replace(/[çć]/g, "c")
             .replace(/[èéêëē]/g, "e").replace(/[ìíîï]/g, "i")
             .replace(/ñ/g, "n").replace(/[òóôöõø]/g, "o")
             .replace(/[ùúûü]/g, "u").replace(/[ýÿ]/g, "y")
             .replace(/œ/g, "oe").replace(/æ/g, "ae")
             .replace(/[’'"]/g, "");
        t = t.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
        return t || "section";
    }

    _sectionRef(listId) {
        var m = /^([scla])(\d+)_(.+)$/.exec(String(listId || ""));
        if (!m) return null;
        return { kind: m[1], index: parseInt(m[2], 10), slug: m[3] };
    }

    _ops(data) { return (data && data.operatingList) || []; }

    _findOp(data, type, slug, fallbackIndex, preferIndex) {
        var ops = this._ops(data);
        if (preferIndex && fallbackIndex != null && ops[fallbackIndex]) {
            var first = ops[fallbackIndex];
            if (!type || first.type === type) return first;
        }
        if (slug) {
            for (var i = 0; i < ops.length; i++) {
                var op = ops[i];
                if (!op || (type && op.type !== type)) continue;
                if (this._slug(op.title) === slug) return op;
            }
        }
        if (fallbackIndex != null && fallbackIndex >= 0 && ops[fallbackIndex]) {
            var fb = ops[fallbackIndex];
            if (!type || fb.type === type) return fb;
        }
        if (!slug && !preferIndex) {
            for (var j = 0; j < ops.length; j++) {
                if (ops[j] && (!type || ops[j].type === type)) return ops[j];
            }
        }
        return null;
    }

    _collectionItem(name, imageUrl, listId, description) {
        return {
            name: name || "Collection",
            imageUrl: imageUrl || "",
            link: JSON.stringify({ collection: listId }),
            collectionId: listId,
            description: description || ""
        };
    }

    _firstCover(op) {
        if (!op) return "";
        var subs = op.subjects || [];
        if (subs.length) return this._cover(subs[0]);
        var items = (op.customData && op.customData.items) || [];
        for (var i = 0; i < items.length; i++) {
            var it = items[i] || {};
            if (it.image && it.image.url) return it.image.url;
            if (it.subject) return this._cover(it.subject);
        }
        var banners = (op.banner && op.banner.items) || [];
        for (var b = 0; b < banners.length; b++) {
            if (banners[b] && banners[b].image && banners[b].image.url) return banners[b].image.url;
        }
        return "";
    }

    // ── Hero : bandeau éditorial (sujets + collections) ───────────
    async _heroSection() {
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "BANNER", null, 0);
        var banners = (op && op.banner && op.banner.items) || [];
        var out = [], seen = {};
        for (var i = 0; i < banners.length; i++) {
            var b = banners[i] || {};
            var item = null;
            if (b.subject && typeof b.subject === "object" && (b.subject.subjectId || b.subject.detailPath)) {
                item = this._toItem(b.subject);
                if (!item.imageUrl && b.image) item.imageUrl = b.image.url || "";
            } else if (b.subjectId && String(b.subjectId) !== "0" && b.detailPath) {
                item = this._toItem(b);
            } else if (b.deepLinkType === "HOME_CATEGORY" && b.url && String(b.url) !== "0") {
                item = this._collectionItem(b.title, (b.image && b.image.url) || "", "rank_" + b.url, "");
            }
            if (!item) continue;
            if (seen[item.link]) continue;
            seen[item.link] = 1;
            out.push(item);
        }
        return { list: out, hasNextPage: false };
    }

    // ── Filtre serveur paginé (POST /subject/filter) ───────────────
    async _apiFilter(channelId, page, filters, lang) {
        var per = Math.min(this._prefPageSize(), 40);
        var p   = (page && page > 0) ? page : 1;
        var body = {
            channelId: channelId,
            page:      p,
            perPage:   per,
            genre:     (filters && filters.genre)   || "All",
            country:   (filters && filters.country) || "All",
            year:      (filters && filters.year)    || "All",
            sort:      (filters && filters.sort)    || "Latest"
        };
        if (filters && filters.classify) body.classify = filters.classify;
        try {
            var res = await new Client().post(
                MB_H5_API + "/wefeed-h5api-bff/subject/filter",
                this._h(lang),
                body
            );
            var j; try { j = JSON.parse(res.body); } catch (_) { return null; }
            if (!j || j.code !== 0 || !j.data) return null;
            var items = j.data.items || [];
            var pager = j.data.pager || {};
            var list  = [];
            for (var i = 0; i < items.length; i++) list.push(this._toItem(items[i]));
            return {
                list:        list,
                hasNextPage: pager.hasMore !== undefined ? !!pager.hasMore : items.length >= per,
                total:       parseInt(pager.totalCount, 10) || undefined
            };
        } catch (_) { return null; }
    }

    // ── Liste de classement paginée (ranking-list/content) ─────────
    async _rankingSection(rankingId, page) {
        var p = (page && page > 0) ? page : 1;
        var sizes = [Math.min(this._prefPageSize(), 40), 20];
        for (var s = 0; s < sizes.length; s++) {
            try {
                var res = await new Client().get(
                    MB_H5_API + "/wefeed-h5api-bff/ranking-list/content?id=" + encodeURIComponent(rankingId)
                        + "&page=" + p + "&perPage=" + sizes[s],
                    this._h(this._prefLang())
                );
                var j; try { j = JSON.parse(res.body); } catch (_) { continue; }
                if (!j || j.code !== 0 || !j.data) continue;
                var items = j.data.subjectList || j.data.items || [];
                var pager = j.data.pager || {};
                var list  = [];
                for (var i = 0; i < items.length; i++) list.push(this._toItem(items[i]));
                return {
                    list:        list,
                    hasNextPage: pager.hasMore !== undefined ? !!pager.hasMore : false,
                    total:       parseInt(pager.totalCount, 10) || undefined
                };
            } catch (_) {}
        }
        return { list: [], hasNextPage: false };
    }

    // ── Tendances (subject/trending) ───────────────────────────────
    async _trendingSection(page) {
        var p = (page && page > 0) ? page : 1;
        try {
            var res = await new Client().get(
                MB_H5_API + "/wefeed-h5api-bff/subject/trending?tabId=2&page=" + p + "&perPage=18",
                this._h(this._prefLang())
            );
            var j; try { j = JSON.parse(res.body); } catch (_) { return null; }
            if (!j || j.code !== 0 || !j.data) return null;
            var items = j.data.subjectList || j.data.items || [];
            var pager = j.data.pager || {};
            var list  = [];
            for (var i = 0; i < items.length; i++) list.push(this._toItem(items[i]));
            return {
                list:        list,
                hasNextPage: pager.hasMore !== undefined ? !!pager.hasMore : items.length >= 18,
                total:       parseInt(pager.totalCount, 10) || undefined
            };
        } catch (_) { return null; }
    }

    // ── Direct (sports) ────────────────────────────────────────────
    _sportsHeaders() {
        var h = this._h(this._prefLang());
        // h5-sport-api refuse la requête quand le jeton de session et
        // X-Client-Token partent ensemble.
        delete h["Authorization"];
        h["Origin"]  = "https://sportsnow.top";
        h["Referer"] = "https://sportsnow.top/";
        return h;
    }

    _matchItem(m) {
        var t1 = m.team1 || {}, t2 = m.team2 || {};
        var n1 = t1.name || "Équipe 1", n2 = t2.name || "Équipe 2";
        var score = "";
        if (m.status !== "MatchNotStart"
            && t1.score !== undefined && t1.score !== "" && t2.score !== undefined && t2.score !== "") {
            score = String(t1.score) + " - " + String(t2.score);
        }
        var when = m.timeDesc
            || (m.status === "MatchNotStart" ? "À venir"
                : m.status === "Living" ? "En direct"
                : m.status === "MatchEnded" ? "Terminé" : "");
        var bits = [];
        if (m.league) bits.push(m.league);
        if (when) bits.push(when);
        if (score) bits.push(score);
        return {
            name:        n1 + " vs " + n2,
            imageUrl:    t1.avatar || t2.avatar || "",
            description: bits.join(" · "),
            link: JSON.stringify({
                kind:     "live",
                matchId:  String(m.id || ""),
                playPath: m.playPath || "",
                title:    n1 + " vs " + n2,
                league:   m.league || "",
                image:    t1.avatar || t2.avatar || ""
            })
        };
    }

    async _sportsMatches(sport, page) {
        var p = (page && page > 0) ? page : 1;
        var wanted = String(sport || "").toLowerCase();
        try {
            var res = await new Client().get(
                MB_SPORT_API + "/wefeed-h5api-bff/live/match-list-v5?page=" + p + "&pageSize=20",
                this._sportsHeaders()
            );
            var j; try { j = JSON.parse(res.body); } catch (_) { return { list: [], hasNextPage: false }; }
            if (!j || j.code !== 0 || !j.data) return { list: [], hasNextPage: false };
            var list = j.data.list || [];
            var out  = [];
            for (var i = 0; i < list.length; i++) {
                var m = list[i] || {};
                if (wanted && String(m.type || "").toLowerCase() !== wanted) continue;
                out.push(this._matchItem(m));
            }
            // match-list-v5 ignore la pagination : une seule page suffit.
            return { list: out, hasNextPage: false };
        } catch (_) { return { list: [], hasNextPage: false }; }
    }

    // ── Cartes de navigation ───────────────────────────────────────
    async _browseSection() {
        var data = await this._fetchHomeRaw();
        var self = this;
        function rail(slug, idx) { return self._findOp(data, "SUBJECTS_MOVIE", slug, idx); }
        function custom(slug)   { return self._findOp(data, "CUSTOM", slug, null); }
        function cover(op)      { return self._firstCover(op); }
        var cards = [
            ["Films",            "tab_1",    cover(rail("popular_movie", 4))],
            ["Séries",           "tab_2",    cover(rail("popular_series", 3))],
            ["Anime",            "tab_1006", cover(rail("anime", 27))],
            ["Shorts",           "tab_7",    cover(rail("trending_short_drama", 33))],
            ["Kids",             "tab_1001", cover(custom("kids_and_family_movie_picks"))],
            ["Nollywood",        "tab_1003", cover(rail("nollywood", 19))],
            ["Musique",          "tab_6",    cover(custom("trending_music_videos"))],
            ["Éducation",        "tab_5",    cover(custom("early_learning_songs"))],
            ["Sport en direct",  "live_football", ""]
        ];
        var out = [];
        for (var i = 0; i < cards.length; i++) {
            out.push(this._collectionItem(cards[i][0], cards[i][2], cards[i][1], ""));
        }
        return { list: out, hasNextPage: false };
    }

    async _categoriesSection() {
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "FILTER", "categories", 7);
        var filters = (op && op.filters) || [];
        var out = [];
        for (var i = 0; i < filters.length; i++) {
            var f = filters[i] || {};
            out.push(this._collectionItem(
                f.title || "Catégorie",
                (f.image && f.image.url) || "",
                "filter_" + this._slug(f.title),
                ""
            ));
        }
        return { list: out, hasNextPage: false };
    }

    async _platformsSection() {
        var data = await this._fetchHomeRaw();
        var plats = (data && data.platformList) || [];
        var out = [];
        for (var i = 0; i < plats.length; i++) {
            var name = (plats[i] && plats[i].name) || "";
            if (!name) continue;
            out.push(this._collectionItem(
                name, "", "platform_" + this._slug(name),
                plats[i].uploadBy ? "Ajouts de " + plats[i].uploadBy : ""
            ));
        }
        return { list: out, hasNextPage: false };
    }

    async _comingSoonSection(page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "APPOINTMENT_LIST", null, null);
        var subjects = (op && op.subjects) || [];
        var out = [];
        for (var i = 0; i < subjects.length; i++) out.push(this._toItem(subjects[i]));
        return { list: out, hasNextPage: false };
    }

    // ── Collections (cartes cliquables) ───────────────────────────
    _parseFilterQuery(query) {
        var q = String(query || "");
        var tab = /(?:^|[?&])tabId=(\d+)/.exec(q);
        var m   = /(?:^|[?&])filterType=([^&]+)/.exec(q);
        var f   = {};
        if (m) {
            try { f = JSON.parse(decodeURIComponent(m[1])); }
            catch (_) { try { f = JSON.parse(m[1]); } catch (_) {} }
        }
        var channel = parseInt(f.channelId, 10);
        if (!channel) {
            // Les liens "type=/home/movieFilter&tabId=..." utilisent leurs
            // propres onglets : 2 = films, 5 = séries.
            channel = (tab && parseInt(tab[1], 10) === 5) ? 2 : 1;
        }
        delete f.channelId;
        return { channelId: channel, filters: f };
    }

    async _filterSection(slug, page) {
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "FILTER", "categories", 7);
        var filters = (op && op.filters) || [];
        var chosen = null;
        for (var i = 0; i < filters.length; i++) {
            if (this._slug(filters[i] && filters[i].title) === slug) { chosen = filters[i]; break; }
        }
        if (!chosen) return { list: [], hasNextPage: false };
        var parsed = this._parseFilterQuery(chosen.query);
        var res = await this._apiFilter(parsed.channelId, page, parsed.filters, this._prefLang());
        if (res && res.list.length) return res;
        if (parsed.filters.classify) {
            var relaxed = Object.assign({}, parsed.filters);
            delete relaxed.classify;
            var r2 = await this._apiFilter(parsed.channelId, page, relaxed, this._prefLang());
            if (r2 && r2.list.length) return r2;
        }
        return res || { list: [], hasNextPage: false };
    }

    async _tabSection(channelId, page) {
        var ch = parseInt(channelId, 10);
        if (!ch && ch !== 0) return { list: [], hasNextPage: false };
        var res = await this._apiFilter(ch, page, { sort: ch === 0 ? "ForYou" : "Latest" }, this._prefLang());
        if ((!res || !res.list.length) && this._prefLang() !== "en") {
            res = await this._apiFilter(ch, page, { sort: "Latest" }, "en");
        }
        return res || { list: [], hasNextPage: false };
    }

    async _platformSection(name, page) {
        var p = (page && page > 0) ? page : 1;
        var wanted = String(name || "").replace(/_/g, " ");
        var data = await this._fetchHomeRaw();
        var plats = (data && data.platformList) || [];
        var exact = wanted;
        for (var i = 0; i < plats.length; i++) {
            if (this._slug(plats[i] && plats[i].name) === this._slug(wanted)) {
                exact = plats[i].name;
                break;
            }
        }
        try {
            var res = await new Client().get(
                MB_H5_API + "/wefeed-h5api-bff/platform/play-list?page=" + p
                    + "&perPage=6&platform=" + encodeURIComponent(exact),
                this._h(this._prefLang())
            );
            var j; try { j = JSON.parse(res.body); } catch (_) { return { list: [], hasNextPage: false }; }
            if (!j || j.code !== 0 || !j.data) return { list: [], hasNextPage: false };
            var months = j.data.monthList || [];
            var out = [], seen = {};
            for (var m = 0; m < months.length; m++) {
                var subs = months[m].subjects || [];
                for (var s = 0; s < subs.length; s++) {
                    var sub = subs[s] || {};
                    var sid = String(sub.subjectId || "");
                    if (sid && seen[sid]) continue;
                    if (sid) seen[sid] = 1;
                    out.push(this._toItem(sub));
                }
            }
            return { list: out, hasNextPage: !!(j.data.pager && j.data.pager.hasMore) };
        } catch (_) { return { list: [], hasNextPage: false }; }
    }

    async _searchTabSection(listId, page) {
        var rest = listId.substring("search_tab:".length);
        var sep  = rest.indexOf(":");
        var tabId = sep >= 0 ? rest.substring(0, sep) : rest;
        var query = "";
        if (sep >= 0) {
            try { query = decodeURIComponent(rest.substring(sep + 1)); }
            catch (_) { query = rest.substring(sep + 1); }
        }
        var ch = MB_TAB_CHANNELS[tabId];
        if (ch === undefined) ch = 1;
        if (!query) return this._tabSection(ch, page);
        var res = await this._apiSearch(query, page, "", "", "", "", this._prefLang());
        if (!res) return { list: [], hasNextPage: false };
        var kept = this._filterSearchTab(res.list, tabId, ch);
        return { list: kept.length ? kept : res.list, hasNextPage: res.hasNextPage };
    }

    // ── Sections du layout ────────────────────────────────────────
    async _railSection(ref, page) {
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "SUBJECTS_MOVIE", ref.slug, ref.index);
        if (!op) return { list: [], hasNextPage: false };
        var rankingId = op.genreTopId || op.itemDataId || "";
        if (rankingId && String(rankingId) !== "0") {
            var ranked = await this._rankingSection(rankingId, page);
            if (ranked.list.length) return ranked;
        }
        return this._page(op.subjects || [], page);
    }

    // Titre d'une collection (les cartes HOME_CATEGORY n'en portent pas :
    // l'affiche est le titre, mais la carte de l'app affiche aussi du texte).
    async _rankTitle(id) {
        this._rankTitleCache = this._rankTitleCache || {};
        if (Object.prototype.hasOwnProperty.call(this._rankTitleCache, id)) {
            return this._rankTitleCache[id];
        }
        try {
            var res = await new Client().get(
                MB_H5_API + "/wefeed-h5api-bff/ranking-list/content?id=" + encodeURIComponent(id)
                    + "&page=1&perPage=1",
                this._h(this._prefLang())
            );
            var j; try { j = JSON.parse(res.body); } catch (_) { j = null; }
            var t = (j && j.code === 0 && j.data && j.data.title) || "";
            if (t) this._rankTitleCache[id] = t;
            return t;
        } catch (_) { return ""; }
    }

    async _customItems(op) {
        var items = (op && op.customData && op.customData.items) || [];
        var out = [], pending = [], self = this;
        for (var i = 0; i < items.length; i++) {
            var it = items[i] || {};
            if (it.subject && typeof it.subject === "object") {
                out.push(this._toItem(it.subject));
                continue;
            }
            if (it.deepLinkType === "HOME_CATEGORY" && it.url && String(it.url) !== "0") {
                var entry = this._collectionItem(
                    it.title,
                    (it.image && it.image.url) || "",
                    "rank_" + it.url,
                    ""
                );
                out.push(entry);
                if (!it.title && pending.length < 16) pending.push({ entry: entry, id: String(it.url) });
                continue;
            }
            if (it.subjectId && String(it.subjectId) !== "0") out.push(this._toItem(it));
        }
        for (var p = 0; p < pending.length; p += 5) {
            await Promise.all(pending.slice(p, p + 5).map(function(b) {
                return self._rankTitle(b.id).then(function(t) {
                    if (t) b.entry.name = t;
                });
            }));
        }
        for (var k = 0; k < out.length; k++) {
            if (!out[k].name || out[k].name === "Collection") out[k].name = "Collection " + (k + 1);
        }
        return out;
    }

    async _customSection(ref, page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "CUSTOM", ref.slug, ref.index);
        return { list: await this._customItems(op), hasNextPage: false };
    }

    async _appointmentSection(ref, page) {
        if (page > 1) return { list: [], hasNextPage: false };
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "APPOINTMENT_LIST", ref.slug, ref.index);
        var subjects = (op && op.subjects) || [];
        var out = [];
        for (var i = 0; i < subjects.length; i++) out.push(this._toItem(subjects[i]));
        return { list: out, hasNextPage: false };
    }

    async _liveSection(ref, page) {
        var data = await this._fetchHomeRaw();
        var op = this._findOp(data, "SPORT_LIVE", ref.slug, ref.index, true);
        var sport = "";
        if (op && op.url) {
            var sm = /sportType=([a-z0-9_-]+)/i.exec(op.url);
            if (sm) sport = sm[1].toLowerCase();
        }
        return this._sportsMatches(sport, page);
    }

    async _opSection(index, page) {
        var data = await this._fetchHomeRaw();
        var ops = this._ops(data);
        var op = ops[index];
        if (!op) return { list: [], hasNextPage: false };
        if (op.type === "SUBJECTS_MOVIE" || op.type === "APPOINTMENT_LIST") {
            return this._page(op.subjects || [], page);
        }
        if (op.type === "CUSTOM") return { list: await this._customItems(op), hasNextPage: false };
        if (op.type === "SPORT_LIVE") {
            var sport = "";
            var sm = /sportType=([a-z0-9_-]+)/i.exec(op.url || "");
            if (sm) sport = sm[1].toLowerCase();
            return this._sportsMatches(sport, page);
        }
        if (op.type === "BANNER") return this._heroSection();
        if (op.type === "FILTER") {
            var filters = op.filters || [];
            if (filters.length) return this._filterSection(this._slug(filters[0].title), page);
        }
        return { list: [], hasNextPage: false };
    }

    async _forYouSection(page) {
        var fy = await this._apiFilter(0, page, { sort: "ForYou" }, this._prefLang());
        if (fy && fy.list.length) {
            var keep = [];
            for (var i = 0; i < fy.list.length; i++) {
                if (this._itemSubjectType(fy.list[i]) !== 6) keep.push(fy.list[i]);
            }
            if (keep.length) fy.list = keep;
            return fy;
        }
        return (await this._trendingSection(page)) || { list: [], hasNextPage: false };
    }

    async _catalogueSection(page) {
        var res = await this._apiFilter(0, page, { sort: "Latest" }, this._prefLang());
        if (res && res.list.length) return res;
        var cat = await this._apiCatalog(page, "", "0", "", "", this._prefLang());
        if (cat !== null) return cat;
        return this._page(await this._fetchHome(), page);
    }

    // ── Point d'entrée des sections ───────────────────────────────
    async getCustomList(listId, page) {
        var id = String(listId || "");
        var p  = (page && page > 0) ? page : 1;

        if (id === "hero" || id === "carousel") return this._heroSection();
        if (id === "browse")     return this._browseSection();
        if (id === "categories") return this._categoriesSection();
        if (id === "platforms")  return this._platformsSection();
        if (id === "comingsoon" || id === "coming_soon") return this._comingSoonSection(p);
        if (id === "catalogue")  return this._catalogueSection(p);
        if (id === "live_football") return this._sportsMatches("football", p);
        if (id === "live_all")      return this._sportsMatches("", p);
        if (id === "foryou" || id === "trending") return this._forYouSection(p);

        if (id.indexOf("rank_") === 0)       return this._rankingSection(id.substring(5), p);
        if (id.indexOf("filter_") === 0)     return this._filterSection(id.substring(7), p);
        if (id.indexOf("tab_") === 0)        return this._tabSection(id.substring(4), p);
        if (id.indexOf("platform_") === 0)   return this._platformSection(id.substring(9), p);
        if (id.indexOf("search_tab:") === 0) return this._searchTabSection(id, p);

        var ref = this._sectionRef(id);
        if (ref) {
            if (ref.kind === "s") return this._railSection(ref, p);
            if (ref.kind === "c") return this._customSection(ref, p);
            if (ref.kind === "l") return this._liveSection(ref, p);
            if (ref.kind === "a") return this._appointmentSection(ref, p);
        }

        var legacy = /^op_(\d+)$/.exec(id);
        if (legacy) return this._opSection(parseInt(legacy[1], 10), p);

        return { list: [], hasNextPage: false };
    }

    async getPopular(page) {
        var res = await this._apiFilter(0, page, { sort: "Rating" }, this._prefLang());
        if (res && res.list.length) return res;
        var cat = await this._apiCatalog(page, "", "0", "", "", this._prefLang());
        if (cat !== null) return cat;
        return this._page(await this._fetchHome(), page);
    }

    async getLatestUpdates(page) {
        var res = await this._apiFilter(0, page, { sort: "Latest" }, this._prefLang());
        if (res && res.list.length) return res;
        var cat = await this._apiCatalog(page, "", "1", "", "", this._prefLang());
        if (cat !== null) return cat;
        return this._page(this._sortLatest(await this._fetchHome()), page);
    }

    async getSuggestions(query) {
        var q = (query || "").trim();
        if (!q || q.length < 2) return [];
        // /subject/search-suggest est public (pas de jeton requis) et renvoie
        // directement les mots proposés.
        try {
            var res = await new Client().post(
                MB_H5_API + "/wefeed-h5api-bff/subject/search-suggest",
                this._h(this._prefLang()),
                { keyword: q, perPage: 10 }
            );
            var j; try { j = JSON.parse(res.body); } catch (_) {}
            var items = (j && j.code === 0 && j.data && j.data.items) || [];
            var out = [];
            for (var i = 0; i < items.length && out.length < 8; i++) {
                var word = (items[i] && items[i].word) || "";
                if (word && out.indexOf(word) < 0) out.push(word);
            }
            if (out.length) return out;
        } catch (_) {}
        try {
            var fallback = await this._apiSearch(q, 1, "", "", "", "", this._prefLang());
            if (!fallback || !fallback.list) return [];
            var names = [];
            for (var k = 0; k < fallback.list.length && k < 8; k++) {
                var nm = fallback.list[k].name || "";
                if (nm) names.push(nm);
            }
            return names;
        } catch (_) { return []; }
    }

    // ── Filtre les résultats avec tags de langue étrangère ──────────
    _filterLangResults(list, lang) {
        var LANG_TAGS = {
            "hi": ["hindi"],
            "ar": ["arabic", "arab"],
            "tl": ["tagalog", "filipino"],
            "tr": ["turkish", "turc"],
            "ta": ["tamil"],
            "te": ["telugu"],
            "ms": ["malay"],
            "id": ["indonesian"],
            "zh": ["chinese", "mandarin", "cantonese"],
            "ko": ["korean"],
            "ja": ["japanese"],
            "pt": ["portuguese", "portugues", "ptbr"],
            "es": ["spanish", "espa\u00F1ol", "espanol", "esla"],
            "fr": ["french", "fran\u00E7ais", "francais", "version fran"],
            "de": ["german", "deutsch"],
            "it": ["italian", "italiano"],
            "ru": ["russian"]
        };
        var foreignTags = [];
        for (var code in LANG_TAGS) {
            if (code !== lang) {
                foreignTags = foreignTags.concat(LANG_TAGS[code]);
            }
        }
        var filtered = [];
        for (var i = 0; i < list.length; i++) {
            var name      = (list[i].name || "").toLowerCase();
            var bracketRe = /\[([^\]]+)\]/g, m, hasForeign = false;
            while ((m = bracketRe.exec(name)) !== null) {
                var tag = m[1].trim();
                for (var t = 0; t < foreignTags.length; t++) {
                    if (tag.indexOf(foreignTags[t]) >= 0) { hasForeign = true; break; }
                }
                if (hasForeign) break;
            }
            if (!hasForeign) filtered.push(list[i]);
        }
        return filtered.length > 0 ? filtered : list;
    }

    async search(query, page, filterList) {
        var lang    = this._prefLang();
        var filters = this._readFilters(filterList);
        var q       = (query || "").trim();

        if (!q) {
            // Parcours par filtres : POST /subject/filter respecte
            // genre, pays, année, tri et la pagination.
            var res = await this._apiFilter(filters.channelId, page, filters, lang);
            if (res === null && lang !== "en") {
                res = await this._apiFilter(filters.channelId, page, filters, "en");
            }
            if (res === null) {
                res = await this._apiFilter(filters.channelId, page, { sort: filters.sort }, lang);
            }
            if (res === null) {
                throw new Error("Catalogue indisponible \u2014 v\u00E9rifiez votre connexion ou r\u00E9essayez.");
            }
            return res;
        }

        // Recherche texte : l'API n'accepte que le type de sujet.
        var typeVal = "";
        if (filters.channelId === 1) typeVal = "1";
        else if (filters.channelId === 2) typeVal = "2";
        else if (filters.channelId === 7) typeVal = "7";

        var found = await this._apiSearch(q, page, typeVal, "", "", "", lang);
        if (found === null && lang !== "en") {
            found = await this._apiSearch(q, page, typeVal, "", "", "", "en");
        }
        if (found === null) {
            throw new Error("Recherche indisponible \u2014 v\u00E9rifiez votre connexion ou r\u00E9essayez.");
        }
        if (found.list && found.list.length && lang !== "en") {
            found.list = this._filterLangResults(found.list, lang);
        }
        found.list = this._filterSearchResults(found.list, filters);
        return found;
    }

    // ── Détails d'un titre ─────────────────────────────────────────
    async getDetail(url) {
        var payload;
        try { payload = JSON.parse(url); } catch (_) { payload = {}; }
        // Match en direct : la fiche n'a pas de ressource à interroger, le
        // flux est déjà dans le lien (playPath) — on rend un « épisode » qui
        // pointe dessus.
        if (payload.kind === "live") {
            var liveChapters = [];
            if (payload.playPath) {
                liveChapters.push({
                    name:       "\u25B6 Regarder le direct",
                    url:        JSON.stringify(payload),
                    uploadDate: ""
                });
            }
            var liveDesc = payload.league || "";
            if (!payload.playPath) liveDesc = (liveDesc ? liveDesc + " · " : "") + "Flux disponible au coup d'envoi";
            return {
                name:        payload.title || "Match en direct",
                imageUrl:    payload.image || "",
                description: liveDesc,
                genre:       ["Sport"],
                status:      0,
                chapters:    liveChapters
            };
        }

        var subjectId   = payload.subjectId   || "";
        var detailPath  = payload.detailPath  || "";
        var subjectType = payload.subjectType || 1;

        if (!subjectId && !detailPath) {
            return { name: "Unknown", imageUrl: "", description: "", genre: [], status: 0, chapters: [] };
        }

        var params = [];
        if (detailPath) {
            params.push("detailPath=" + encodeURIComponent(detailPath)
                + (subjectId ? "&subjectId=" + encodeURIComponent(subjectId) : ""));
        }
        if (subjectId) params.push("subjectId=" + encodeURIComponent(subjectId));

        // Certaines régions refusent la paire jeton de session +
        // X-Client-Token : on réessaie avec un seul des deux.
        var variants = [
            function(h) { return h; },
            function(h) { var c = Object.assign({}, h); delete c["Authorization"]; return c; },
            function(h) { var c = Object.assign({}, h); delete c["X-Client-Token"]; return c; }
        ];
        var j = null, lastCode = 0;
        for (var pi = 0; pi < params.length; pi++) {
            for (var vi = 0; vi < variants.length; vi++) {
                try {
                    var res = await new Client().get(
                        MB_H5_API + "/wefeed-h5api-bff/detail?" + params[pi],
                        variants[vi](this._h(this._prefLang(), detailPath))
                    );
                    try { j = JSON.parse(res.body); } catch (_) { j = null; }
                } catch (_) { j = null; }
                if (j && j.code === 0 && j.data && j.data.subject) break;
                if (j && j.code) lastCode = j.code;
            }
            if (j && j.code === 0 && j.data && j.data.subject) break;
        }

        if (!j || j.code !== 0 || !j.data || !j.data.subject) {
            if (lastCode === 403) {
                throw new Error("D\u00E9tails indisponibles (403) \u2014 r\u00E9essayez ou changez de r\u00E9gion.");
            }
            throw new Error("D\u00E9tails indisponibles \u2014 v\u00E9rifiez votre connexion ou r\u00E9essayez.");
        }

        var s    = j.data.subject;
        var res2 = j.data.resource || {};
        var genres = [];
        var gparts = (s.genre || "").split(",");
        for (var i = 0; i < gparts.length; i++) { var gp = gparts[i].trim(); if (gp) genres.push(gp); }
        if (s.countryName) genres.push(s.countryName);

        var desc = s.description || "";
        if (s.imdbRatingValue && parseFloat(s.imdbRatingValue) > 0) {
            desc += "\n\n\u2B50 IMDb " + s.imdbRatingValue;
        }

        var realId   = s.subjectId  != null ? String(s.subjectId)  : subjectId;
        var realDp   = s.detailPath || detailPath || "";
        var realType = s.subjectType || subjectType;
        var seasons  = (res2.seasons) ? res2.seasons : [];
        var chapters = [], isMovie = (realType === 1) || !seasons.length;

        // ── Langues disponibles via subject.dubs du détail ───────────
        // subject.dubs liste toutes les versions audio disponibles.
        // Si un dub n'a pas son propre subjectId, on réutilise celui du sujet courant.
        // IMPORTANT : on garde TOUTES les entrées (pas de filtre type=0 strict,
        // pas de skip subjectId null) pour ne pas perdre les versions FR/ES/etc.
        var prefLangCode = this._prefLang();
        var langs = [];
        var seenDubCode = {};
        var subjDubs = s.dubs || [];
        for (var di = 0; di < subjDubs.length; di++) {
            var dubEntry = subjDubs[di];
            // type 1 = sous-titres uniquement → on les garde quand même si pas d'autre option
            var dubCode = (dubEntry.lanCode || "").toLowerCase();
            if (!dubCode || seenDubCode[dubCode]) continue;
            seenDubCode[dubCode] = 1;
            // Si le dub n'a pas son propre subjectId/detailPath → réutiliser ceux du sujet courant
            var dubSid = (dubEntry.subjectId != null) ? String(dubEntry.subjectId) : realId;
            var dubDp  = dubEntry.detailPath || realDp;
            langs.push({
                code:       dubCode,
                label:      mbNormalizeLanName(dubCode, dubEntry.lanName),
                subjectId:  dubSid,
                detailPath: dubDp
            });
        }
        // Fallback : si aucun dub listé, utiliser le titre courant
        if (!langs.length) {
            langs.push({ code: prefLangCode, label: mbLangTag(prefLangCode), subjectId: realId, detailPath: realDp });
        }
        // Langue préférée en premier
        for (var lo = 1; lo < langs.length; lo++) {
            if (langs[lo].code === prefLangCode) { langs.unshift(langs.splice(lo, 1)[0]); break; }
        }

        // Series : toutes les langues × tous les épisodes
        // Pas de deduplication S×E : chaque langue génère ses propres entrées,
        // l'utilisateur change de langue via le sélecteur scanlator.
        for (var li = 0; li < langs.length; li++) {
            var lg = langs[li];
            if (isMovie) {
                chapters.push({
                    name:       "\u25B6 Regarder" + (langs.length > 1 ? " — " + lg.label : ""),
                    url:        JSON.stringify({ subjectId: lg.subjectId, detailPath: lg.detailPath, se: 0, ep: 0, dub: lg.code }),
                    dateUpload: s.releaseDate || "",
                    scanlator:  lg.code + "|" + lg.label
                });
            } else {
                for (var si = 0; si < seasons.length; si++) {
                    var season = seasons[si];
                    var seNum  = season.se || (si + 1);
                    var maxEp  = season.maxEp || 0;
                    // Forme d'API plus récente : maxEp reste à 0 et le nombre
                    // d'épisodes vit dans resolutions[].epNum (ou dans allEp).
                    // Sans ce repli la fiche sortait avec zéro épisode et
                    // l'application n'avait qu'une affiche à montrer.
                    if (!maxEp) {
                        var rs = season.resolutions || [];
                        for (var ri = 0; ri < rs.length; ri++) {
                            var rn = parseInt(rs[ri] && rs[ri].epNum, 10);
                            if (rn > maxEp) maxEp = rn;
                        }
                    }
                    if (!maxEp && season.allEp) {
                        var epNums = String(season.allEp).match(/\d+/g) || [];
                        for (var ni = 0; ni < epNums.length; ni++) {
                            var en = parseInt(epNums[ni], 10);
                            if (en > maxEp) maxEp = en;
                        }
                    }
                    for (var ep = 1; ep <= maxEp; ep++) {
                        chapters.push({
                            name:       "S" + seNum + " E" + ep,
                            url:        JSON.stringify({ subjectId: lg.subjectId, detailPath: lg.detailPath, se: seNum, ep: ep, dub: lg.code }),
                            dateUpload: "",
                            scanlator:  lg.code + "|" + lg.label
                        });
                    }
                }
            }
        }
        // Filet de sécurité : une fiche sans aucun épisode ne propose rien à
        // lancer, l'application n'affiche alors que l'affiche. On expose au
        // moins le flux direct pour que le bouton Lecture existe.
        if (!chapters.length) {
            chapters.push({
                name:       "\u25B6 Regarder",
                url:        JSON.stringify({ subjectId: realId, detailPath: realDp, se: 0, ep: 0, dub: prefLangCode }),
                dateUpload: s.releaseDate || "",
                scanlator:  prefLangCode + "|" + mbLangTag(prefLangCode)
            });
        }
        var dirList    = s.directorList || s.directors || [];
        var dirName    = dirList.length > 0
            ? (dirList[0].name || dirList[0].directorName || "").trim() : "";
        var castList   = s.castList || s.actors || [];
        var actorNames = castList.slice(0, 4)
            .map(function(a) { return (a.name || a.actorName || "").trim(); })
            .filter(function(n) { return n.length > 0; });
        var artistParts = dirName ? [dirName].concat(actorNames) : actorNames;
        var releaseYear = s.releaseDate ? s.releaseDate.substring(0, 4) : "";
        // Country: embed as last genre with · prefix so the app can split it
        var country = (s.country || s.areaName || s.countryName || "").trim();
        if (country) genres.push("·" + country);
        return {
            name:        s.title || "Unknown",
            imageUrl:    this._cover(s),
            description: desc,
            genre:       genres,
            status:      isMovie ? 1 : 0,
            chapters:    chapters,
            author:      releaseYear,
            artist:      artistParts.join(", ")
        };
    }

    // yes for you yes
    // ── Titres similaires (Pour vous) ────────────────────────────
    // Native mobile BFF: /subject-api/detail-rec (recommandations éditorialisées)
    // Fallback: /subject-api/play-related-rec puis H5 /detail/similar
    async getRecommendations(url) {
        var payload;
        try { payload = JSON.parse(url); } catch (_) { payload = {}; }
        var subjectId  = String(payload.subjectId  || "");
        var detailPath = payload.detailPath || "";
        if (!subjectId && !detailPath) return [];
        await this._autoLogin();

        var ENDPOINTS = [
            // 1. Recommandations détail (native mobile)
            "/wefeed-mobile-bff/subject-api/detail-rec?subjectId=" + encodeURIComponent(subjectId)
                + (detailPath ? "&detailPath=" + encodeURIComponent(detailPath) : "") + "&pageNum=1&pageSize=24",
            // 2. Recommandations post-lecture (native mobile)
            "/wefeed-mobile-bff/subject-api/play-related-rec?subjectId=" + encodeURIComponent(subjectId)
                + (detailPath ? "&detailPath=" + encodeURIComponent(detailPath) : "") + "&pageNum=1&pageSize=24",
            // 3. Fallback H5 similar
            "/wefeed-h5api-bff/detail/similar?subjectId=" + encodeURIComponent(subjectId)
                + (detailPath ? "&detailPath=" + encodeURIComponent(detailPath) : ""),
        ];

        var j = null;
        for (var ei = 0; ei < ENDPOINTS.length; ei++) {
            var baseApi = (ei < 2) ? MB_MOBILE_API : MB_H5_API;
            try {
                var res = await new Client().get(baseApi + ENDPOINTS[ei], this._h(this._prefLang(), detailPath));
                var parsed; try { parsed = JSON.parse(res.body); } catch (_) {}
                if (parsed && parsed.code === 0 && parsed.data) {
                    var items = parsed.data.subjects || parsed.data.list || parsed.data.recList || [];
                    if (items.length > 0) { j = items; break; }
                }
            } catch (_) {}
        }

        if (!j || j.length === 0) return [];
        var result = [];
        for (var i = 0; i < j.length; i++) {
            var s = j[i];
            var sid = s.subjectId != null ? String(s.subjectId) : "";
            var dp  = s.detailPath || "";
            result.push({
                name:        s.title || s.name || "Unknown",
                imageUrl:    this._cover(s),
                description: [
                    s.score   ? "\u2605 " + s.score : null,
                    s.releaseDate ? s.releaseDate.substring(0, 4) : null,
                    s.description || s.desc || null
                ].filter(Boolean).join("  \u2022  "),
                link: JSON.stringify({ subjectId: sid, detailPath: dp, subjectType: s.subjectType || 1 })
            });
        }
        return result;
    }

    // yes comments yes
    // ── Commentaires / Avis ───────────────────────────────────────
    // Native mobile BFF: GET /wefeed-mobile-bff/comment/list
    // Params: subjectId, pageNum, pageSize, commentType=1
    // Response: { code:0, data: { commentList:[{commentId,userId,nickName,avatar,content,
    //             likeCount,subCommentCount,createTime,score}], hasMore, total } }
    async getComments(url) {
        var payload;
        try { payload = JSON.parse(url); } catch (_) { payload = {}; }
        var subjectId  = String(payload.subjectId  || "");
        var detailPath = payload.detailPath || "";
        var page       = parseInt(payload.page, 10) || 1;
        if (!subjectId && !detailPath) return [];
        await this._autoLogin();

        var qp = "pageNum=" + page + "&pageSize=20&commentType=1";
        if (subjectId) qp += "&subjectId=" + encodeURIComponent(subjectId);
        if (detailPath) qp += "&detailPath=" + encodeURIComponent(detailPath);

        var j = null;
        // Essai sur chaque serveur natif
        for (var si = 0; si < MB_MOBILE_SERVERS.length; si++) {
            try {
                // Variantes d'endpoint selon la version de l'app native
                var CMT_EPS = [
                    "/wefeed-mobile-bff/comment/list",
                    "/wefeed-mobile-bff/comment-api/comment/list",
                    "/wefeed-mobile-bff/subject-api/comment/list"
                ];
                for (var ce = 0; ce < CMT_EPS.length; ce++) {
                    var res = await new Client().get(
                        MB_MOBILE_SERVERS[si] + CMT_EPS[ce] + "?" + qp,
                        this._h(this._prefLang(), detailPath)
                    );
                    var parsed; try { parsed = JSON.parse(res.body); } catch (_) { continue; }
                    if (parsed && parsed.code === 0 && parsed.data) {
                        j = parsed.data; break;
                    }
                }
                if (j) break;
            } catch (_) {}
        }

        // Fallback H5 review/list si mobile BFF échoue
        if (!j) {
            var h5qp = (subjectId ? "subjectId=" + encodeURIComponent(subjectId) : "detailPath=" + encodeURIComponent(detailPath))
                + "&page=" + page + "&pageSize=20";
            try {
                var h5res = await new Client().get(
                    MB_H5_API + "/wefeed-h5api-bff/review/list?" + h5qp,
                    this._h(this._prefLang(), detailPath)
                );
                var h5parsed; try { h5parsed = JSON.parse(h5res.body); } catch (_) {}
                if (h5parsed && h5parsed.code === 0 && h5parsed.data) {
                    j = h5parsed.data;
                }
            } catch (_) {}
        }

        if (!j) return [];
        var items = j.commentList || j.list || j.reviewList || j.data || [];
        var result = [];
        for (var i = 0; i < items.length; i++) {
            var r = items[i];
            // Format date: timestamp ms → readable ou string brut
            var rawDate = r.createTime || r.date || r.pubTime || "";
            var dateStr = rawDate;
            if (rawDate && !isNaN(Number(rawDate))) {
                var d = new Date(Number(rawDate));
                dateStr = d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
            }
            // Score : entier 1-10 ou -1 si absent
            var score = -1;
            if (r.score != null && r.score !== "") score = parseFloat(r.score);
            else if (r.rating != null) score = parseFloat(r.rating);
            // Likes / réponses en suffixe du contenu
            var meta = [];
            if (r.likeCount > 0) meta.push("\uD83D\uDC4D " + r.likeCount);
            if (r.subCommentCount > 0) meta.push("\uD83D\uDCAC " + r.subCommentCount);
            var content = (r.content || r.review || "").trim();
            if (meta.length) content = content + "  " + meta.join("  ");
            result.push({
                author:  r.nickName || r.userName || r.authorName || "Anonymous",
                content: content,
                date:    dateStr,
                score:   score
            });
        }
        return result;
    }

    // ── Lecture : API native app (api3→api8), fallback H5 ─────────
    // PARALLÈLE : tous les serveurs sont interrogés simultanément.
    // Le premier à répondre avec code=0 + hasResource=true est utilisé.
    // Évite le timeout séquentiel (6×7s = 42s > limite 40s).
    async _fetchPlay(subjectId, detailPath, se, ep, lang) {
        var playPath = "/wefeed-mobile-bff/subject-api/play-info"
            + "?subjectId=" + encodeURIComponent(subjectId)
            + "&se=" + se + "&ep=" + ep
            + (detailPath ? "&detailPath=" + encodeURIComponent(detailPath) : "");

        var self  = this;
        var hdrs  = this._h(lang, detailPath);

        // ── Fast-path : si un serveur a déjà répondu dans cette session, on l'essaie
        //    seul d'abord (1.5 s). S'il répond → gain immédiat. Sinon → parallèle complet.
        var _cachedSrv = MB_MOBILE_API;
        if (_cachedSrv !== MB_MOBILE_SERVERS[0]) {
            var _fastResult = await new Promise(function(resolve) {
                var _fastDone = false;
                var _fastTimer = setTimeout(function() { if (!_fastDone) { _fastDone = true; resolve(null); } }, 1500);
                new Client().get(_cachedSrv + playPath, hdrs).then(function(mRes) {
                    if (_fastDone) return;
                    var mJ = null; try { mJ = JSON.parse(mRes.body); } catch (_) {}
                    _fastDone = true; clearTimeout(_fastTimer);
                    resolve((mJ && mJ.code === 0 && mJ.data && mJ.data.hasResource) ? mJ : null);
                }, function() { if (!_fastDone) { _fastDone = true; clearTimeout(_fastTimer); resolve(null); } });
            });
            if (_fastResult) return _fastResult;
        }

        // ── Requêtes parallèles — prend la première réponse valide ───
        // Timeout de sécurité (3s) : si des serveurs TCP-raccrochent sans répondre,
        // on bascule immédiatement sur le fallback H5. Les serveurs qui répondent vite
        // résolvent bien avant ce timer; 3s couvre les lenteurs réseau normales.
        var mResult = await new Promise(function(resolve) {
            var done    = false;
            var pending = MB_MOBILE_SERVERS.length;
            var safetyTimer = setTimeout(function() {
                if (!done) { done = true; resolve(null); }
            }, 3000);
            function settle() {
                if (--pending === 0 && !done) { clearTimeout(safetyTimer); resolve(null); }
            }
            MB_MOBILE_SERVERS.forEach(function(srv) {
                new Client().get(srv + playPath, hdrs).then(function(mRes) {
                    var mJ = null;
                    try { mJ = JSON.parse(mRes.body); } catch (_) {}
                    if (!done && mJ && mJ.code === 0 && mJ.data && mJ.data.hasResource) {
                        done = true;
                        clearTimeout(safetyTimer);
                        MB_MOBILE_API = srv;
                        resolve(mJ);
                    } else {
                        settle();
                    }
                }, function() {
                    settle(); // Erreur réseau pour ce serveur
                });
            });
        });

        if (mResult) return mResult;

        // ── Fallback H5 API (moins de qualités, pas de dubsList) ──────
        var h5Url = MB_H5_API + "/wefeed-h5api-bff/subject/play"
            + "?subjectId=" + encodeURIComponent(subjectId)
            + "&se=" + se + "&ep=" + ep
            + "&detailPath=" + encodeURIComponent(detailPath || "");
        try {
            var fRes = await new Client().get(h5Url, this._h(lang, detailPath));
            return JSON.parse(fRes.body);
        } catch (_) { return null; }
    }

    // ── Sous-titres bilingues ─────────────────────────────────────
    _parseSubCues(text) {
        var norm = String(text || "").replace(/\r/g, ""), cues = [];
        var re = /(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})[^\n]*\n([\s\S]*?)(?=\n\s*\n|\n?\d+\s*\n\d{2}:\d{2}:\d{2}[,.]\d{3}|$)/g;
        var m;
        while ((m = re.exec(norm)) !== null) {
            var body = m[3].replace(/\n+$/, "").trim();
            if (body) cues.push({ start: m[1].replace(".", ","), end: m[2].replace(".", ","), text: body });
        }
        return cues;
    }
    _cueMs(t) {
        var p = t.split(/[:,]/);
        return (+p[0]) * 3600000 + (+p[1]) * 60000 + (+p[2]) * 1000 + (+p[3]);
    }
    _mergeBilingual(primaryText, secondaryText) {
        var a = this._parseSubCues(primaryText), b = this._parseSubCues(secondaryText);
        if (!a.length) return null;
        var out = [];
        for (var i = 0; i < a.length; i++) {
            var sm = this._cueMs(a[i].start), best = null, bd = 1500;
            for (var k = 0; k < b.length; k++) {
                var d = Math.abs(this._cueMs(b[k].start) - sm);
                if (d < bd) { bd = d; best = b[k]; }
            }
            out.push((i + 1) + "\n" + a[i].start + " --> " + a[i].end + "\n" +
                a[i].text + (best ? "\n" + best.text : "") + "\n");
        }
        return out.join("\n");
    }

    // L'API renvoie la bande-annonce (23 s, ~800 Ko) quand le flux complet
    // n'est pas servi — titre absent du catalogue régional, droits manquants.
    // La lire donnait l'impression que le lecteur affichait une image fixe.
    async _isTrailerOnly(subjectId, detailPath, streams, hls) {
        if ((hls && hls.length) || !streams || !streams.length) return false;
        var st   = streams[0];
        var size = parseInt(st.size, 10) || 0;
        var dur  = parseInt(st.duration, 10) || 0;
        if (!size || size > 3 * 1024 * 1024 || dur > 120) return false;
        try {
            var res = await new Client().get(
                MB_H5_API + "/wefeed-h5api-bff/detail?detailPath=" + encodeURIComponent(detailPath || "")
                    + (subjectId ? "&subjectId=" + encodeURIComponent(subjectId) : ""),
                this._h(this._prefLang(), detailPath)
            );
            var j = JSON.parse(res.body);
            var tv = j && j.data && j.data.subject && j.data.subject.trailer && j.data.subject.trailer.videoAddress;
            return !!(tv && tv.url && tv.url === st.url);
        } catch (_) {
            return false;
        }
    }

    // ── Lecture vidéo ─────────────────────────────────────────────
    async getVideoList(url) {
        var payload;
        try { payload = JSON.parse(url); } catch (_) { throw new Error("URL de chapitre invalide"); }

        // Match en direct (section sport) : l'API fournit un HLS signé.
        if (payload.kind === "live") {
            var liveUrl = payload.playPath || "";
            if (!liveUrl) {
                throw new Error("Pas de flux pour ce match (terminé ou pas encore commencé).");
            }
            return [{
                url:         liveUrl,
                originalUrl: liveUrl,
                quality:     "Direct" + (payload.league ? " · " + payload.league : ""),
                headers:     { "Referer": "https://sportsnow.top/", "Origin": "https://sportsnow.top" },
                subtitles:   []
            }];
        }

        var subjectId  = payload.subjectId  || "";
        var detailPath = payload.detailPath || "";
        var se  = (payload.se  !== undefined) ? payload.se  : 0;
        var ep  = (payload.ep  !== undefined) ? payload.ep  : 0;
        // Langue du doublage choisie via la box langue (scanlator) — prioritaire
        var chapterDub = (payload.dub || "").toLowerCase();
        if (!subjectId) throw new Error("subjectId manquant dans l'URL de chapitre");

        var lang = chapterDub || this._prefLang();
        var j    = await this._fetchPlay(subjectId, detailPath, se, ep, lang);

        // Retry en anglais si la lang demandée n'a pas de ressource
        if ((!j || j.code !== 0 || !j.data || !j.data.hasResource) && lang !== "en") {
            var retry = await this._fetchPlay(subjectId, detailPath, se, ep, "en");
            if (retry && retry.code === 0 && retry.data && retry.data.hasResource) j = retry;
        }

        if (!j || j.code !== 0 || !j.data) {
            if (j && j.code === 403) throw new Error("Contenu g\u00E9o-bloqu\u00E9 — activez le bypass r\u00E9gion dans les param\u00E8tres de la source.");
            if (j && j.code === 401) throw new Error("Authentification requise.");
            throw new Error("Aucun flux disponible. (code=" + (j ? j.code : "err") + ")");
        }
        var data = j.data;
        if (!data.hasResource) throw new Error("\u00C9pisode non disponible pour le moment.");
        if (await this._isTrailerOnly(subjectId, detailPath, data.streams, data.hls)) {
            throw new Error("Seule la bande-annonce est disponible pour ce titre : "
                + "le flux complet est bloqu\u00E9 dans votre r\u00E9gion ou pas encore publi\u00E9.");
        }

        var refHdrs   = { "Referer": detailPath ? (MB_ORIG + "/movies/" + detailPath) : MB_ORIG + "/" };
        var prefSub   = this._prefSub();
        var prefDub   = chapterDub || this._prefDub();
        var bilingual = this._prefBilingual();
        var prefSub2  = this._prefBilingual2();
        var subtitles = [];

        // ── Sous-titres ─────────────────────────────────────────────
        try {
            var stream = (data.hls && data.hls[0]) ? data.hls[0]
                       : (data.streams && data.streams[0] ? data.streams[0] : null);
            if (stream && stream.id) {
                var fmt = (data.hls && data.hls.length) ? "HLS" : "MP4";

                // Captions : API native d'abord, fallback H5
                var cRes = null;
                try {
                    var capMUrl = MB_MOBILE_API + "/wefeed-mobile-bff/subject-api/get-stream-captions"
                        + "?streamId=" + stream.id
                        + "&subjectId=" + encodeURIComponent(subjectId)
                        + "&detailPath=" + encodeURIComponent(detailPath || "");
                    var cMRes = await new Client().get(capMUrl, this._h(lang, detailPath));
                    var cMJ; try { cMJ = JSON.parse(cMRes.body); } catch (_) {}
                    if (cMJ && cMJ.code === 0) cRes = cMRes;
                } catch (_) {}
                if (!cRes) {
                    var capUrl = MB_H5_API + "/wefeed-h5api-bff/subject/caption"
                        + "?format=" + fmt + "&id=" + stream.id
                        + "&subjectId=" + encodeURIComponent(subjectId)
                        + "&detailPath=" + encodeURIComponent(detailPath || "");
                    try { cRes = await new Client().get(capUrl, this._h(lang, detailPath)); } catch (_) {}
                }

                if (cRes) {
                    var cj; try { cj = JSON.parse(cRes.body); } catch (_) {}
                    if (cj && cj.code === 0 && cj.data && cj.data.captions) {
                        var caps = cj.data.captions;
                        for (var ci = 0; ci < caps.length; ci++) {
                            var c = caps[ci];
                            if (c && c.url) subtitles.push({
                                file:  c.url,
                                label: c.lanName || c.lan || "Sub",
                                lan:   (c.lan || "").toLowerCase()
                            });
                        }
                        // Langue préférée en tête
                        if (prefSub) {
                            for (var ssi = 0; ssi < subtitles.length; ssi++) {
                                if ((subtitles[ssi].lan || subtitles[ssi].label || "").toLowerCase().indexOf(prefSub) >= 0) {
                                    subtitles.unshift(subtitles.splice(ssi, 1)[0]); break;
                                }
                            }
                        }
                        // Mode bilingue (merge SRT)
                        if (bilingual && subtitles.length >= 2) {
                            var findL = function(l) {
                                for (var x = 0; x < subtitles.length; x++) {
                                    if ((subtitles[x].lan || subtitles[x].label || "").toLowerCase().indexOf(l) >= 0) return subtitles[x];
                                }
                                return null;
                            };
                            var tA = findL(prefSub) || subtitles[0];
                            var tB = findL(prefSub2) || (subtitles[1] !== tA ? subtitles[1] : null);
                            if (tA && tB && tA !== tB) {
                                try {
                                    var ta = await new Client().get(tA.file, refHdrs);
                                    var tb = await new Client().get(tB.file, refHdrs);
                                    var mg = this._mergeBilingual(ta.body, tb.body);
                                    if (mg) {
                                        var du = "data:text/plain;charset=utf-8;base64," +
                                            (typeof btoa === "function"
                                                ? btoa(unescape(encodeURIComponent(mg)))
                                                : Buffer.from(mg, "utf-8").toString("base64"));
                                        subtitles.unshift({
                                            file:  du,
                                            label: "\uD83C\uDE34 Bilingue (" + (tA.label || "") + " + " + (tB.label || "") + ")"
                                        });
                                    }
                                } catch (_) {}
                            }
                        }
                    }
                }
            }
        } catch (_) {}

        // ── Étiquette qualité/langue ───────────────────────────────
        function _buildVideoLabel(item, fmt, idx) {
            var LANG = {
                "en":"🇺🇸 English","english":"🇺🇸 English","eng":"🇺🇸 English",
                "fr":"🇫🇷 Français","french":"🇫🇷 Français","fra":"🇫🇷 Français",
                "es":"🇪🇸 Español","spanish":"🇪🇸 Español","spa":"🇪🇸 Español","esl":"🇪🇸 Español",
                "pt":"🇧🇷 Português","ptbr":"🇧🇷 Português","portuguese":"🇧🇷 Português","por":"🇧🇷 Português",
                "de":"🇩🇪 Deutsch","german":"🇩🇪 Deutsch","deu":"🇩🇪 Deutsch","ger":"🇩🇪 Deutsch",
                "it":"🇮🇹 Italiano","italian":"🇮🇹 Italiano","ita":"🇮🇹 Italiano",
                "ja":"🇯🇵 日本語","japanese":"🇯🇵 日本語","jpn":"🇯🇵 日本語",
                "ko":"🇰🇷 한국어","korean":"🇰🇷 한국어","kor":"🇰🇷 한국어",
                "zh":"🇨🇳 中文","chinese":"🇨🇳 中文","zho":"🇨🇳 中文","chi":"🇨🇳 中文",
                "ar":"🇸🇦 عربي","arabic":"🇸🇦 عربي","ara":"🇸🇦 عربي",
                "tr":"🇹🇷 Türkçe","turkish":"🇹🇷 Türkçe","tur":"🇹🇷 Türkçe",
                "ru":"🇷🇺 Русский","russian":"🇷🇺 Русский","rus":"🇷🇺 Русский",
                "hi":"🇮🇳 हिंदी","hindi":"🇮🇳 हिंदी","hin":"🇮🇳 हिंदी",
                "th":"🇹🇭 ไทย","thai":"🇹🇭 ไทย","tha":"🇹🇭 ไทย",
                "vi":"🇻🇳 Tiếng Việt","vietnamese":"🇻🇳 Tiếng Việt","vie":"🇻🇳 Tiếng Việt",
                "id":"🇮🇩 Indonesia","indonesian":"🇮🇩 Indonesia","ind":"🇮🇩 Indonesia",
                "ur":"🇵🇰 اردو","urdu":"🇵🇰 اردو",
                "bn":"🇧🇩 বাংলা","bengali":"🇧🇩 বাংলা",
                "fa":"🇮🇷 فارسی","persian":"🇮🇷 فارسی",
                "sw":"🌍 Kiswahili","swahili":"🌍 Kiswahili",
                "tl":"🇵🇭 Tagalog","tagalog":"🇵🇭 Tagalog","fil":"🇵🇭 Filipino","filipino":"🇵🇭 Filipino",
                "ta":"🇮🇳 Tamil","tamil":"🇮🇳 Tamil","te":"🇮🇳 Telugu","telugu":"🇮🇳 Telugu",
                "esla":"🌎 Español (Latino)","es419":"🌎 Español (Latino)",
                "multi":"🌐 MULTI","original":"🇺🇸 English (VO)"
            };
            var raw = String(item.lan || item.lanCode || item.audioLan || item.lanName || item.language || "")
                .toLowerCase().replace(/[\s\-_]/g, "");
            if (/^pt.{0,2}br$/.test(raw)) raw = "ptbr";
            if (/^es.{0,3}(la|419)$/.test(raw)) raw = "esla";
            var langLabel = LANG[raw] || (item.lanName ? String(item.lanName).trim() : "");

            var DEF = {
                "4k":"4K","uhd":"4K","2k":"2160p",
                "fhd":"1080p","hq":"1080p","od":"1080p","fullhd":"1080p",
                "hd":"720p","sd":"480p","ld":"360p","sq":"360p","fd":"360p","auto":""
            };
            var resRaw = String(item.resolutions || item.resolution || item.definition || item.clarity || item.quality || "")
                .toLowerCase().replace(/p$/, "").replace(/[^0-9a-z]/g, "");
            var RES = {
                "2160":"4K","4k":"4K","uhd":"4K",
                "1080":"1080p","fullhd":"1080p","fhd":"1080p",
                "720":"720p","hd":"720p",
                "480":"480p","sd":"480p",
                "360":"360p","240":"240p","ld":"360p"
            };
            var resLabel = RES[resRaw] || DEF[resRaw] || (/^\d{3,4}$/.test(resRaw) ? resRaw + "p" : "");

            var parts = [];
            if (langLabel) parts.push(langLabel);
            if (resLabel)  parts.push(resLabel);
            if (!parts.length) parts.push(fmt + " " + (idx + 1));
            return parts.join(" \u00B7 ");
        }

        var out  = [];
        var refH = refHdrs;
        var subs = subtitles;

        function reorderDub(list) {
            if (!prefDub || !list || list.length < 2) return list;
            for (var xi = 0; xi < list.length; xi++) {
                if ((list[xi].lan || list[xi].lanName || list[xi].audioLan || "").toLowerCase().indexOf(prefDub) >= 0) {
                    list.unshift(list.splice(xi, 1)[0]); break;
                }
            }
            return list;
        }

        // ── dubsList : API native (doublages avec leurs propres streams) ──
        if (data.dubsList && data.dubsList.length) {
            var dubs = data.dubsList;
            if (prefDub) {
                for (var di = 0; di < dubs.length; di++) {
                    if ((dubs[di].lan || dubs[di].lanName || "").toLowerCase().indexOf(prefDub) >= 0) {
                        dubs.unshift(dubs.splice(di, 1)[0]); break;
                    }
                }
            }
            for (var dubi = 0; dubi < dubs.length; dubi++) {
                var dub        = dubs[dubi];
                var dubLan     = dub.lan     || "";
                var dubLanName = dub.lanName || dub.lan || "";
                var dubHls     = dub.hls || dub.dubs || [];
                for (var dhi = 0; dhi < dubHls.length; dhi++) {
                    var dh = Object.assign({}, dubHls[dhi]);
                    if (!dh.lan)     dh.lan     = dubLan;
                    if (!dh.lanName) dh.lanName = dubLanName;
                    if (dh && dh.url) out.push({
                        url: dh.url, originalUrl: dh.url,
                        quality: _buildVideoLabel(dh, "HLS", dhi),
                        headers: refH, subtitles: subs
                    });
                }
                var dubStreams = dub.streams || [];
                for (var dsi = 0; dsi < dubStreams.length; dsi++) {
                    var ds = Object.assign({}, dubStreams[dsi]);
                    if (!ds.lan)     ds.lan     = dubLan;
                    if (!ds.lanName) ds.lanName = dubLanName;
                    if (ds && ds.url) out.push({
                        url: ds.url, originalUrl: ds.url,
                        quality: _buildVideoLabel(ds, "MP4", dsi),
                        headers: refH, subtitles: subs
                    });
                }
            }
        }

        // ── Flux plats (H5 fallback ou native sans dubsList) ──────────
        if (data.hls && data.hls.length) {
            var hl = reorderDub(data.hls);
            for (var hi = 0; hi < hl.length; hi++) {
                var h2 = hl[hi];
                if (h2 && h2.url) out.push({
                    url: h2.url, originalUrl: h2.url,
                    quality: _buildVideoLabel(h2, "HLS", hi),
                    headers: refH, subtitles: subs
                });
            }
        }
        if (data.streams && data.streams.length) {
            var st = reorderDub(data.streams);
            for (var sti = 0; sti < st.length; sti++) {
                var s2 = st[sti];
                if (s2 && s2.url) out.push({
                    url: s2.url, originalUrl: s2.url,
                    quality: _buildVideoLabel(s2, "MP4", sti),
                    headers: refH, subtitles: subs
                });
            }
        }
        // Fallback minimal
        if (!out.length) {
            if (data.url)     out.push({ url: data.url,     originalUrl: data.url,     quality: "Auto", headers: refH, subtitles: subs });
            if (data.m3u8Url) out.push({ url: data.m3u8Url, originalUrl: data.m3u8Url, quality: "Auto",  headers: refH, subtitles: subs });
        }
        if (!out.length) throw new Error("Aucun flux trouv\u00E9 pour cet \u00E9pisode.");
        return out;
    }

    // ── Filtres de parcours ────────────────────────────────────────
    getFilterList() {
        var genres = ["Action","Adventure","Animation","Biography","Comedy","Crime",
            "Documentary","Drama","Family","Fantasy","Film-Noir","Game-Show","History",
            "Horror","Music","Musical","Mystery","News","Reality-TV","Romance","Sci-Fi",
            "Short","Sport","Talk-Show","Thriller","War","Western","Other"];
        var countries = ["United States","United Kingdom","Korea","Japan","China","India",
            "Thailand","Bangladesh","Egypt","France","Germany","Indonesia","Iraq","Italy",
            "Ivory Coast","Kenya","Lebanon","Mexico","Morocco","Nigeria","Pakistan",
            "Philippines","Russia","Saudi Arabia","South Africa","Spain","Syria",
            "Malaysia","Turkey","Other"];
        var languages = ["Original Audio","English dub","French dub","Hindi dub","Bengali dub",
            "Urdu dub","Punjabi dub","Tamil dub","Telugu dub","Malayalam dub","Kannada dub",
            "Arabic dub","Arabic sub","Tagalog dub","Indonesian dub","Russian dub",
            "Kurdish sub","Spanish dub","Spanish sub","SpanishLatam dub"];

        function options(label, values) {
            var out = [{ type_name: "SelectOption", name: label, value: "" }];
            for (var i = 0; i < values.length; i++) {
                out.push({ type_name: "SelectOption", name: values[i], value: values[i] });
            }
            return out;
        }

        var years = [];
        var current = new Date().getFullYear();
        for (var y = current + 1; y >= 2020; y--) years.push(String(y));
        years.push("2010s", "2000s", "1990s", "1980s", "Other");

        return [
            {
                type_name: "SelectFilter",
                name: "Catalogue",
                state: 0,
                values: [
                    { type_name: "SelectOption", name: "Tout",          value: "" },
                    { type_name: "SelectOption", name: "Films",         value: "1" },
                    { type_name: "SelectOption", name: "Séries",        value: "2" },
                    { type_name: "SelectOption", name: "Anime",         value: "1006" },
                    { type_name: "SelectOption", name: "Shorts",        value: "7" },
                    { type_name: "SelectOption", name: "Kids",          value: "1001" },
                    { type_name: "SelectOption", name: "Nollywood",     value: "1003" },
                    { type_name: "SelectOption", name: "Musique",       value: "6" },
                    { type_name: "SelectOption", name: "Éducation",     value: "5" }
                ]
            },
            {
                type_name: "SelectFilter",
                name: "Genre",
                state: 0,
                values: options("Tous", genres)
            },
            {
                type_name: "SelectFilter",
                name: "Pays",
                state: 0,
                values: options("Tous", countries)
            },
            {
                type_name: "SelectFilter",
                name: "Année",
                state: 0,
                values: options("Toutes", years)
            },
            {
                type_name: "SelectFilter",
                name: "Langue",
                state: 0,
                values: options("Toutes", languages)
            },
            {
                type_name: "SelectFilter",
                name: "Tri",
                state: 1,
                values: [
                    { type_name: "SelectOption", name: "Pour vous",     value: "ForYou" },
                    { type_name: "SelectOption", name: "Récent",        value: "Latest" },
                    { type_name: "SelectOption", name: "Mieux noté",    value: "Rating" }
                ]
            }
        ];
    }

    // ── Paramètres utilisateur ─────────────────────────────────────
    getSourcePreferences() {
        return [
            // ── COMPTE MOVIEBOX ────────────────────────────────────────
            // Note : mb_account_header supprimé — editTextPreference vide
            // causait un crash silencieux de TOUTES les prefs dans Watchtower.
            {
                key: "mb_account_id",
                editTextPreference: {
                    title:   "Email ou num\u00E9ro de t\u00E9l\u00E9phone",
                    summary: "Votre identifiant MovieBox (email ou t\u00E9l\u00E9phone avec indicatif, ex: +33612345678)",
                    value:   ""
                }
            },
            {
                key: "mb_account_pwd",
                editTextPreference: {
                    title:   "Mot de passe",
                    summary: "Votre mot de passe MovieBox",
                    value:   ""
                }
            },
            {
                key: "mb_phone_cc",
                listPreference: {
                    title:      "Indicatif pays (t\u00E9l\u00E9phone)",
                    summary:    "Utilis\u00E9 si votre identifiant est un num\u00E9ro de t\u00E9l\u00E9phone",
                    valueIndex: 0,
                    entries:    [
                        "+1 (US/CA)", "+33 (FR)", "+44 (UK)", "+49 (DE)", "+81 (JP)",
                        "+82 (KR)", "+86 (CN)", "+91 (IN)", "+234 (NG)", "+27 (ZA)",
                        "+55 (BR)", "+52 (MX)", "+34 (ES)", "+39 (IT)", "+7 (RU)"
                    ],
                    entryValues:["+1","+33","+44","+49","+81","+82","+86","+91","+234","+27","+55","+52","+34","+39","+7"]
                }
            },
            // ── LANGUE ─────────────────────────────────────────────────
            {
                key: "mb_content_lang",
                listPreference: {
                    title:      "Langue — m\u00E9tadonn\u00E9es & titres",
                    summary:    "Envoie X-Language et X-Request-Lang \u00E0 l'API. Influe sur titres, descriptions et recommandations.",
                    valueIndex: 0,
                    entries:    [
                        "English",    "Fran\u00E7ais","Espa\u00F1ol","Portugu\u00EAs",
                        "\u0627\u0644\u0639\u0631\u0628\u064A\u0629",
                        "\u4E2D\u6587", "\u65E5\u672C\u8A9E",
                        "\uD55C\uAD6D\uC5B4",
                        "Hindi", "Indonesian", "Русский",
                        "T\u00FCrk\u00E7e","Portugu\u00EAs (BR)","Swahili"
                    ],
                    entryValues:[
                        "en", "fr",   "es",  "pt",
                        "ar",
                        "zh",  "ja",
                        "ko",
                        "hi",  "id",   "ru",
                        "tr",  "ptbr","sw"
                    ]
                }
            },
            // ── FAMILY MODE ────────────────────────────────────────────
            {
                key: "mb_family_mode",
                switchPreferenceCompat: {
                    title:   "Family Mode (contr\u00F4le parental)",
                    summary: "Envoie X-Family-Mode: 1 — le serveur filtre le contenu 18+ et adulte.",
                    value:   false
                }
            },
            // ── BYPASS GÉO ─────────────────────────────────────────────
            {
                key: "mb_country",
                listPreference: {
                    title:      "Pays / R\u00E9gion (bypass g\u00E9o-blocage)",
                    summary:    "Envoie Accept-Country. Choisir un pays avec plus de contenu disponible si le v\u00F4tre est bloqu\u00E9.",
                    valueIndex: 0,
                    entries:    [
                        "Auto (d\u00E9tection serveur)",
                        "\uD83C\uDDFA\uD83C\uDDF8 United States",
                        "\uD83C\uDDEC\uD83C\uDDE7 United Kingdom",
                        "\uD83C\uDDF3\uD83C\uDDEC Nigeria",
                        "\uD83C\uDDF8\uD83C\uDDE6 South Africa",
                        "\uD83C\uDDF0\uD83C\uDDEA Kenya",
                        "\uD83C\uDDEC\uD83C\uDDED Ghana",
                        "\uD83C\uDDE8\uD83C\uDDE6 Canada",
                        "\uD83C\uDDE6\uD83C\uDDFA Australia",
                        "\uD83C\uDDEE\uD83C\uDDF3 India",
                        "\uD83C\uDDEB\uD83C\uDDF7 France",
                        "\uD83C\uDDE9\uD83C\uDDEA Germany",
                        "\uD83C\uDDE7\uD83C\uDDF7 Brazil",
                        "\uD83C\uDDEF\uD83C\uDDF5 Japan",
                        "\uD83C\uDDF0\uD83C\uDDF7 Korea"
                    ],
                    entryValues:["","US","GB","NG","ZA","KE","GH","CA","AU","IN","FR","DE","BR","JP","KR"]
                }
            },
            // ── FUSEAU HORAIRE ─────────────────────────────────────────
            {
                key: "mb_timezone",
                listPreference: {
                    title:      "Fuseau horaire (Accept-Timezone)",
                    summary:    "Influe sur les recommandations \u00E9ditoriales localis\u00E9es.",
                    valueIndex: 0,
                    entries:    [
                        "UTC (d\u00E9faut)",
                        "Africa/Lagos (WAT +1)",
                        "Africa/Nairobi (EAT +3)",
                        "Africa/Johannesburg (SAST +2)",
                        "America/New_York (ET)",
                        "America/Los_Angeles (PT)",
                        "America/Sao_Paulo (BRT)",
                        "Europe/Paris (CET)",
                        "Europe/London (GMT)",
                        "Asia/Tokyo (JST)",
                        "Asia/Seoul (KST)",
                        "Asia/Kolkata (IST)",
                        "Asia/Jakarta (WIB)"
                    ],
                    entryValues:[
                        "","Africa/Lagos","Africa/Nairobi","Africa/Johannesburg",
                        "America/New_York","America/Los_Angeles","America/Sao_Paulo",
                        "Europe/Paris","Europe/London",
                        "Asia/Tokyo","Asia/Seoul","Asia/Kolkata","Asia/Jakarta"
                    ]
                }
            },
            // ── MODE D'AFFICHAGE ───────────────────────────────────────
            {
                key: "mb_display_mode",
                listPreference: {
                    title:      "Mode d'affichage",
                    summary:    "Compact : 12 sections, 20 items/page. Standard : 25 sections, 30 items. Confort : toutes les sections, 40 items.",
                    valueIndex: 1,
                    entries:    ["Compact (rapide)", "Standard", "Confort (complet)"],
                    entryValues:["compact",           "standard", "confort"]
                }
            },
            // ── SOUS-TITRES ────────────────────────────────────────────
            {
                key: "mb_sub",
                listPreference: {
                    title:      "Langue des sous-titres",
                    summary:    "D\u00E9plac\u00E9e en t\u00EAte de liste si disponible",
                    valueIndex: 0,
                    entries:    ["English","Fran\u00E7ais","\u0627\u0644\u0639\u0631\u0628\u064A\u0629","Portugu\u00EAs","Indonesian","\u4E2D\u6587","\u0420\u0443\u0441\u0441\u043A\u0438\u0439","\u65E5\u672C\u8A9E","\uD55C\uAD6D\uC5B4","Espa\u00F1ol","Hindi"],
                    entryValues:["en","fr","ar","pt","id","zh","ru","ja","ko","es","hi"]
                }
            },
            // ── DOUBLAGE ───────────────────────────────────────────────
            {
                key: "mb_dub",
                listPreference: {
                    title:      "Langue du doublage (audio)",
                    summary:    "Utilis\u00E9e quand plusieurs pistes audio sont disponibles",
                    valueIndex: 0,
                    entries:    ["Automatique","English","Fran\u00E7ais","\u0627\u0644\u0639\u0631\u0628\u064A\u0629","Portugu\u00EAs","\u4E2D\u6587","\u65E5\u672C\u8A9E","\uD55C\uAD6D\uC5B4","Espa\u00F1ol","Hindi"],
                    entryValues:["","en","fr","ar","pt","zh","ja","ko","es","hi"]
                }
            },
            // ── SOUS-TITRES BILINGUES ──────────────────────────────────
            {
                key: "mb_bilingual",
                switchPreferenceCompat: {
                    title:   "Sous-titres bilingues",
                    summary: "Affiche 2 langues de sous-titres superpos\u00E9es sur une seule piste",
                    value:   false
                }
            },
            {
                key: "mb_bilingual_second",
                listPreference: {
                    title:      "2\u00E8me langue (mode bilingue)",
                    summary:    "Combin\u00E9e avec la langue principale",
                    valueIndex: 0,
                    entries:    ["English","Fran\u00E7ais","\u0627\u0644\u0639\u0631\u0628\u064A\u0629","Portugu\u00EAs","Indonesian","\u4E2D\u6587","\u0420\u0443\u0441\u0441\u043A\u0438\u0439","\u65E5\u672C\u8A9E","\uD55C\uAD6D\uC5B4","Espa\u00F1ol"],
                    entryValues:["en","fr","ar","pt","id","zh","ru","ja","ko","es"]
                }
            }
        ];
    }
}
