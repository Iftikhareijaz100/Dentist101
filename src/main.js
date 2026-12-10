// GSAP and Lenis load as separate files after the page is ready, one at a time,
// so no single task is long enough to make the page feel stuck.
let gsap, Lenis;

const SB_URL = __SB_URL__, SB_KEY = __SB_KEY__, PREVIEW = __PREVIEW__;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- always on (cheap): header, progress bar, floating WhatsApp button ---------- */
let atForm = false;
const hdr = $("header"), prog = $("#prog"), fab = $(".fab"), home = document.body.dataset.page === "home";
let tick = false;
const hooks = [];
const onScroll = () => {
  tick = false;
  hooks.forEach((f) => f());
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  if (prog) prog.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
  if (home) hdr.classList.toggle("solid", y > 40);
  if (fab && home) fab.classList.toggle("away", y < innerHeight * 0.6 || atForm);
};
addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
onScroll();

/* ---------- smooth scroll and scroll animation (starts when the browser is idle) ---------- */
let lenis;
const yieldMain = () => new Promise((r) => (self.scheduler && scheduler.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
// calls fn(element) once per element, the first time it is on screen (siblings that arrive together get a short stagger)
const whenSeen = (els, fn, margin = "0px 0px -8% 0px") => {
  if (!els.length) return;
  const io = new IntersectionObserver((list) => {
    list.filter((e) => e.isIntersecting).sort((a, b) => (a.target.compareDocumentPosition(b.target) & 4 ? -1 : 1)).forEach((e, i) => { io.unobserve(e.target); fn(e.target, i); });
  }, { rootMargin: margin });
  els.forEach((el) => io.observe(el));
};
const motion = async () => {
  gsap = (await import("gsap")).default; await yieldMain();
  Lenis = (await import("lenis")).default; await yieldMain();

  if (!reduce) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false, allowNestedScroll: true });
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // in-page links glide
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || (a.target && a.target !== "_self")) return;
    let u; try { u = new URL(a.href, location.href); } catch { return; }
    if (u.origin !== location.origin || u.pathname !== location.pathname || !u.hash) return;
    const t = document.getElementById(decodeURIComponent(u.hash.slice(1)));
    if (!t) return;
    e.preventDefault();
    if (lenis) {
      // layout can move while we glide, so after landing we check once and nudge into the exact spot
      const land = (tries) => lenis.scrollTo(Math.max(0, t.getBoundingClientRect().top + scrollY - 64), { duration: tries ? 1.4 : 0.45, easing: (x) => 1 - Math.pow(1 - x, 4),
        onComplete: () => { if (tries && Math.abs(t.getBoundingClientRect().top - 64) > 3) land(0); } });
      land(1);
    } else t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    try { history.replaceState(null, "", u.hash); } catch {}
  });

  const vs = $$(".vs-col");
  if (reduce) vs.forEach((c) => c.classList.add("in")); else whenSeen(vs, (c) => c.classList.add("in"), "0px 0px -15% 0px");
  if (reduce) return;
  await yieldMain();
  if (fine) document.addEventListener("pointermove", (e) => {
    const t = e.target.closest && e.target.closest(".card,.quote,.pc,.vs-col.new"); if (!t) return;
    const r = t.getBoundingClientRect(); t.style.setProperty("--mx", e.clientX - r.left + "px"); t.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });

  // headline words (split at build time) rise out of a mask
  const below = (e) => e.getBoundingClientRect().top > innerHeight * 0.92;
  const splits = $$(".split").filter(below);
  splits.forEach((h) => gsap.set($$("i", h), { yPercent: 118, rotate: 6 }));
  whenSeen(splits, (h) => gsap.to($$("i", h), { yPercent: 0, rotate: 0, duration: 0.95, ease: "power4.out", stagger: 0.05 }), "0px 0px -12% 0px");
  await yieldMain();

  // everything marked .rv eases up as it arrives; neighbours in a row arrive one after another
  const rvs = $$(".rv").filter(below);
  gsap.set(rvs, { opacity: 0, y: 46 });
  whenSeen(rvs, (el, i) => gsap.to(el, { opacity: 1, y: 0, duration: 0.95, ease: "power3.out", delay: i * 0.1, clearProps: "transform,opacity" }), "0px 0px -6% 0px");
  await yieldMain();

  // icons draw themselves
  $$(".card").forEach((c) => {
    const p = $$("path,rect,circle", c.querySelector(".ico"));
    gsap.set(p, { strokeDasharray: 1, strokeDashoffset: 1 });
    whenSeen([c], () => gsap.to(p, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut", stagger: 0.14, onComplete: () => gsap.set(p, { clearProps: "strokeDasharray,strokeDashoffset" }) }), "0px 0px -12% 0px");
  });

  // the smile is drawn as you scroll, and the hero drifts away as you leave it
  const smile = $("#smile"), scene = $("#scene"), hero = $(".hero"), copy = $(".hero .copy");
  if (smile) gsap.set(smile, { strokeDasharray: 1, strokeDashoffset: 1 });
  hooks.push(() => {
    if (smile) { const r = smile.getBoundingClientRect(); gsap.set(smile, { strokeDashoffset: 1 - clamp01((innerHeight * 0.88 - r.top) / (innerHeight * 0.48)) }); }
    if (scene && scrollY < hero.offsetHeight) { const p = scrollY / hero.offsetHeight; gsap.set(scene, { y: -70 * p }); if (copy) gsap.set(copy, { y: -40 * p, opacity: 1 - 0.6 * p }); }
  });
  await yieldMain();

  // how it works: the phone follows the step you are reading
  const steps = $$(".step"), layers = $$(".s-layer");
  if (steps.length) {
    steps[0].classList.add("on");
    const sio = new IntersectionObserver((list) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      const i = steps.indexOf(e.target);
      steps.forEach((x, j) => x.classList.toggle("on", j === i)); layers.forEach((l, j) => l.classList.toggle("off", j !== i));
    }), { rootMargin: "-42% 0px -56% 0px" });
    steps.forEach((s) => sio.observe(s));
  }

  // the strip speeds up while you scroll
  const track = $("#track");
  const an = track && track.getAnimations()[0];
  if (an && lenis) {
    let rate = 1, goal = 1;
    lenis.on("scroll", ({ velocity }) => { goal = 1 + Math.min(Math.abs(velocity) * 0.7, 7); });
    gsap.ticker.add(() => { goal += (1 - goal) * 0.04; rate += (goal - rate) * 0.1; an.playbackRate = rate; });
  }
  await yieldMain();

  // magnetic buttons and a tilting hero scene
  if (fine) {
    $$(".mag").forEach((b) => {
      const qx = gsap.quickTo(b, "x", { duration: 0.4, ease: "power3" }), qy = gsap.quickTo(b, "y", { duration: 0.4, ease: "power3" });
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.28); qy((e.clientY - r.top - r.height / 2) * 0.4); });
      b.addEventListener("pointerleave", () => gsap.to(b, { x: 0, y: 0, ease: "elastic.out(1,.4)", duration: 0.8 }));
    });
    const wrap = $("#toothWrap");
    if (hero && scene && wrap) {
      gsap.set(scene, { transformPerspective: 1200 });
      const rx = gsap.quickTo(scene, "rotationX", { duration: 0.8, ease: "power3" }), ry = gsap.quickTo(scene, "rotationY", { duration: 0.8, ease: "power3" });
      const tx = gsap.quickTo(wrap, "x", { duration: 0.9, ease: "power3" }), ty = gsap.quickTo(wrap, "y", { duration: 0.9, ease: "power3" });
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        ry(nx * 9); rx(-ny * 7); tx(nx * 26); ty(ny * 20);
      });
      hero.addEventListener("pointerleave", () => { rx(0); ry(0); tx(0); ty(0); });
    }
  }
};
// the heavy part (GSAP + smooth scroll) starts on the first touch, scroll or key press, or a few seconds after load,
// so the first screen is never competing with it for the phone's processor
{
  let started = false;
  const go = () => { if (started) return; started = true; ["pointerdown", "touchstart", "wheel", "keydown", "scroll"].forEach((t) => removeEventListener(t, go)); motion(); };
  ["pointerdown", "touchstart", "wheel", "keydown", "scroll"].forEach((t) => addEventListener(t, go, { passive: true, once: false }));
  addEventListener("load", () => setTimeout(go, 4500), { once: true });
}

