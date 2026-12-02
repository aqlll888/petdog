/* 小狗绘制：品种 × 阶段 × 心情 × 姿势
   风格：奶金色 + 柔和体积感（渐变立体）+ 毛茸茸边缘 + 大眼睛高光 */
(function (global) {
  const BREEDS = {
    golden: {
      name: "金毛", ear: "floppy", tail: "plume",
      body: "#f0c07a", light: "#fbe8c4", dark: "#d99a55", hi: "#fff6e2",
      earc: "#e8b46a", inner: "#c98550", muzzle: "#fdf6e8", chest: "#fdf4e0",
      nose: "#2f2320", paw: "#f8e0b8", browPatch: true, tuft: true
    },
    shiba: {
      name: "柴犬", ear: "pointy", tail: "curl",
      body: "#eda25e", light: "#fbe3c4", dark: "#cf8442", hi: "#fff2dd",
      earc: "#e0934c", inner: "#c17a38", muzzle: "#fdf8f0", chest: "#fdf8f0",
      nose: "#2d211c", paw: "#f7ddb8", browDot: true, tuft: true
    },
    corgi: {
      name: "柯基", ear: "pointy", tail: "stub", short: true,
      body: "#efb063", light: "#fce7c2", dark: "#d18c40", hi: "#fff4de",
      earc: "#e2994a", inner: "#c07c34", muzzle: "#fdf6e6", chest: "#fdfaf0",
      nose: "#2d211c", paw: "#f9e4c4", browPatch: true, tuft: true
    },
    husky: {
      name: "哈士奇", ear: "pointy", tail: "plume", mask: true,
      body: "#a8b3c2", light: "#dfe7f1", dark: "#7d8899", hi: "#f2f7fd",
      earc: "#98a3b3", inner: "#6d788c", muzzle: "#f9fbfe", chest: "#f9fbfe",
      nose: "#28303a", paw: "#e6edf5", eye: "#5b9be8", tuft: true
    },
    border: {
      name: "边牧", ear: "floppy", tail: "plume", blaze: true,
      body: "#3c3c46", light: "#f6f6f8", dark: "#26262e", hi: "#6e6e7e",
      earc: "#2e2e36", inner: "#8a5f5f", muzzle: "#fbfbfd", chest: "#fbfbfd",
      nose: "#1d1d22", paw: "#f4f4f7", tuft: true
    },
    czech: {
      name: "捷克狼犬", ear: "pointy", tail: "plume", mask: true, wolf: true,
      body: "#8d8577", light: "#cfc8b8", dark: "#66604f", hi: "#e2ddcf",
      earc: "#7b7364", inner: "#5a5346", muzzle: "#ded6c4", chest: "#d8d0be",
      nose: "#2a2620", paw: "#c9c1b0", eye: "#c98f3d", tuft: true
    }
  };

  /* 阶段比例：腿变长、身子变壮、头相对变小、耳朵变长、眼睛相对变小 */
  const SHAPE = {
    pup:   { leg: 18, bw: 72,  bh: 58, hr: 35.5, ear: 24, eye: 7.0, snout: 15, tail: 28 },
    teen:  { leg: 28, bw: 84,  bh: 74, hr: 33.5, ear: 36, eye: 6.6, snout: 17, tail: 36 },
    young: { leg: 36, bw: 92,  bh: 84, hr: 32.5, ear: 44, eye: 6.6, snout: 17.5, tail: 42 },
    adult: { leg: 42, bw: 100, bh: 92, hr: 32.5, ear: 50, eye: 6.4, snout: 17, tail: 46 }
  };
  const STAGES = {
    pup: { name: "幼犬", scale: 1 }, teen: { name: "少年", scale: 1 },
    young: { name: "青年", scale: 1 }, adult: { name: "成犬", scale: 1 }
  };

  const GROUND = 234;
  const C = { eye: "#2c1f1a" };

  /* ── 眼睛：始终睁眼（只有睡觉闭眼），开心时睁眼笑 ── */
  function eyes(p, b, mood) {
    const ex = p.eyeR, cy = p.eyeY, dx = p.eyeDx, cx = p.cx;
    const col = b.eye || C.eye;
    if (mood === "sleep") {
      return `<path d="M${cx - dx - ex * 1.05} ${cy} q${ex * 1.05} ${ex * 0.95} ${ex * 2.1} 0" stroke="#3b2b22" stroke-width="${ex * 0.42}" fill="none" stroke-linecap="round"/>
              <path d="M${cx + dx - ex * 1.05} ${cy} q${ex * 1.05} ${ex * 0.95} ${ex * 2.1} 0" stroke="#3b2b22" stroke-width="${ex * 0.42}" fill="none" stroke-linecap="round"/>`;
    }
    const happy = mood === "happy";
    const sad = mood === "sad";
    const ry = sad ? 0.82 : 1;
    const one = x => {
      const y = cy + (sad ? ex * 0.12 : 0);
      return `<ellipse cx="${x}" cy="${y}" rx="${ex}" ry="${ex * ry}" fill="${col}"/>
        <ellipse cx="${x}" cy="${y + ex * ry * 0.3}" rx="${ex * 0.78}" ry="${ex * ry * 0.5}" fill="#4a362c" opacity=".38"/>
        <circle cx="${x + ex * 0.24}" cy="${y - ex * ry * 0.34}" r="${ex * 0.3}" fill="#fff"/>
        <circle cx="${x - ex * 0.28}" cy="${y + ex * ry * 0.34}" r="${ex * 0.1}" fill="#fff" opacity=".6"/>
        ${sad ? `<path d="M${x - ex * 1.15} ${y - ex * 0.92} q${ex * 1.15} ${ex * 0.55} ${ex * 2.3} 0" stroke="#3b2b22" stroke-width="${ex * 0.18}" fill="none" opacity=".5" stroke-linecap="round"/>` : ""}`;
    };
    return one(cx - dx) + one(cx + dx);
  }

  function mouth(p, b, mood) {
    const cx = p.cx, my = p.muzzleY, w = p.snout * 0.5;
    const sw = p.snout * 0.085;
    const noseBottom = p.noseY + p.noseR * 1.5;
    if (mood === "sleep") {
      return `<path d="M${cx - w * 0.55} ${my} q${w * 0.55} ${p.snout * 0.22} ${w * 1.1} 0" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
    }
    const bridge = `<path d="M${cx} ${noseBottom} v${p.snout * 0.1}" stroke="#3a2a20" stroke-width="${sw}" stroke-linecap="round"/>`;
    if (mood === "happy") {
      return bridge +
        `<path d="M${cx - w * 0.95} ${my} q${w * 0.48} ${p.snout * 0.34} ${w * 0.95} ${p.snout * 0.06}" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>
         <path d="M${cx} ${my + p.snout * 0.06} q${w * 0.47} ${p.snout * 0.28} ${w * 0.95} ${-p.snout * 0.06}" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
    }
    if (mood === "sad") {
      return bridge +
        `<path d="M${cx - w} ${my + p.snout * 0.1} q${w * 0.5} ${-p.snout * 0.14} ${w} ${p.snout * 0.03}" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>
         <path d="M${cx} ${my + p.snout * 0.13} q${w * 0.5} ${-p.snout * 0.14} ${w} ${-p.snout * 0.03}" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
    }
    return bridge +
      `<path d="M${cx - w} ${my} q${w * 0.52} ${p.snout * 0.28} ${w} 0" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>
       <path d="M${cx} ${my} q${w * 0.48} ${p.snout * 0.28} ${w} 0" stroke="#3a2a20" stroke-width="${sw}" fill="none" stroke-linecap="round"/>`;
  }

  /* ── 耳朵 ── */
  function earsSit(p, b) {
    const cx = p.cx, hy = p.headCy, hr = p.headR, L = p.earLen;
    if (b.ear === "pointy") {
      const H = L * 0.62;
      const one = sgn => {
        const p0 = [cx + sgn * hr * 0.9, hy - hr * 0.28];
        const p1 = [cx + sgn * hr * 0.68, hy - hr * 0.92 - H];
        const p2 = [cx + sgn * hr * 0.06, hy - hr * 0.68];
        const q0 = [cx + sgn * hr * 0.78, hy - hr * 0.36];
        const q1 = [cx + sgn * hr * 0.64, hy - hr * 0.88 - H * 0.78];
        const q2 = [cx + sgn * hr * 0.2, hy - hr * 0.64];
        return `<path d="M${p0[0]} ${p0[1]} Q${p1[0] + sgn * hr * 0.1} ${p1[1] + H * 0.1} ${p1[0]} ${p1[1]} Q${p1[0] - sgn * hr * 0.14} ${p2[1] - H * 0.2} ${p2[0]} ${p2[1]} Z" fill="${b.earc}"/>
          <path d="M${q0[0]} ${q0[1]} Q${q1[0] + sgn * hr * 0.08} ${q1[1] + H * 0.08} ${q1[0]} ${q1[1]} Q${q1[0] - sgn * hr * 0.1} ${q2[1] - H * 0.16} ${q2[0]} ${q2[1]} Z" fill="${b.inner}" opacity=".55"/>`;
      };
      return one(-1) + one(1);
    }
    // 垂耳：圆润、贴脸、带内耳
    const ex = cx - hr * 0.76, top = hy - hr * 0.52, w = hr * 0.5, H = L * 0.74;
    const one = sgn => {
      const X = x => cx + sgn * (x - cx);
      return `<path d="M${X(ex)} ${top}
          C${X(ex - w * 1.15)} ${top + H * 0.22} ${X(ex - w * 1.0)} ${top + H * 0.82} ${X(ex - w * 0.5)} ${top + H}
          C${X(ex + w * 0.2)} ${top + H * 1.08} ${X(ex + w * 0.8)} ${top + H * 0.6} ${X(ex + w * 0.66)} ${top + H * 0.12}
          C${X(ex + w * 0.5)} ${top - H * 0.12} ${X(ex + w * 0.16)} ${top - H * 0.06} ${X(ex)} ${top} Z"
          fill="${b.earc}"/>
        <path d="M${X(ex + w * 0.08)} ${top + H * 0.16}
          C${X(ex - w * 0.66)} ${top + H * 0.36} ${X(ex - w * 0.52)} ${top + H * 0.76} ${X(ex - w * 0.16)} ${top + H * 0.9}
          C${X(ex + w * 0.24)} ${top + H * 0.9} ${X(ex + w * 0.48)} ${top + H * 0.6} ${X(ex + w * 0.42)} ${top + H * 0.28} Z"
          fill="${b.inner}" opacity=".42"/>`;
    };
    return one(-1) + one(1);
  }

  /* ── 尾巴 ── */
  function tail(p, b, anim) {
    const cx = p.cx, y = p.bodyCy + p.bh * 0.08, x = cx + p.bw * 0.42, T = p.tailLen;
    if (b.tail === "stub") {
      return `<g class="${anim}" style="transform-origin:${x}px ${y}px">
        <ellipse cx="${x + 9}" cy="${y - 5}" rx="13" ry="10" fill="${b.dark}" transform="rotate(-18 ${x + 9} ${y - 5})"/>
        <ellipse cx="${x + 7}" cy="${y - 8}" rx="8" ry="5" fill="${b.light}" opacity=".55"/></g>`;
    }
    if (b.tail === "curl") {
      return `<g class="${anim}" style="transform-origin:${x}px ${y}px">
        <path d="M${x - 8} ${y + 14} C${x + T * 0.55} ${y + 6} ${x + T * 0.78} ${y - T * 0.5} ${x + T * 0.26} ${y - T * 0.7} C${x + T * 0.02} ${y - T * 0.8} ${x - T * 0.06} ${y - T * 0.42} ${x + T * 0.16} ${y - T * 0.32}"
          stroke="${b.dark}" stroke-width="${T * 0.36}" fill="none" stroke-linecap="round"/>
        <path d="M${x - 4} ${y + 10} C${x + T * 0.5} ${y + 3} ${x + T * 0.68} ${y - T * 0.48} ${x + T * 0.28} ${y - T * 0.64}"
          stroke="${b.hi}" stroke-width="${T * 0.12}" fill="none" stroke-linecap="round" opacity=".55"/></g>`;
    }
    return `<g class="${anim}" style="transform-origin:${x}px ${y}px">
      <path d="M${x - 10} ${y + 18} C${x + T * 0.62} ${y + 12} ${x + T * 0.9} ${y - T * 0.36} ${x + T * 0.52} ${y - T * 0.88}
        C${x + T * 0.3} ${y - T * 1.18} ${x + T * 0.0} ${y - T * 1.0} ${x + T * 0.04} ${y - T * 0.7}
        C${x + T * 0.08} ${y - T * 0.42} ${x - T * 0.14} ${y - T * 0.12} ${x - 10} ${y + 18} Z" fill="${b.dark}"/>
      <path d="M${x + 2} ${y + 6} C${x + T * 0.48} ${y + 2} ${x + T * 0.66} ${y - T * 0.42} ${x + T * 0.44} ${y - T * 0.74}"
        stroke="${b.hi}" stroke-width="${T * 0.12}" fill="none" opacity=".55" stroke-linecap="round"/></g>`;
  }

  /* ── 脸（头 + 五官），坐姿和趴姿共用 ── */
  function face(o) {
    const { b, cx, headCy, hr, snout, mood, p, tuft } = o;
    const brow = b.browPatch
      ? `<ellipse cx="${cx - hr * 0.42}" cy="${headCy - hr * 0.34}" rx="${hr * 0.16}" ry="${hr * 0.1}" fill="${b.muzzle}" opacity=".55"/>
         <ellipse cx="${cx + hr * 0.42}" cy="${headCy - hr * 0.34}" rx="${hr * 0.16}" ry="${hr * 0.1}" fill="${b.muzzle}" opacity=".55"/>` : "";
    const dots = b.browDot
      ? `<circle cx="${cx - p.eyeDx}" cy="${p.eyeY - p.eyeR * 1.6}" r="${p.eyeR * 0.34}" fill="${b.muzzle}" opacity=".9"/>
         <circle cx="${cx + p.eyeDx}" cy="${p.eyeY - p.eyeR * 1.6}" r="${p.eyeR * 0.34}" fill="${b.muzzle}" opacity=".9"/>` : "";
    const hairTuft = tuft ? `<path d="M${cx - hr * 0.06} ${headCy - hr * 0.9} q${hr * 0.12} ${-hr * 0.22} ${hr * 0.24} ${-hr * 0.04} q${hr * 0.16} ${-hr * 0.16} ${hr * 0.2} ${hr * 0.1}" stroke="${b.dark}" stroke-width="${hr * 0.07}" fill="none" stroke-linecap="round" opacity=".55"/>` : "";
    // 脸颊两侧的柔毛（小圆弧，不抢戏）
    const fluff = [-1, 1].map(sgn =>
      `<ellipse cx="${cx + sgn * hr * 0.99}" cy="${headCy + hr * 0.2}" rx="${hr * 0.13}" ry="${hr * 0.2}" fill="${b.body}" opacity=".75"/>`).join("");
    return `
    ${fluff}
    <ellipse cx="${cx}" cy="${headCy}" rx="${hr * 1.03}" ry="${hr * 0.95}" fill="url(#hc${o.uid})"/>
    <ellipse cx="${cx - hr * 0.1}" cy="${headCy - hr * 0.46}" rx="${hr * 0.55}" ry="${hr * 0.3}" fill="${b.hi}" opacity=".35"/>
    ${hairTuft}
    ${o.mask || ""}
    ${brow}${dots}
    <ellipse cx="${cx}" cy="${headCy + hr * 0.45}" rx="${snout * 0.78}" ry="${snout * 0.52}" fill="url(#mz${o.uid})"/>
    <g class="eyes">${eyes(p, b, mood)}</g>
    <ellipse cx="${cx - hr * 0.7}" cy="${headCy + hr * 0.36}" rx="${hr * 0.23}" ry="${hr * 0.15}" fill="#f08fa0" opacity=".34"/>
    <ellipse cx="${cx + hr * 0.7}" cy="${headCy + hr * 0.36}" rx="${hr * 0.23}" ry="${hr * 0.15}" fill="#f08fa0" opacity=".34"/>
    <ellipse cx="${cx}" cy="${p.noseY}" rx="${p.noseR * 1.35}" ry="${p.noseR * 1.05}" fill="url(#ns${o.uid})"/>
    <ellipse cx="${cx - p.noseR * 0.4}" cy="${p.noseY - p.noseR * 0.42}" rx="${p.noseR * 0.42}" ry="${p.noseR * 0.3}" fill="#fff" opacity=".5"/>
    <ellipse cx="${cx - p.noseR * 0.5}" cy="${p.noseY + p.noseR * 0.2}" rx="${p.noseR * 0.22}" ry="${p.noseR * 0.3}" fill="#1b1210" opacity=".65"/>
    <ellipse cx="${cx + p.noseR * 0.5}" cy="${p.noseY + p.noseR * 0.2}" rx="${p.noseR * 0.22}" ry="${p.noseR * 0.3}" fill="#1b1210" opacity=".65"/>
    ${mouth(p, b, mood)}`;
  }

  function defs(uid, b) {
    return `
    <radialGradient id="bd${uid}" cx="34%" cy="22%" r="86%">
      <stop offset="0" stop-color="${b.light}"/>
      <stop offset="46%" stop-color="${b.body}"/>
      <stop offset="100%" stop-color="${b.dark}"/>
    </radialGradient>
    <radialGradient id="hc${uid}" cx="34%" cy="24%" r="82%">
      <stop offset="0" stop-color="${b.light}"/>
      <stop offset="52%" stop-color="${b.body}"/>
      <stop offset="100%" stop-color="${b.dark}"/>
    </radialGradient>
    <radialGradient id="mz${uid}" cx="42%" cy="26%" r="80%">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="72%" stop-color="${b.muzzle}"/>
      <stop offset="100%" stop-color="${b.light}"/>
    </radialGradient>
    <radialGradient id="ns${uid}" cx="34%" cy="26%" r="80%">
      <stop offset="0" stop-color="#6b5a54"/>
      <stop offset="55%" stop-color="${b.nose}"/>
      <stop offset="100%" stop-color="#170f0d"/>
    </radialGradient>
    <linearGradient id="er${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${b.earc}"/>
      <stop offset="100%" stop-color="${b.dark}"/>
    </linearGradient>`;
  }

  /* 有图片素材的品种走图片，没有的继续用矢量 */
  const IMG_ART = {
    golden: {
      pup: "img/gold2_pup.webp", teen: "img/gold2_teen.webp",
      young: "img/gold2_young.webp", adult: "img/gold2_adult.webp",
      sleep: "img/gold2_sleep.webp", eat: "img/gold2_eat.webp", play: "img/gold2_play.webp", pet: "img/gold2_pet.webp", wash: "img/gold2_wash.webp", hug: "img/gold2_hug.webp"
    },
    shiba: {
      pup: "img/shiba2_pup.webp", teen: "img/shiba2_teen.webp", young: "img/shiba2_young.webp", adult: "img/shiba2_adult.webp", sleep: "img/shiba2_sleep.webp", eat: "img/shiba2_eat.webp", play: "img/shiba2_play.webp", pet: "img/shiba2_pet.webp", wash: "img/shiba2_wash.webp", hug: "img/shiba2_hug.webp"
    },
    corgi: {
      pup: "img/corgi2_pup.webp", teen: "img/corgi2_teen.webp", young: "img/corgi2_young.webp", adult: "img/corgi2_adult.webp", sleep: "img/corgi2_sleep.webp", eat: "img/corgi2_eat.webp", play: "img/corgi2_play.webp", pet: "img/corgi2_pet.webp", wash: "img/corgi2_wash.webp", hug: "img/corgi2_hug.webp"
    },
    husky: {
      pup: "img/husky2_pup.webp", teen: "img/husky2_teen.webp", young: "img/husky2_young.webp", adult: "img/husky2_adult.webp", sleep: "img/husky2_sleep.webp", eat: "img/husky2_eat.webp", play: "img/husky2_play.webp", pet: "img/husky2_pet.webp", wash: "img/husky2_wash.webp", hug: "img/husky2_hug.webp"
    },
    border: {
      pup: "img/border2_pup.webp", teen: "img/border2_teen.webp", young: "img/border2_young.webp", adult: "img/border2_adult.webp", sleep: "img/border2_sleep.webp", eat: "img/border2_eat.webp", play: "img/border2_play.webp", pet: "img/border2_pet.webp", wash: "img/border2_wash.webp", hug: "img/border2_hug.webp"
    },
    czech: {
      pup: "img/czech2_pup.webp", teen: "img/czech2_teen.webp", young: "img/czech2_young.webp", adult: "img/czech2_adult.webp", sleep: "img/czech2_sleep.webp", eat: "img/czech2_eat.webp", play: "img/czech2_play.webp", pet: "img/czech2_pet.webp", wash: "img/czech2_wash.webp", hug: "img/czech2_hug.webp"
    }
  };
  /* 缺哪个阶段就用相邻的顶替 */
  function stageSrc(set, k) {
    if (set[k]) return set[k];
    if (k === "teen") return set.pup || set.adult;
    return set.adult || set.pup;
  }

  function dogSVG(breedKey, stageKey, mood, pose, action) {
    const set = IMG_ART[breedKey];
    if (set) {
      const src = (action && set[action]) ? set[action]
        : ((mood === "sleep" || pose === "lie") ? (set.sleep || stageSrc(set, stageKey)) : stageSrc(set, stageKey));
      if (src) return `<img class="dog-img" src="${src}" alt="${(BREEDS[breedKey] || BREEDS.golden).name}">`;
    }
    const b = BREEDS[breedKey] || BREEDS.golden;
    const s = SHAPE[stageKey] || SHAPE.pup;
    const uid = `${breedKey}${stageKey}${mood}${pose || "sit"}`;
    const cx = 110;
    const legLen = b.short ? s.leg * 0.55 : s.leg;
    const bw = b.short ? s.bw * 1.16 : s.bw;
    const bh = b.short ? s.bh * 0.86 : s.bh;
    const hr = s.hr;
    const anim = mood === "happy" ? "wag-fast" : "wag";
    const bodyCy = pose === "lie" ? GROUND - bh * 0.3 - 6 : GROUND - legLen - bh * 0.56;
    const headCy = pose === "lie"
      ? bodyCy - bh * 0.3 * 0.62 - hr * 0.42
      : bodyCy - bh * 0.34 - hr * 0.72;
    const p = {
      cx, headCy, headR: hr, bh, bw, legLen, bodyCy,
      earLen: s.ear, eyeR: s.eye * (hr / 32),
      eyeDx: hr * 0.56, eyeY: headCy - hr * 0.06,
      snout: s.snout, muzzleY: headCy + hr * 0.54,
      noseY: headCy + hr * 0.4, noseR: s.snout * 0.38,
      tailLen: s.tail
    };
    const mask = b.mask ? `<ellipse cx="${cx - hr * 0.55}" cy="${headCy + hr * 0.26}" rx="${hr * 0.44}" ry="${hr * 0.5}" fill="${b.muzzle}" opacity=".95"/>
      <ellipse cx="${cx + hr * 0.55}" cy="${headCy + hr * 0.26}" rx="${hr * 0.44}" ry="${hr * 0.5}" fill="${b.muzzle}" opacity=".95"/>
      <path d="M${cx} ${headCy - hr * 0.24} q${hr * 0.16} ${hr * 0.42} 0 ${hr * 0.8}" stroke="${b.muzzle}" stroke-width="${hr * 0.24}" fill="none" stroke-linecap="round" opacity=".95"/>` : "";
    const faceHtml = face({ b, cx, headCy, hr, snout: s.snout, mood, p, mask, uid, tuft: b.tuft });
    const dirt = mood === "dirty" ? `<g opacity=".45">
      <ellipse cx="${cx - bw * 0.28}" cy="${bodyCy + bh * 0.1}" rx="${bh * 0.1}" ry="${bh * 0.07}" fill="#9a7a53" transform="rotate(-14 ${cx - bw * 0.28} ${bodyCy + bh * 0.1})"/>
      <ellipse cx="${cx + bw * 0.26}" cy="${bodyCy + bh * 0.28}" rx="${bh * 0.08}" ry="${bh * 0.055}" fill="#9a7a53" transform="rotate(11 ${cx + bw * 0.26} ${bodyCy + bh * 0.28})"/>
      <ellipse cx="${cx - hr * 0.5}" cy="${headCy + hr * 0.12}" rx="${hr * 0.14}" ry="${hr * 0.1}" fill="#9a7a53" transform="rotate(18 ${cx - hr * 0.5} ${headCy + hr * 0.12})"/></g>` : "";
    const zzz = mood === "sleep" ? `<g class="zzz" fill="#9fb0c8" font-family="system-ui,sans-serif" font-weight="800">
      <text x="${cx + hr * 1.5}" y="${headCy - hr * 1.0}" font-size="${hr * 0.5}">z</text>
      <text x="${cx + hr * 1.85}" y="${headCy - hr * 1.35}" font-size="${hr * 0.34}">z</text></g>` : "";

    /* ── 趴姿 ── */
    if (pose === "lie") {
      const bodyRx = bw * 0.58, bodyRy = bh * 0.3;
      const earLie = b.ear === "pointy"
        ? `<path d="M${cx - hr * 0.86} ${headCy - hr * 0.34} Q${cx - hr * 0.9} ${headCy - hr * 0.98} ${cx - hr * 0.62} ${headCy - hr * 0.88} Q${cx - hr * 0.34} ${headCy - hr * 0.56} ${cx - hr * 0.4} ${headCy - hr * 0.22} Z" fill="url(#er${uid})"/>
           <path d="M${cx + hr * 0.86} ${headCy - hr * 0.34} Q${cx + hr * 0.9} ${headCy - hr * 0.98} ${cx + hr * 0.62} ${headCy - hr * 0.88} Q${cx + hr * 0.34} ${headCy - hr * 0.56} ${cx + hr * 0.4} ${headCy - hr * 0.22} Z" fill="url(#er${uid})"/>`
        : `<ellipse cx="${cx - hr * 0.84}" cy="${headCy + hr * 0.02}" rx="${hr * 0.26}" ry="${hr * 0.6}" fill="url(#er${uid})" transform="rotate(-14 ${cx - hr * 0.84} ${headCy + hr * 0.02})"/>
           <ellipse cx="${cx + hr * 0.84}" cy="${headCy + hr * 0.02}" rx="${hr * 0.26}" ry="${hr * 0.6}" fill="url(#er${uid})" transform="rotate(14 ${cx + hr * 0.84} ${headCy + hr * 0.02})"/>`;
      return `
<svg viewBox="0 0 220 250" xmlns="http://www.w3.org/2000/svg" aria-label="${b.name}">
  <defs>${defs(uid, b)}</defs>
  <ellipse cx="${cx}" cy="${GROUND + 3}" rx="${bw * 0.62}" ry="9" fill="rgba(60,40,50,.13)"/>
  <g class="wag">
    <path d="M${cx + bw * 0.48} ${bodyCy + bodyRy * 0.5} C${cx + bw * 0.82} ${bodyCy + bodyRy * 0.4} ${cx + bw * 0.92} ${bodyCy - bodyRy * 0.2} ${cx + bw * 0.7} ${bodyCy - bodyRy * 0.5}"
      stroke="${b.dark}" stroke-width="${bh * 0.17}" fill="none" stroke-linecap="round"/>
  </g>
  <ellipse cx="${cx}" cy="${bodyCy}" rx="${bodyRx}" ry="${bodyRy}" fill="url(#bd${uid})"/>
  <ellipse cx="${cx}" cy="${bodyCy + bodyRy * 0.62}" rx="${bodyRx * 0.86}" ry="${bodyRy * 0.32}" fill="${b.dark}" opacity=".22"/>
  <ellipse cx="${cx - bw * 0.26}" cy="${GROUND - 7}" rx="${bw * 0.15}" ry="${Math.max(5, bh * 0.07)}" fill="${b.paw}"/>
  <ellipse cx="${cx + bw * 0.22}" cy="${GROUND - 7}" rx="${bw * 0.15}" ry="${Math.max(5, bh * 0.07)}" fill="${b.paw}"/>
  <g class="head" style="transform-origin:${cx}px ${headCy}px">
    ${faceHtml}
    ${earLie}
  </g>
  ${dirt}${zzz}
</svg>`;
    }

    /* ── 坐姿 ── */
    const chestW = bw * 0.3;
    const chestPath = `M${cx} ${bodyCy + bh * 0.44} C${cx - chestW * 1.25} ${bodyCy + bh * 0.12} ${cx - chestW * 0.85} ${bodyCy - bh * 0.02} ${cx} ${bodyCy - bh * 0.02} C${cx + chestW * 0.85} ${bodyCy - bh * 0.02} ${cx + chestW * 1.25} ${bodyCy + bh * 0.12} ${cx} ${bodyCy + bh * 0.44} Z`;
    const legTop = bodyCy + bh * 0.34;
    const legH = GROUND - legTop;
    const legW = bw * (b.short ? 0.22 : 0.235);
    const legs = [-bw * 0.24, bw * 0.08].map(off => {
      const x = cx + off;
      return `<rect x="${x}" y="${legTop}" width="${legW}" height="${legH}" rx="${legW / 2}" fill="${b.body}"/>
        <rect x="${x + legW * 0.08}" y="${legTop}" width="${legW * 0.34}" height="${legH * 0.92}" rx="${legW * 0.17}" fill="${b.hi}" opacity=".4"/>
        <ellipse cx="${x + legW / 2}" cy="${GROUND - legH * 0.06}" rx="${legW * 0.8}" ry="${Math.max(4, legLen * 0.3)}" fill="${b.paw}"/>
        <path d="M${x + legW * 0.34} ${GROUND - legH * 0.1} v${-Math.max(2, legLen * 0.1)}" stroke="${b.dark}" stroke-width="1.1" opacity=".35" stroke-linecap="round"/>
        <path d="M${x + legW * 0.66} ${GROUND - legH * 0.1} v${-Math.max(2, legLen * 0.1)}" stroke="${b.dark}" stroke-width="1.1" opacity=".35" stroke-linecap="round"/>`;
    }).join("");
    const neck = `<path d="M${cx - hr * 0.46} ${headCy + hr * 0.5} L${cx - hr * 0.66} ${bodyCy - bh * 0.26} L${cx + hr * 0.66} ${bodyCy - bh * 0.26} L${cx + hr * 0.46} ${headCy + hr * 0.5} Z" fill="${b.body}"/>`;

    return `
<svg viewBox="0 0 220 250" xmlns="http://www.w3.org/2000/svg" aria-label="${b.name}">
  <defs>${defs(uid, b)}</defs>
  <ellipse cx="${cx}" cy="${GROUND + 4}" rx="${bw * 0.52}" ry="${7 + legLen * 0.08}" fill="rgba(60,40,50,.13)"/>
  ${tail(p, b, anim)}
  <ellipse cx="${cx - bw * 0.3}" cy="${bodyCy + bh * 0.26}" rx="${bw * 0.2}" ry="${bh * 0.28}" fill="${b.dark}" opacity=".38"/>
  <ellipse cx="${cx + bw * 0.3}" cy="${bodyCy + bh * 0.26}" rx="${bw * 0.2}" ry="${bh * 0.28}" fill="${b.dark}" opacity=".38"/>
  <ellipse cx="${cx}" cy="${bodyCy}" rx="${bw * 0.5}" ry="${bh * 0.5}" fill="url(#bd${uid})"/>
  <ellipse cx="${cx}" cy="${bodyCy + bh * 0.34}" rx="${bw * 0.44}" ry="${bh * 0.16}" fill="${b.dark}" opacity=".2"/>
  ${neck}
  <path d="${chestPath}" fill="${b.chest}" opacity=".96"/>
  ${legs}
  <g class="head" style="transform-origin:${cx}px ${headCy}px">
    ${faceHtml}
    ${earsSit(p, b)}
  </g>
  ${dirt}${zzz}
</svg>`;
  }

  /* 头像：AI 生成的卡通头像 */
  function avatar(who) {
    return `<img class="ava-img" src="img/ava_${who === "her" ? "her" : "him"}.webp" alt="">`;
  }

  /* 旧的矢量头像（备用） */
  function avatarSVG(who) {
    const her = who === "her";
    const gid = "av" + who;
    const bg = her
      ? `<stop offset="0" stop-color="#ffd9e6"/><stop offset="1" stop-color="#ff9fc0"/>`
      : `<stop offset="0" stop-color="#a8bcff"/><stop offset="1" stop-color="#5673f0"/>`;
    const hair = her ? "#6b4157" : "#222b3d";
    const skin = her ? "#ffe4d5" : "#ffdfcf";
    const blush = her ? "#ff9db4" : "#f0a58e";
    const eyeC = her ? "#3a2a35" : "#28324a";
    return `<svg viewBox="0 0 40 40">
      <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">${bg}</linearGradient></defs>
      <circle cx="20" cy="20" r="20" fill="url(#${gid})"/>
      ${her
        ? `<path d="M7 27c0-9 5.6-15 13-15s13 6 13 15c0 4-1.6 6.4-1.6 6.4l-2.2-7.4c-2 3-5.4 4.4-9.2 4.4s-7.2-1.4-9.2-4.4L8.6 33.4S7 31 7 27z" fill="${hair}"/>`
        : ""}
      <ellipse cx="20" cy="23.6" rx="8.3" ry="8" fill="${skin}"/>
      <path d="${her
        ? "M11.7 21c0-5.2 3.7-8.8 8.3-8.8s8.3 3.6 8.3 8.8c0 .6-.1 1.2-.2 1.8-1.1-3.3-3.7-5.2-8.1-5.2s-7 1.9-8.1 5.2c-.1-.6-.2-1.2-.2-1.8z"
        : "M11.7 22.2c0-6 3.8-9.6 8.3-9.6s8.3 3.6 8.3 9.6c0 .5 0 1-.1 1.4-.7-2.7-1.9-4.4-3.5-5.2-1 1.4-3 2.1-5.2 2.1s-4.2-.7-5.2-2.1c-1.6.8-2.8 2.5-3.5 5.2-.1-.4-.1-.9-.1-1.4z"}" fill="${hair}"/>
      <ellipse cx="16.6" cy="23.4" rx="1.45" ry="1.7" fill="${eyeC}"/>
      <ellipse cx="23.4" cy="23.4" rx="1.45" ry="1.7" fill="${eyeC}"/>
      <circle cx="17.1" cy="22.7" r="0.55" fill="#fff"/>
      <circle cx="23.9" cy="22.7" r="0.55" fill="#fff"/>
      <ellipse cx="13.7" cy="26.2" rx="1.9" ry="1.25" fill="${blush}" opacity=".5"/>
      <ellipse cx="26.3" cy="26.2" rx="1.9" ry="1.25" fill="${blush}" opacity=".5"/>
      <path d="M18.6 27.3q1.4 1.5 2.8 0" stroke="${her ? "#d0798c" : "#c0836d"}" stroke-width="1" fill="none" stroke-linecap="round"/>
      ${her
        ? `<g><circle cx="28.6" cy="12.4" r="1.5" fill="#ff5f96"/>
             <path d="M28.6 12.4l-3.2-2.1v4.2z" fill="#ff5f96"/>
             <path d="M28.6 12.4l3.2-2.1v4.2z" fill="#ff5f96"/></g>`
        : `<path d="M14 31.4q6 2.4 12 0" stroke="#ffffff" stroke-width="1.5" fill="none" opacity=".45" stroke-linecap="round"/>`}
    </svg>`;
  }

  global.DogArt = { BREEDS, STAGES, SHAPE, dogSVG, avatar, IMG_ART };
})(window);
