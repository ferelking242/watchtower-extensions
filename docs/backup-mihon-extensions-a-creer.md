# Extensions manga à créer — issues d'une sauvegarde Mihon réelle

**Date :** 5 décembre 2026
**Source :** `mihon_backup.tachibk` fourni par l'utilisateur (archive `.zip.t0.001` + `.t0.002`)
**Contenu :** **4 437 titres**, 83 entrées `backupSources`, **54 noms d'extension uniques**
**Catalogue comparé :** `index/manga.json` (178 extensions)

Le parseur est celui de Watchtower (`lib/modules/more/data_and_storage/providers/mihon_backup.dart`) :
les sources sont lues dans les messages protobuf `backupSources` (champ 101), les titres dans
`backupManga` (champ 1). Les noms sont normalisés comme le fait l'app
(`normalizeSourceName`, puis `baseSourceName` qui retire les parenthèses, le TLD et
`original`).

---

## 1. Déjà couvert par le catalogue (24 noms → 21 extensions)

Ces noms de la sauvegarde trouvent déjà une extension : rien à créer, mais la colonne
« nom Mihon » montre les alias que l'app doit gérer (c'est fait dans `restore_job.dart`).

| Nom dans la sauvegarde | Extension Watchtower | Langue | Titres |
|---|---|---:|---:|
| Cutie Comics | Cutie Comics | `en` | 1149 |
| Harimanga | Harimanga | `en` | 778 |
| IMHentai | IMHentai | `en` | 223 |
| NHentai | NHentai | `en` | 156 |
| nHentai.com (unoriginal) | NHentai | `en` | 148 |
| AllManga | AllManga | `en` | 124 |
| NHentai.xxx | NHentai | `en` | 115 |
| 3Hentai | 3Hentai (FR) | `fr` | 51 |
| E-Hentai | E-Hentai | `en` | 42 |
| Hentai Origines | Hentai Origines | `fr` | 31 |
| MangaDex | MangaDex | `multi` | 27 |
| HentaiEra | HentaiEra (FR) | `fr` | 19 |
| AsmHentai | AsmHentai | `en` | 16 |
| Multporn | Multporn | `en` | 8 |
| NHentai.to | NHentai | `en` | 8 |
| XCOMIC | XCOMIC | `multi` | 8 |
| HentaiZap | HentaiZap (FR) | `fr` | 6 |
| Mangas-Origines.fr | Mangas Origines | `fr` | 6 |
| Webtoons.com | Webtoons | `multi` | 6 |
| Sushiscan.fr | Sushi Scan FR | `fr` | 3 |
| HentaiHand | HentaiHand | `en` | 1 |
| Manga-Scantrad | Manga Scantrad | `fr` | 1 |
| PornPics | PornPics | `en` | 1 |
| Weeb Central | Weeb Central | `en` | 1 |

---

## 2. À créer (29 extensions, 640 titres)

Triées par nombre de titres. `ids` = identifiant(s) de source Mihon ; le nom exact de
l'extension doit être celui de la première colonne pour que la restauration la retrouve
directement.