/* ---------- FAQ filter ---------- */
{
  const chips = $$(".fchips .chip");
  chips.forEach((c) => c.addEventListener("click", () => {
    chips.forEach((x) => x.setAttribute("aria-pressed", x === c));
    const g = c.dataset.f, shown = [];
    $$("#faqList details").forEach((d) => { const on = g === "all" || d.dataset.g === g; d.hidden = !on; if (on) shown.push(d); else d.open = false; });
    if (!reduce && gsap) gsap.fromTo(shown, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.06, ease: "power3.out", clearProps: "transform,opacity" });
  }));
}

/* ---------- live demo ---------- */
const CLINIC = "Neem Tree Dental";
const S = [
  { who: "Hira", tag: "Fee question", time: "9:12 pm", msg: "Hi, how much does a root canal cost at your clinic?",
    draft: `Thank you for your message, Hira. At ${CLINIC}, root canal treatment usually costs between Rs 18,000 and Rs 28,000, depending on the tooth and how many visits it needs. The doctor will confirm the exact cost after checking the tooth.\n\nWould you like a check-up? We have 6:30 pm or 8:00 pm tomorrow.`,
    why: ["Fee range: from your answer book", "Free slots: from tomorrow's schedule", "Says the doctor confirms the final cost"], rule: "Price questions get your written range only. Chairside never states a final price." },
  { who: "Usman", tag: "Reschedule", time: "9:21 pm", msg: "I have a 7 pm appointment tomorrow. Can I move it to Saturday?",
    draft: "No problem, Usman. Saturday has these times free with Dr. Sana: 11:00 am, 12:30 pm or 5:00 pm.\n\nReply with the time you prefer and we will confirm it. Your 7 pm slot tomorrow stays booked until you choose.",
    why: ["Found Usman's booking: tomorrow, 7:00 pm", "Saturday slots: from your schedule", "Keeps the old slot until the patient confirms"], rule: "Times are only suggested. Your staff confirm the booking." },
  { who: "Mariam", tag: "Nervous patient", time: "9:33 pm", msg: "I'm really scared of getting my tooth taken out. Will it hurt?",
    draft: "It is completely normal to feel nervous, Mariam, and you are not alone. The doctor will explain each step before starting and answer all your questions.\n\nIf it helps, you can book a short consultation first, just to talk with the doctor before deciding anything. Would that suit you?",
    why: ["Tone: calm, from your clinic's style notes", "Makes no promise about pain", "Leaves the medical answer to the doctor"], rule: "Chairside never says whether a procedure will hurt. That conversation belongs to the dentist." },
  { who: "Bilal", tag: "Medical question", time: "9:40 pm", held: true, msg: "My gum has been swollen since yesterday. Which medicine should I take?",
    draft: "Thank you for telling us, Bilal. The doctor will reply to you personally as soon as possible.\n\nIf you have severe swelling, fever, or difficulty swallowing or breathing, please go to the nearest hospital emergency department now.",
    why: ["Detected: asks for medicine advice", "No advice written; dentist alerted", "Shows only your clinic's own pre-approved emergency message"], rule: "Medicine, pain and treatment questions are always held for the dentist." },
  { who: "Faisal", tag: "Treatment follow-up", time: "10:05 am", outgoing: true, msg: "Root canal visit 1 on 2 Dec. Visit 2 not booked yet.",
    draft: `Hello Faisal, this is ${CLINIC}. Your root canal treatment has one more visit to complete. Would you like to book it this week? We have Wednesday 6:00 pm or Thursday 7:30 pm.\n\nReply STOP if you do not want these reminders.`,
    why: ["Found in the morning list of unfinished treatments", "Faisal agreed to reminders on 2 Dec", "Includes how to stop reminders"], rule: "Reminders go only to patients who agreed, and only after staff approve them." },
  { who: "Ayesha", tag: "Check-up recall", time: "10:20 am", outgoing: true, msg: "Last check-up: 6 months ago. Agreed to recall reminders.",
    draft: `Hello Ayesha, it has been about six months since your last check-up at ${CLINIC}. Would you like to book your next one? Reply with a day that suits you.\n\nReply STOP if you do not want these reminders.`,
    why: ["Six-month recall list", "Consent on file: yes", "Template must be approved by WhatsApp first"], rule: "Recall messages use WhatsApp-approved templates and reach only patients who opted in." }
];
const inbox = $("#inbox");
function initDemo() {
  const thread = $("#thread"), draft = $("#draft"), dText = $("#draftText"), dState = $("#draftState"), dLabel = $("#draftLabel"),
    held = $("#heldBox"), why = $("#why"), name = $("#chatName"), bOk = $("#approve"), bEdit = $("#edit"), bReset = $("#reset");
  let cur = null, timer = 0, typing = false, sent = false;
  inbox.innerHTML = S.map((s, i) => `<li><button type="button" data-i="${i}" aria-pressed="false"><span class="r1">${s.who}<span>${s.time}</span></span><span class="pre">${s.outgoing ? "Reminder due: " : ""}${esc(s.msg)}</span><span class="kind${s.held ? " red" : ""}">${s.tag}</span></button></li>`).join("");
  const finish = () => { if (typing) { clearInterval(timer); typing = false; dText.textContent = cur.draft; } };
  const type = (text) => {
    clearInterval(timer);
    if (reduce) { dText.textContent = text; return; }
    typing = true; let i = 0;
    timer = setInterval(() => {
      i += 3;
      dText.innerHTML = esc(text.slice(0, i)) + (i < text.length ? '<span class="caret"></span>' : "");
      if (i >= text.length) { clearInterval(timer); typing = false; }
    }, 16);
  };
  const open = (i) => {
    cur = S[i]; sent = false;
    inbox.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.i == i));
    name.textContent = cur.who + (cur.outgoing ? ": reminder" : "");
    thread.innerHTML = cur.outgoing ? `<div class="m sys">${esc(cur.msg)}</div>` : `<div class="m in">${esc(cur.msg)}<small>${cur.time}</small></div>`;
    draft.classList.toggle("hold", !!cur.held);
    held.hidden = !cur.held;
    if (cur.held) held.innerHTML = "<strong>Held for the dentist.</strong> Chairside wrote no medical advice. Below is your clinic's own pre-approved holding message. Staff can send it, or wait for the doctor.";
    dLabel.textContent = cur.held ? "Held: medical question" : cur.outgoing ? "Prepared reminder" : "Prepared reply";
    dState.textContent = "Waiting for you";
    dText.contentEditable = "false"; dText.setAttribute("aria-readonly", "true");
    bEdit.textContent = "Edit"; bOk.disabled = false; bEdit.disabled = false;
    bOk.textContent = cur.held ? "Send holding message" : "Approve and send";
    why.innerHTML = `<div><h4>Why this reply</h4><ul>${cur.why.map((w) => `<li>${esc(w)}</li>`).join("")}</ul></div><div><h4>The rule</h4><p>${esc(cur.rule)}</p></div><div><h4>Sample clinic</h4><p>${CLINIC}. Patients, fees, doctor and times are invented.</p></div>`;
    type(cur.draft);
  };
  inbox.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) open(+b.dataset.i); });
  bEdit.addEventListener("click", () => {
    if (sent) return; finish();
    if (dText.contentEditable === "true") { dText.contentEditable = "false"; dText.setAttribute("aria-readonly", "true"); bEdit.textContent = "Edit"; dState.textContent = "Edited, waiting for you"; }
    else {
      dText.contentEditable = "true"; dText.setAttribute("aria-readonly", "false"); dText.focus();
      const r = document.createRange(); r.selectNodeContents(dText); r.collapse(false);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      bEdit.textContent = "Done editing";
    }
  });
  bOk.addEventListener("click", () => {
    if (sent) return; finish();
    const text = (dText.textContent || cur.draft).trim();
    dText.contentEditable = "false"; sent = true;
    thread.insertAdjacentHTML("beforeend", `<div class="m out">${esc(text).replace(/\n/g, "<br>")}<small>Approved by Sara (front desk) &#10003;&#10003;</small></div>`);
    dState.textContent = "Sent by staff";
    dText.textContent = cur.held ? "The chat stays flagged until the dentist replies." : "Done. In real use this would now go from your clinic's own number.";
    bOk.disabled = true; bEdit.disabled = true;
  });
  bReset.addEventListener("click", () => cur && open(S.indexOf(cur)));
  open(0);
}
if (inbox) {
  if ("IntersectionObserver" in window) {
    const dIO = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { dIO.disconnect(); initDemo(); } }, { rootMargin: "700px 0px" });
    dIO.observe($("#demoApp"));
  } else initDemo();
}

