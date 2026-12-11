const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hero: one 16s timeline. Events and the merge box follow the clock, the line under the captions is the clock.
const LOOP = 16;
const evs = $$("#tl .ev[data-at]"), reply = evs[1], tl = $("#tl"), fill = $("#fill"), capBtns = $$("#caps button");
const st = $("#st"), stText = $("#stText"), merge = $("#merge");
const STATUS = [[0, "", "Reckon is reading the diff"], [4.4, "wait", "Waiting for an explanation"], [12.3, "ok", "Explained. Check passed."]];
let t0 = performance.now(), raf = 0, last = 0;

function render(t) {
  evs.forEach((e) => e.classList.toggle("show", t >= +e.dataset.at));
  reply.classList.toggle("typed", t < +reply.dataset.at + 1.6);
  const [, cls, text] = STATUS.filter((s) => t >= s[0]).pop();
  if (stText.textContent !== text) { st.className = "st " + cls; stText.textContent = text; merge.classList.toggle("ok", cls === "ok"); }
  const seg = Math.min(3, Math.floor(t / 4));
  capBtns.forEach((b, i) => b.classList.toggle("on", i === seg));
  fill.style.width = (Math.min(t, LOOP) / LOOP) * 100 + "%";
  tl.classList.toggle("fade", t > LOOP - 0.6);
}
function frame(now) {
  const t = Math.max(0, (now - t0) / 1000) % LOOP;
  if (t < last) evs.forEach((e) => { e.classList.add("instant"); e.classList.remove("show"); void e.offsetWidth; e.classList.remove("instant"); });
  last = t; render(t); raf = requestAnimationFrame(frame);
}
function seek(s) {
  t0 = performance.now() - s * 1000; last = s;
  evs.forEach((e) => { e.classList.add("instant"); e.classList.toggle("show", s >= +e.dataset.at); void e.offsetWidth; e.classList.remove("instant"); });
  render(s);
}
capBtns.forEach((b) => b.addEventListener("click", () => seek(+b.dataset.seek + (reduce ? 3.9 : 0))));
if (reduce) seek(LOOP - 1);
else new IntersectionObserver(([e]) => {
  cancelAnimationFrame(raf);
  if (e.isIntersecting) { t0 = performance.now() - last * 1000; raf = requestAnimationFrame(frame); }
}, { threshold: 0.25 }).observe($("#pr"));

// Map: lenses and a detail panel.
const MAP = {
  billing: { n: "Billing", s: "Gone stale", ppl: [["p", "Priya", "Explained in #61, 4 months ago. 14 changes since."]], next: "Ask someone other than the author to explain the next billing change." },
  persist: { n: "Persistence", s: "Well understood", ppl: [["p", "Priya", "#170, 2 weeks ago"], ["a", "Ana", "#181, 6 days ago"], ["k", "Kai", "#122, 2 months ago, fading"]], next: "Nothing to do. Three people can explain it." },
  search: { n: "Search index", s: "Well understood", ppl: [["j", "Jon", "#176, 9 days ago"], ["a", "Ana", "#140, 7 weeks ago, fading"]], next: "Nothing to do." },
  auth: { n: "Auth & sessions", s: "Well understood", ppl: [["m", "Maya", "#142, 3 days ago"], ["j", "Jon", "#97, 3 months ago, fading"]], next: "Jon’s explanation is fading. His next review here will refresh it." },
  notify: { n: "Notifications", s: "One person", ppl: [["k", "Kai", "#158, 5 weeks ago"]], next: "Only Kai can explain this. Route the next change to someone else." },
  hooks: { n: "Webhooks", s: "Nobody yet", ppl: [], next: "No pull request here has been explained since Reckon was installed. 900 lines nobody has walked through." },
  limit: { n: "Rate limiting", s: "One person", ppl: [["m", "Maya", "#142, 3 days ago"]], next: "Only Maya can explain this. If she’s out during an incident, nobody can." },
};
const LENS = {
  cover: "<b>5 of 7 subsystems</b> have someone who can explain them right now.",
  bus: "<b>Rate limiting, Notifications and Webhooks</b> depend on one person or nobody.",
  stale: "<b>Billing</b> changed 14 times since anyone explained it. The explanation on record no longer matches the code.",
  ask: "Before you touch a subsystem, this is who to ask.",
};
const kmap = $("#kmap"), side = $("#side"), note = $("#lensnote"), tiles = $$(".tile");
function pick(k) {
  const d = MAP[k];
  tiles.forEach((t) => t.classList.toggle("sel", t.dataset.k === k));
  side.innerHTML = `<p>${d.s}</p><h3>${d.n}</h3><div class="people">${
    d.ppl.length ? d.ppl.map(([c, n, w]) => `<div class="person"><i class="${c}">${n[0]}</i><p><b>${n}</b><small>${w}</small></p></div>`).join("") : "<p>No explanations yet.</p>"
  }</div><p class="next"><span>Next</span>${d.next}</p>`;
}
function lens(l) {
  kmap.dataset.lens = l; note.innerHTML = LENS[l];
  $$(".lenses button").forEach((b) => b.setAttribute("aria-selected", b.dataset.lens === l));
  if (l === "bus") pick("limit"); else if (l === "stale") pick("billing");
}
tiles.forEach((t) => t.addEventListener("click", () => pick(t.dataset.k)));
$$(".lenses button").forEach((b) => b.addEventListener("click", () => lens(b.dataset.lens)));
pick("limit"); lens("cover");

