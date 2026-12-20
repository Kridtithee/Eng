/* ---------- รอ DOM + VOCAB พร้อม ---------- */
document.addEventListener("DOMContentLoaded", () => {
  if (typeof VOCAB === "undefined" || !Array.isArray(VOCAB)) {
    console.error("VOCAB ไม่ถูกโหลด — ตรวจสอบ vocab.js");
    document.querySelector("main").innerHTML =
      '<p style="color:#e05252;text-align:center;padding:40px">โหลดข้อมูลคำศัพท์ไม่สำเร็จ</p>';
    return;
  }
  initApp();
});

function initApp() {
  const words = VOCAB.map(a => ({
    w: a[0], pos: a[1], th: a[2], syn: a[3], ex: a[4], exTh: a[5],
    forms: a[6] ? a[6].split(" | ") : []
  }));

  const $ = id => document.getElementById(id);
  const TH = /[\u0E00-\u0E7F]/;

  /* ---------- localStorage ---------- */
  const load = (k, d) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }
    catch (e) { return d; }
  };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  let known = load("known", []);
  if (!Array.isArray(known)) known = [];
  known = known.filter(x => typeof x === "string" && words.some(w => w.w === x));
  const isKnown = w => known.includes(w);
  const saveKnown = () => store("known", known);

  const showth = load("showth", true) !== false;
  const hide = false;

  /* ---------- utils ---------- */
  const shuffle = arr => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const t = s => s ? `<span class="t">${s}</span>` : "";
  const tForm = f => {
    const m = f.match(/^(.*?\([^)]*\))\s+(.*)$/);
    return m ? `${m[1]} ${t(m[2])}` : f;
  };
  const tSyn = s => s.replace(/\(([^)]*)\)/g, (all, inner) => TH.test(inner) ? `(${t(inner)})` : all);

  /* ---------- state ---------- */
  let tab = "list";
  let deck = [], idx = 0, flipped = false, order = null;
  let score = 0, total = 0, cur = null;
  let oddScore = 0, oddTotal = 0, oddCur = null;

  /* ---------- tabs ---------- */
  window.show = function (x) {
    const same = tab === x;
    tab = x;
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("on", b.dataset.t === x));
    document.querySelectorAll("section").forEach(s => s.hidden = s.id !== x);

    if (x === "quiz" && !cur) { score = 0; total = 0; newQ(); }
    if (x === "odd" && !oddCur) { oddScore = 0; oddTotal = 0; newOdd(); }
    if (x === "cards") flipped = false;

    render();
  };

  function render() {
    document.body.classList.toggle("nothai", !showth);
    if (tab === "list") renderList();
    if (tab === "cards") buildDeck();
  }

  /* ---------- รายการ ---------- */
  window.toggleKnown = function (w) {
    known = isKnown(w) ? known.filter(x => x !== w) : [...known, w];
    saveKnown(); render();
  };

  function itemHTML(x) {
    const k = isKnown(x.w);
    return `<div class="item ${k ? "done" : ""}">
      <h3>${x.w} <small>(${x.pos})</small> — ${t(x.th)}</h3>
      <div class="syn">≈ ${tSyn(x.syn)}</div>
      <div class="ex">${x.ex}</div>
      <div class="ext">${t(x.exTh)}</div>
      ${x.forms.length ? `<ul class="forms">${x.forms.map(f => `<li>${tForm(f)}</li>`).join("")}</ul>` : ""}
      <button onclick="toggleKnown('${x.w}')">${k ? "↩ ยังไม่จำ" : "✅ จำได้แล้ว"}</button>
    </div>`;
  }

  function renderList() {
    const q = ($("q")?.value || "").trim().toLowerCase();
    const items = words.filter(x =>
      (!hide || !isKnown(x.w)) &&
      [x.w, x.th, x.syn, ...x.forms].join(" ").toLowerCase().includes(q));
    $("count").textContent = `แสดง ${items.length}/${words.length} คำ · จำได้แล้ว ${known.length}`;
    $("listbox").innerHTML = items.map(itemHTML).join("") || `<p class="muted">ไม่พบคำ</p>`;
  }

  /* ---------- แฟลชการ์ด ---------- */
  function buildDeck() {
    let d = words.filter(x => !hide || !isKnown(x.w));
    if (order) d = order.map(w => d.find(x => x.w === w)).filter(Boolean);
    deck = d;
    if (idx >= deck.length) idx = 0;
    renderCards();
  }

  window.shuffleDeck = function () {
    order = shuffle(words).map(x => x.w);
    idx = 0; flipped = false;
    buildDeck();
  };

  window.move = function (d) {
    if (!deck.length) return;
    idx = (idx + d + deck.length) % deck.length;
    flipped = false;
    renderCards();
  };

  window.flip = function (e) {
    if (e && !showth && e.target.closest(".t")) return;
    flipped = !flipped;
    renderCards();
  };

  window.markCurrent = function () {
    if (!deck.length) return;
    const w = deck[idx].w;
    if (!isKnown(w)) { known.push(w); saveKnown(); }
    if (!hide) idx = (idx + 1) % deck.length;
    flipped = false;
    buildDeck();
  };

  function renderCards() {
    if (!deck.length) {
      $("card").innerHTML = "ไม่มีคำเหลือแล้ว 🎉";
      $("pos").textContent = "";
      return;
    }
    const x = deck[idx];
    $("card").innerHTML = flipped
      ? `<div class="big">${t(x.th)}</div>
         <div class="syn">≈ ${tSyn(x.syn)}</div>
         <div class="ex">${x.ex}</div>
         <div class="ext">${t(x.exTh)}</div>
         ${x.forms.length ? `<ul class="forms">${x.forms.map(f => `<li>${tForm(f)}</li>`).join("")}</ul>` : ""}`
      : `<div class="big">${x.w}</div><small>(${x.pos})</small>`;
    $("pos").textContent = `${idx + 1} / ${deck.length}`;
  }

  /* ---------- ควิซ ---------- */
  let qMode = "meaning";   // "meaning" = ความหมาย, "family" = word family

  window.setQMode = function (m) {
    qMode = m;
    score = 0; total = 0; cur = null;
    document.querySelectorAll("#qmode button").forEach(b => b.classList.toggle("on", b.dataset.m === m));
    newQ();
  };

  function newQ() {
    if (qMode === "family") return newFamQ();
    const pool = words.filter(x => !cur || x.w !== cur.w);
    cur = pool[Math.floor(Math.random() * pool.length)];
    const choices = shuffle([cur, ...shuffle(words.filter(x => x.w !== cur.w)).slice(0, 3)]);
    $("qbox").innerHTML =
      `<div class="qtext">"${cur.th}" ตรงกับคำไหน?</div>` +
      choices.map(o =>
        `<button class="opt" data-w="${o.w}" onclick="answer(this)">${o.w}</button>`
      ).join("");
    $("score").textContent = `คะแนน ${score} / ${total}`;
  }
  window.newQ = newQ;

  // ควิซ Family: สุ่ม 2 แบบ
  //  A) เห็นคำที่แตกออกมา (เช่น abolition) → ตอบว่าเป็น family ของคำหลักไหน
  //  B) เห็นคำหลัก + ชนิดคำ (เช่น abolish → n.) → ตอบว่ารูปนั้นคือคำไหน
  function newFamQ() {
    const fams = words.map(x => ({ x, fam: familyOf(x) })).filter(o => o.fam.length >= 2);

    for (let attempt = 0; attempt < 40; attempt++) {
      const pool = fams.filter(o => !cur || o.x.w !== cur.w);
      if (!pool.length) break;
      const pick = shuffle(pool)[0];
      const forms = pick.fam.filter(m => !m.main);
      const inFam = w => pick.fam.some(p => sharesRoot(p.w, w));
      let q = null;

      if (Math.random() < 0.5) {
        // A) form → คำหลัก
        const f = shuffle(forms)[0];
        const ds = shuffle(words.filter(o =>
          o.w !== pick.x.w && !inFam(o.w) &&
          !familyOf(o).some(m => m.w.toLowerCase() === f.w.toLowerCase())
        )).slice(0, 3);
        if (ds.length < 3) continue;
        q = {
          html: `<b style="color:var(--accent);">${f.w}</b> (${f.pos}) เป็นคำใน family ของคำไหน?`,
          answer: pick.x.w, f,
          options: shuffle([pick.x.w, ...ds.map(o => o.w)])
        };
      } else {
        // B) คำหลัก + ชนิดคำ → form (ใช้เฉพาะชนิดคำที่มี form เดียว กันคำตอบซ้ำ)
        const cnt = {};
        forms.forEach(m => cnt[m.pos] = (cnt[m.pos] || 0) + 1);
        const uniq = forms.filter(m => cnt[m.pos] === 1);
        if (!uniq.length) continue;
        const f = shuffle(uniq)[0];
        const seen = new Set([f.w.toLowerCase()]);
        const ds = shuffle(
          words.filter(o => o.w !== pick.x.w && !inFam(o.w))
            .flatMap(familyOf)
            .filter(m => m.pos === f.pos && !inFam(m.w))
        ).filter(m => {
          const k = m.w.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k); return true;
        }).slice(0, 3);
        if (ds.length < 3) continue;
        q = {
          html: `รูป (${f.pos}) ของ <b style="color:var(--accent);">${pick.x.w}</b> คือคำไหน?`,
          answer: f.w, f,
          options: shuffle([f.w, ...ds.map(m => m.w)])
        };
      }

      cur = { w: pick.x.w, fam: { ...q, family: pick.fam } };
      $("qbox").innerHTML =
        `<div class="qtext">${q.html}</div>` +
        q.options.map(o =>
          `<button class="opt" data-w="${o}" onclick="answer(this)">${o}</button>`
        ).join("");
      $("score").textContent = `คะแนน ${score} / ${total}`;
      return;
    }

    $("qbox").innerHTML = `<p class="muted">สร้างโจทย์ไม่สำเร็จ ลองกดใหม่อีกครั้ง</p>
      <div class="row"><button class="primary" onclick="newQ()">ลองใหม่ ▶</button></div>`;
  }

  window.answer = function (btn) {
    const w = btn.dataset.w;
    total++;
    const correct = cur.fam ? cur.fam.answer : cur.w;
    const right = w === correct;
    if (right) score++;
    document.querySelectorAll("#qbox .opt").forEach(b => {
      b.disabled = true;
      if (b.dataset.w === correct) b.classList.add("ok");
    });
    if (!right) btn.classList.add("bad");

    if (cur.fam) {
      // เฉลย: แสดง family ทั้งชุด พร้อมคำที่ถามเป็นตัวเด่น
      const hl = cur.fam.f.w.toLowerCase();
      $("qbox").insertAdjacentHTML("beforeend", `
        <div style="text-align:left; padding:14px 16px; background:var(--panel);
                    border:1px solid var(--line); border-radius:12px; margin-top:12px;
                    font-size:.95rem; line-height:1.7;">
          <div style="color:var(--dim); font-size:.88rem; margin-bottom:4px;">
            Family ของ <b>${cur.w}</b>:
          </div>
          <ul class="forms" style="margin:0; padding-left:18px; color:var(--dim); font-size:.88rem;">
            ${cur.fam.family.map(m => famLine(m, m.w.toLowerCase() === hl)).join("")}
          </ul>
        </div>`);
    }

    $("qbox").insertAdjacentHTML("beforeend",
      `<div class="row"><button class="primary" onclick="newQ()">ข้อต่อไป ▶</button></div>`);
    $("score").textContent = `คะแนน ${score} / ${total}`;
  };

  /* ---------- หาคำต่าง (Word family) ---------- */

  // แปลง "abandonment (n.) การละทิ้ง" → [{w, pos, th}]
  // รองรับรูปแบบคู่ตรงข้าม "able ≠ unable (adj.) สามารถ ≠ ไม่สามารถ" → แตกเป็น 2 คำ
  function parseForm(f) {
    const m = f.match(/^(.+?)\s*\(([^)]*)\)\s*(.*)$/);
    if (!m) return [];
    return m[1].split("≠").map(s => s.trim()).filter(Boolean)
      .map(w => ({ w, pos: m[2], th: m[3] }));
  }

  // สมาชิกทั้งหมดใน family: คำหลัก + ทุก form (ตัดคำซ้ำแบบ case-insensitive)
  function familyOf(x) {
    const seen = new Set();
    const out = [];
    [{ w: x.w, pos: x.pos, th: x.th, main: true }, ...x.forms.flatMap(parseForm)]
      .forEach(m => {
        const k = m.w.toLowerCase();
        if (!seen.has(k)) { seen.add(k); out.push(m); }
      });
    return out;
  }

  // คำสองคำขึ้นต้นเหมือนกันตั้งแต่ 5 ตัวอักษร → ถือว่าอาจเป็นรากเดียวกัน (กันตัวเลือกกำกวม)
  function sharesRoot(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    if (a === b) return true;
    const n = Math.min(a.length, b.length);
    let i = 0;
    while (i < n && a[i] === b[i]) i++;
    return i >= 5;
  }

  function newOdd() {
    // ต้องมีสมาชิก family อย่างน้อย 3 คำ (คำหลัก + form อีก 2)
    const fams = words.map(x => ({ x, fam: familyOf(x) })).filter(o => o.fam.length >= 3);

    for (let attempt = 0; attempt < 30; attempt++) {
      const pool = fams.filter(o => !oddCur || o.x.w !== oddCur.target.w);
      if (!pool.length) break;
      const pick = shuffle(pool)[0];
      const shown = shuffle(pick.fam).slice(0, 3);   // 3 คำที่อยู่ family เดียวกัน

      // หาคำต่างจาก family อื่น โดยไม่มีรากซ้ำกับ family ที่เลือก
      let odd = null, oddSource = null;
      for (const o of shuffle(words.filter(x => x.w !== pick.x.w))) {
        const cands = familyOf(o).filter(m => !pick.fam.some(p => sharesRoot(p.w, m.w)));
        if (cands.length) { odd = shuffle(cands)[0]; oddSource = o; break; }
      }
      if (!odd) continue;

      oddCur = {
        target: pick.x,
        family: pick.fam,
        shown,
        odd,
        oddSource,
        options: shuffle([
          ...shown.map(m => ({ text: m.w, type: "family" })),
          { text: odd.w, type: "odd" }
        ]),
        answered: false
      };
      renderOdd();
      return;
    }

    $("oddbox").innerHTML = `<p class="muted">สร้างโจทย์ไม่สำเร็จ ลองกดใหม่อีกครั้ง</p>
      <div class="row"><button class="primary" onclick="newOdd()">ลองใหม่ ▶</button></div>`;
  }
  window.newOdd = newOdd;

  function renderOdd() {
    if (!oddCur) return;
    $("oddbox").innerHTML =
      `<div class="qtext">คำไหน <b>ไม่ได้อยู่ใน word family เดียวกัน</b> กับคำอื่น?</div>` +
      oddCur.options.map(o =>
        `<button class="opt" data-w="${o.text}" data-type="${o.type}" onclick="answerOdd(this)">${o.text}</button>`
      ).join("");
    $("oddScore").textContent = `คะแนน ${oddScore} / ${oddTotal}`;
  }

  const famLine = (m, hl) =>
    `<li${hl ? ' style="color:var(--txt);"' : ""}><b>${m.w}</b> (${m.pos}) ${t(m.th)}</li>`;

  window.answerOdd = function (btn) {
    if (!oddCur || oddCur.answered) return;
    oddCur.answered = true;

    const isCorrect = btn.dataset.type === "odd";
    oddTotal++;
    if (isCorrect) oddScore++;

    document.querySelectorAll("#oddbox .opt").forEach(b => {
      b.disabled = true;
      if (b.dataset.type === "odd") b.classList.add("ok");
      else if (b === btn) b.classList.add("bad");
    });

    const c = oddCur;
    const shownSet = new Set(c.shown.map(m => m.w.toLowerCase()));

    const explanation = `
      <div style="text-align:left; padding:14px 16px; background:var(--panel);
                  border:1px solid var(--line); border-radius:12px; margin-top:12px;
                  font-size:.95rem; line-height:1.7;">
        <div style="color:var(--ok); font-weight:600; margin-bottom:8px;">
          ✓ คำที่ไม่เข้าพวก: ${c.odd.w}
        </div>
        <div style="color:var(--dim); font-size:.88rem; margin-bottom:4px;">
          ${c.odd.w} (${c.odd.pos}) ${t(c.odd.th)} — อยู่ใน family ของ <b>${c.oddSource.w}</b>
        </div>
        <div style="color:var(--dim); font-size:.88rem; margin:10px 0 4px;">
          อีก 3 คำเป็น family ของ <b>${c.target.w}</b> (${t(c.target.th)}):
        </div>
        <ul class="forms" style="margin:0; padding-left:18px; color:var(--dim); font-size:.88rem;">
          ${c.family.map(m => famLine(m, shownSet.has(m.w.toLowerCase()))).join("")}
        </ul>
      </div>`;

    $("oddbox").insertAdjacentHTML("beforeend", explanation);
    $("oddbox").insertAdjacentHTML("beforeend",
      `<div class="row"><button class="primary" onclick="newOdd()">ข้อต่อไป ▶</button></div>`);
    $("oddScore").textContent = `คะแนน ${oddScore} / ${oddTotal}`;
  };

  /* ---------- init ---------- */
  render();
}
