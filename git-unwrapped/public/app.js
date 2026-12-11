const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const av = (u, s) => `${u}${String(u).includes("?") ? "&" : "?"}s=${s}`;
const fmt = (n) => Number(n || 0).toLocaleString("en-US");
const MONTH_ABBR = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const LOADING = ["Counting your commits…", "Measuring your streaks…", "Judging your languages…",
  "Asking the AI to be nice…", "Asking the AI to be mean…", "Wrapping it up…"];

let current = null; // { stats, copy, views }

/* ---------------- HOME + LEADERBOARD ---------------- */
async function loadCommunity() {
  try {
    const r = await fetch("/api/leaderboard");
    if (!r.ok) return;
    const d = await r.json();
    if (!d.totals.wraps) return;
    $("#totals").innerHTML = `
      <div class="total"><b>${fmt(d.totals.wraps)}</b><span>developers unwrapped</span></div>
      <div class="total"><b>${fmt(d.totals.contributions)}</b><span>contributions counted</span></div>
      <div class="total"><b>${fmt(d.totals.views)}</b><span>wraps viewed</span></div>`;
    const person = (u, num) => `<li><img src="${esc(av(u.avatar_url, 64))}" alt="" loading="lazy" />
      <a href="/u/${esc(u.login)}" data-u="${esc(u.login)}">${esc(u.name || u.login)}</a><span class="num">${num}</span></li>`;
    $("#topList").innerHTML = d.top.map((u) => person(u, fmt(u.total_contributions))).join("");
    $("#streakList").innerHTML = d.streaks.map((u) => person(u, `${u.longest_streak}d`)).join("");
    $("#persList").innerHTML = d.personalities.map((p) => `<span>${esc(p.personality)}<b>${p.n}</b></span>`).join("");
    $("#recent").innerHTML = d.recent.map((u) => `<a href="/u/${esc(u.login)}" data-u="${esc(u.login)}">
      <img src="${esc(av(u.avatar_url, 88))}" alt="" loading="lazy" />@${esc(u.login)}<small>${esc(u.personality)}</small></a>`).join("");
    $("#community").hidden = false;
  } catch { /* leaderboard is a bonus; ignore failures */ }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-u]");
  if (!el) return;
  e.preventDefault();
  unwrap(el.dataset.u);
});
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  unwrap($("#login").value);
});

/* ---------------- FETCH ---------------- */
async function unwrap(raw) {
  const login = String(raw || "").trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").split("/")[0];
  if (!login) return;
  $("#error").hidden = true;
  $("#loading").hidden = false;
  let i = 0;
  $("#loadingMsg").textContent = LOADING[0];
  const spin = setInterval(() => ($("#loadingMsg").textContent = LOADING[++i % LOADING.length]), 1400);
  try {
    const r = await fetch(`/api/wrap?u=${encodeURIComponent(login)}`);
    const d = await r.json().catch(() => ({ error: "Something went wrong. Try again?" }));
    if (!r.ok) throw new Error(d.error || "Something went wrong");
    current = d;
    if (location.pathname !== `/u/${d.stats.login}`) history.pushState({}, "", `/u/${d.stats.login}`);
    document.title = `${d.stats.name}'s ${d.stats.year} · Git Unwrapped`;
    openStory(d);
  } catch (err) {
    $("#error").textContent = err.message;
    $("#error").hidden = false;
    history.replaceState({}, "", "/");
  } finally {
    clearInterval(spin);
    $("#loading").hidden = true;
  }
}

