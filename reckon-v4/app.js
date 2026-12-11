const $ = (s, el = document) => el.querySelector(s);

// The puffer's eyes follow the cursor; a tap makes it wiggle.
const puffer = $(".puffer");
const pupils = [...document.querySelectorAll(".pupil")];
let pending = false;
addEventListener("pointermove", (e) => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    const r = puffer.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width * 0.6);
    const dy = e.clientY - (r.top + r.height * 0.4);
    const d = Math.hypot(dx, dy) || 1;
    const k = Math.min(1, d / 300) * 0.7;
    pupils.forEach((p) => p.setAttribute("transform", `translate(${(dx / d) * k} ${(dy / d) * k})`));
  });
});
puffer.addEventListener("click", () => {
  puffer.classList.remove("wiggle");
  void puffer.offsetWidth;
  puffer.classList.add("wiggle");
});

// Things fade in once, as they scroll into view.
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { threshold: 0.25 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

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
  let text, cls;
  if (words < 6 || n <= 1) { text = "That restates the title. Say how it works, and why it’s needed."; cls = "fail"; }
  else if (n >= 3 && hits[0] && hits[3]) { text = "That works. You explained how it works and why, so this would merge."; cls = "pass"; }
  else { text = "Close. You still need " + missing.join(" and ") + "."; cls = "fail"; }
  verdict.textContent = text;
  verdict.className = "verdict " + cls;
}
answer.addEventListener("input", mark);
$("#check").addEventListener("click", check);
document.querySelectorAll("[data-sample]").forEach((b) => b.addEventListener("click", () => {
  answer.value = b.dataset.sample;
  check();
}));
