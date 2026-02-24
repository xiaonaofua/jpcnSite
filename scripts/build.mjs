import fs from "fs-extra";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const dataDir = path.join(root, "data");
const distDir = path.join(root, "dist");

function htmlEscape(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderList(items, type) {
  const rows = items
    .map((it) => {
      const title = htmlEscape(it.name);
      const city = htmlEscape(it.city || "");
      const link = it.link ? `<a href="${it.link}" target="_blank" rel="noopener">來源</a>` : "";
      if (type === "nursing") {
        const langs = (it.languages || []).join("、");
        const date = it.publishedAt ? it.publishedAt.slice(0, 10) : "";
        return `<li class="card"><div class="title">${title}</div><div class="meta">${city}</div><div class="meta">${langs}</div><div class="meta">${date}</div><div>${link}</div></li>`;
      } else {
        const cuisine = htmlEscape(it.cuisine || "");
        const date = it.openingDate || "";
        return `<li class="card"><div class="title">${title}</div><div class="meta">${city}</div><div class="meta">${cuisine}</div><div class="meta">${date}</div><div>${link}</div></li>`;
      }
    })
    .join("");
  return `<ul class="grid">${rows}</ul>`;
}

async function main() {
  await fs.ensureDir(distDir);
  const nursing = (await fs.pathExists(path.join(dataDir, "nursing_homes.json")))
    ? await fs.readJSON(path.join(dataDir, "nursing_homes.json"))
    : [];
  const restaurants = (await fs.pathExists(path.join(dataDir, "new_restaurants.json")))
    ? await fs.readJSON(path.join(dataDir, "new_restaurants.json"))
    : [];
  const html = `<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>日本華人資訊聚合</title>
<style>
body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Arial;max-width:1000px;margin:0 auto;padding:24px;background:#fafafa;color:#111}
h1{font-size:24px;margin:0 0 12px}
.tabs{display:flex;gap:8px;margin:12px 0}
.tabs button{padding:8px 12px;border:1px solid #ddd;background:#fff;cursor:pointer;border-radius:8px}
.tabs button.active{background:#111;color:#fff;border-color:#111}
.controls{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 16px}
input[type="text"]{flex:1;min-width:220px;padding:8px 12px;border:1px solid #ddd;border-radius:8px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;list-style:none;padding:0;margin:0}
.card{border:1px solid #e5e5e5;background:#fff;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px}
.title{font-weight:600}
.meta{font-size:12px;color:#555}
.footer{margin-top:24px;font-size:12px;color:#666}
</style>
<body>
<h1>日本華人資訊聚合</h1>
<div class="tabs">
  <button id="tab-nh" class="active">華人養老服務</button>
  <button id="tab-r">新開華人飲食店</button>
  <button id="tab-all">全部</button>
  <a href="./data/nursing_homes.json" target="_blank" style="margin-left:auto;font-size:12px">數據:養老</a>
  <a href="./data/new_restaurants.json" target="_blank" style="font-size:12px">數據:餐飲</a>
  <a id="reload" href="#" style="font-size:12px">刷新</a>
</div>
<div class="controls">
  <input id="q" type="text" placeholder="搜尋城市、關鍵詞">
</div>
<section id="sec-nh" data-type="nursing">${renderList(nursing, "nursing")}</section>
<section id="sec-r" data-type="restaurants" style="display:none">${renderList(restaurants, "restaurants")}</section>
<section id="sec-all" style="display:none">${renderList(nursing, "nursing")}${renderList(restaurants, "restaurants")}</section>
<div class="footer">每週自動更新。數據來源：公開新聞與RSS。若有誤請以官方信息為準。</div>
<script>
const qs=(s,d=document)=>d.querySelector(s)
const qsa=(s,d=document)=>Array.from(d.querySelectorAll(s))
function filterList(q){
  const kw=q.trim()
  qsa('li.card').forEach(li=>{
    const t=li.textContent||''
    li.style.display=kw? (t.includes(kw)?'':'none') : ''
  })
}
qs('#q').addEventListener('input',e=>filterList(e.target.value))
function show(id){
  qs('#sec-nh').style.display=id==='nh'?'':'none'
  qs('#sec-r').style.display=id==='r'?'':'none'
  qs('#sec-all').style.display=id==='all'?'':'none'
  qsa('.tabs button').forEach(b=>b.classList.remove('active'))
  if(id==='nh') qs('#tab-nh').classList.add('active')
  if(id==='r') qs('#tab-r').classList.add('active')
  if(id==='all') qs('#tab-all').classList.add('active')
}
qs('#tab-nh').onclick=()=>show('nh')
qs('#tab-r').onclick=()=>show('r')
qs('#tab-all').onclick=()=>show('all')
qs('#reload').onclick=()=>{location.reload()}
</script>
</body>
</html>`;
  await fs.writeFile(path.join(distDir, "index.html"), html, "utf8");
  await fs.ensureDir(path.join(distDir, "data"));
  if (await fs.pathExists(path.join(dataDir, "nursing_homes.json"))) {
    await fs.copy(path.join(dataDir, "nursing_homes.json"), path.join(distDir, "data", "nursing_homes.json"));
  }
  if (await fs.pathExists(path.join(dataDir, "new_restaurants.json"))) {
    await fs.copy(path.join(dataDir, "new_restaurants.json"), path.join(distDir, "data", "new_restaurants.json"));
  }
}

main();
