import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const distDir = path.join(root, "dist");

const port = process.env.PORT ? Number(process.env.PORT) : 5173;

function send(res, code, body, type) {
  res.writeHead(code, { "Content-Type": type || "text/plain; charset=utf-8", "Cache-Control": "no-cache" });
  res.end(body);
}

function serveStatic(req, res) {
  const url = new URL(req.url, "http://localhost");
  let p = url.pathname;
  if (p === "/") p = "/index.html";
  const fp = path.join(distDir, p);
  if (!fp.startsWith(distDir)) return send(res, 403, "forbidden");
  if (!fs.existsSync(fp)) return send(res, 404, "not found");
  const ext = path.extname(fp).toLowerCase();
  const type =
    ext === ".html" ? "text/html; charset=utf-8" :
    ext === ".json" ? "application/json; charset=utf-8" :
    "text/plain; charset=utf-8";
  const buf = fs.readFileSync(fp);
  send(res, 200, buf, type);
}

http.createServer(serveStatic).listen(port, () => {
  console.log("dev server at http://localhost:" + port + "/");
});