// Demo: a reply box on the pull request. Grades locally by looking for the key ideas.
const IDEAS = [
  { t: "how it counts", re: (t) => /(window|count|counter|attempt|track|tally|bucket|incr)/.test(t) && /(redis|cache|store|stored|memory|kept|keeps|key|expire)/.test(t) },
  { t: "what it’s keyed on", re: (t) => /\bips?\b|ip address|per[- ]ip|per address/.test(t) },
  { t: "what a blocked login gets", re: (t) => /(429|retry-after|retry after|block|reject|deny|denied|refuse|too many|throttl)/.test(t) },
  { t: "why per IP", re: (t) => /(brute|credential|stuffing|guess|attack|abuse|hammer|spray|lock(ed)? (a |the )?(real )?user|lock .* out|prevent|protect)/.test(t) },
];
const answer = $("#answer"), replies = $("#replies"), send = $("#send"), dst = $("#dst"), dtext = $("#dtext"), dmerge = $("#dmerge");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1);
let said = "";

function post(who, body) {
  const el = document.createElement("div");
  el.className = "ev2";
  el.innerHTML = who === "you"
    ? `<span class="av you">You</span><div class="box"><p class="h"><b>you</b> commented</p><p>${esc(body)}</p></div>`
    : `<span class="av bot"><img src="assets/logo/reckon-axolotl.png" alt=""></span><div class="box"><p class="h"><b>reckon-review</b> <span class="badge">bot</span></p>${body}</div>`;
  replies.append(el);
}
function grade() {
  const text = answer.value.trim();
  if (!text) { answer.focus(); return; }
  post("you", text);
  said += " " + text.toLowerCase();
  answer.value = "";
  const t = " " + said + " ", missing = IDEAS.filter((i) => !i.re(t)).map((i) => i.t);
  const words = said.trim().split(/\s+/).length;
  send.disabled = true;
  setTimeout(() => {
    send.disabled = false;
    if (!missing.length && words >= 18) {
      post("bot", `<p class="t"><b>You explained it. Merge unblocked.</b></p><p>Nice work. That is the real mechanism, not just a description of it.</p><p class="kept">Saved to the knowledge map under Rate limiting.</p>`);
      dst.className = "st ok"; dtext.textContent = "Explained. Check passed."; dmerge.classList.add("ok");
      send.textContent = "Comment";
    } else if (missing.length >= 3) {
      post("bot", `<p class="t"><b>So close.</b></p><p>That says what the change is for. Now walk through ${list(missing)}.</p><p>Give it one more go right here.</p>`);
    } else {
      post("bot", `<p class="t"><b>Close. One more pass.</b></p><p>You still need ${list(missing)}${missing.length ? "" : ", in a bit more detail"}.</p><p>Give it one more go right here.</p>`);
    }
  }, 700);
}
send.addEventListener("click", grade);
answer.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) grade(); });
$$("[data-sample]").forEach((b) => b.addEventListener("click", () => { answer.value = b.dataset.sample; answer.focus(); }));
