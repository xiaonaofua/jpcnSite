import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";
import fetch from "node-fetch";
import { XMLParser } from "fast-xml-parser";
import YAML from "yaml";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const dataDir = path.join(root, "data");
const sourcesPath = path.join(root, "sources.yaml");
const keywordsPath = path.join(root, "keywords.json");

async function readSources() {
  if (await fs.pathExists(sourcesPath)) {
    const text = await fs.readFile(sourcesPath, "utf8");
    return YAML.parse(text);
  }
  return {
    feeds: {
      nursing_homes: [
        {
          type: "rss",
          name: "GoogleNews",
          url: "https://news.google.com/rss/search?q=%E4%BB%8B%E8%AD%B7+%E4%B8%AD%E5%9B%BD%E8%AA%9E+%E5%AF%BE%E5%BF%9C+%E8%80%81%E4%BA%BA%E3%83%9B%E3%83%BC%E3%83%A0+%E6%97%A5%E6%9C%AC&hl=ja&gl=JP&ceid=JP:ja",
          include: ["中国語", "華人", "中国人"]
        }
      ],
      new_restaurants: [
        {
          type: "rss",
          name: "GoogleNews",
          url: "https://news.google.com/rss/search?q=%E4%B8%AD%E5%8D%8E%20OR%20%E4%B8%AD%E8%8F%AF%20OR%20%E4%B8%AD%E5%9B%BD%E6%96%99%E7%90%86%20OR%20%E4%B8%AD%E8%8F%AF%E6%96%99%E7%90%86%20%E6%96%B0%E8%A6%8F%E3%82%AA%E3%83%BC%E3%83%97%E3%83%B3%20OR%20%E9%96%8B%E5%BA%97%20site:jp&hl=ja&gl=JP&ceid=JP:ja",
          include: ["開店", "新規オープン", "新店"]
        }
      ]
    }
  };
}

async function readKeywords() {
  try {
    if (await fs.pathExists(keywordsPath)) {
      return await fs.readJSON(keywordsPath);
    }
  } catch {}
  return {};
}

function parseRSS(xml) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_"
  });
  const json = parser.parse(xml);
  const items =
    json?.rss?.channel?.item ||
    json?.feed?.entry ||
    [];
  if (Array.isArray(items)) return items;
  return [items];
}

function normalizeItem(item) {
  const title = item.title?.["#text"] || item.title || "";
  const link = item.link?.["@_href"] || item.link || item.source || "";
  const pubDate = item.pubDate || item.published || item.updated || "";
  return { title: String(title), link: String(link), publishedAt: new Date(pubDate || Date.now()).toISOString() };
}

function containsAny(text, list) {
  const t = text || "";
  return (list || []).some(k => t.includes(k));
}

function uniqBy(arr, key) {
  const seen = new Set();
  const out = [];
  for (const v of arr) {
    const k = key(v);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(v);
    }
  }
  return out;
}

function inferCityFromTitle(title) {
  const m = title.match(/(東京都|大阪府|神奈川県|愛知県|北海道|福岡県|埼玉県|千葉県|兵庫県|京都府|横浜市|大阪市|名古屋市|札幌市|福岡市|さいたま市|千葉市|神戸市|京都市|川崎市)/);
  return m ? m[1] : "";
}

async function fetchFeed(url) {
  const res = await fetch(url, { headers: { "User-Agent": "info-aggregator/0.1" } });
  if (!res.ok) throw new Error(String(res.status));
  const xml = await res.text();
  return parseRSS(xml).map(normalizeItem);
}

async function fetchCategory(feeds, postMap, include, category) {
  const items = [];
  for (const f of feeds) {
    if (f.type !== "rss") continue;
    try {
      const list = await fetchFeed(f.url);
      for (const it of list) {
        if (include && !containsAny(it.title, include)) continue;
        items.push(it);
      }
    } catch (e) {
    }
  }
  const uniq = uniqBy(items, v => v.link || v.title);
  const mapped = uniq.map(postMap);
  await fs.ensureDir(dataDir);
  if (category === "nursing_homes") {
    const out = path.join(dataDir, "nursing_homes.json");
    if (mapped.length === 0 && await fs.pathExists(out)) {
      const existing = await fs.readJSON(out);
      await fs.writeJSON(out, existing, { spaces: 2 });
    } else {
      await fs.writeJSON(out, mapped, { spaces: 2 });
    }
  } else if (category === "new_restaurants") {
    const out = path.join(dataDir, "new_restaurants.json");
    if (mapped.length === 0 && await fs.pathExists(out)) {
      const existing = await fs.readJSON(out);
      await fs.writeJSON(out, existing, { spaces: 2 });
    } else {
      await fs.writeJSON(out, mapped, { spaces: 2 });
    }
  }
}

async function main() {
  const cfg = await readSources();
  const kw = await readKeywords();
  const nhFeeds = cfg.feeds?.nursing_homes || [];
  const nrFeeds = cfg.feeds?.new_restaurants || [];
  const nhInclude = Array.from(new Set([...(kw.nursing_homes || []), ...nhFeeds.flatMap(f => f.include || [])]));
  const nrInclude = Array.from(new Set([...(kw.new_restaurants || []), ...nrFeeds.flatMap(f => f.include || [])]));
  await fetchCategory(
    nhFeeds,
    it => ({
      name: it.title,
      city: inferCityFromTitle(it.title),
      address: "",
      contact: "",
      languages: ["日本語", "中国語"],
      source: "rss",
      link: it.link,
      publishedAt: it.publishedAt
    }),
    nhInclude,
    "nursing_homes"
  );
  await fetchCategory(
    nrFeeds,
    it => ({
      name: it.title,
      city: inferCityFromTitle(it.title),
      cuisine: "中国料理",
      openingDate: it.publishedAt.slice(0, 10),
      source: "rss",
      link: it.link
    }),
    nrInclude,
    "new_restaurants"
  );
}

main();
