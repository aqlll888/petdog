/* 同步：本机 BroadcastChannel（同设备多标签）+ 远程 HTTP（两台手机） */
(function (global) {
  const KEY = "petdog.sync";
  let cfg = { server: "", room: "" };
  let timer = null, lastSeen = 0;
  const listeners = new Set();
  let seedFn = null, seeding = false;
  let bc = null;

  try { bc = new BroadcastChannel("petdog"); } catch (e) { bc = null; }
  if (bc) bc.onmessage = e => { if (e.data && e.data.type === "state") emit(e.data.state, "本机"); };

  function emit(state, from) { listeners.forEach(fn => fn(state, from)); }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { localStorage.setItem(KEY, JSON.stringify(cfg)); }
  const stamp = s => (s && (s.updatedAt || s.rev)) || 0;

  function init() {
    cfg = Object.assign(cfg, load());
    if (cfg.server && cfg.room) start();
  }

  function setConfig(server, room) {
    cfg.server = (server || "").replace(/\/+$/, "");
    cfg.room = (room || "").toUpperCase();
    lastSeen = 0;
    save();
    stop();
    if (cfg.server && cfg.room) start();
  }

  function start() {
    stop();
    pull().catch(() => {});
    timer = setInterval(() => { pull().catch(() => {}); }, 4000);
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }

  async function pull() {
    if (!cfg.server || !cfg.room) return null;
    const r = await fetch(cfg.server + "/api/state?room=" + encodeURIComponent(cfg.room), { cache: "no-store" });
    if (!r.ok) throw new Error("pull " + r.status);
    const d = await r.json();
    const st = d && d.state;
    if (!st) {
      // 服务器没有这台狗的数据（刚部署 / 实例重启过）：把本机的传上去
      if (seedFn && !seeding) {
        seeding = true;
        try { const local = seedFn(); if (local) await push(local); } catch (e) {}
        seeding = false;
      }
      return null;
    }
    if (stamp(st) > lastSeen) { lastSeen = stamp(st); emit(st, "远程"); }
    return st;
  }

  async function push(state) {
    if (bc) bc.postMessage({ type: "state", state });
    if (!cfg.server || !cfg.room) return null;
    const r = await fetch(cfg.server + "/api/state", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room: cfg.room, state })
    });
    if (!r.ok) throw new Error("push " + r.status);
    const d = await r.json();
    if (d && d.state) {
      if (stamp(d.state) > stamp(state)) { lastSeen = stamp(d.state); emit(d.state, "远程"); }
      else lastSeen = Math.max(lastSeen, stamp(state));
    }
    return d && d.state;
  }

  global.Sync = {
    init, setConfig, pull, push,
    onState: fn => listeners.add(fn),
    onNeedSeed: fn => { seedFn = fn; },
    config: () => ({ ...cfg }),
    online: () => !!(cfg.server && cfg.room)
  };
})(window);