/* ---------------- STORY SLIDES ---------------- */
function buildSlides({ stats: s, copy: c, views, sample }) {
  const maxM = Math.max(1, ...s.byMonth);
  const maxIdx = s.byMonth.indexOf(Math.max(...s.byMonth));
  const best = s.bestDay.date ? new Date(s.bestDay.date + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) : null;
  const langs = s.topLanguages.length
    ? s.topLanguages.map((l, i) => `<div class="lang-row rise d${Math.min(i + 1, 4)}"><header>${esc(l.name)}<span>${l.pct}%</span></header>
        <div class="track"><div class="fill" style="width:${l.pct}%;background:${esc(l.color)}"></div></div></div>`).join("")
    : `<p>No public languages detected. Mysterious.</p>`;

  return [
    { cls: "s-intro", dur: 5000, html: `
      <img class="avatar rise" src="${esc(s.avatarUrl)}" alt="" />
      <p class="kicker rise d1">@${esc(s.login)}</p>
      <h3 class="rise d2">Your ${s.year} in code is ready to unwrap.</h3>
      <p class="rise d3">${sample ? "Sample data: real GitHub stats appear once the site has a GitHub token." : "Tap to continue →"}</p>` },
    { cls: "s-total", dur: 6500, html: `
      <p class="kicker rise">This year you made</p>
      <div class="big rise d1" data-count="${s.total}">0</div>
      <h3 class="rise d2">contributions</h3>
      <p class="rise d3">across <b>${fmt(s.activeDays)}</b> active days${s.privateContributions ? `, including ${fmt(s.privateContributions)} in secret 🤫` : ""}.</p>` },
    { cls: "s-month", dur: 7000, html: `
      <p class="kicker rise">Your busiest month</p>
      <h3 class="rise d1">${esc(s.busiestMonth.name)}</h3>
      <div class="months rise d2">${s.byMonth.map((v, i) => `<div class="${i === maxIdx ? "max" : ""}">
        <span style="height:${Math.max(3, (v / maxM) * 100)}%;animation-delay:${i * 40}ms"></span><small>${MONTH_ABBR[i]}</small></div>`).join("")}</div>
      <p class="rise d3">${fmt(s.busiestMonth.count)} contributions in one month.${best ? ` Your biggest day: <b>${best}</b>, with ${fmt(s.bestDay.count)}.` : ""}</p>` },
    { cls: "s-streak", dur: 6500, html: `
      <p class="kicker rise">Longest streak</p>
      <div class="big rise d1" data-count="${s.longestStreak.days}">0</div>
      <h3 class="rise d2">days in a row 🔥</h3>
      <p class="rise d3">Favorite day to ship: <b>${esc(s.busiestWeekday)}</b>. ${s.weekendShare}% of your work happened on weekends${s.weekendShare >= 30 ? ". Touch grass?" : "."}</p>` },
    { cls: "s-lang", dur: 7000, html: `
      <p class="kicker rise">You spoke</p>
      <h3 class="rise d1">${esc(s.topLanguages[0]?.name || "in tongues")}${s.topLanguages.length > 1 ? ` + ${s.topLanguages.length - 1} more` : ""}</h3>
      <div class="langs">${langs}</div>` },
    { cls: "s-repo", dur: 7000, html: s.topRepo ? `
      <p class="kicker rise">Your main character repo</p>
      <div class="repo-name rise d1"><small>${esc(s.topRepo.name.split("/")[0])}/</small>${esc(s.topRepo.name.split("/")[1] || "")}</div>
      <p class="rise d2"><b>${fmt(s.topRepo.commits)}</b> commits${s.topRepo.stars ? ` · ★ ${fmt(s.topRepo.stars)}` : ""}${s.newRepos ? ` · plus <b>${s.newRepos}</b> new repos created` : ""}.</p>
      <div class="trio rise d3"><div><b>${fmt(s.pullRequests)}</b><span>PRs</span></div><div><b>${fmt(s.reviews)}</b><span>reviews</span></div><div><b>${fmt(s.issues)}</b><span>issues</span></div></div>` : `
      <p class="kicker rise">Collaboration</p>
      <h3 class="rise d1">You played well with others</h3>
      <div class="trio rise d2"><div><b>${fmt(s.pullRequests)}</b><span>PRs</span></div><div><b>${fmt(s.reviews)}</b><span>reviews</span></div><div><b>${fmt(s.issues)}</b><span>issues</span></div></div>` },
    { cls: "s-pers", dur: 7500, html: `
      <p class="kicker rise">Your developer personality</p>
      <div class="emoji rise d1">${esc(s.personality.emoji)}</div>
      <h3 class="rise d2">${esc(s.personality.title)}</h3>
      <p class="rise d3">${esc(s.personality.blurb)}</p>` },
    { cls: "s-roast", dur: 12000, html: `
      <div class="tabs"><button data-mode="roast" class="on">🔥 Roast</button><button data-mode="toast">🥂 Toast</button></div>
      <p class="kicker rise">${esc(c.headline)}</p>
      <p class="quote rise d1" id="quote">${esc(c.roast)}</p>
      <p class="predict rise d2">🔮 ${esc(c.prediction)}</p>` },
    { cls: "s-summary", dur: null, html: `
      <div class="card" id="card">
        <div class="top"><img src="${esc(s.avatarUrl)}" alt="" /><div><b>${esc(s.name)}</b><span>@${esc(s.login)} · ${s.year}</span></div></div>
        <span class="mono" style="font-size:12px">personality</span>
        <div class="p">${esc(s.personality.emoji)} ${esc(s.personality.title)}</div>
        <div class="grid">
          <div><b>${fmt(s.total)}</b><span>contributions</span></div>
          <div><b>${s.longestStreak.days}d</b><span>longest streak</span></div>
          <div><b>${esc(s.busiestMonth.name.slice(0, 3))}</b><span>busiest month</span></div>
          <div><b>${esc(s.topLanguages[0]?.name || "—")}</b><span>top language</span></div>
        </div>
        <div class="brand"><span>git-unwrapped</span><span>#NetlifyUnwrapped</span></div>
      </div>
      <div class="actions">
        <button class="primary" id="dl">Download card ⬇</button>
        <button id="share">Share link</button>
        <a id="tweet" target="_blank" rel="noopener">Post on X</a>
        <button id="again" style="grid-column:span 2">Unwrap someone else</button>
      </div>
      <p class="views">${sample ? "SAMPLE DATA · not this user's real GitHub activity" : `viewed ${fmt(views)} time${views === 1 ? "" : "s"} ${c.source === "ai" ? "· copy by AI" : ""}`}</p>` },
  ];
}

