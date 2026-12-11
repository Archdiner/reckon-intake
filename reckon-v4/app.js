const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

// The product window steps through the four stages on its own; clicking a tab jumps there.
const win = $("#window"), tabs = $$("[role=tab]", win);
let timer, sortTimer;
function show(i, auto = !reduce) {
  win.dataset.t = i;
  tabs.forEach((b, k) => b.setAttribute("aria-selected", k === i));
  clearTimeout(sortTimer);
  win.classList.toggle("sorted", i > 0 || reduce);
  if (i === 0 && !reduce) sortTimer = setTimeout(() => win.classList.add("sorted"), 1200);
  win.classList.remove("play");
  clearTimeout(timer);
  if (!auto) return;
  void win.offsetWidth;
  win.classList.add("play");
  timer = setTimeout(() => show((i + 1) % tabs.length), 4500);
}
tabs.forEach((b, i) => b.addEventListener("click", () => show(i)));
show(0);

// The demo: look for the key ideas a good answer covers.
const IDEAS = [
  { t: "how it counts", re: (t) => /(window|count|counter|attempt|track|tally|bucket)/.test(t) && /(redis|cache|store|stored|memory|kept|keeps)/.test(t) },
  { t: "what it’s keyed on", re: (t) => /\bips?\b|ip address|per[- ]ip|per address/.test(t) },
  { t: "what a blocked login gets", re: (t) => /(429|retry-after|retry after|block|reject|deny|denied|lock|refuse|too many|throttl)/.test(t) },
  { t: "why it matters", re: (t) => /(brute|credential|stuffing|guess|bot|attack|abuse|hammer|spray|so that|so a |prevent|protect)/.test(t) },
];
const answer = $("#answer"), ideas = $("#ideas"), verdict = $("#verdict");
ideas.innerHTML = IDEAS.map((i) => `<li>${i.t}</li>`).join("");
const items = [...ideas.children];

function mark() {
  const t = " " + answer.value.toLowerCase() + " ";
  const hits = IDEAS.map((i) => i.re(t));
  items.forEach((li, n) => li.classList.toggle("ok", hits[n]));
  return hits;
}
function check() {
  const hits = mark();
  const n = hits.filter(Boolean).length;
  const words = answer.value.trim().split(/\s+/).filter(Boolean).length;
  const missing = IDEAS.filter((_, i) => !hits[i]).map((i) => i.t);
  let text, cls = "fail";
  if (words < 6 || n <= 1) text = "That restates the title. Say how it works, and why it’s needed.";
  else if (n >= 3 && hits[0] && hits[3]) { text = "That works. You explained how it works and why, so this would merge."; cls = "pass"; }
  else text = "Close. You still need " + missing.join(" and ") + ".";
  verdict.textContent = text;
  verdict.className = "verdict " + cls;
}
answer.addEventListener("input", mark);
$("#check").addEventListener("click", check);
$$("[data-sample]").forEach((b) => b.addEventListener("click", () => { answer.value = b.dataset.sample; check(); }));
