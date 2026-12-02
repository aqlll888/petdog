/* 我们的小狗 —— 主逻辑（按现实：一天三顿、没精力就得睡、长大只看天数） */
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const KEY_STATE = "petdog.state";
  const KEY_ME = "petdog.me";
  const KEY_NAMES = "petdog.names";
  const KEY_ROOM = "petdog.room";

  const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
  const MEAL_MAX = 3;          // 一天三顿
  const MEAL_GAP = 2.5 * HOUR;  // 两顿之间至少隔 2.5 小时
  const SLEEP_MS = 8 * MIN;     // 睡一觉 8 分钟
  const PLAY_ENERGY = 20;       // 低于这个精力就玩不动

  const STAGE_DAYS = [
    { key: "pup", name: "幼犬", from: 0, to: 7 },
    { key: "teen", name: "少年", from: 7, to: 30 },
    { key: "young", name: "青年", from: 30, to: 90 },
    { key: "adult", name: "成犬", from: 90, to: Infinity }
  ];

  /* ───── 存档 ───── */
  const fresh = () => ({
    rev: 1,
    name: "奶糖",
    breed: "golden",
    bornAt: Date.now(),
    stats: { hunger: 80, mood: 88, energy: 82, clean: 88 },
    bond: 0,
    fedDay: dayKey(Date.now()),
    fedCount: 0,
    lastFeedAt: 0,
    sleepUntil: 0,
    notes: [],
    lastTick: Date.now(),
    updatedAt: Date.now(),
    log: [{ id: 1, who: "her", act: "adopt", ts: Date.now() }]
  });

  let pet = load();
  let me = localStorage.getItem(KEY_ME) || "her";
  let names = Object.assign({ her: "妈妈", him: "爸爸" }, (() => { try { return JSON.parse(localStorage.getItem(KEY_NAMES)) || {}; } catch (e) { return {}; } })());
  if (Array.isArray(pet.loves)) pet.loves = pet.loves.filter(l => l && l.who && l.who !== "both");
  if (pet.names && typeof pet.names === "object") {
    if (pet.names.her === "宝贝" && pet.names.him === "我") { pet.names.her = "妈妈"; pet.names.him = "爸爸"; }
    names = pet.names;
  } else pet.names = names;
  let room = localStorage.getItem(KEY_ROOM);
  if (!room) { room = genCode(); localStorage.setItem(KEY_ROOM, room); }

  /* 名字以同步下来的为准 */
  function bindNames() {
    if (pet.names && typeof pet.names === "object") {
      names = pet.names;
      try { localStorage.setItem(KEY_NAMES, JSON.stringify(names)); } catch (e) {}
    }
  }
  const myName = () => names[me] || (me === "her" ? "妈妈" : "爸爸");

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY_STATE));
      if (s && s.stats) {
        // 老存档补齐新字段
        if (!s.bornAt) s.bornAt = Date.now();
        if (!Array.isArray(s.notes)) s.notes = [];
        if (typeof s.fedCount !== "number") { s.fedCount = 0; s.fedDay = dayKey(Date.now()); }
        if (typeof s.sleepUntil !== "number") s.sleepUntil = 0;
        if (typeof s.lastFeedAt !== "number") s.lastFeedAt = 0;
        return s;
      }
    } catch (e) {}
    return fresh();
  }
  function save() {
    pet.updatedAt = Date.now();
    pet.rev = (pet.rev || 1) + 1;
    localStorage.setItem(KEY_STATE, JSON.stringify(pet));
    Sync.push(pet).catch(() => {});
  }

  function genCode() {
    const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return [...Array(6)].map(() => A[Math.floor(Math.random() * A.length)]).join("");
  }
  function dayKey(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  /* ───── 时间：天数决定阶段 ───── */
  const daysAlive = () => Math.max(0, Math.floor((Date.now() - pet.bornAt) / DAY));
  function stageInfo(days) {
    const st = STAGE_DAYS.find(x => days >= x.from && days < x.to) || STAGE_DAYS[3];
    return st;
  }
  const sleeping = () => (pet.sleepUntil || 0) > Date.now();

  /* 临时表情：念留言、抱抱的时候必须醒着、笑眯眯 */
  let tempMood = null, tempTimer = null;
  function setTempMood(m, ms) {
    tempMood = m;
    render();
    clearTimeout(tempTimer);
    tempTimer = setTimeout(() => { tempMood = null; render(); }, ms || 7000);
  }
  /* 临时动作：吃东西、接球这类会换图的动作 */
  let tempAction = null, actionTimer = null;
  function setAction(a, ms) {
    tempAction = a;
    render();
    clearTimeout(actionTimer);
    actionTimer = setTimeout(() => { tempAction = null; render(); }, ms || 1700);
  }
  function wakeUp() {
    if (sleeping()) {
      pet.sleepUntil = 0;
      pet.log.unshift({ id: Date.now() + Math.random(), who: me, act: "wake", ts: Date.now() });
      pet.log = pet.log.slice(0, 40);
      save();
      return true;
    }
    return false;
  }

  function tick(notify) {
    const now = Date.now();
    const dt = Math.max(0, now - (pet.lastTick || now));
    const h = dt / HOUR;
    if (dt > 30e3) {
      const s = pet.stats;
      s.hunger = clamp(s.hunger - 4.2 * h);
      s.energy = clamp(s.energy - 2.6 * h);
      s.clean = clamp(s.clean - 1.8 * h);
      const comfort = (s.hunger + s.clean + s.energy) / 3;
      s.mood = clamp(s.mood - 1.2 * h + (comfort > 70 ? 0.6 * h : 0));
      pet.lastTick = now;
      if (notify && h > 2) {
        const hrs = Math.round(h);
        bubble(hrs >= 24 ? `你们走了 ${Math.round(hrs / 24)} 天，${pet.name}一直趴在门口` : `你离开了 ${hrs} 小时，${pet.name}一直趴在门口等你`);
      }
      localStorage.setItem(KEY_STATE, JSON.stringify(pet));
    }
    // 跨天重置饭量
    const today = dayKey(now);
    if (pet.fedDay !== today) { pet.fedDay = today; pet.fedCount = 0; }
  }
  const clamp = v => Math.max(0, Math.min(100, v));

  /* ───── 心情 ───── */
  function moodOf() {
    const s = pet.stats;
    if (sleeping() || s.energy < 18) return "sleep";
    if (s.clean < 30) return "dirty";
    if (s.hunger < 22 || s.mood < 28) return "sad";
    if (s.mood > 72 && s.hunger > 45) return "happy";
    return "normal";
  }

  /* ───── 台词 ───── */
  const LINES = {
    happy: [
      "汪！最喜欢你了", "今天的风好好闻～", "再来一次！", "尾巴停不下来",
      "我最喜欢你摸我的头", "有你在，我什么都不怕", "你要一直开心呀",
      "我替你许了个愿：你们要一直在一起"
    ],
    normal: [
      "汪？", "陪我玩会儿吧", "我在想骨头的事", "你去哪了呀",
      "我记得你的脚步声", "你们俩都是我的家人",
      "希望你今天顺顺利利的", "累了就回来歇会儿，我等你"
    ],
    sad: [
      "有点饿…", "你都不理我", "呜…", "我想吃那个",
      "是不是我今天不够乖", "别难过，我把头借给你靠",
      "没关系的，明天会更好的"
    ],
    sleep: ["呼…呼…", "困…", "别吵…我在长身体", "梦里也都是你"],
    dirty: ["身上痒痒的", "该洗澡啦！", "我刚刚滚了草地", "蹭你一下，嘿嘿"]
  };
  const SPECIAL = [
    "我喜欢你，比骨头还喜欢",
    "你们要好好在一起，我当见证狗",
    "不管多晚回家，我都等你",
    "今天也要平平安安呀",
    "我把爪子搭在你手上，就算抱过你了",
    "祝你们今年顺顺利利，一个都不许掉队",
    "你要是难过，就摸摸我，我不嫌烦"
  ];

  function bubble(text) {
    const el = $("#bubble");
    el.textContent = text;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 3200);
  }
  function say(kind) {
    const arr = LINES[kind || moodOf()] || LINES.normal;
    bubble(arr[Math.floor(Math.random() * arr.length)]);
  }

  /* ───── 动作 ───── */
  function mealLeft() {
    if (pet.fedDay !== dayKey(Date.now())) return MEAL_MAX;
    return Math.max(0, MEAL_MAX - (pet.fedCount || 0));
  }

  function doAct(kind) {
    const s = pet.stats;
    const now = Date.now();
    if (kind === "feed") {
      if (mealLeft() <= 0) { bubble("今天的饭都吃完啦，明天早上再给我"); return; }
      if (now - (pet.lastFeedAt || 0) < MEAL_GAP) {
        const m = Math.ceil((MEAL_GAP - (now - pet.lastFeedAt)) / MIN);
        bubble(`刚吃过，${m} 分钟后我才吃得下`); return;
      }
      if (s.hunger > 90) { bubble("肚皮还鼓着呢，等我跑一跑"); return; }
    }
    if (kind === "play") {
      if (sleeping()) { bubble("嘘…我在睡觉呢"); return; }
      if (s.energy < PLAY_ENERGY) { bubble("我累得趴下了…让我睡一会儿吧"); return; }
    }
    if (kind === "sleep") {
      if (sleeping()) {
        wakeUp();
        bubble("唔…我醒啦，怎么了？");
        render();
        return;
      }
      if (s.energy > 92) { bubble("我精神得很，不想睡！"); return; }
    }

    const A = {
      feed: { s: { hunger: 26, mood: 8, clean: -3, energy: 3 }, bond: 2, say: ["好吃！", "谢谢！我还能再吃一碗", "啊呜啊呜", "这是我今天最期待的一刻"] },
      pet: { s: { mood: 13, energy: 1 }, bond: 3, say: ["咕噜咕噜～", "往你手心里蹭", "再摸一会儿嘛", "你手好暖"] },
      play: { s: { mood: 17, energy: -20, hunger: -8, clean: -6 }, bond: 4, say: ["球！球！", "我接住了！", "跑得飞快", "再来一次，这次我一定接住"] },
      wash: { s: { clean: 46, mood: 5, energy: -5 }, bond: 2, say: ["香香的", "甩你一身水", "泡泡好玩"] },
      sleep: { s: { energy: 45, mood: 4, hunger: -3 }, bond: 1, say: ["晚安…", "呼噜呼噜", "做一个骨头的梦"] }
    }[kind];
    if (!A) return;

    for (const k in A.s) s[k] = clamp(s[k] + A.s[k]);
    pet.bond += A.bond;
    if (kind === "feed") {
      pet.lastFeedAt = now;
      pet.fedDay = dayKey(now);
      pet.fedCount = Math.min(MEAL_MAX, (pet.fedCount || 0) + 1);
    }
    if (kind === "sleep") pet.sleepUntil = now + SLEEP_MS;
    if (kind === "sleep") { tempMood = null; clearTimeout(tempTimer); }

    pet.log.unshift({ id: now + Math.random(), who: me, act: kind, ts: now });
    pet.log = pet.log.slice(0, 40);
    bubble(A.say[Math.floor(Math.random() * A.say.length)]);
    if (kind === "pet" || kind === "feed") hearts();
    const ACT_IMG = { feed: "eat", play: "play", pet: "pet", wash: "wash", hug: "hug" };
    if (ACT_IMG[kind]) setAction(ACT_IMG[kind], kind === "play" ? 2000 : 1900);
    if (kind === "feed") foodFx();
    if (kind === "play") ballFx();
    if (kind === "wash") bubbleFx();
    if (kind === "feed" || kind === "play") bark(2);
    else if (kind === "pet" || kind === "wash") bark(1, 0.18);
    const btn = $(`.act[data-act="${kind}"]`);
    if (btn) { btn.classList.remove("cool"); void btn.offsetWidth; btn.classList.add("cool"); }
    render(); save();
  }

  /* ───── 渲染 ───── */
  function render() {
    bindNames();
    const days = daysAlive();
    const st = stageInfo(days);
    const mood = tempMood || moodOf();
    const pose = sleeping() ? "lie" : "sit";
    document.body.dataset.who = me;
    document.body.dataset.stage = st.key;
    document.body.dataset.pose = pose;

    $("#whoAva").innerHTML = DogArt.avatar(me);
    $("#whoName").textContent = myName();
    $("#setWho").textContent = myName();
    $("#setMyName").textContent = myName();
    $("#setName").textContent = pet.name;
    $("#setBreed").textContent = DogArt.BREEDS[pet.breed].name;

    const dogEl = $("#dog");
    dogEl.innerHTML = DogArt.dogSVG(pet.breed, st.key, mood, pose, tempAction);
    dogEl.dataset.mood = mood;
    dogEl.dataset.pose = pose;
    dogEl.dataset.act = tempAction || "";

    $("#petName").textContent = pet.name;
    $("#ageChip").textContent = `第 ${days + 1} 天 · ${st.name}`;

    const next = STAGE_DAYS.find(x => x.from > days);
    const pct = next ? Math.min(100, ((days - st.from) / (next.from - st.from)) * 100) : 100;
    $("#growthFill").style.width = pct + "%";
    $("#growthTxt").textContent = next
      ? `还有 ${next.from - days} 天长成${next.name}`
      : `已经长成大狗了 · 一起走过 ${days + 1} 天`;

    $$(".stat").forEach(el => {
      const k = el.dataset.k, v = Math.round(pet.stats[k]);
      el.querySelector(".bar i").style.width = v + "%";
      el.querySelector(".val").textContent = v;
    });
    $("#bondVal").textContent = Math.round(pet.bond);

    // 按钮状态
    const left = mealLeft();
    $("#mealLeft").textContent = `${left}/${MEAL_MAX}`;
    $('.act[data-act="feed"]').classList.toggle("off", left <= 0);
    $('.act[data-act="play"]').classList.toggle("off", sleeping() || pet.stats.energy < PLAY_ENERGY);
    const sleepBtn = $('.act[data-act="sleep"]');
    const isSleep = sleeping();
    sleepBtn.querySelector("em").textContent = isSleep ? "叫醒" : "睡觉";
    sleepBtn.querySelector(".emo").textContent = isSleep ? "⏰" : "🌙";
    sleepBtn.classList.toggle("waking", isSleep);

    const unread = (pet.notes || []).filter(n => !n.readBy || !n.readBy[me]).length;
    $("#noteDot").classList.toggle("show", unread > 0);

    renderAnniBar();
    renderPinBar();
    renderSound();
    $("#setPhoto").textContent = (pet.photos || []).length + " 张";
    updateBadge();

    $("#pairCode").textContent = room;
    const cfg = Sync.config();
    $("#setServer").textContent = cfg.server ? "已连接" : "未设置";
    $("#setPair").textContent = cfg.server && cfg.room ? "已配对" : "未配对";

    renderLog();
    renderNotes();
    if (!pinAlertDone && pendingPins().length) {
      pinAlertDone = true;
      clearTimeout(pinAlertTimer);
      pinAlertTimer = setTimeout(showPinAlert, 700);
    }
  }

  const ACT_TXT = {
    feed: "给{n}喂了饭", pet: "摸了摸{n}", play: "陪{n}玩球", wash: "给{n}洗了澡", sleep: "哄{n}睡觉",
    adopt: "把{n}带回了家", note: "给{n}留了句话", hug: "抱了抱{n}", readnote: "让{n}念了留言", wake: "叫醒了{n}"
  };
  function renderLog() {
    $("#logList").innerHTML = pet.log.slice(0, 6).map(e => {
      const txt = (ACT_TXT[e.act] || "陪了陪{n}").replace("{n}", pet.name);
      return `<div class="log-item"><span class="a">${DogArt.avatar(e.who)}</span>
        <span class="hrt">❤️</span>
        <span class="t"><b>${esc(names[e.who] || "？")}</b> ${esc(txt)}</span>
        <span class="time">${ago(e.ts)}</span></div>`;
    }).join("");
  }

  /* ── 主界面：有特别提醒就挂一条提示，点它就能听 ── */
  function renderPinBar() {
    const bar = $("#pinBar");
    if (!bar) return;
    const ps = [];
    (pet.notes || []).forEach(n => {
      if (n.pin && n.who !== me && pinLeft(n) > 0) ps.push({ type: "留言", ...n, key: "n" + n.id });
    });
    (pet.loves || []).forEach(l => {
      if (l.pin && l.who !== me && pinLeft(l) > 0) ps.push({ type: "情话", ...l, key: "l" + l.id });
    });
    ps.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (!ps.length) { bar.classList.remove("show"); bar.innerHTML = ""; return; }
    const first = ps[0];
    const who = first.who === "her" ? "妈妈" : "爸爸";
    const safe = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
    bar.innerHTML = '<span class="pb-ico">📌</span>'
      + '<span class="pb-txt">' + safe(who) + "给你留了 "
      + (ps.length > 1 ? ps.length + " 条" : "一条") + "特别提醒"
      + '<em>' + (ps.length === 1
          ? "「" + safe(String(first.text).slice(0, 14)) + "」还剩 " + pinLeft(first) + " 次"
          : "点这里，让狗一条条念给你听") + '</em></span>'
      + '<span class="pb-go">去听 ›</span>';
    bar.classList.add("show");
    bar.onclick = () => showPinAlert(ps);
  }

  function renderNotes() {
    const list = (pet.notes || []).slice(0, 20);
    $("#noteList").innerHTML = list.length ? list.map(n => {
      const pin = !!n.pin;
      return '<div class="note ' + (n.who === me ? "mine" : "") + (pin ? " pinned" : "") + '">'
        + '<span class="ava">' + DogArt.avatar(n.who) + '</span>'
        + '<div class="body"><div class="txt">' + (pin ? '<i class="pin">📌</i>' : "") + esc(n.text) + '</div>'
        + '<div class="meta">' + esc(names[n.who] || "？") + (n.who === me ? "（你留的）" : "")
        + ' · ' + ago(n.ts) + (pin ? ' · 提醒剩 ' + pinLeft(n) + ' 次' : '') + '</div></div>'
        + '<span class="nact">'
        + '<button class="pinbtn' + (pin ? " on" : "") + '" data-pin="' + n.id + '">📌</button>'
        + '<button class="del" data-del="' + n.id + '">删</button>'
        + '</span>'
        + '</div>';
    }).join("")
      : '<p class="hint" style="text-align:center;margin:26px 0">还没有留言。写一句，对方打开就能看见。</p>';
    $$("#noteList .pinbtn").forEach(b => b.onclick = () => togglePin("note", b.dataset.pin));
    $$("#noteList .del").forEach(b => b.onclick = () => {
      pet.notes = (pet.notes || []).filter(x => String(x.id) !== b.dataset.del);
      renderNotes(); save(); render();
      toast("留言删掉了");
    });
  }
  /* 单条切换特别提醒 */
  function togglePin(kind, id) {
    const arr = kind === "note" ? (pet.notes || []) : (pet.loves || []);
    const it = arr.find(x => String(x.id) === String(id));
    if (!it) return;
    if (it.pin) {
      it.pin = false; it.pinLeft = 0;
      toast("已取消特别提醒");
    } else {
      it.pin = true; it.pinLeft = PIN_LIMIT;
      toast("已设为特别提醒，狗会先念 " + PIN_LIMIT + " 遍");
      try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
    }
    if (kind === "note") renderNotes(); else renderLoves();
    updateLoveDot();
    save(); render();
  
  }

  const esc = s => String(s).replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  function ago(ts) {
    const m = Math.floor((Date.now() - ts) / MIN);
    if (m < 1) return "刚刚";
    if (m < 60) return m + " 分钟前";
    const h = Math.floor(m / 60);
    if (h < 24) return h + " 小时前";
    return Math.floor(h / 24) + " 天前";
  }

  function hearts() {
    const fx = $("#fx");
    for (let i = 0; i < 5; i++) {
      const s = document.createElement("span");
      s.className = "heart";
      s.textContent = ["💗", "💕", "✨"][i % 3];
      s.style.left = 32 + Math.random() * 36 + "%";
      s.style.top = 42 + Math.random() * 18 + "%";
      s.style.animationDelay = i * 70 + "ms";
      fx.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
    const d = $("#dog");
    d.classList.remove("tap"); void d.offsetWidth; d.classList.add("tap");
  }

  /* ───── 面板 ───── */
  function openSheet(id) {
    $$(".sheet").forEach(s => { if ("#" + s.id !== id) s.classList.remove("show"); });
    $("#mask").classList.add("show");
    $(id).classList.add("show");
  }
  function closeSheets() {
    $("#mask").classList.remove("show");
    $$(".sheet").forEach(s => s.classList.remove("show"));
  }
  $("#mask").onclick = closeSheets;
  $$("[data-close]").forEach(b => b.onclick = closeSheets);

  $("#btnSetting").onclick = () => openSheet("#sheetSet");
  $("#whoChip").onclick = toggleWho;
  $("#btnWho").onclick = () => { toggleWho(); closeSheets(); };
  function toggleWho() {
    me = me === "her" ? "him" : "her";
    localStorage.setItem(KEY_ME, me);
    render();
    toast(`现在是${myName()}的手机`);
  }

  /* 改自己的名字 */
  const NAME_TIPS = {
    her: ["妈妈", "宝贝", "老婆", "小仙女", "她"],
    him: ["爸爸", "老公", "大狗子", "他", "亲爱的"]
  };
  $("#btnMyName").onclick = () => {
    $("#myNameInput").value = myName();
    $("#myNameQuick").innerHTML = NAME_TIPS[me].map(n => `<button>${n}</button>`).join("");
    openSheet("#sheetMyname");
    setTimeout(() => $("#myNameInput").focus(), 320);
  };
  $("#myNameQuick").onclick = e => { if (e.target.tagName === "BUTTON") $("#myNameInput").value = e.target.textContent; };
  $("#btnMyNameOk").onclick = () => {
    const v = $("#myNameInput").value.trim().slice(0, 6);
    if (!v) return toast("名字不能是空的");
    pet.names = pet.names || {};
    pet.names[me] = v;
    bindNames();
    render(); save(); closeSheets();
    toast(`好，以后你就是「${v}」`);
    bubble(`我叫你「${v}」，记下了`);
  };

  $("#btnRename").onclick = () => { $("#nameInput").value = pet.name; openSheet("#sheetName"); setTimeout(() => $("#nameInput").focus(), 320); };
  $("#nameQuick").innerHTML = ["奶糖", "大金", "旺财", "布丁", "小满", "团子"].map(n => `<button>${n}</button>`).join("");
  $("#nameQuick").onclick = e => { if (e.target.tagName === "BUTTON") $("#nameInput").value = e.target.textContent; };
  $("#btnNameOk").onclick = () => {
    const v = $("#nameInput").value.trim().slice(0, 8);
    if (!v) return toast("名字不能是空的");
    pet.name = v; render(); save(); closeSheets(); toast("它叫「" + v + "」了");
  };

  $("#btnBreed").onclick = () => { renderBreeds(); openSheet("#sheetBreed"); };
  function renderBreeds() {
    $("#breedList").innerHTML = Object.entries(DogArt.BREEDS).map(([k, b]) =>
      `<div class="breed ${k === pet.breed ? "sel" : ""}" data-b="${k}">
        <div style="height:78px;display:grid;place-items:center">${DogArt.dogSVG(k, stageInfo(daysAlive()).key, "happy")}</div>
        <span>${b.name}</span></div>`).join("");
    $$("#breedList .breed").forEach(el => el.onclick = () => {
      const target = el.dataset.b;
      if (target === pet.breed) { closeSheets(); return; }
      preloadArt();
      const want = (DogArt.IMG_ART[target] && (DogArt.IMG_ART[target].pup || DogArt.IMG_ART[target].adult)) || "";
      const swap = () => {
        if (pet.breed === target) return;
        pet.breed = target;
        render(); renderBreeds(); save(); closeSheets();
        toast(`换成${DogArt.BREEDS[target].name}了`);
      };
      if (!want) return swap();
      const probe = new Image();
      probe.onload = swap; probe.onerror = swap;
      probe.src = want;
      setTimeout(swap, 900);
    });
  }

  /* 留言板 */
  $("#btnNote").onclick = () => { openSheet("#sheetNote"); markNotesRead(); };
  $("#btnNoteSend").onclick = sendNote;
  function sendNote() {
    const el = $("#noteInput");
    const v = el.value.trim().slice(0, 60);
    if (!v) return toast("写点什么吧");
    pet.notes = pet.notes || [];
    pet.notes.unshift({ id: Date.now(), who: me, text: v, ts: Date.now(), readBy: { [me]: Date.now() }, pin: !!($("#notePin") && $("#notePin").checked) });
    pet.notes = pet.notes.slice(0, 30);
    pet.log.unshift({ id: Date.now() + Math.random(), who: me, act: "note", ts: Date.now() });
    pet.log = pet.log.slice(0, 40);
    el.value = "";
    render(); save();
    toast("留言留在狗窝里了");
    bubble("我会把这句话带给Ta的");
  }
  function markNotesRead() {
    let changed = false;
    (pet.notes || []).forEach(n => {
      if (!n.readBy) n.readBy = {};
      if (!n.readBy[me] && n.who !== me) { n.readBy[me] = Date.now(); changed = true; }
    });
    if (changed) { render(); save(); }
  }
  function speakNote() {
    const un = (pet.notes || []).find(n => (!n.readBy || !n.readBy[me]) && n.who !== me);
    if (un) { bubble(`${names[un.who]}说：「${un.text}」`); return true; }
    return false;
  }

  /* ───── 爱心：念对方留下的留言 ───── */
  const other = () => (me === "her" ? "him" : "her");
  /* 狗对你们的固定称呼：她=妈妈，他=爸爸 */
  const callMe = () => (me === "her" ? "妈妈" : "爸爸");
  const callOther = () => (me === "her" ? "爸爸" : "妈妈");
  /* ── 特别提醒：对方留了没看过的，打开就弹窗 ── */
  const pinSeenKey = () => `petdog.pinseen.${me}`;
  function pendingPins() {
    const seen = JSON.parse(localStorage.getItem(pinSeenKey()) || "[]");
    const out = [];
    (pet.notes || []).forEach(n => {
      if (n.pin && n.who !== me && !seen.includes("n" + n.id)) out.push({ type: "留言", ...n, key: "n" + n.id });
    });
    (pet.loves || []).forEach(l => {
      if (l.pin && l.who !== me && !seen.includes("l" + l.id)) out.push({ type: "情话", ...l, key: "l" + l.id });
    });
    return out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  }
  function markPinsSeen(list) {
    const seen = JSON.parse(localStorage.getItem(pinSeenKey()) || "[]");
    list.forEach(x => { if (!seen.includes(x.key)) seen.push(x.key); });
    localStorage.setItem(pinSeenKey(), JSON.stringify(seen.slice(-80)));
  }
  let alertList = [], pinAlertDone = false, pinAlertTimer = null;
  function showPinAlert(list) {
    alertList = Array.isArray(list) && list.length ? list : pendingPins();
    if (!alertList.length) return false;
    const box = $("#alertBody");
    box.innerHTML = alertList.map(x => `
      <div class="alert-item">
        <div class="alert-top"><span class="ava sm">${DogArt.avatar(x.who)}</span>
          <b>${esc(names[x.who] || callOther())}</b>
          <i class="tag">${x.type} · 特别提醒</i></div>
        <div class="alert-txt">${esc(x.text)}</div>
        <div class="alert-time">${ago(x.ts)}</div>
      </div>`).join("");
    openSheet("#sheetAlert");
    try { navigator.vibrate && navigator.vibrate([40, 60, 40]); } catch (e) {}
    return true;
  }
  $("#btnAlertOk").onclick = () => { markPinsSeen(alertList); closeSheets(); };
  $("#btnAlertRead").onclick = () => {
    const first = alertList[0];
    markPinsSeen(alertList);
    closeSheets();
    if (!first) return;
    setTimeout(() => {
      wakeUp();
      setTempMood("happy", 8000);
      hearts();
      setAction("hug", 1800);
      bubble(`${callMe()}，${callOther()}跟你说；${first.text}`);
      const src = first.type === "留言"
        ? (pet.notes || []).find(n => String(n.id) === String(first.id))
        : (pet.loves || []).find(l => String(l.id) === String(first.id));
      if (src) {
        if (first.type === "留言") { if (!src.readBy) src.readBy = {}; src.readBy[me] = Date.now(); }
        tickPin(src);
      }
      pet.bond += 2;
      pet.log.unshift({ id: Date.now() + Math.random(), who: me, act: first.type === "留言" ? "readnote" : "hug", ts: Date.now() });
      pet.log = pet.log.slice(0, 40);
      render(); save();
    }, 320);
  };

  /* 念哪条：特别提醒最优先，其次最近留下的 */
  const PIN_LIMIT = 3;
  function pinLeft(x) { return typeof x.pinLeft === "number" ? x.pinLeft : PIN_LIMIT; }
  /* 念过一遍：特别提醒次数减一，念满 3 遍自动取消 */
  function tickPin(x) {
    if (!x || !x.pin) return;
    x.pinLeft = pinLeft(x) - 1;
    if (x.pinLeft <= 0) { x.pin = false; x.pinLeft = 0; }
  }
  /* 顺着最近的往下轮，不老是同一条 */
  function rollingPick(pool) {
    if (!pool.length) return null;
    const sorted = pool.slice().sort((a, b) => (b.ts || 0) - (a.ts || 0));
    const last = localStorage.getItem("petdog.lastRead." + me);
    const i = sorted.findIndex(x => String(x.id) === String(last));
    const nx = (i >= 0 && i + 1 < sorted.length) ? sorted[i + 1] : sorted[0];
    localStorage.setItem("petdog.lastRead." + me, String(nx.id));
    return nx;
  }
  /* 念哪条：特别提醒 → 顺着最近的轮着念 */
  function pickNote() {
    const list = (pet.notes || []).filter(n => n && n.text);
    const theirs = list.filter(n => n.who === other());
    const pool = theirs.length ? theirs : list;
    if (!pool.length) return null;
    const pins = pool.filter(n => n.pin).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (pins.length) return pins[0];
    return rollingPick(pool);
  }
  /* 念哪句情话：同样规则 */
  function pickLove() {
    const arr = (Array.isArray(pet.loves) ? pet.loves : []).filter(l => l && l.text && String(l.text).trim());
    if (!arr.length) return null;
    const theirs = arr.filter(l => l.who === other());
    const pool = theirs.length ? theirs : arr;
    const pins = pool.filter(l => l.pin).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    if (pins.length) return pins[0];
    return rollingPick(pool);
  }
  /* 未读特别提醒的指示灯 */
  function updateLoveDot() {
    const has = (pet.loves || []).some(l => l.pin && l.who !== me);
    const d = $("#loveDot"); if (d) d.style.display = has ? "block" : "none";
  }
  function markLovesRead() { updateLoveDot(); }
  function readNote() {
    wakeUp();
    const n = pickNote();
    setTempMood("happy", 9000);
    hearts();
    if (!n) {
      setTimeout(() => bubble("留言板还是空的，先去写一句吧"), 120);
      return;
    }
    const myCall = callMe();
    const whoCall = callOther();
    setTimeout(() => bubble(n.who === me
      ? `${myCall}，你自己写过；${n.text}`
      : `${myCall}，${whoCall}跟你说；${n.text}`), 120);
    if (!n.readBy) n.readBy = {};
    n.readBy[me] = Date.now();
    tickPin(n);
    pet.bond += 1;
    pet.log.unshift({ id: Date.now() + Math.random(), who: me, act: "readnote", ts: Date.now() });
    pet.log = pet.log.slice(0, 40);
    render(); save();
  }

  /* ───── 抱抱：念你们自己写的情话（没有预设句子） ───── */
  function hug() {
    wakeUp();
    const pick = pickLove();
    if (!pick) {
      setTempMood("sad", 5000);
      bubble(`${callMe()}，情话库还是空的，先写几句吧`);
      setTimeout(() => { renderLoves(); openSheet("#sheetLove"); }, 900);
      render();
      return;
    }
    const line = pick.text;
    const say = (pick.who === me || pick.who === "both")
      ? `${callMe()}，你自己写过；${line}`
      : `${callMe()}，${callOther()}跟你说；${line}`;
    setTempMood("happy", 9000);
    bubble(say);
    hugFx();
    setAction("hug", 2000);
    bark(1, 0.2);
    tickPin(pick);
    pet.bond += 2;
    pet.log.unshift({ id: Date.now() + Math.random(), who: me, act: "hug", ts: Date.now() });
    pet.log = pet.log.slice(0, 40);
    render(); save();
  }
  /* 喂食：食物掉下来 */
  function foodFx() {
    const fx = $("#fx");
    for (let i = 0; i < 6; i++) {
      const s = document.createElement("span");
      s.className = "drop";
      s.textContent = ["🥩", "🍖", "🦴"][i % 3];
      s.style.left = 36 + Math.random() * 28 + "%";
      s.style.animationDelay = i * 90 + "ms";
      fx.appendChild(s);
      setTimeout(() => s.remove(), 1600);
    }
  }
  /* 洗澡：泡泡往上飘 */
  function bubbleFx() {
    const fx = $("#fx");
    for (let i = 0; i < 10; i++) {
      const s = document.createElement("span");
      s.className = "bub";
      s.style.left = 22 + Math.random() * 56 + "%";
      s.style.width = s.style.height = (6 + Math.random() * 12) + "px";
      s.style.animationDelay = i * 90 + "ms";
      fx.appendChild(s);
      setTimeout(() => s.remove(), 2000);
    }
  }
  /* 玩球：球被抛进来 */
  function ballFx() {
    const fx = $("#fx");
    for (let i = 0; i < 2; i++) {
      const b = document.createElement("span");
      b.className = "ball";
      b.textContent = "🎾";
      b.style.animationDelay = i * 320 + "ms";
      fx.appendChild(b);
      setTimeout(() => b.remove(), 1900);
    }
  }

  function hugFx() {
    const d = $("#dog");
    d.classList.remove("hug"); void d.offsetWidth; d.classList.add("hug");
    const fx = $("#fx");
    for (let i = 0; i < 9; i++) {
      const s = document.createElement("span");
      s.className = "heart";
      s.textContent = ["💗", "💕", "💞"][i % 3];
      s.style.left = 20 + Math.random() * 60 + "%";
      s.style.top = 46 + Math.random() * 22 + "%";
      s.style.animationDelay = i * 80 + "ms";
      fx.appendChild(s);
      setTimeout(() => s.remove(), 1600);
    }
  }

  /* 情话库 */
  function ensureLoves() {
    if (!Array.isArray(pet.loves)) pet.loves = [];
    return pet.loves;
  }
  $("#btnLoveTop").onclick = () => { renderLoves(); openSheet("#sheetLove"); markLovesRead(); };
  function renderLoves() {
    const arr = ensureLoves();
    $("#loveList").innerHTML = arr.length ? arr.map(l => {
      const pin = !!l.pin;
      const mine = l.who === me;
      const who = l.who && l.who !== "both" ? (mine ? callMe() + "（你写的）" : callOther()) : "";
      return '<div class="love-item' + (pin ? " pinned" : "") + '">'
        + (l.who && l.who !== "both" ? '<span class="ava sm">' + DogArt.avatar(l.who) + '</span>' : '')
        + '<span class="lt">' + (pin ? '<i class="pin">📌</i>' : '') + esc(l.text)
        + '<em class="lw">' + esc(who) + (l.ts ? " · " + ago(l.ts) : "") + (pin ? " · 提醒剩 " + pinLeft(l) + " 次" : "") + '</em></span>'
        + '<button class="pinbtn' + (pin ? " on" : "") + '" data-pin="' + l.id + '">📌</button>'
        + '<button class="del" data-id="' + l.id + '">删</button></div>';
    }).join("") : '<p class="empty-tip">还没写情话。写几句，抱抱的时候狗会念给对方听。</p>';
    $$("#loveList .pinbtn").forEach(b => b.onclick = () => togglePin("love", b.dataset.pin))
    $$("#loveList .del").forEach(b => b.onclick = () => {
      pet.loves = ensureLoves().filter(x => String(x.id) !== b.dataset.id);
      renderLoves(); save(); render();
    });
    const lc = $("#loveCount"); if (lc) lc.textContent = arr.length + " 条";
  }
  $("#btnLoveAdd").onclick = () => {
    const el = $("#loveInput");
    const v = el.value.trim().slice(0, 40);
    if (!v) return toast("写一句想对 Ta 说的话");
    ensureLoves();
    pet.loves.unshift({ id: Date.now(), text: v, who: me, ts: Date.now(), pin: !!($("#lovePin") && $("#lovePin").checked) });
    pet.loves = pet.loves.slice(0, 60);
    el.value = "";
    renderLoves(); save(); render();
    toast("加进去了，抱抱的时候会念");
  };
  $("#btnLoveReset").onclick = () => {
    if (!ensureLoves().length) return toast("本来就是空的");
    if (!confirm("清空整个情话库？清掉就没了。")) return;
    pet.loves = [];
    renderLoves(); save(); render();
    toast("清空了");
  };

  /* ───── 纪念日 ───── */
  const dayNo = ts => { const a = new Date(ts); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.floor((b - a) / 864e5) + 1; };
  const leftDays = d => { const a = new Date(d + "T00:00:00"); a.setHours(0, 0, 0, 0); const b = new Date(); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 864e5); };
  const isoDay = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  function cdList() {
    if (!Array.isArray(pet.countdowns)) pet.countdowns = [];
    return pet.countdowns.filter(c => c && c.date).map(c => ({ ...c, left: leftDays(c.date) })).sort((a, b) => a.left - b.left);
  }
  /* 图片预热：把四个品种的图都拉到本地缓存，切换就不会卡 */
  let artReady = false;
  function preloadArt() {
    if (artReady) return;
    artReady = true;
    const sets = (window.DogArt && DogArt.IMG_ART) || {};
    let n = 0;
    Object.keys(sets).forEach(k => {
      Object.keys(sets[k]).forEach(a => {
        const src = sets[k][a];
        if (!src) return;
        const img = new Image();
        img.decoding = "async";
        img.src = src;
        n++;
      });
    });
    return n;
  }

  /* 今天是不是大日子：倒计时归零 / 在一起满整年 */
  const BDAY_WISH = {
    her: ["祝妈妈快快乐乐，永远是小仙女", "祝妈妈天天开心，越来越好看", "祝妈妈岁岁平安，想吃的都不长胖"],
    him: ["祝爸爸事事顺心，别再熬夜了", "祝爸爸天天有精神，赚钱不辛苦", "祝爸爸身体棒棒，陪着妈妈久一点"]
  };
  /* 你填"优优"，界面上要显示成"优优生日" */
  function cdName(title) {
    const t = String(title || "").trim();
    if (!t) return "这个日子";
    if (/(生日|纪念|周年|节|礼|日)$/.test(t)) return t;
    return t + "生日";
  }
  function celebrate() {
    const cds = cdList().filter(c => c.left === 0);
    const a = pet.anniversary || 0;
    const isYear = a && dayNo(a) > 1 && (dayNo(a) - 1) % 365 === 0;
    if (!cds.length && !isYear) return { on: false };
    const wishArr = BDAY_WISH[me === "her" ? "her" : "him"];
    const wish = wishArr[Math.floor(Math.random() * wishArr.length)];
    const names = cds.map(c => cdName(c.title));
    if (isYear) names.push(`你们在一起第 ${dayNo(a) - 1} 天`);
    const icon = isYear && !cds.length ? "🎉" : "🎂";
    const head = names.length > 1 ? `今天是${names.join("、")}` : `今天是${names[0]}`;
    return { on: true, title: names[0], icon, text: `${head}，${wish}`, count: names.length };
  }
  let celebratedKey = "";
  /* 撒花 */
  function confettiFx() {
    const box = document.createElement("div");
    box.className = "confetti";
    document.body.appendChild(box);
    const colors = ["#ff7aa8", "#ffd166", "#8ecae6", "#b48cf2", "#ff9f68", "#ffffff"];
    for (let i = 0; i < 40; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "%";
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 0.9).toFixed(2) + "s";
      s.style.animationDuration = (1.9 + Math.random() * 1.4).toFixed(2) + "s";
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(s);
    }
    setTimeout(() => box.remove(), 4200);
  }
  function cakeFx() {
    const fx = $("#fx");
    for (let i = 0; i < 3; i++) {
      const s = document.createElement("span");
      s.className = "cake";
      s.textContent = ["🎂", "🎉", "🎈"][i];
      s.style.left = [10, 78, 46][i] + "%";
      s.style.top = [58, 55, 74][i] + "%";
      s.style.animationDelay = i * 260 + "ms";
      fx.appendChild(s);
      setTimeout(() => s.remove(), 2600);
    }
  }
  function renderAnniBar() {
    const a = pet.anniversary || 0;
    const cds = cdList();
    const near = cds.find(c => c.left >= 0);
    const cel = celebrate();
    let html = "";
    if (cel.on) {
      html = `<span class="cel">${cel.icon} ${esc(cel.text)}</span>`;
    } else {
      if (a) html += `在一起的第 <b>${dayNo(a)}</b> 天`;
      const upcoming = cds.filter(c => c.left > 0).slice(0, 3);
    if (upcoming.length) {
      html += upcoming.map(c =>
        `${(a || html) ? '<span class="dotm"> · </span>' : ""}${esc(cdName(c.title))} 还有 <b>${c.left}</b> 天`
      ).join("");
    }
    }
    $("#anniText").innerHTML = html || "点这里，设一个你们在一起的日子";
    $("#anniBar").classList.toggle("is-cel", cel.on);
    const key = cel.on ? cel.icon + cel.title + isoDay(Date.now()) : "";
    if (cel.on && key !== celebratedKey) {
      celebratedKey = key;
      setTimeout(() => { confettiFx(); cakeFx(); setTempMood("happy", 6000); }, 400);
    }
    $("#setAnni").textContent = a ? `第 ${dayNo(a)} 天` : "未设置";
  }
  function renderAnniSheet() {
    const a = pet.anniversary || 0;
    $("#anniDays").textContent = a ? `${dayNo(a)} 天` : "未设置";
    $("#anniDate").value = a ? isoDay(a) : "";
    const cds = cdList();
    $("#cdList").innerHTML = cds.length ? cds.map(c =>
      `<div class="cd-item"><span class="nm">${esc(c.title)}</span><span class="dd">${c.left >= 0 ? "还有 " + c.left + " 天" : "已过 " + -c.left + " 天"}</span><button class="del" data-id="${c.id}">删</button></div>`).join("")
      : `<p class="hint">还没有倒数日，上面加一个吧</p>`;
    $$("#cdList .del").forEach(b => b.onclick = () => {
      pet.countdowns = pet.countdowns.filter(x => String(x.id) !== b.dataset.id);
      renderAnniSheet(); renderAnniBar(); render(); save();
    });
  }
  $("#anniBar").onclick = () => { renderAnniSheet(); openSheet("#sheetAnni"); };
  $("#btnAnni").onclick = () => { renderAnniSheet(); openSheet("#sheetAnni"); };
  $("#anniDate").onchange = e => {
    const v = e.target.value;
    pet.anniversary = v ? new Date(v + "T00:00:00").getTime() : 0;
    renderAnniSheet(); renderAnniBar(); render(); save();
  };
  $("#btnCdAdd").onclick = () => {
    const t = $("#cdTitle").value.trim(), d = $("#cdDate").value;
    if (!t || !d) return toast("名字和日期都要填");
    if (!Array.isArray(pet.countdowns)) pet.countdowns = [];
    pet.countdowns.push({ id: Date.now(), title: t.slice(0, 10), date: d });
    $("#cdTitle").value = ""; $("#cdDate").value = "";
    renderAnniSheet(); renderAnniBar(); render(); save();
  };

  /* ───── 我们的相册 ───── */
  const PHOTO_MAX = 12, PHOTO_EDGE = 720, PHOTO_Q = 0.55;
  function compressImg(file) {
    return new Promise(res => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, PHOTO_EDGE / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", PHOTO_Q));
      };
      img.onerror = () => res(null);
      img.src = URL.createObjectURL(file);
    });
  }
  function renderPhotos() {
    if (!Array.isArray(pet.photos)) pet.photos = [];
    const n = pet.photos.length;
    $("#setPhoto").textContent = n + " 张";
    $("#photoHint").textContent = n >= PHOTO_MAX ? "放满 12 张了，删掉几张再加" : `还可以放 ${PHOTO_MAX - n} 张`;
    $("#photoGrid").innerHTML = pet.photos.length ? pet.photos.map(p => {
      const d = new Date(p.ts);
      return `<div class="ph"><img src="${p.data}" data-id="${p.id}" alt="">
        <button class="rm" data-rm="${p.id}">✕</button>
        <span class="dt">${d.getMonth() + 1}/${d.getDate()}</span></div>`;
    }).join("") : `<p class="hint" style="grid-column:1/-1">还没有照片，点上面的按钮加</p>`;
    $$("#photoGrid img").forEach(im => im.onclick = () => {
      $("#photoBig").src = im.src;
      $("#photoView").classList.add("show");
    });
    $$("#photoGrid .rm").forEach(b => b.onclick = e => {
      e.stopPropagation();
      pet.photos = pet.photos.filter(x => String(x.id) !== b.dataset.rm);
      renderPhotos(); render(); save();
    });
  }
  $("#photoClose").onclick = () => $("#photoView").classList.remove("show");
  $("#photoView").onclick = e => { if (e.target.id === "photoView") $("#photoView").classList.remove("show"); };
  $("#btnPhoto").onclick = () => { renderPhotos(); openSheet("#sheetPhoto"); };
  $("#btnAddPhoto").onclick = () => $("#photoInput").click();
  $("#photoInput").onchange = async e => {
    const files = [...e.target.files];
    const room = PHOTO_MAX - (pet.photos || []).length;
    e.target.value = "";
    if (room <= 0) return toast("最多 12 张，先删几张");
    if (!files.length) return;
    toast("正在处理照片…");
    if (!Array.isArray(pet.photos)) pet.photos = [];
    for (const f of files.slice(0, room)) {
      const d = await compressImg(f);
      if (d) pet.photos.unshift({ id: Date.now() + Math.random(), data: d, ts: Date.now() });
    }
    renderPhotos(); render(); save();
    toast("相册更新了，对方也能看到");
  };

  /* ───── 小狗叫声（Web Audio 合成，不用音频文件） ───── */
  let AC = null;
  const soundOn = () => localStorage.getItem("petdog.sound") !== "0";
  function ac() {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === "suspended") AC.resume();
    return AC;
  }
  function bark(times = 2, vol = 0.24) {
    if (!soundOn()) return;
    try {
      const ctx = ac(), now = ctx.currentTime;
      for (let i = 0; i < times; i++) {
        const t = now + i * 0.2;
        const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(560, t);
        o.frequency.exponentialRampToValueAtTime(155, t + 0.13);
        f.type = "bandpass"; f.frequency.setValueAtTime(1000, t); f.Q.value = 1.4;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
        o.connect(f); f.connect(g); g.connect(ctx.destination);
        o.start(t); o.stop(t + 0.19);
      }
    } catch (e) {}
  }
  function renderSound() { $("#setSound").textContent = soundOn() ? "开" : "关"; }
  $("#btnSound").onclick = () => {
    localStorage.setItem("petdog.sound", soundOn() ? "0" : "1");
    renderSound();
    if (soundOn()) { bark(2); toast("叫声打开了"); } else toast("叫声关了");
  };

  /* 图标角标：未读留言数 */
  function updateBadge() {
    const n = (pet.notes || []).filter(x => x.who !== me && (!x.readBy || !x.readBy[me])).length;
    try { if (navigator.setAppBadge) navigator.setAppBadge(n); } catch (e) {}
  }

  $("#btnInstall").onclick = () => { renderInstall(); openSheet("#sheetInstall"); };

  /* ── 装到桌面：自动认出你用的是什么浏览器 ── */
  function detectEnv() {
    const ua = navigator.userAgent || "";
    const standalone = window.matchMedia("(display-mode: standalone)").matches
      || window.navigator.standalone === true;
    let b = "other";
    if (/MicroMessenger/i.test(ua)) b = "wechat";
    else if (/QQ\//i.test(ua) && !/MQQBrowser/i.test(ua)) b = "qq";
    else if (/Weibo/i.test(ua)) b = "weibo";
    else if (/AlipayClient/i.test(ua)) b = "alipay";
    else if (/EdgA|EdgiOS/i.test(ua)) b = "edge";
    else if (/SamsungBrowser/i.test(ua)) b = "samsung";
    else if (/HuaweiBrowser|HBPC|HUAWEI/i.test(ua)) b = "huawei";
    else if (/MiuiBrowser|XiaoMi/i.test(ua)) b = "miui";
    else if (/VivoBrowser/i.test(ua)) b = "vivo";
    else if (/HeyTapBrowser|OppoBrowser/i.test(ua)) b = "oppo";
    else if (/UCBrowser|Quark/i.test(ua)) b = "uc";
    else if (/Chrome/i.test(ua) && !/CriOS/i.test(ua)) b = "chrome";
    else if (/iPhone|iPad|iPod/i.test(ua)) b = "safari";
    else if (/Safari/i.test(ua)) b = "safari";
    return { b, standalone, ua };
  }

  function renderInstall() {
    const box = $("#installBody");
    if (!box) return;
    const { b, standalone } = detectEnv();
    const url = location.origin + location.pathname;
    const copyRow = '<button class="primary" id="btnCopyUrl" style="margin-top:14px">复制网址</button>';

    if (standalone) {
      box.innerHTML = '<p class="inst-t">🎉 你已经装好了</p>'
        + '<p class="hint" style="margin-top:0">现在这个页面就是装好的样子——满屏都是狗，没有地址栏。</p>'
        + '<p class="hint">想重新装：先在桌面长按小狗图标卸载，再用浏览器打开网址按步骤装一遍。</p>';
      return;
    }

    const inApp = { wechat: "微信", qq: "QQ", weibo: "微博", alipay: "支付宝" }[b];
    if (inApp) {
      box.innerHTML = '<div class="warn-box">'
        + '<b>现在是在' + inApp + '里打开的，装不了</b>'
        + '<p>' + inApp + '内置的浏览器不支持装 App。按下面做：</p></div>'
        + '<ol class="steps">'
        + '<li>点右上角 <b>「···」</b></li>'
        + '<li>选 <b>「在浏览器打开」</b>（有的叫「用默认浏览器打开」）</li>'
        + '<li>打开后回到这个页面，再看一次说明</li>'
        + '</ol>'
        + '<p class="hint">没有 Chrome 的话，先去应用商店装一个 <b>Chrome</b>，再打开网址。</p>'
        + '<p class="inst-t">📋 先把网址存下来</p>'
        + '<p class="hint" style="margin-top:0;word-break:break-all">' + url + '</p>'
        + copyRow;
      $("#btnCopyUrl").onclick = () => {
        try { navigator.clipboard.writeText(url); toast("网址复制好了"); } catch (e) { toast(url); }
      };
      return;
    }

    const chinese = { huawei: "华为浏览器", miui: "小米浏览器", vivo: "vivo 浏览器",
                      oppo: "OPPO 浏览器", uc: "UC / 夸克" }[b];
    let html = "";
    if (chinese) {
      html += '<div class="warn-box tall">'
        + '<b>你用的是' + chinese + '，装不完整</b>'
        + '<p>这些浏览器只能「添加到桌面」生成一个快捷方式，打开还是有地址栏、也不能离线用。</p>'
        + '<p>想要跟真 App 一样，建议装 <b>Chrome</b> 再打开这个网址。</p></div>';
    }

    html += '<p class="inst-t">🤖 安卓 · Chrome / Edge（推荐）</p>'
      + '<ol class="steps">'
      + '<li>看屏幕<b>最右上角</b>，有个 <b>⋮</b>（三个竖着的小点）</li>'
      + '<li>点它，在菜单里找 <b>「安装应用」</b> 或 <b>「添加到主屏幕」</b></li>'
      + '<li>点确认，桌面上就多一只小狗</li>'
      + '</ol>'
      + '<div class="tip-box">'
      + '<b>找不到 ⋮ ？试这几个办法</b>'
      + '<ul class="steps" style="margin-top:6px">'
      + '<li><b>看地址栏右边</b>：有个像「手机 + 向下箭头」的小图标，直接点它就能装</li>'
      + '<li><b>看屏幕底部</b>：有些手机 Chrome 把菜单放到了最下面</li>'
      + '<li><b>把屏幕往下滑一点</b>：地址栏会自动露出 ⋮</li>'
      + '<li><b>菜单在左边</b>：少数机型是三条横线（≡）</li>'
      + '<li>以上都没有 → 这个浏览器不支持装，装个 <b>Chrome</b></li>'
      + '</ul></div>'
      + '<p class="inst-t">🍎 她的 iPhone（必须用 Safari）</p>'
      + '<ol class="steps">'
      + '<li>点屏幕<b>最下面中间</b>的分享图标（方框 + 上箭头 ⬆️）</li>'
      + '<li>往上滑，找 <b>「添加到主屏幕」</b></li>'
      + '<li>右上角点 <b>「添加」</b></li>'
      + '</ol>'
      + '<p class="hint">不用越狱、不用 App Store、不用付费开发者账号。装好跟普通 App 一样用。</p>'
      + copyRow;

    box.innerHTML = html;
    $("#btnCopyUrl").onclick = () => {
      try { navigator.clipboard.writeText(url); toast("网址复制好了"); } catch (e) { toast(url); }
    };
  }

  $("#btnPair").onclick = () => { $("#pairCode").textContent = room; openSheet("#sheetPair"); };
  $("#btnCopyCode").onclick = async () => {
    try { await navigator.clipboard.writeText(room); toast("配对码已复制"); }
    catch (e) { toast("配对码：" + room); }
  };
  $("#btnServer").onclick = () => { $("#serverInput").value = Sync.config().server || ""; openSheet("#sheetServer"); };
  $("#btnServerOk").onclick = () => {
    const v = $("#serverInput").value.trim();
    Sync.setConfig(v, room);
    render(); closeSheets();
    toast(v ? "已连接，开始同步" : "已断开，回到本机");
  };

  $("#btnReset").onclick = () => {
    if (!confirm("重新领养会重置年龄和所有记录，确定吗？")) return;
    const keepNotes = pet.notes, keepNames = pet.names;
    pet = fresh();
    pet.notes = keepNotes || [];
    pet.names = keepNames || names;
    render(); save(); closeSheets(); toast("家里来了一只新的小狗");
  };

  $$(".act").forEach(b => b.onclick = () => {
    const k = b.dataset.act;
    if (k === "heart") return readNote();
    if (k === "hug") return hug();
    doAct(k);
  });
  $("#dogWrap").onclick = () => {
    if (sleeping()) { wakeUp(); bubble("唔…被你摸醒了"); render(); return; }
    doAct("pet");
  };

  /* ───── 3D 立体感：狗跟着你的手指转一点 ───── */
  let tiltRaf = null;
  function initTilt() {
    const wrap = document.getElementById("dogWrap");
    const stage = document.getElementById("stage") || wrap;
    if (!wrap || !stage) return;
    const apply = (dx, dy) => {
      const d = dogNode();
      if (!d || grabbing) return;
      d.style.transform = "rotateY(" + dx + "deg) rotateX(" + dy + "deg)";
    };
    const move = e => {
      if (grabbing) return;
      const r = stage.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
      const dx = Math.max(-13, Math.min(13, nx * 13));
      const dy = Math.max(-9, Math.min(9, -ny * 9));
      if (tiltRaf) return;
      tiltRaf = requestAnimationFrame(() => { tiltRaf = null; apply(dx.toFixed(2), dy.toFixed(2)); });
    };
    const reset = () => {
      const d = dogNode();
      if (d) d.style.transform = "";
    };
    stage.addEventListener("pointermove", move);
    stage.addEventListener("pointerleave", () => { if (!grabbing) reset(); });
    /* 手机没有 hover，摇一摇也能晃 */
    window.addEventListener("deviceorientation", e => {
      if (grabbing || e.gamma == null) return;
      const dx = Math.max(-12, Math.min(12, e.gamma * 0.6));
      const dy = Math.max(-8, Math.min(8, (e.beta - 45) * 0.22));
      apply(dx.toFixed(2), dy.toFixed(2));
    }, true);
  }

  /* ───── 让狗活起来：自由走动 + 拖着玩 ───── */
  let dogX = 0, dogY = 0, grabbing = false, grabMoved = false;
  let walkTimer = null, walkAnimTimer = null;
  const dogNode = () => document.getElementById("dog");
  const gStart = { x: 0, y: 0, bx: 0, by: 0 };

  /* 现在的缩放比例（走远路时会变小） */
  function dogScale() {
    const v = parseFloat(dogNode().style.getPropertyValue("--s"));
    return isNaN(v) ? 1 : v;
  }
  function spanLimit(scale) {
    const w = document.getElementById("dogWrap");
    if (!w) return 0;
    const s = typeof scale === "number" ? scale : dogScale();
    const max = (w.clientWidth - dogNode().offsetWidth * s) / 2 + 18;
    return Math.max(0, max);
  }
  function placeDog(x, y) {
    dogX = x;
    dogY = typeof y === "number" ? y : dogY;
    dogNode().style.left = dogX + "px";
    dogNode().style.top = dogY + "px";
  }
  function stopWalking() {
    clearTimeout(walkAnimTimer);
    dogNode().classList.remove("walking");
  }
  function walkOnce() {
    if (grabbing || sleeping() || tempAction) return;
    if (document.querySelector(".sheet.show")) return;
    if (document.visibilityState !== "visible") return;
    /* 一半概率溜达到远一点的地方（变小 + 上移），像在房间里走 */
    const deep = Math.random() < 0.55;
    const s = deep ? 0.8 : 1;
    const y = deep ? -30 : 0;
    const max = spanLimit(s);
    if (max < 8) return;
    const from = dogX;
    let to = (Math.random() * 2 - 1) * max;
    if (Math.abs(to - from) < max * 0.5) to = -from || max * 0.8;
    const dist = Math.abs(to - from) + Math.abs(y - dogY) * 1.6;
    const ms = Math.min(2800, Math.max(560, dist * 6));
    const d = dogNode();
    d.style.setProperty("--s", s);
    d.style.transition = "left " + ms + "ms cubic-bezier(.42,0,.46,1), top " + ms + "ms cubic-bezier(.42,0,.46,1)";
    d.style.left = to + "px";
    d.style.top = y + "px";
    dogX = to; dogY = y;
    d.classList.add("walking");
    clearTimeout(walkAnimTimer);
    walkAnimTimer = setTimeout(stopWalking, ms + 80);
    scheduleWalk();
  }
  function scheduleWalk() {
    clearTimeout(walkTimer);
    const wait = 5200 + Math.random() * 7200;
    walkTimer = setTimeout(() => {
      if (Math.random() < 0.72) walkOnce(); else scheduleWalk();
    }, wait);
  }
  function initDogDrag() {
    dogNode().style.transition = dogNode().style.transition || "";
    dogNode().addEventListener("pointerdown", e => {
      if (e.button !== undefined && e.button !== 0) return;
      grabbing = true; grabMoved = false;
      clearTimeout(walkTimer); stopWalking();
      dogNode().style.transition = "none";
      gStart.x = e.clientX; gStart.y = e.clientY; gStart.bx = dogX; gStart.by = dogY;
      dogNode().classList.add("grabbed");
      try { dogNode().setPointerCapture(e.pointerId); } catch (err) {}
    });
    dogNode().addEventListener("pointermove", e => {
      if (!grabbing) return;
      const dx = e.clientX - gStart.x, dy = e.clientY - gStart.y;
      if (Math.abs(dx) + Math.abs(dy) > 7) grabMoved = true;
      const max = spanLimit();
      placeDog(Math.max(-max, Math.min(max, gStart.bx + dx)),
               Math.max(-96, Math.min(0, gStart.by + dy)));
    });
    const release = () => {
      if (!grabbing) return;
      grabbing = false;
      dogNode().classList.remove("grabbed");
      dogNode().style.transition = "top .34s cubic-bezier(.3,1.5,.5,1), left .2s ease";
      dogY = 0;
      dogNode().style.top = "0px";
      if (grabMoved) {
        setTempMood("happy", 2600);
        bubble("嘿嘿，晃得我头晕～");
      }
      scheduleWalk();
    };
    dogNode().addEventListener("pointerup", release);
    dogNode().addEventListener("pointercancel", release);
    dogNode().addEventListener("pointerleave", e => { if (!grabbing) return; });
    /* 拖过之后别再触发“摸摸” */
    document.getElementById("dogWrap").addEventListener("click", e => {
      if (grabMoved) { e.stopPropagation(); e.preventDefault(); grabMoved = false; }
    }, true);
    scheduleWalk();
  }

  /* ───── 待机小动作 ───── */
  let idleTimer = null;
  /* ── 狗时不时自己说句话、飘爱心、笑一个 ── */
  const BLESS = [
    "祝你们天天开心，一直一直在一起",
    "你们要好好的，不吵架，不分开",
    "我会一直陪着你们的，别怕",
    "祝妈妈和爸爸永远在一起，不分离",
    "今天也要开开心心的哦",
    "你们笑的时候我最开心了",
    "祝你们睡得香、吃得饱、少烦恼",
    "不许分开，我要一直看着你们",
    "抱一抱，什么气都消了",
    "祝你们长长久久，慢慢一起变老",
    "不管多难，回来我都在门口等你们",
    "今天也要记得对彼此说一句好话",
    "你们要是吵架了，就各自来抱我一下",
    "记得吃饭，别老是忙到忘了",
    "今天辛苦了吧，我陪你坐一会儿",
    "有你们在，我才有个家"
  ];
  let blessTimer = null, lastBless = 0, lastBlessLine = "";
  function bless() {
    if (document.visibilityState !== "visible") return;
    if (sleeping() || tempAction) return;
    if (document.querySelector(".sheet.show")) return;
    if (Date.now() - lastBless < 24000) return;
    lastBless = Date.now();
    let line;
    do { line = BLESS[Math.floor(Math.random() * BLESS.length)]; }
    while (line === lastBlessLine && BLESS.length > 1);
    lastBlessLine = line;
    bubble(`${callMe()}，${line}`);
    hearts();
    setTempMood("happy", 7000);
    render();
  }
  function scheduleBless(first) {
    clearTimeout(blessTimer);
    const wait = first ? 4200 : (26000 + Math.random() * 34000);
    blessTimer = setTimeout(() => { bless(); scheduleBless(false); }, wait);
  }
  function idleAct() {
    if (document.visibilityState !== "visible") return;
    if (sleeping() || tempMood) return;
    if (document.querySelector(".sheet.show")) return;
    const pick = Math.random();
    const el = $("#dog");
    if (pick < 0.34) {
      el.classList.remove("blink"); void el.offsetWidth; el.classList.add("blink");
      setTimeout(() => el.classList.remove("blink"), 700);
    } else if (pick < 0.62) {
      el.classList.remove("tilt"); void el.offsetWidth; el.classList.add("tilt");
      setTimeout(() => el.classList.remove("tilt"), 1100);
    } else if (pick < 0.82) {
      el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop");
      setTimeout(() => el.classList.remove("hop"), 900);
    } else {
      setTempMood("happy", 2200);
      if (Math.random() < 0.35) bubble(LINES.happy[Math.floor(Math.random() * LINES.happy.length)]);
    }
  }
  function scheduleIdle() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { idleAct(); scheduleIdle(); }, 4000 + Math.random() * 6000);
  }
  scheduleIdle();
  initDogDrag();
  initTilt();
  scheduleBless(true);
  setTimeout(showPinAlert, 1400);
  setTimeout(preloadArt, 1800);

  /* ───── 同步 ───── */
  Sync.onNeedSeed(() => pet);
  Sync.onState((st, from) => {
    if (!st || !st.updatedAt || st.updatedAt <= (pet.updatedAt || 0)) return;
    const lastMine = pet.log[0] && pet.log[0].id;
    pet = st;
    if (!pet.lastTick) pet.lastTick = Date.now();
    if (!Array.isArray(pet.notes)) pet.notes = [];
    if (typeof pet.sleepUntil !== "number") pet.sleepUntil = 0;
    localStorage.setItem(KEY_STATE, JSON.stringify(pet));
    render();
    const top = pet.log[0];
    if (from === "远程" && top && top.id !== lastMine && top.who !== me) {
      if (top.act === "note") {
        const n = (pet.notes || []).find(x => x.who === top.who);
        bubble(n ? `${names[n.who]}给你留言：「${n.text}」` : "有人给你留了句话");
      } else {
        toast(`${names[top.who] || "对方"}${(ACT_TXT[top.act] || "陪了陪").replace("{n}", pet.name)}`);
      }
      hearts();
    }
  });

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  /* ───── 启动 ───── */
  Sync.init();
  tick(true);
  render();
  setTimeout(() => { if (!speakNote()) say(); bark(1, 0.18); }, 900);

  setInterval(() => {
    tick(false);
    if (document.visibilityState === "visible") render();
  }, 30e3);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") { tick(true); render(); Sync.pull().catch(() => {}); }
  });

  window.addEventListener("beforeunload", () => {
    pet.lastTick = pet.lastTick || Date.now();
    localStorage.setItem(KEY_STATE, JSON.stringify(pet));
  });

  if (!localStorage.getItem("petdog.welcomed")) {
    localStorage.setItem("petdog.welcomed", "1");
    setTimeout(() => toast(`你好，${myName()}。这只小狗以后就拜托你们了`), 600);
  }

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  window.__pet = () => pet; // 调试用
  window.__dbg = { bless, celebrate, preloadArt, showPinAlert, pendingPins, pet: () => pet, render, save, doAct, mealLeft, stageInfo, daysAlive };
})();