let idx = 0, timer = null, startedAt = 0, remaining = 0, slides = [];
function openStory(data) {
  slides = buildSlides(data);
  $("#slides").innerHTML = slides.map((sl) => `<section class="slide ${sl.cls}">${sl.html}</section>`).join("");
  $("#bars").innerHTML = slides.map(() => "<i><b></b></i>").join("");
  $("#story").hidden = false;
  document.body.style.overflow = "hidden";
  wireSummary(data);
  go(0);
}
function closeStory() {
  clearTimeout(timer);
  $("#story").hidden = true;
  document.body.style.overflow = "";
  history.pushState({}, "", "/");
  document.title = "Git Unwrapped 2026";
  loadCommunity();
}
function go(i) {
  if (i < 0) i = 0;
  if (i >= slides.length) return;
  idx = i;
  clearTimeout(timer);
  $("#story").classList.remove("paused");
  document.querySelectorAll(".slide").forEach((el, k) => el.classList.toggle("active", k === i));
  document.querySelectorAll(".bars i").forEach((b, k) => {
    b.className = k < i ? "done" : k === i ? "" : "";
    b.style.removeProperty("--dur");
  });
  const bar = document.querySelectorAll(".bars i")[i];
  const dur = slides[i].dur;
  void bar.offsetWidth; // restart animation
  if (dur) { bar.style.setProperty("--dur", `${dur}ms`); bar.className = "on"; remaining = dur; start(); }
  else bar.className = "done";
  countUp(document.querySelectorAll(".slide")[i]);
}
function start() { startedAt = Date.now(); timer = setTimeout(() => go(idx + 1), remaining); }
function pause() {
  if (!slides[idx]?.dur || $("#story").classList.contains("paused")) return;
  clearTimeout(timer); remaining -= Date.now() - startedAt; $("#story").classList.add("paused");
}
function resume() {
  if (!$("#story").classList.contains("paused")) return;
  $("#story").classList.remove("paused"); start();
}
function countUp(slide) {
  slide.querySelectorAll("[data-count]").forEach((el) => {
    const target = Number(el.dataset.count), t0 = performance.now(), D = 1400;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / D);
      el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

// Tap left third = back, elsewhere = forward. Hold = pause.
let holdTimer = null, held = false;
$("#slides").addEventListener("pointerdown", (e) => {
  if (e.target.closest("button,a")) return;
  held = false;
  holdTimer = setTimeout(() => { held = true; pause(); }, 220);
});
$("#slides").addEventListener("pointerup", (e) => {
  clearTimeout(holdTimer);
  if (e.target.closest("button,a")) return;
  if (held) { resume(); return; }
  const r = $("#slides").getBoundingClientRect();
  (e.clientX - r.left < r.width / 3) ? go(idx - 1) : go(idx + 1);
});
$("#close").addEventListener("click", closeStory);
document.addEventListener("keydown", (e) => {
  if ($("#story").hidden) return;
  if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(idx + 1); }
  if (e.key === "ArrowLeft") go(idx - 1);
  if (e.key === "Escape") closeStory();
});

// Roast/Toast toggle
document.addEventListener("click", (e) => {
  const b = e.target.closest(".tabs button");
  if (!b || !current) return;
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $("#quote").textContent = b.dataset.mode === "toast" ? current.copy.toast : current.copy.roast;
  pause(); // give people time to read
});

/* ---------------- SHARING ---------------- */
function wireSummary({ stats: s }) {
  const url = `${location.origin}/u/${s.login}`;
  const text = `My ${s.year} on GitHub: ${fmt(s.total)} contributions, a ${s.longestStreak.days}-day streak, and apparently I'm "${s.personality.title}" ${s.personality.emoji}`;
  $("#tweet").href = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&hashtags=NetlifyUnwrapped`;
  $("#share").onclick = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "Git Unwrapped", text, url });
      else { await navigator.clipboard.writeText(url); $("#share").textContent = "Link copied ✓"; }
    } catch { /* user cancelled */ }
  };
  $("#again").onclick = () => { closeStory(); $("#login").value = ""; $("#login").focus(); };
  $("#dl").onclick = () => downloadCard(s);
}

async function downloadCard(s) {
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  await document.fonts.ready;
  const g = x.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#c6ff3d"); g.addColorStop(0.55, "#fff7ec"); g.addColorStop(1, "#ff4fa3");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const ink = "#12091f", F = '"Bricolage Grotesque", system-ui, sans-serif', M = '"JetBrains Mono", ui-monospace, monospace';
  x.fillStyle = ink;

  x.font = `700 34px ${M}`; x.fillText(`GIT UNWRAPPED · ${s.year}`, 80, 120);
  try {
    const img = await new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = "anonymous";
      im.onload = () => res(im); im.onerror = rej; im.src = `${s.avatarUrl}${s.avatarUrl.includes("?") ? "&" : "?"}s=320`;
    });
    x.save(); x.beginPath(); x.arc(160, 270, 80, 0, Math.PI * 2); x.clip(); x.drawImage(img, 80, 190, 160, 160); x.restore();
    x.lineWidth = 8; x.beginPath(); x.arc(160, 270, 80, 0, Math.PI * 2); x.stroke();
  } catch { /* avatar optional */ }
  x.font = `800 64px ${F}`; x.fillText(clip(x, s.name, 700), 280, 262);
  x.font = `500 32px ${M}`; x.fillText(`@${s.login}`, 280, 316);

  x.font = `500 30px ${M}`; x.fillText("developer personality", 80, 470);
  x.font = `800 92px ${F}`; x.fillText(clip(x, `${s.personality.emoji} ${s.personality.title}`, 920), 80, 570);

  const cells = [
    [fmt(s.total), "contributions"], [`${s.longestStreak.days} days`, "longest streak"],
    [s.busiestMonth.name, "busiest month"], [s.topLanguages[0]?.name || "—", "top language"],
    [fmt(s.activeDays), "active days"], [fmt(s.pullRequests), "pull requests"],
  ];
  cells.forEach(([v, l], i) => {
    const cx = 80 + (i % 2) * 470, cy = 640 + Math.floor(i / 2) * 190;
    x.fillStyle = "rgba(18,9,31,.08)"; roundRect(x, cx, cy, 450, 170, 28); x.fill();
    x.fillStyle = ink; x.font = `800 64px ${F}`; x.fillText(clip(x, v, 400), cx + 30, cy + 92);
    x.font = `500 26px ${M}`; x.fillText(l, cx + 30, cy + 138);
  });
  x.font = `700 28px ${M}`;
  x.fillText(location.host || "git-unwrapped", 80, 1270);
  x.textAlign = "right"; x.fillText("#NetlifyUnwrapped", 1000, 1270);

  const a = document.createElement("a");
  a.download = `git-unwrapped-${s.login}-${s.year}.png`;
  a.href = c.toDataURL("image/png");
  a.click();
}
function clip(x, t, max) { let s = String(t); while (x.measureText(s).width > max && s.length > 1) s = s.slice(0, -2) + "…"; return s; }
function roundRect(x, X, Y, w, h, r) {
  x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r);
  x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath();
}

/* ---------------- ROUTING ---------------- */
function route() {
  const m = location.pathname.match(/^\/u\/([^/]+)/);
  const q = new URLSearchParams(location.search).get("u");
  if (m || q) unwrap(decodeURIComponent(m ? m[1] : q));
  else if (!$("#story").hidden) { clearTimeout(timer); $("#story").hidden = true; document.body.style.overflow = ""; }
}
window.addEventListener("popstate", route);
loadCommunity();
route();
