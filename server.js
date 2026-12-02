/**
 * 我们的小狗 · 同步服务
 * 零依赖：node server.js 就能跑，同时托管网页和同步接口。
 *   GET  /api/state?room=ABC123  -> { state }
 *   POST /api/state {room,state} -> { state }
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 8787;
const ROOT = __dirname;
const DATA = path.join(ROOT, "data.json");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

let db = {};
try { db = JSON.parse(fs.readFileSync(DATA, "utf8")); } catch (e) { db = {}; }
let dirty = false;
setInterval(() => {
  if (!dirty) return;
  dirty = false;
  fs.writeFile(DATA, JSON.stringify(db), () => {});
}, 800);

function json(res, code, obj) {
  const s = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" });
  res.end(s);
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.end();

  if (u.pathname === "/api/state") {
    let room = (u.searchParams.get("room") || "").toUpperCase().slice(0, 16);

    if (req.method === "GET") {
      if (!room) return json(res, 400, { error: "room required" });
      return json(res, 200, { state: db[room] || null });
    }

    if (req.method === "POST") {
      let body = "";
      req.on("data", c => { body += c; if (body.length > 2e6) req.destroy(); });
      req.on("end", () => {
        let d;
        try { d = JSON.parse(body); } catch (e) { return json(res, 400, { error: "bad json" }); }
        if (!d || !d.state) return json(res, 400, { error: "state required" });
        room = String(d.room || room || "").toUpperCase().slice(0, 16);
        if (!room) return json(res, 400, { error: "room required" });
        const cur = db[room];
        const incoming = d.state;
        // 谁的时间戳更新就用谁的，避免互相覆盖旧数据
        if (!cur || (incoming.updatedAt || 0) >= (cur.updatedAt || 0)) {
          db[room] = incoming; dirty = true;
          return json(res, 200, { state: db[room] });
        }
        return json(res, 200, { state: cur });
      });
      return;
    }
  }

  // 静态文件
  let p = decodeURIComponent(u.pathname);
  if (p === "/") p = "/index.html";
  const file = path.join(ROOT, path.normalize(p).replace(/^([/\\])+/, ""));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end("forbidden"); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
    res.end(buf);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`小狗同步服务已启动 http://localhost:${PORT}`);
  console.log(`手机连同一个 WiFi 时，用电脑内网 IP 访问，例如 http://192.168.x.x:${PORT}`);
});