| Nom à utiliser | Titres | Chapitres | Lus | Historique | id(s) Mihon | NSFW |
|---|---:|---:|---:|---:|---|---|
| Akuma | 196 | 196 | 196 | 189 | `8524619729907384865, 9222445553932717105` | non |
| AllPornComic | 126 | 683 | 683 | 161 | `8547397037512613554` | oui |
| Toonily | 108 | 4549 | 4549 | 421 | `5190569675461947007` | non |
| AllPornComics.co | 48 | 442 | 442 | 82 | `6353068724409812158` | oui |
| 18 Porn Comic | 40 | 991 | 991 | 94 | `5133553291675008671` | oui |
| HentaiXDickgirl | 30 | 32 | 32 | 31 | `918523496924275699` | oui |
| Hentai20 | 17 | 592 | 592 | 71 | `7114409483685920616` | oui |
| Hitomi | 14 | 14 | 14 | 14 | `2485667029890093714` | oui |
| Doujin.io - J18 | 12 | 15 | 15 | 13 | `2738692054520731722` | oui |
| AllPornComic.io | 9 | 52 | 52 | 33 | `6660493687892371703` | oui |
| Pornhwa18 | 5 | 166 | 166 | 27 | `4714693291518819083` | oui |
| Erofus | 4 | 6 | 6 | 4 | `3054988613439396424` | oui |
| HentaiXYuri | 4 | 5 | 5 | 5 | `1089473637776666044` | oui |
| HotComics | 3 | 112 | 112 | 4 | `6335003343669033128` | oui |
| Manga District | 3 | 233 | 233 | 4 | `2964723819258267786` | non |
| Anisa Scans | 2 | 54 | 54 | 10 | `8904806262353429205` | non |
| BoxManhwa | 2 | 255 | 255 | 3 | `7888539760648428292` | non |
| HentaiHere | 2 | 3 | 3 | 3 | `7266624490370375187` | oui |
| ManhwaHub | 2 | 19 | 19 | 4 | `1620136505388614489` | non |
| MyHentaiGallery | 2 | 2 | 2 | 2 | `7327582601422280123` | oui |
| 1Manga.co | 1 | 27 | 27 | 1 | `6314378952940608115` | non |
| 8Muses | 1 | 1 | 1 | 1 | `1802675169972965535` | oui |
| AHottie | 1 | 1 | 1 | 1 | `6289731484943315811` | oui |
| Cyanide & Happiness | 1 | 316 | 316 | 3 | `491094567635736188` | non |
| Eggporncomics | 1 | 1 | 1 | 1 | `7229505035165953281` | oui |
| FlameScans.lol | 1 | 108 | 108 | 1 | `1001157238479601077` | non |
| HDoujin | 1 | 1 | 1 | 1 | `3677056573528884471` | oui |
| Hentai3z.CC | 1 | 118 | 118 | 5 | `1647077515907093606` | oui |
| ManhuaFast | 1 | 122 | 122 | 1 | `5432970425689607116` | non |

### Détail par site

- **Akuma** — 196 titre(s), 196 chapitre(s), 196 lu(s), 189 entrée(s) d'historique.
- **AllPornComic** — 126 titre(s), 683 chapitre(s), 683 lu(s), 161 entrée(s) d'historique.
- **Toonily** — 108 titre(s), 4549 chapitre(s), 4549 lu(s), 421 entrée(s) d'historique.
- **AllPornComics.co** — 48 titre(s), 442 chapitre(s), 442 lu(s), 82 entrée(s) d'historique.
- **18 Porn Comic** — 40 titre(s), 991 chapitre(s), 991 lu(s), 94 entrée(s) d'historique.
- **HentaiXDickgirl** — 30 titre(s), 32 chapitre(s), 32 lu(s), 31 entrée(s) d'historique.
- **Hentai20** — 17 titre(s), 592 chapitre(s), 592 lu(s), 71 entrée(s) d'historique.
- **Hitomi** — 14 titre(s), 14 chapitre(s), 14 lu(s), 14 entrée(s) d'historique.
- **Doujin.io - J18** — 12 titre(s), 15 chapitre(s), 15 lu(s), 13 entrée(s) d'historique.
- **AllPornComic.io** — 9 titre(s), 52 chapitre(s), 52 lu(s), 33 entrée(s) d'historique.
- **Pornhwa18** — 5 titre(s), 166 chapitre(s), 166 lu(s), 27 entrée(s) d'historique.
- **Erofus** — 4 titre(s), 6 chapitre(s), 6 lu(s), 4 entrée(s) d'historique.
- **HentaiXYuri** — 4 titre(s), 5 chapitre(s), 5 lu(s), 5 entrée(s) d'historique.
- **HotComics** — 3 titre(s), 112 chapitre(s), 112 lu(s), 4 entrée(s) d'historique.
- **Manga District** — 3 titre(s), 233 chapitre(s), 233 lu(s), 4 entrée(s) d'historique.
- **Anisa Scans** — 2 titre(s), 54 chapitre(s), 54 lu(s), 10 entrée(s) d'historique.
- **BoxManhwa** — 2 titre(s), 255 chapitre(s), 255 lu(s), 3 entrée(s) d'historique.
- **HentaiHere** — 2 titre(s), 3 chapitre(s), 3 lu(s), 3 entrée(s) d'historique.
- **ManhwaHub** — 2 titre(s), 19 chapitre(s), 19 lu(s), 4 entrée(s) d'historique.
- **MyHentaiGallery** — 2 titre(s), 2 chapitre(s), 2 lu(s), 2 entrée(s) d'historique.
- **1Manga.co** — 1 titre(s), 27 chapitre(s), 27 lu(s), 1 entrée(s) d'historique.
- **8Muses** — 1 titre(s), 1 chapitre(s), 1 lu(s), 1 entrée(s) d'historique.
- **AHottie** — 1 titre(s), 1 chapitre(s), 1 lu(s), 1 entrée(s) d'historique.
- **Cyanide & Happiness** — 1 titre(s), 316 chapitre(s), 316 lu(s), 3 entrée(s) d'historique.
- **Eggporncomics** — 1 titre(s), 1 chapitre(s), 1 lu(s), 1 entrée(s) d'historique.
- **FlameScans.lol** — 1 titre(s), 108 chapitre(s), 108 lu(s), 1 entrée(s) d'historique.
- **HDoujin** — 1 titre(s), 1 chapitre(s), 1 lu(s), 1 entrée(s) d'historique.
- **Hentai3z.CC** — 1 titre(s), 118 chapitre(s), 118 lu(s), 5 entrée(s) d'historique.
- **ManhuaFast** — 1 titre(s), 122 chapitre(s), 122 lu(s), 1 entrée(s) d'historique.