/* ---------- contact form ---------- */
const form = $("#leadForm");
if (form) {
  const st = $("#formStatus");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    st.className = "status full";
    if (d.website) { st.textContent = "Thank you."; return; }
    if (!form.checkValidity()) {
      const bad = form.querySelector(":invalid");
      st.classList.add("err");
      st.textContent = bad && bad.type === "checkbox" ? "Tick the box so we can contact you." : "Check the highlighted field: " + (bad.labels[0]?.firstChild?.textContent || "").trim() + ".";
      bad && bad.focus();
      return;
    }
    if (PREVIEW) { st.classList.add("ok"); st.textContent = "Preview only: on the live site your details are saved and we reply on WhatsApp."; return; }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; st.textContent = "Sending your details…";
    try {
      const r = await fetch(`${SB_URL}/rest/v1/rpc/submit_lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
        body: JSON.stringify({ p_clinic: d.clinic, p_contact: d.contact, p_whatsapp: d.whatsapp, p_city: d.city || "", p_chairs: d.chairs || "", p_message: d.message || "", p_consent: !!d.consent })
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); st.classList.add("ok");
      st.textContent = "Details sent. We will message you on WhatsApp soon.";
    } catch {
      st.classList.add("err");
      st.textContent = "Your details did not send. Message us on WhatsApp at 0315 2552692 instead.";
    } finally { btn.disabled = false; }
  });
}

/* ---------- anonymous visit count: no cookies, no IP stored, no personal data ---------- */
const countVisit = () => {
  if (PREVIEW || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;
  const path = (location.pathname.replace(/\/+$/, "") || "/").toLowerCase().slice(0, 41);
  fetch(`${SB_URL}/rest/v1/rpc/track_visit`, { method: "POST", keepalive: true,
    headers: { "Content-Type": "application/json", apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
    body: JSON.stringify({ p_path: path }) }).catch(() => {});
};
"requestIdleCallback" in window ? requestIdleCallback(countVisit, { timeout: 4000 }) : setTimeout(countVisit, 2500);

{ const c = document.getElementById("contact"); if (c && "IntersectionObserver" in window) new IntersectionObserver((l) => { atForm = l[0].isIntersecting; const f = $(".fab"); if (f) f.classList.toggle("away", atForm || scrollY < innerHeight * 0.6); }, { threshold: 0.15 }).observe(c); }
