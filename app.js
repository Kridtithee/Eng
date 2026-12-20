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

  /* ---------- การ์ดทั้งหมด: คำหลัก + คำใน family + คำพ้อง (≈) แยกเป็นใบๆ ---------- */
  // "miscarriage (การแท้งลูก), give up" → [{w, note}]
  function parseSyn(str) {
    if (!str) return [];
    const out = [], seen = new Set();
    str.split(",").forEach(raw => {
      const m = raw.match(/^\s*(.*?)\s*(?:\(([^)]*)\))?\s*$/);
      const w = (m ? m[1] : raw).trim();
      const note = m && m[2] ? m[2].trim() : "";
      const k = w.toLowerCase();
      if (!w || seen.has(k)) return;
      seen.add(k); out.push({ w, note });
    });
    return out;
  }

  const mainSet = new Set(words.map(x => x.w.toLowerCase()));
  const cards = [];
  {
    // คำที่ถูกจองไว้แล้ว (คำหลัก + ทุกคำใน family) กันไม่ให้ synonym ไปทำการ์ดซ้ำ
    const reserved = new Set(mainSet);
    words.forEach(x => familyOf(x).forEach(m => reserved.add(m.w.toLowerCase())));
    const seen = new Set();
    const blank = { forms: [], syn: "", ex: "", exTh: "" };

    words.forEach(x => {
      cards.push({ ...x, id: x.w, isForm: false, isSyn: false });

      familyOf(x).filter(m => !m.main).forEach(m => {
        const k = m.w.toLowerCase();
        if (mainSet.has(k) || seen.has(k)) return;
        seen.add(k);
        cards.push({ ...blank, id: x.w + ">" + m.w, w: m.w, pos: m.pos, th: m.th,
                     isForm: true, isSyn: false, root: x });
      });

      parseSyn(x.syn).forEach(sy => {
        const k = sy.w.toLowerCase();
        if (reserved.has(k) || seen.has(k)) return;
        seen.add(k);
        cards.push({ ...blank, id: x.w + "~" + sy.w, w: sy.w, pos: x.pos,
                     th: TH.test(sy.note) ? sy.note : x.th,   // ถ้ามีคำแปลไทยในวงเล็บ ใช้ของมันเอง ไม่งั้นใช้ของคำหลัก
                     isForm: false, isSyn: true, root: x });
      });
    });
  }

  /* ---------- localStorage ---------- */
  const load = (k, d) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }
    catch (e) { return d; }
  };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  let known = load("known", []);
  if (!Array.isArray(known)) known = [];
  known = known.filter(x => typeof x === "string" && cards.some(c => c.id === x));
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
    $("count").textContent = `แสดง ${items.length}/${words.length} คำ · จำได้แล้ว ${known.filter(k => words.some(w => w.w === k)).length}`;
    $("listbox").innerHTML = items.map(itemHTML).join("") || `<p class="muted">ไม่พบคำ</p>`;
  }

  /* ---------- แฟลชการ์ด ---------- */
  function buildDeck() {
    let d = cards.filter(x => !hide || !isKnown(x.id));
    if (order) d = order.map(id => d.find(x => x.id === id)).filter(Boolean);
    deck = d;
    if (idx >= deck.length) idx = 0;
    renderCards();
  }

  window.shuffleDeck = function () {
    order = shuffle(cards).map(x => x.id);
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
    const w = deck[idx].id;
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
    let back;
    if (x.isSyn) {
      // การ์ดคำพ้อง: บอกว่าเป็น ≈ ของคำหลักไหน + ตัวอย่างประโยคของคำหลัก
      const r = x.root;
      const sy = parseSyn(r.syn).map(s => s.w);
      back = `<div class="big">${t(x.th)}</div>
         <div class="syn">≈ คำพ้องของ <b>${r.w}</b> (${r.pos})${x.th !== r.th ? ` · ${t(r.th)}` : ""}</div>
         <div class="syn">${sy.map(w => w.toLowerCase() === x.w.toLowerCase() ? `<b style="color:var(--txt);">${w}</b>` : w).join(", ")}</div>
         <div class="ex">${r.ex}</div>
         <div class="ext">${t(r.exTh)}</div>`;
    } else if (x.isForm) {
      const r = x.root;
      back = `<div class="big">${t(x.th)}</div>
         <div class="syn">family ของ <b>${r.w}</b> (${r.pos}) ${t(r.th)}</div>
         <ul class="forms">${familyOf(r).map(m =>
           `<li${m.w.toLowerCase() === x.w.toLowerCase() ? ' style="color:var(--txt);"' : ""}><b>${m.w}</b> (${m.pos}) ${t(m.th)}</li>`
         ).join("")}</ul>`;
    } else {
      back = `<div class="big">${t(x.th)}</div>
         <div class="syn">≈ ${tSyn(x.syn)}</div>
         <div class="ex">${x.ex}</div>
         <div class="ext">${t(x.exTh)}</div>
         ${x.forms.length ? `<ul class="forms">${x.forms.map(f => `<li>${tForm(f)}</li>`).join("")}</ul>` : ""}`;
    }
    $("card").innerHTML = flipped
      ? back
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
    if (qMode === "enth" || qMode === "then") return newTypeQ();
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

  /* ---------- ควิซแบบพิมพ์ (Active Recall) ----------
     enth = ถามอังกฤษ → พิมพ์ตอบไทย      then = ถามไทย → พิมพ์ตอบอังกฤษ
     มีแค่ช่องพิมพ์ ไม่มีตัวเลือก */
  const esc = x => String(x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const normAns = x => x.trim().toLowerCase().replace(/\s+/g, " ");

  // ระยะแก้ไข (Levenshtein) ใช้บอกว่า "เกือบถูก" เวลาสะกดอังกฤษผิดนิดเดียว
  function editDist(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1,
                           d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  // ---- ตรวจคำตอบภาษาไทย: คำแปลมักมีหลายความหมายคั่นด้วยช่องว่าง รับถ้าตรงกับความหมายใดความหมายหนึ่ง ----
  const thNorm = x => x.replace(/[\s\u200b≠()（）]+/g, "");
  function thTokens(th) {
    const out = new Set();
    const add = x => { const n = thNorm(x); if (n) out.add(n); };
    th.split(/≠|\s+/).forEach(part => {
      add(part);                              // ความ(ไม่)ถูกต้อง → ความไม่ถูกต้อง
      add(part.replace(/\([^)]*\)/g, ""));    //                 → ความถูกต้อง
    });
    add(th);                                  // พิมพ์ทุกความหมายต่อกันก็รับ
    return [...out];
  }
  function thMatch(input, th) {
    const u = thNorm(input);
    if (u.length < 2) return false;
    return thTokens(th).some(k =>
      k === u ||
      (k.length >= 4 && u.includes(k)) ||                          // พิมพ์เกินมา เช่น "การละทิ้งไว้"
      (u.length >= 3 && k.includes(u) && u.length >= k.length * 0.7) // พิมพ์ขาดนิดหน่อย
    );
  }

  function newTypeQ() {
    const dir = qMode;
    const pool = cards.filter(c => !cur || c.id !== cur.w);
    const c = pool[Math.floor(Math.random() * pool.length)];
    const root = c.root || c;
    const synWords = parseSyn(root.syn).map(s => s.w);
    let html, accEn = [], thSrc = [];

    if (dir === "enth") {
      thSrc = c.isSyn && c.th !== root.th ? [c.th, root.th] : [c.th];
      html = `คำนี้แปลว่าอะไร? <span style="color:var(--dim);font-size:.85rem;">(พิมพ์ภาษาไทย)</span>
              <div style="font-size:1.6rem;font-weight:700;margin-top:8px;">${c.w}
              <small style="font-size:.9rem;font-weight:400;color:var(--dim);">(${c.pos})</small></div>`;
    } else if (c.isSyn) {
      accEn = synWords;
      html = `พิมพ์คำอังกฤษที่ <b>พ้องความหมาย (≈)</b> กับ
              <b style="color:var(--accent);">${root.w}</b> สัก 1 คำ
              <div style="color:var(--dim);font-size:.9rem;margin-top:6px;">“${root.th}” (${root.pos})</div>`;
    } else if (c.isForm) {
      accEn = cards.filter(o => o.isForm && o.root === c.root && o.pos === c.pos && o.th === c.th).map(o => o.w);
      html = `พิมพ์คำอังกฤษ <span style="color:var(--dim);font-size:.85rem;">(ภาษาอังกฤษ)</span><br>
              รูป (${c.pos}) ของ <b style="color:var(--accent);">${root.w}</b> ที่แปลว่า
              <div style="color:var(--dim);font-size:.95rem;margin-top:6px;">“${c.th}”</div>`;
    } else {
      accEn = cards.filter(o => !o.isForm && !o.isSyn && o.pos === c.pos && o.th === c.th).map(o => o.w);
      html = `พิมพ์คำอังกฤษที่แปลว่า <span style="color:var(--dim);font-size:.85rem;">(ภาษาอังกฤษ)</span>
              <div style="font-size:1.25rem;font-weight:600;margin-top:8px;">“${c.th}” (${c.pos})</div>`;
    }

    cur = { w: c.id, typ: { dir, c, root, accEn, thSrc, synWords, done: false } };
    $("qbox").innerHTML =
      `<div class="qtext">${html}</div>
       <input id="tin" type="text" autocomplete="off" autocapitalize="off" autocorrect="off"
              spellcheck="false" placeholder="พิมพ์คำตอบ…" onkeydown="if(event.key==='Enter')checkType()">
       <div class="row">
         <button id="bskip" class="ghost" onclick="checkType(true)">ไม่รู้</button>
         <button id="bchk" class="primary" onclick="checkType()">ตรวจคำตอบ</button>
       </div>`;
    $("score").textContent = `คะแนน ${score} / ${total}`;
    const el = $("tin"); if (el && el.focus) el.focus();
  }

  window.checkType = function (giveUp) {
    const q = cur && cur.typ; if (!q || q.done) return;
    const input = $("tin");
    const raw = input.value.trim();
    if (!giveUp && !raw) return;
    q.done = true; total++;

    let ok = false, close = false;
    if (!giveUp) {
      if (q.dir === "enth") {
        ok = q.thSrc.some(th => thMatch(raw, th));
      } else {
        const val = normAns(raw);
        ok = q.accEn.some(a => normAns(a) === val);
        close = !ok && q.accEn.some(a => editDist(normAns(a), val) <= 1);
      }
    }
    if (ok) score++;

    input.disabled = true;
    $("bchk").disabled = true; $("bskip").disabled = true;

    const answerTxt = q.dir === "enth"
      ? q.thSrc[0] + (q.thSrc[1] ? ` (≈ ${q.root.w}: ${q.thSrc[1]})` : "")
      : q.accEn.slice(0, 8).join(" / ");

    const msg = ok
      ? `<div style="color:var(--ok);font-weight:600;">✓ ถูกต้อง</div>
         <div>คำตอบเต็ม: <b style="color:var(--txt);">${answerTxt}</b></div>`
      : `<div style="color:var(--bad);font-weight:600;">✗ ${giveUp ? "เฉลย" : close ? "เกือบถูก สะกดผิดนิดเดียว" : "ยังไม่ถูก"}</div>
         ${giveUp ? "" : `<div>คุณพิมพ์: ${esc(raw)}</div>`}
         <div>คำตอบ: <b style="color:var(--txt);">${answerTxt}</b></div>`;

    const r = q.root, fam = familyOf(r);
    $("qbox").insertAdjacentHTML("beforeend", `
      <div style="text-align:left; padding:14px 16px; background:var(--panel);
                  border:1px solid var(--line); border-radius:12px; margin-top:12px;
                  font-size:.95rem; line-height:1.7;">
        ${msg}
        <div style="color:var(--dim); font-size:.88rem; margin-top:10px;">
          <b>${r.w}</b> (${r.pos}) ${t(r.th)}
        </div>
        ${q.synWords.length ? `<div style="color:var(--dim); font-size:.88rem;">≈ ${q.synWords.join(", ")}</div>` : ""}
        ${fam.length > 1 ? `<ul class="forms" style="margin:6px 0 0; padding-left:18px; color:var(--dim); font-size:.88rem;">
          ${fam.map(m => famLine(m, m.w.toLowerCase() === q.c.w.toLowerCase())).join("")}</ul>` : ""}
      </div>
      <div class="row"><button class="primary" onclick="newQ()">ข้อต่อไป ▶</button></div>`);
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