---

## 3. Titres non identifiables (846)

846 titres de la sauvegarde pointent vers des ids de source absents de `backupSources`
(Mihon n'a pas pu résoudre l'extension au moment de l'export : extension supprimée ou
renommée). Impossible de savoir de quel site ils viennent. L'app les migre par recherche
de titre sur les agrégateurs installés, et liste les échecs dans « Titres sans source ».
Rien à créer ici.

---

## 4. Spécification pour l'implémentation

Modèle complet et récent : `src/manga/fr/bentobento.js` (Madara/WordPress, ~200 lignes).

1. **Nom** : reprendre exactement la colonne « Nom à utiliser ». L'app compare
   `normalizeSourceName(nom)` puis `baseSourceName(nom)` : `Toonily` doit rester `Toonily`,
   pas `Toonily v2`.
2. **Identifiant** : prochain libre dans la plage `2000001xxx` (le maximum actuel est
   `2000001178`). Incrémenter de 1 à chaque nouvelle extension.
3. **Fichier** : `src/manga/<langue>/<slug>.js` (`fr`, `en`, `multi`…), avec l'objet
   `watchtowerSources` en tête (voir le modèle).
4. **Entrée `index/manga.json`** : recopier les clés du modèle —
   `name`, `id`, `lang`, `baseUrl`, `iconUrl`, `typeSource`, `itemType` (0 = manga),
   `version`, `sourceCodeUrl`, `isManga`, `isNsfw`, `hasCloudflare`, `appMinVerReq`,
   `sourceCodeLanguage` (1 = JS), `notes`, `login`, `forYou`, `requiresAccount`,
   `hasDRM`, `tags`, `addedAt`.
   `sourceCodeUrl` doit pointer sur le commit qui contient le fichier (CDN jsDelivr,
   comme les autres entrées).
5. **Icône** : `assets/icons/manga-<id>.png` (carré, 128×128) et la même URL dans
   `iconUrl`.
6. **Contrat minimum de l'extension** : `getPopular(page)`, `getLatestUpdates(page)`,
   `search(query, page, filters)`, `getDetail(url)`, `getChapters(url)`,
   `getPageList(url)` et `getSourcePreferences()` (même vide, il doit exister).
7. **Vérification** : `node tools/<script de validation>` (ou le script du dépôt) doit
   accepter le fichier ; `index/manga.json` doit rester trié par `name` si le dépôt
   l'exige, et l'entrée doit passer le parseur de `fetch_sources_list.dart`.

### Priorités

1. **Toonily** (108 titres, 4 549 chapitres) et **Akuma** (196) — les plus gros volumes.
2. **AllPornComic** + `AllPornComic.io` (135 titres) et **AllPornComics.co** (48).
3. **18 Porn Comic** (40), **HentaiXDickgirl** (30), **Hentai20** (17), **Hitomi** (14).
4. Le reste : 1 à 12 titres chacun.
