// 단우주 개인 단말기 — 동작 코드 (내용은 data.js에서 고쳐요)
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---- 소리 (파일 없이 브라우저에서 직접 만들어요 · 설정 > 소리로 켜고 끌 수 있어요) ----
// 아이폰은 화면을 한 번 누른 뒤부터 소리가 나요. 무음 스위치가 켜져 있으면 안 들릴 수 있어요.
const SND = (() => {
  let ac = null, master = null;
  const ctx = () => {
    if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ac = new A(); master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination); }
    if (ac.state === "suspended") ac.resume();
    return ac;
  };
  ["pointerdown", "touchstart", "keydown"].forEach(t => addEventListener(t, () => { const c = ctx(); if (c && !c.__primed) { c.__primed = 1; const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(master); s.start(0); } }, { passive: true }));
  const on = () => !(typeof SET === "object" && SET && SET.sound === false) && ctx();
  // 짧은 음 하나: 주파수들, 시작(초 뒤), 길이, 크기, 파형
  function tone(fs, at = 0, dur = .12, vol = .2, type = "sine") {
    const c = ac, t = c.currentTime + at, g = c.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setValueAtTime(vol, t + Math.max(.01, dur - .03)); g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(master);
    [].concat(fs).forEach(f => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + dur + .02); });
  }
  function noise(at = 0, dur = .03, vol = .15, hp = 2500) {
    const c = ac, t = c.currentTime + at, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = "highpass"; f.frequency.value = hp; g.gain.value = vol; s.buffer = b; s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  let loop = null;
  const stop = () => { if (loop) { clearInterval(loop); loop = null; } };
  const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], "*": [941, 1209], 0: [941, 1336], "#": [941, 1477] };
  return {
    key()    { if (on()) noise(0, .028, .2, 1800 + Math.random() * 1200); },                 // 자판 누르는 소리
    send()   { if (on()) { tone(880, 0, .07, .1); tone(1320, .06, .09, .08); } },              // 보냄
    msg()    { if (on()) { tone(1046, 0, .12, .14); tone(1568, .11, .2, .12); } },              // 문자 도착
    unlock() { if (on()) { noise(0, .02, .12, 3000); tone(1200, 0, .05, .06, "triangle"); } },  // 잠금 해제
    wrong()  { if (on()) { tone(180, 0, .09, .16, "square"); tone(180, .13, .12, .16, "square"); } }, // 패턴 틀림
    dtmf(k)  { if (on() && DTMF[k]) tone(DTMF[k], 0, .14, .09); },                              // 키패드
    // 신호음(전화 거는 중): 1초 울리고 2초 쉼
    ringback() { stop(); if (!on()) return; const r = () => on() && tone([440, 480], 0, 1, .07); r(); loop = setInterval(r, 3000); },
    // 벨소리(전화 오는 중)
    ring() { stop(); if (!on()) return; const r = () => { if (!on()) return; [659, 784, 988, 784, 659, 784, 988, 1175].forEach((f, i) => tone(f, i * .14, .13, .12, "triangle")); }; r(); loop = setInterval(r, 2200); },
    connect() { stop(); if (on()) tone(1400, 0, .08, .08); },                                    // 연결됨
    hangup()  { stop(); if (on()) [0, .32, .64].forEach(t => tone(480, t, .2, .1)); },          // 뚜 뚜 뚜
    stop,
  };
})();

// ---- 1. 책 페이지 ----
// 제목은 띄어쓰기 기준으로 두 줄로 (예: "단 하나의 / 우주")
// (지금은 저장 페이지를 이미지로 써요. 글자 카드로 되돌릴 때를 위해 남겨 둔 코드)
document.title = BOOK.title;
if ($("#bookText")) {
{ const w = BOOK.title.split(" "), cut = Math.max(1, w.length - 1);
  $("#bookTitle").innerHTML = esc(w.slice(0, cut).join(" ")) + (w.length > 1 ? "<br>" + esc(w.slice(cut).join(" ")) : ""); }
$("#bookName").textContent = BOOK.title;
$("#bookAuthor").textContent = BOOK.author;
$("#bookCp").textContent = "©" + BOOK.author;
$("#bookText").innerHTML = BOOK.paras.map(p =>
  `<p${/^[“"]/.test(p) ? ' class="q"' : ""}>${esc(p).replace(/\[\[(.+?)\]\]/g, '<a class="link" href="#phone" role="button">$1</a>')}</p>`).join("");
}

// ---- 단말기 크기 맞추기 (380×790 기준 → 화면에 맞게) ----
function fit() {
  // 위쪽은 '책으로' 버튼 자리를 비워 둠
  const padX = innerWidth < 500 ? 16 : 60, padY = innerWidth < 500 ? 96 : 120;
  const s = Math.min((innerWidth - padX) / 380, (innerHeight - padY) / 790, 1.15);
  $("#fit").style.transform = `scale(${s})`;
  $("#fit").style.marginTop = (padY * .45) + "px";
}
addEventListener("resize", fit); fit();

// ---- 시계: PHONE.time에서 시작해 실제 시간만큼 흐름 ----
const [h0, m0] = PHONE.time.split(":").map(Number);
const t0 = Date.now();
const hm = () => {
  const mins = (h0 * 60 + m0 + Math.floor((Date.now() - t0) / 60000)) % 1440;
  return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
};
setInterval(() => document.querySelectorAll("[data-clock]").forEach(e => e.textContent = hm()), 1000);

// ---- 아이콘 (얇은 선 아이콘) ----
const IC = {
  msg: '<path d="M4 6h16v10H9l-5 4z"/>',
  call: '<path d="M6 3.5h3l1.5 4.5-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4.5 1.5v3A2 2 0 0 1 18.5 20 15.5 15.5 0 0 1 4 5.5a2 2 0 0 1 2-2z"/>',
  gal: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 16l5-5 4 4 2.5-2.5 5.5 5"/><circle cx="16" cy="9" r="1.4"/>',
  vid: '<rect x="3.5" y="5.5" width="17" height="13" rx="1.5"/><path d="M10.5 9.2v5.6l4.5-2.8z"/>',
  pay: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M3.5 10h17M7 14.5h4"/>',
  memo: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M15 3.5V7h3.5M9 11h6.5M9 14.5h6.5M9 18h4"/>',
  web: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13h2M12 13h2M8 16.5h2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>'
};
const svg = k => `<svg viewBox="0 0 24 24">${IC[k] || ""}</svg>`;
const appName = id => (APPS.find(a => a.id === id) || {}).name || "";

// ---- 화면 그리기 ----
const sigHTML = '<span class="sig"><i style="height:3px"></i><i style="height:5px"></i><i style="height:7px"></i><i class="off" style="height:10px"></i></span>';
const statusBar = () => `<div class="sb"><span data-clock>${hm()}</span><span class="r"><svg class="sb-air" viewBox="0 0 24 24"><path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5v5.5l7 4v2l-7-2.2v4.7l2 1.5v1.5l-3.5-1-3.5 1V19l2-1.5v-4.7l-7 2.2v-2l7-4z"/></svg><svg class="sb-wifi" viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.2a9.5 9.5 0 0 1 13 0M8.6 15.3a5 5 0 0 1 6.8 0"/><circle cx="12" cy="18.6" r="1"/></svg><span class="sb-cell">${sigHTML}<span>${esc(PHONE.carrier)}</span></span>
  <span class="bat"><span>${PHONE.battery}</span><b style="--p:${PHONE.battery / 100}"></b></span></span></div>`;

$("#ui").innerHTML = `
  <div class="layer home" id="home">
    ${statusBar()}
    <div class="wid"><div><div class="t" data-clock>${hm()}</div><div class="d">${esc(PHONE.date)} ${esc(PHONE.dow)}</div></div>
      <div class="s">배터리 ${PHONE.battery}%<br><em>●</em> ${esc(PHONE.carrier)} 연결됨</div></div>
    <div class="grid">${APPS.filter(a => !a.dock).map(a =>
      `<button class="app" data-app="${a.id}"><span class="ico">${svg(a.id)}<span class="badge" data-badge="${a.id}" hidden></span></span>${esc(a.name)}</button>`
    ).join("")}</div>
    <div class="dock">${APPS.filter(a => a.dock).map(a =>
      `<button class="app" data-app="${a.id}" aria-label="${esc(a.name)}"><span class="ico">${svg(a.id)}<span class="badge" data-badge="${a.id}" hidden></span></span></button>`
    ).join("")}</div>
  </div>
  <div class="layer appv" id="appv">
    ${statusBar()}
    <div class="ah"><button class="bk" id="bk">${svg("back")}<span id="bkTx">홈</span></button><div class="ttl" id="ttl"></div></div>
    <div class="ab" id="ab"></div>
  </div>
  <div class="layer pat gone" id="pat">
    ${statusBar()}
    <div class="pt-t">패턴을 그려 잠금 해제</div>
    <div class="pt-s" id="ptS"></div>
    <svg class="pad" id="pad" viewBox="0 0 270 270"><polyline id="ptLine" points=""/>${
      [0,1,2,3,4,5,6,7,8].map(i => `<g data-n="${i + 1}"><circle class="ring" cx="${45 + (i % 3) * 90}" cy="${45 + Math.floor(i / 3) * 90}" r="22"/><circle class="dt" cx="${45 + (i % 3) * 90}" cy="${45 + Math.floor(i / 3) * 90}" r="6"/></g>`).join("")
    }</svg>
    <div class="pt-b"><button id="ptBack" type="button">취소</button></div>
  </div>
  <div class="layer lock" id="lock">
    ${statusBar()}
    <div class="lk">${svg("lock")}</div>
    <div class="clock"><div class="d">${esc(PHONE.date)} ${esc(PHONE.dow)}</div><div class="t" data-clock>${hm()}</div></div>
    <div class="notifs" id="notifs"></div>
    <div class="swipe" id="swipe"><div class="hint">위로 밀어서 잠금 해제</div></div>
  </div>
  <div class="ban" id="ban"></div>
  <div class="dock-ind"></div><div class="dock-hit" id="dockHit"></div>`;

// ---- 진입 흐름: 책 → 단말기(뒷면) → 뒤집기 → 화면 켜짐(잠금) ----
const dev = $("#dev"), screen = $("#screen"), lock = $("#lock");
let stage = "book";   // book → rear → lock → home/app
let pending = null;   // 잠금 해제 후 바로 열 앱 (알림을 눌렀을 때)

function toPhone(e) {
  e && e.preventDefault();
  stage = "rear";
  dev.classList.add("show-rear");
  $("#rear").classList.remove("hide"); $("#front").classList.add("hide");
  screen.classList.remove("lit"); $("#led").classList.remove("on");
  resetLock(); closeApp(true); renderLockNotifs(); hideBan();
  document.body.classList.add("away");
  $("#desk").setAttribute("aria-hidden", "false");
  try { history.replaceState(null, "", "#phone"); } catch (e) {}
}
function toBook() {
  stage = "book";
  document.body.classList.remove("away", "ph-open");
  $("#desk").setAttribute("aria-hidden", "true");
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
}
document.addEventListener("click", e => { if (e.target.closest(".link")) toPhone(e); });
$("#toBook").onclick = toBook;

// 뒷면을 누르면 뒤집히고, 잠깐 뒤 화면이 켜짐
dev.addEventListener("click", () => {
  if (stage !== "rear") return;
  stage = "flip";
  dev.classList.remove("show-rear");
  document.body.classList.add("ph-open");
  // 반쯤 돌았을 때(옆면이 보일 때) 앞뒤를 바꿔 보여줌
  setTimeout(() => { $("#rear").classList.add("hide"); $("#front").classList.remove("hide"); }, 420);
  setTimeout(() => { $("#led").classList.add("on"); }, 900);
  setTimeout(() => { screen.classList.add("lit"); stage = "lock"; }, 1250);
  setTimeout(() => { $("#led").classList.remove("on"); }, 2400);
});

// ---- 잠금 해제: 위로 밀기 (손가락/마우스 모두) ----
let sy = null, dy = 0;
function resetLock() { lock.classList.remove("gone"); lock.style.transform = ""; lock.style.transition = ""; pending = null; $("#pat").classList.remove("gone"); $("#home").classList.add("locked"); $("#dockHit").hidden = true; clearPad(); fails = 0; $("#ptS").textContent = ""; }
// 잠금 화면을 밀어 올리면 → 패턴 화면
function unlock() {
  stage = "pattern";
  lock.style.transition = ""; lock.style.transform = "";
  lock.classList.add("gone");
  $("#pat").classList.remove("gone");
}
// 패턴이 맞으면 → 홈 화면
function openHome() {
  stage = "home";
  $("#home").classList.remove("locked"); $("#dockHit").hidden = false;
  $("#pat").classList.add("gone");
  startEvents();
  if (pending) { const p = pending; pending = null; setTimeout(() => p.thread ? openThread(p.thread) : openApp(p.app), 300); }
}

// ---- 패턴 잠금 ----
const pad = $("#pad");
let path = [], drawing = false, fails = 0, cur = null, padBusy = false;
const ptXY = n => [45 + ((n - 1) % 3) * 90, 45 + Math.floor((n - 1) / 3) * 90];
function padPoint(e) {
  const r = pad.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 270, (e.clientY - r.top) / r.height * 270];
}
function drawLine() {
  const pts = path.map(ptXY);
  if (cur && drawing) pts.push(cur);
  $("#ptLine").setAttribute("points", pts.map(p => p.join(",")).join(" "));
  pad.querySelectorAll("g").forEach(g => g.classList.toggle("on", path.includes(+g.dataset.n)));
}
function clearPad() { path = []; cur = null; drawing = false; pad.classList.remove("bad"); drawLine(); }
function hit([x, y]) {
  for (let n = 1; n <= 9; n++) {
    const [cx, cy] = ptXY(n);
    if (Math.hypot(x - cx, y - cy) < 32 && !path.includes(n)) {
      // 사이에 있는 점을 건너뛰면 그 점도 자동으로 연결 (실제 폰처럼)
      const last = path[path.length - 1];
      if (last) {
        const [lx, ly] = ptXY(last), mid = [(lx + cx) / 2, (ly + cy) / 2];
        for (let m = 1; m <= 9; m++) { const [mx, my] = ptXY(m); if (mx === mid[0] && my === mid[1] && !path.includes(m)) path.push(m); }
      }
      path.push(n);
    }
  }
}
pad.addEventListener("pointerdown", e => {
  if (stage !== "pattern" || padBusy) return;
  clearPad(); drawing = true; pad.setPointerCapture(e.pointerId);
  $("#ptS").textContent = ""; $("#ptS").classList.remove("bad");
  cur = padPoint(e); hit(cur); drawLine();
});
pad.addEventListener("pointermove", e => { if (!drawing) return; cur = padPoint(e); hit(cur); drawLine(); });
function padEnd() {
  if (!drawing) return;
  drawing = false; cur = null; drawLine();
  if (!path.length) return;
  if (path.join() === LOCK.pattern.join()) { SND.unlock(); $("#ptS").textContent = ""; $("#ptS").classList.remove("bad"); padBusy = true; setTimeout(() => { padBusy = false; openHome(); clearPad(); }, 250); return; }
  fails++; SND.wrong();
  pad.classList.add("bad"); padBusy = true;
  $("#ptS").classList.add("bad");
  $("#ptS").textContent = path.length < 4 ? "점을 4개 이상 연결하세요" : (fails >= LOCK.hintAfter ? LOCK.hint : "잘못된 패턴입니다");
  setTimeout(() => { padBusy = false; clearPad(); }, 900);
}
pad.addEventListener("pointerup", padEnd);
pad.addEventListener("pointercancel", padEnd);
$("#ptBack").onclick = () => { stage = "lock"; clearPad(); lock.classList.remove("gone"); };
lock.addEventListener("pointerdown", e => {
  if (stage !== "lock") return;
  sy = e.clientY; dy = 0; lock.style.transition = "none";
  lock.setPointerCapture(e.pointerId);
});
lock.addEventListener("pointermove", e => {
  if (sy === null) return;
  const sc = $("#fit").getBoundingClientRect().height / 790;
  dy = Math.min(0, (e.clientY - sy) / sc);
  lock.style.transform = `translateY(${dy}px)`;
});
function endDrag(e) {
  if (sy === null) return;
  sy = null;
  if (dy < -110) { unlock(); return; }
  lock.style.transition = ""; lock.style.transform = "";
  // 거의 안 움직였으면 = 그냥 누름 → 알림이면 그 앱 예약, 아니면 살짝 튕겨서 힌트
  if (dy > -8) {
    const n = e.target.closest && e.target.closest(".nt");
    if (n) { pending = { app: n.dataset.open, thread: n.dataset.thread || "" }; n.style.borderColor = "var(--ice-d)"; lock.classList.remove("nudge"); void lock.offsetWidth; lock.classList.add("nudge"); }
    else if (e.target.closest && e.target.closest("#swipe")) unlock();
    else { lock.classList.remove("nudge"); void lock.offsetWidth; lock.classList.add("nudge"); }
  }
}
lock.addEventListener("pointerup", endDrag);
lock.addEventListener("pointercancel", endDrag);

// ---- 앱 열기 / 뒤로 / 홈 ----
// 화면 기록(stack): 앱 안에서 목록 → 상세로 들어가면 쌓이고, 뒤로 가기로 하나씩 돌아와요
let stack = [];
function openApp(id) {
  stack = [{ app: id, view: "list" }];
  render();
  $("#appv").classList.add("on"); $("#home").classList.add("dim");
}
function closeApp(instant) {
  stack = [];
  $("#appv").classList.remove("on"); $("#home").classList.remove("dim");
}
function back() { if (stack.length > 1) { stack.pop(); render(); } else closeApp(); }
// 각 앱 화면은 { html, title, full(스크롤 없이 꽉 채움), after(그린 뒤 할 일) } 또는 html 글자를 돌려줘요
function render() {
  const top = stack[stack.length - 1]; if (!top) return;
  let v = (VIEWS[top.app] || emptyView)(top);
  if (typeof v === "string") v = { html: v };
  $("#ttl").textContent = v.title || appName(top.app);
  $("#bkTx").textContent = stack.length > 1 ? "뒤로" : "홈";
  $("#ab").classList.toggle("full", !!v.full);
  $("#appv").classList.toggle("bare", !!v.bare);   // bare: 위쪽 기본 제목줄 없이 앱이 직접 그림
  $("#ab").innerHTML = v.html;
  $("#ab").scrollTop = 0;
  v.after && v.after();
}
const curTop = () => $("#appv").classList.contains("on") ? stack[stack.length - 1] : null;
// 앱별 화면 (메시지 앱은 아래 '메시지 앱' 부분)
const VIEWS = {};
function emptyView(top) {
  return `<div class="empty"><span class="ico">${svg(top.app)}</span>${esc(appName(top.app))} 내용은 2단계에서 채워요.<br>뒤로 가기, 아래 막대(홈)로 돌아갈 수 있어요.</div>`;
}
$("#ui").addEventListener("click", e => {
  const a = e.target.closest("[data-app]");
  if (a && stage === "home") openApp(a.dataset.app);
});
$("#bk").onclick = back;
$("#dockHit").onclick = () => { if (stage === "home") { closeApp(); document.activeElement && document.activeElement.blur && document.activeElement.blur(); } };

// =====================================================================
// 메시지 앱 — 문자 추가·읽음·알림·목록 갱신이 모두 하나의 상태(MS)로 이어져 있어요
// =====================================================================
const LS_KEY = "wooju-msg-1";
// 주소 끝에 #reset을 붙여 열면 보낸 문자·읽음 기록을 처음으로 되돌려요 (테스트용)
if (location.hash === "#reset") { try { localStorage.removeItem(LS_KEY); localStorage.removeItem("wooju-call-1"); localStorage.removeItem("wooju-set-1"); localStorage.removeItem("wooju-cal-1"); localStorage.removeItem("wooju-pay-1"); localStorage.removeItem("wooju-gal-1"); localStorage.removeItem("wooju-memo-1"); localStorage.removeItem("wooju-web-1"); } catch (e) {} }
let MS = {};
try { MS = JSON.parse(localStorage.getItem(LS_KEY) || "{}") || {}; } catch (e) { MS = {}; }
MS.add = MS.add || {};      // 대화방별로 새로 생긴 문자
MS.read = MS.read || {};    // 대화방별로 어디까지 읽었는지 (문자 개수)
MS.fired = MS.fired || {};  // 이미 도착한 실시간 문자
MS.pend = MS.pend || {};    // 대화방별로 아직 고르지 않은 선택지
MS.free = MS.free || {};    // 직접 입력 답장 순서
MS.el = MS.el || 0;         // 잠금 해제 후 흐른 시간(초)
const saveMS = () => { try { localStorage.setItem(LS_KEY, JSON.stringify(MS)); } catch (e) {} };

const TH = id => THREADS.find(t => t.id === id);
const msgsOf = id => (TH(id).msgs || []).concat(MS.add[id] || []);
const unreadOf = id => msgsOf(id).slice(MS.read[id] || 0).filter(m => !m.me && (m.added || m.read === false)).length;
const unreadAll = () => THREADS.reduce((n, t) => n + unreadOf(t.id), 0);
const lastOf = id => { const m = msgsOf(id); return m[m.length - 1]; };
const key = m => m ? m.d + " " + m.t : "";
const typing = {};   // 지금 입력 중인 대화방

// 날짜 표시: 오늘 18:30 / 어제 22:14 / 12월 22일
const md = d => d.split(".").map(Number);
function dayDiff(d) { const [m1, d1] = md(MSG_TODAY.d), [m2, d2] = md(d); return Math.round((new Date(2001, m1 - 1, d1) - new Date(2001, m2 - 1, d2)) / 864e5); }
function when(m) { const g = dayDiff(m.d); return g === 0 ? "오늘 " + m.t : g === 1 ? "어제 " + m.t : md(m.d)[0] + "월 " + md(m.d)[1] + "일"; }
const WD = "일월화수목금토";
function dayTitle(d) { const g = dayDiff(d); return md(d)[0] + "월 " + md(d)[1] + "일 " + WD[((MSG_TODAY.weekday - g) % 7 + 7) % 7] + "요일"; }

function addMsg(id, text, me) {
  (MS.add[id] = MS.add[id] || []).push({ d: MSG_TODAY.d, t: hm(), text, me: !!me, added: true });
  const top = curTop();
  const viewing = top && top.view === "thread" && top.tid === id && stage === "home";
  if (viewing || me) MS.read[id] = msgsOf(id).length;
  saveMS();
  if (!me && !(SET && SET.dnd)) SND.msg();
  if (!me && !viewing) { showBan(id, text); blinkLed(); }
  refreshMsgUI(id);
}
// 상대가 입력하는 시간(…)을 두고 차례로 답장
function theyReply(id, texts, done) {
  if (!texts || !texts.length) { done && done(); return; }
  let i = 0;
  const next = () => {
    typing[id] = true; refreshMsgUI(id);
    setTimeout(() => {
      typing[id] = false; addMsg(id, texts[i]); i++;
      if (i < texts.length) setTimeout(next, 500); else done && done();
    }, 1100 + Math.min(2200, texts[i].length * 70));
  };
  setTimeout(next, 700);
}
// 선택지
function choicesOf(id) {
  const p = MS.pend[id]; if (!p) return null;
  const ev = EVENTS.find(e => e.id === p.ev); if (!ev) return null;
  let list = ev.choices || [];
  for (const i of p.path) list = (list[i] && list[i].then) || [];
  return list.length ? list : null;
}
function choose(id, idx) {
  const list = choicesOf(id); if (!list || !list[idx]) return;
  const p = MS.pend[id], ch = list[idx];
  delete MS.pend[id];
  addMsg(id, ch.send, true);
  theyReply(id, ch.reply, () => {
    if (ch.then && ch.then.length) { MS.pend[id] = { ev: p.ev, path: p.path.concat(idx) }; saveMS(); refreshMsgUI(id); }
  });
}
// 직접 입력
function sendFree(id, text) {
  text = text.trim(); if (!text) return;
  addMsg(id, text, true);
  const pool = FREE_REPLY[id] || [];
  if (pool.length) { const i = (MS.free[id] || 0) % pool.length; MS.free[id] = i + 1; saveMS(); theyReply(id, [pool[i]]); }
}
// 실시간 문자: 잠금이 풀려 있는 동안만 시간이 흘러요
let evTimer = null;
function startEvents() {
  if (evTimer) return;
  evTimer = setInterval(() => {
    if (stage !== "home" || CALL.on || (SET && SET.air)) return;
    MS.el++;
    const ce = CALL_EVENTS.find(e => !CS.fired[e.id] && MS.el >= e.after);
    if (ce) { CS.fired[ce.id] = true; saveCS(); incoming(ce); return; }
    // 안 받은 전화가 다시 걸려 오는 차례
    if (CS.re && MS.el >= CS.re.at) { const base = CALL_EVENTS.find(e => e.id === CS.re.id); CS.re = null; saveCS(); if (base) incoming({ ...base, retry: 0 }); return; }
    const ev = EVENTS.find(e => !MS.fired[e.id] && MS.el >= e.after);
    if (ev) {
      MS.fired[ev.id] = true;
      if (ev.choices) MS.pend[ev.thread] = { ev: ev.id, path: [] };
      saveMS();
      ev.msgs.forEach((t, i) => setTimeout(() => addMsg(ev.thread, t), i * 1400));
    } else if (MS.el % 5 === 0) saveMS();
  }, 1000);
}

// ---- 알림 배너 ----
let banT = null;
function showBan(id, text) {
  if (SET && SET.dnd) return;                       // 방해 금지 모드
  if (SET && !SET.preview) text = "새 메시지";       // 미리보기 끔
  const t = TH(id);
  const b = $("#ban");
  // 배너에는 메시지 내용만 (답장 선택지는 대화방 안에서만 보여요)
  b.innerHTML = `<div class="bn" data-thread="${id}"><div class="h"><span class="dot"></span>메시지<span class="w">지금</span></div>
    <div class="who">${esc(t.name)}</div><div class="tx">${esc(text)}</div></div>
`;
  b.classList.remove("on"); void b.offsetWidth; b.classList.add("on");
  clearTimeout(banT); banT = setTimeout(hideBan, 4500);
}
function hideBan() { clearTimeout(banT); $("#ban").classList.remove("on"); }
$("#ban").addEventListener("click", e => {
  const q = e.target.closest("[data-bq]");
  if (q) { hideBan(); choose(q.dataset.thread, +q.dataset.bq); return; }
  const n = e.target.closest(".bn");
  if (n) { hideBan(); openThread(n.dataset.thread); }
});
function blinkLed() { const l = $("#led"); l.classList.add("on"); setTimeout(() => l.classList.remove("on"), 1600); }

// ---- 화면 갱신 (목록, 대화방, 홈 숫자, 잠금 화면 알림) ----
function refreshMsgUI(id) {
  updBadges();
  const top = curTop();
  if (!top || top.app !== "msg") return;
  if (top.view === "list") { const y = $("#ab").scrollTop; render(); $("#ab").scrollTop = y; }
  else if (top.tid === id) drawChat(id);
}
function updBadges() {
  APPS.forEach(a => {
    const n = (a.id === "msg" ? unreadAll() : a.id === "call" && window.__callReady ? missNew() : 0) + NOTIFS.filter(x => x.app === a.id).length;
    const b = document.querySelector(`[data-badge="${a.id}"]`);
    if (b) { b.hidden = !n; b.textContent = n > 99 ? "99+" : n; }
  });
}
function renderLockNotifs() {
  const un = [];
  THREADS.forEach(t => msgsOf(t.id).slice(MS.read[t.id] || 0).forEach(m => { if (!m.me && (m.added || m.read === false)) un.push({ t, m }); }));
  un.sort((a, b) => key(b.m).localeCompare(key(a.m)));
  const items = un.slice(0, 3).map(({ t, m }) => ({ app: "msg", thread: t.id, title: "메시지", who: t.name, text: SET && !SET.preview ? "알림 내용 숨김" : m.text, when: dayDiff(m.d) === 0 ? m.t : when(m) }))
    .concat(NOTIFS.map(n => ({ ...n, thread: "" })));
  $("#notifs").innerHTML = items.map(n => `<button class="nt" data-open="${n.app}" data-thread="${n.thread}">
      <div class="h"><span class="dot"></span>${esc(n.title)}<span class="w">${esc(n.when)}</span></div>
      ${n.who ? `<div class="who">${esc(n.who)}</div>` : ""}<div class="tx">${esc(n.text)}</div></button>`).join("")
    + (un.length > 3 ? `<div class="more">외 ${un.length - 3}개의 알림</div>` : "");
}

// ---- 메시지 앱 화면 ----
const AUTO_IC = '<svg viewBox="0 0 24 24"><path d="M4 6h16v10H9l-5 4z"/><path d="M8 10h8M8 13h5"/></svg>';
function openThread(id) {
  if (stage !== "home") return;
  stack = [{ app: "msg", view: "list" }, { app: "msg", view: "thread", tid: id }];
  render();
  $("#appv").classList.add("on"); $("#home").classList.add("dim");
}
VIEWS.msg = top => {
  if (top.view === "thread") return threadView(top.tid);
  const rows = THREADS.slice().sort((a, b) => key(lastOf(b.id)).localeCompare(key(lastOf(a.id)))).map(t => {
    const m = lastOf(t.id), u = unreadOf(t.id), ty = typing[t.id];
    return `<button class="th${u ? " un" : ""}" data-thread="${t.id}">
      <span class="av${t.kind === "auto" ? " auto" : ""}">${t.kind === "auto" ? AUTO_IC : esc(t.name[0])}</span>
      <span class="tm"><span class="tn"><b>${esc(t.name)}</b><i>${m ? esc(when(m)).replace(/(\d+:\d+)/, '<span class="num">$1</span>') : ""}</i></span>
      <span class="tp"><span>${ty ? "입력 중…" : m ? (m.me ? "나: " : "") + esc(m.text.replace(/\n/g, " ")) : ""}</span>${u ? `<em>${u}</em>` : ""}</span></span></button>`;
  }).join("");
  return { html: `<div class="tl">${rows}</div>` };
};
function threadView(id) {
  const t = TH(id);
  MS.read[id] = msgsOf(id).length; saveMS(); updBadges();
  const canType = t.kind === "person";
  return {
    title: t.name, full: true,
    html: `<div class="chat"><div class="cl" id="cl"></div><div class="qr" id="qr"></div>
      ${canType ? `<div class="cin" id="cin"><div class="cinp" id="cinp"><span class="ph">답장을 골라 주세요</span></div><span class="csend" id="csend"><svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg></span></div>`
        : `<div class="cno">답장할 수 없는 번호입니다</div>`}</div>`,
    after: () => {
      drawChat(id);
    }
  };
}
function drawChat(id) {
  const cl = $("#cl"); if (!cl) return;
  MS.read[id] = msgsOf(id).length; saveMS(); updBadges();
  let last = "", h = "";
  msgsOf(id).forEach(m => {
    if (m.d !== last) { h += `<div class="dd"><span>${esc(dayTitle(m.d))}</span></div>`; last = m.d; }
    h += `<div class="mr${m.me ? " me" : ""}"><div class="bb">${esc(m.text).replace(/\n/g, "<br>")}</div><time>${esc(m.t)}</time></div>`;
  });
  if (typing[id]) h += `<div class="mr"><div class="bb ty"><i></i><i></i><i></i></div></div>`;
  cl.innerHTML = h;
  const ch = choicesOf(id);
  const ph = $("#cinp .ph"); if (ph) ph.textContent = ch && !typing[id] ? "답장을 골라 주세요" : "보낼 답장이 없어요";
  $("#qr").innerHTML = ch && !typing[id] && !typingMe ? ch.map((c, i) => `<button data-ch="${i}">${esc(c.send)}</button>`).join("") : "";
  $("#qr").onclick = e => { const b = e.target.closest("[data-ch]"); if (b) typeAndSend(id, +b.dataset.ch); };
  cl.scrollTop = cl.scrollHeight;
}
// 선택지를 누르면 입력창에 한 글자씩(자음·모음 조합까지) 쳐지는 효과 → 보내기
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
function typeSteps(text) {
  const out = []; let done = "";
  for (const ch of text) {
    const c = ch.charCodeAt(0) - 0xAC00;
    if (c >= 0 && c < 11172) {
      const L = Math.floor(c / 588), V = Math.floor((c % 588) / 28), T = c % 28;
      out.push(done + CHO[L]); out.push(done + String.fromCharCode(0xAC00 + L * 588 + V * 28));
      if (T) out.push(done + ch);
    } else out.push(done + ch);
    done += ch;
  }
  return out;
}
let typingMe = false;
function typeAndSend(id, idx) {
  const list = choicesOf(id); if (!list || !list[idx] || typingMe) return;
  typingMe = true; $("#qr").innerHTML = "";
  const box = $("#cinp"), steps = typeSteps(list[idx].send);
  box.classList.add("on"); let i = 0;
  const tick = () => {
    if (!$("#cinp")) { typingMe = false; choose(id, idx); return; }  // 대화방을 나가도 보내기는 마무리
    $("#cinp").innerHTML = `<span>${esc(steps[i])}</span><i class="caret"></i>`; SND.key();
    i++;
    if (i < steps.length) setTimeout(tick, 55 + Math.random() * 60);
    else setTimeout(() => {
      $("#csend") && $("#csend").classList.add("go"); SND.send();
      setTimeout(() => {
        typingMe = false;
        if ($("#cinp")) { $("#cinp").classList.remove("on"); $("#cinp").innerHTML = '<span class="ph">답장을 골라 주세요</span>'; }
        $("#csend") && $("#csend").classList.remove("go");
        choose(id, idx);
      }, 260);
    }, 350);
  };
  tick();
}
$("#ab").addEventListener("click", e => {
  const r = e.target.closest(".th[data-thread]");
  if (r) { stack.push({ app: "msg", view: "thread", tid: r.dataset.thread }); render(); }
});
updBadges(); renderLockNotifs();

// =====================================================================
// 통화 앱 — 기록·부재중 표시·통화 화면이 하나의 상태(CS)로 이어져 있어요
// =====================================================================
const CS_KEY = "wooju-call-1";
let CS = {};
try { CS = JSON.parse(localStorage.getItem(CS_KEY) || "{}") || {}; } catch (e) { CS = {}; }
CS.add = CS.add || [];     // 새로 생긴 통화 기록
CS.del = CS.del || {};     // 지운 기록
CS.fired = CS.fired || {}; // 이미 걸려 온 전화
const saveCS = () => { try { localStorage.setItem(CS_KEY, JSON.stringify(CS)); } catch (e) {} };

const PEOPLE = THREADS.filter(t => t.kind === "person");
const P = id => PEOPLE.find(p => p.id === id);
const digits = n => String(n || "").replace(/\D/g, "");
const byNum = n => PEOPLE.find(p => digits(p.tel) === digits(n) && digits(n));
const toSec = d => { const m = /^(\d+):(\d{2})$/.exec(String(d || "")); return m ? +m[1] * 60 + +m[2] : 0; };
const calls = () => CALLS.map((c, i) => ({ id: "b" + i, who: c.who || "", num: c.num || (P(c.who) || {}).tel || "", d: c.d, t: c.t, type: c.type, dur: toSec(c.dur) }))
  .concat(CS.add).filter(c => !CS.del[c.id]).sort((a, b) => key(b).localeCompare(key(a)));
// 처음 열었을 때 원래 있던 부재중은 이미 본 것으로
if (!CS.seen) { CS.seen = {}; calls().forEach(c => { if (c.type === "miss") CS.seen[c.id] = 1; }); saveCS(); }
const missNew = () => calls().filter(c => c.type === "miss" && !CS.seen[c.id]).length;
const cName = c => c.who ? P(c.who).name : (byNum(c.num) || {}).name || c.num || "알 수 없음";
const avTxt = name => /^\d|^\+/.test(name) ? "" : name.length <= 2 ? name : name[0];

// 날짜: 오늘 18:30 / 어제 / 12월 19일 / 12. 9.
function callWhen(c) {
  const g = dayDiff(c.d), [m, d] = md(c.d);
  return g === 0 ? `오늘 <span class="num">${esc(c.t)}</span>` : g === 1 ? "어제" : g < 7 ? `${m}월 ${d}일` : `<span class="num">${m}. ${d}.</span>`;
}
const durTxt = s => s ? (s >= 60 ? Math.floor(s / 60) + "분 " : "") + (s % 60) + "초" : "";
const TYPE_TX = { out: "발신 통화", in: "수신 통화", miss: "부재중 통화", rej: "거절한 통화" };

// 같은 사람·같은 종류·같은 날 연속 기록은 하나로 묶어서 (2)처럼 표시
function groups() {
  const out = [];
  calls().forEach(c => {
    const g = out[out.length - 1];
    const same = g && g.who === c.who && digits(g.num) === digits(c.num) && (g.type === "miss") === (c.type === "miss") && g.d === c.d;
    if (same) g.items.push(c); else out.push({ ...c, items: [c] });
  });
  return out;
}

// ---- 아이콘 ----
Object.assign(IC, {
  ph: '<path d="M6 3.5h3l1.5 4.5-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4.5 1.5v3A2 2 0 0 1 18.5 20 15.5 15.5 0 0 1 4 5.5a2 2 0 0 1 2-2z"/>',
  outA: '<path d="M8 16L16 8M10 8h6v6"/>',
  inA: '<path d="M16 8L8 16M14 16H8v-6"/>',
  missA: '<path d="M4 9l5 5 4-4 5 5M14 15h4v-4"/>',
  person: '<circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pad: '<circle cx="6" cy="5" r="1.4"/><circle cx="12" cy="5" r="1.4"/><circle cx="18" cy="5" r="1.4"/><circle cx="6" cy="11" r="1.4"/><circle cx="12" cy="11" r="1.4"/><circle cx="18" cy="11" r="1.4"/><circle cx="6" cy="17" r="1.4"/><circle cx="12" cy="17" r="1.4"/><circle cx="18" cy="17" r="1.4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  del: '<path d="M9 5h11v14H9l-6-7z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/>',
  spk: '<path d="M4 9.5h4l5-4v13l-5-4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5M4 4l16 16"/>',
  end: '<path d="M3 13.5c5-4.6 13-4.6 18 0l-2.4 2.6-3.4-1.4v-2.6a12 12 0 0 0-6.4 0v2.6l-3.4 1.4z"/>',
  chk: '<path d="M6 12.5l4 4 8-9"/>'
});

// ---- 통화 앱 화면 ----
// top.tab: recent / contacts / pad, top.view: main / detail(기록) / person(연락처)
const callUI = { tab: "recent", edit: false, sel: {}, q: "", num: "" };
VIEWS.call = top => {
  if (top.view === "detail") return callDetail(top);
  if (top.view === "person") return personView(top.who);
  const t = callUI.tab;
  const body = t === "recent" ? recentView() : t === "contacts" ? contactsView() : padView();
  const nm = missNew();
  const tabs = `<nav class="ctab">
    <button data-ctab="recent" class="${t === "recent" ? "on" : ""}">${svg("clock")}<span>통화</span>${nm ? `<em>${nm}</em>` : ""}</button>
    <button data-ctab="contacts" class="${t === "contacts" ? "on" : ""}">${svg("person")}<span>연락처</span></button>
    <button data-ctab="pad" class="${t === "pad" ? "on" : ""}">${svg("pad")}<span>키패드</span></button>
  </nav><button class="csearch" data-csearch>${svg("search")}</button>`;
  return { bare: true, full: true, html: `<div class="cap">${body}${callUI.edit ? "" : tabs}</div>`, after: callAfter };
};
function recentView() {
  if (!callUI.edit) { calls().forEach(c => { if (c.type === "miss") CS.seen[c.id] = 1; }); saveCS(); updBadges(); }
  const gs = groups(), ed = callUI.edit, nSel = Object.keys(callUI.sel).length;
  const rows = gs.map((g, i) => {
    const nm = cName(g), miss = g.type === "miss", sel = g.items.every(c => callUI.sel[c.id]);
    const arrow = miss ? "missA" : g.type === "out" ? "outA" : "inA";
    return `<div class="cr${miss ? " miss" : ""}${ed ? " ed" : ""}" data-grp="${i}">
      ${ed ? `<span class="ck${sel ? " on" : ""}">${sel ? svg("chk") : ""}</span>` : ""}
      <span class="cav">${avTxt(nm) ? esc(avTxt(nm)) : svg("person")}</span>
      <span class="cm"><b>${esc(nm)}</b><span class="cs">${svg(arrow)}휴대전화${g.items.length > 1 ? ` (${g.items.length})` : ""}</span></span>
      <span class="cw">${callWhen(g)}</span>
      ${ed ? "" : `<button class="cb" data-dial="${esc(g.who)}" data-num="${esc(g.num)}" aria-label="전화 걸기">${svg("ph")}</button>`}
    </div>`;
  }).join("");
  return `<header class="chd"><button class="pill" data-cedit>${ed ? "완료" : "편집"}</button><b>통화</b><span></span></header>
    <div class="csc"><h2 class="cbig">최근 통화</h2>${rows || `<p class="cnone">통화 기록이 없습니다</p>`}<div class="cpad"></div></div>
    ${ed ? `<div class="cedit"><button data-callall>${nSel && nSel === calls().length ? "전체 해제" : "전체 선택"}</button><button class="del" data-calldel ${nSel ? "" : "disabled"}>삭제${nSel ? ` (${nSel})` : ""}</button></div>` : ""}`;
}
function contactsView() {
  const q = callUI.q.trim();
  const list = PEOPLE.slice().sort((a, b) => a.name.localeCompare(b.name, "ko"))
    .filter(p => !q || p.name.includes(q) || digits(p.tel).includes(digits(q) || "@"));
  return `<header class="chd"><span></span><b>연락처</b><span></span></header>
    <div class="csc"><h2 class="cbig">연락처</h2>
    <label class="cq">${svg("search")}<input id="cq" type="search" placeholder="검색" value="${esc(callUI.q)}" autocomplete="off"></label>
    ${q ? "" : `<div class="me-card"><span class="cav big">${esc(avTxt(PHONE.owner))}</span><span><b>${esc(PHONE.owner)}</b><small>내 카드</small></span></div>`}
    <div id="clist">${list.map(p => `<button class="cc" data-person="${p.id}"><span class="cav sm">${esc(avTxt(p.name))}</span><b>${esc(p.name)}</b></button>`).join("") || `<p class="cnone">결과 없음</p>`}</div>
    <div class="cpad"></div></div>`;
}
function padView() {
  const n = callUI.num, hit = byNum(n);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
  return `<div class="kp">
    <div class="kd"><div class="kn num">${esc(fmtNum(n))}</div><div class="kh">${hit ? esc(hit.name) : ""}</div></div>
    <div class="kg">${keys.map(k => `<button data-key="${k}"><span class="num">${k}</span></button>`).join("")}
      <span></span><button class="kcall" data-padcall aria-label="전화 걸기">${svg("ph")}</button>
      <button class="kdel" data-paddel ${n ? "" : "hidden"} aria-label="지우기">${svg("del")}</button></div></div>`;
}
const fmtNum = n => { const d = digits(n); return /[*#]/.test(n) ? n : d.length === 11 ? d.replace(/(\d{3})(\d{4})(\d{4})/, "$1-$2-$3") : d.length > 7 ? d.replace(/(\d{3})(\d{3,4})(\d+)/, "$1-$2-$3") : d.length > 3 ? d.replace(/(\d{3})(\d+)/, "$1-$2") : d; };
function callDetail(top) {
  const g = groups()[top.grp]; if (!g) return recentView();
  const nm = cName(g), p = g.who ? P(g.who) : byNum(g.num);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-cback>‹ 통화</button><span></span><span></span></header>
    <div class="csc">${cardHead(nm, g.num, p)}
    <div class="cbox"><div class="cbh">${esc(dayTitle(g.d))}</div>${g.items.map(c => `<div class="cbr"><span class="num">${esc(c.t)}</span><span class="${c.type === "miss" ? "red" : ""}">${TYPE_TX[c.type]}</span><span>${c.type === "out" && !c.dur ? "연결 안 됨" : durTxt(c.dur)}</span></div>`).join("")}</div>
    <div class="cpad"></div></div></div>`, after: callAfter };
}
function personView(id) {
  const p = P(id); if (!p) return contactsView();
  const hist = calls().filter(c => c.who === id).slice(0, 6);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-cback>‹ 연락처</button><span></span><span></span></header>
    <div class="csc">${cardHead(p.name, p.tel, p)}
    <div class="cbox"><div class="cbh">휴대전화</div><div class="cbr"><span class="num tel">${esc(p.tel)}</span></div></div>
    ${hist.length ? `<div class="cbox"><div class="cbh">최근 통화</div>${hist.map(c => `<div class="cbr"><span>${callWhen(c)}</span><span class="${c.type === "miss" ? "red" : ""}">${TYPE_TX[c.type]}</span><span>${c.type === "out" && !c.dur ? "연결 안 됨" : durTxt(c.dur)}</span></div>`).join("")}</div>` : ""}
    <div class="cpad"></div></div></div>`, after: callAfter };
}
function cardHead(nm, num, p) {
  return `<div class="chead"><span class="cav xl">${avTxt(nm) ? esc(avTxt(nm)) : svg("person")}</span><h3>${esc(nm)}</h3>${p ? "" : `<p class="num">${esc(num)}</p>`}
    <div class="cacts">${p ? `<button data-gomsg="${p.id}">${svg("msg")}<span>메시지</span></button>` : ""}<button data-dial="${p ? p.id : ""}" data-num="${esc(num)}">${svg("ph")}<span>전화</span></button></div></div>`;
}
function callAfter() {
  const q = $("#cq");
  if (q) q.oninput = () => { callUI.q = q.value; const c = contactsView(); const tmp = document.createElement("div"); tmp.innerHTML = c; $("#clist").replaceWith(tmp.querySelector("#clist")); const mc = $(".me-card"); if (mc) mc.hidden = !!callUI.q.trim(); };
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "call") return;
  const b = s => e.target.closest(s);
  let x;
  if ((x = b("[data-dial]"))) { e.stopPropagation(); return startCall(x.dataset.dial, x.dataset.num); }
  if ((x = b("[data-gomsg]"))) return openThread(x.dataset.gomsg);
  if ((x = b("[data-ctab]"))) { callUI.tab = x.dataset.ctab; callUI.edit = false; return render(); }
  if (b("[data-csearch]")) { callUI.tab = "contacts"; render(); const q = $("#cq"); q && q.focus(); return; }
  if (b("[data-cedit]")) { callUI.edit = !callUI.edit; callUI.sel = {}; return render(); }
  if (b("[data-callall]")) { const all = calls(); const on = Object.keys(callUI.sel).length === all.length; callUI.sel = {}; if (!on) all.forEach(c => callUI.sel[c.id] = 1); return render(); }
  if (b("[data-calldel]")) { Object.keys(callUI.sel).forEach(id => CS.del[id] = 1); saveCS(); callUI.sel = {}; callUI.edit = false; updBadges(); return render(); }
  if (b("[data-cback]")) return back();
  if ((x = b("[data-grp]"))) {
    const g = groups()[+x.dataset.grp];
    if (callUI.edit) { const on = g.items.every(c => callUI.sel[c.id]); g.items.forEach(c => on ? delete callUI.sel[c.id] : callUI.sel[c.id] = 1); const y = $(".csc").scrollTop; render(); $(".csc").scrollTop = y; return; }
    stack.push({ app: "call", view: "detail", grp: +x.dataset.grp }); return render();
  }
  if ((x = b("[data-person]"))) { stack.push({ app: "call", view: "person", who: x.dataset.person }); return render(); }
  if ((x = b("[data-key]"))) { SND.dtmf(x.dataset.key); if (callUI.num.length < 15) callUI.num += x.dataset.key; return padRefresh(); }
  if (b("[data-paddel]")) { callUI.num = callUI.num.slice(0, -1); return padRefresh(); }
  if (b("[data-padcall]")) { if (!callUI.num) return; const h = byNum(callUI.num); startCall(h ? h.id : "", callUI.num); return; }
});
function padRefresh() { const n = callUI.num, h = byNum(n); $(".kn").textContent = fmtNum(n); $(".kh").textContent = h ? h.name : ""; $(".kdel").hidden = !n; }

// ---- 통화 화면 (발신·수신) ----
const CALL = { on: false };
$("#ui").insertAdjacentHTML("beforeend", `<div class="callv" id="callv"></div>`);
function callScreen() {
  const c = CALL, nm = c.who ? P(c.who).name : (byNum(c.num) || {}).name || fmtNum(c.num);
  const st = c.state === "ring-in" ? "휴대전화" : c.state === "dial" ? "발신 중…" : c.state === "talk" ? `<span class="num">${String(Math.floor(c.sec / 60)).padStart(2, "0")}:${String(c.sec % 60).padStart(2, "0")}</span>` : c.endTx || "통화 종료";
  $("#callv").innerHTML = `<div class="cvt"><span class="cav xl">${avTxt(nm) ? esc(avTxt(nm)) : svg("person")}</span><h3>${esc(nm)}</h3><p>${st}</p></div>
    <div class="cvl" id="cvl">${c.line ? `<p class="${c.line.me ? "me" : ""}">${c.line.me ? "나" : esc(nm)}<br><b>${esc(c.line.text)}</b></p>` : ""}</div>
    ${c.state === "ring-in"
      ? `<div class="cvb in"><button class="rej" data-cv="rej">${svg("end")}<span>거절</span></button><button class="acc" data-cv="acc">${svg("ph")}<span>응답</span></button></div>`
      : `<div class="cvg">${[["spk", "스피커"], ["mute", "소리 끔"], ["pad", "키패드"]].map(([k, l]) => `<button data-tog="${k}" class="${c.tog && c.tog[k] ? "on" : ""}">${svg(k)}<span>${l}</span></button>`).join("")}</div>
         <div class="cvb"><button class="rej" data-cv="end" ${c.state === "ended" ? "disabled" : ""}>${svg("end")}</button></div>`}`;
}
$("#callv").addEventListener("click", e => {
  const t = e.target.closest("[data-tog]");
  if (t) { CALL.tog = CALL.tog || {}; CALL.tog[t.dataset.tog] = !CALL.tog[t.dataset.tog]; t.classList.toggle("on"); return; }
  const b = e.target.closest("[data-cv]"); if (!b) return;
  if (b.dataset.cv === "acc") { clearTimeout(CALL.t1); SND.connect(); talk(CALL.lines); }
  else if (b.dataset.cv === "rej") { clearTimeout(CALL.t1); endCall("rej"); }
  else endCall();
});
function openCallv() { CALL.on = true; hideBan(); document.activeElement && document.activeElement.blur && document.activeElement.blur(); $("#callv").classList.add("on"); callScreen(); }
function startCall(who, num) {
  if (CALL.on || stage !== "home") return;
  if (SET && SET.air) { toast("에어플레인 모드에서는 전화를 걸 수 없어요"); return; }
  const p = who ? P(who) : byNum(num);
  Object.assign(CALL, { ev: null, who: p ? p.id : "", num: p ? p.tel : num, dir: "out", state: "dial", sec: 0, line: null, tog: {}, endTx: "", startT: hm(), timers: [] });
  openCallv(); SND.ringback();
  const cfg = (p && CALL_OUT[p.id]) || { answer: false };
  CALL.t1 = setTimeout(() => cfg.answer ? (SND.connect(), talk(cfg.lines)) : endCall("noans"), cfg.answer ? 2600 : 7000);
}
function incoming(ev) {
  if (CALL.on) return;
  const p = P(ev.who);
  // 방해 금지 모드: 울리지 않고 바로 부재중
  if (SET && SET.dnd) { CS.add.push({ id: "a" + Date.now(), who: p.id, num: p.tel, d: MSG_TODAY.d, t: hm(), type: "miss", dur: 0 }); if (ev.retry) CS.re = { id: ev.id, at: MS.el + ev.retry }; saveCS(); updBadges(); return; }
  Object.assign(CALL, { ev, who: p.id, num: p.tel, dir: "in", state: "ring-in", sec: 0, line: null, tog: {}, endTx: "", startT: hm(), lines: ev.lines, timers: [] });
  openCallv(); blinkLed(); SND.ring();
  CALL.t1 = setTimeout(() => endCall("miss"), 20000);
}
function talk(lines) {
  CALL.state = "talk"; CALL.answered = true; callScreen();
  CALL.tick = setInterval(() => { CALL.sec++; const p = $("#callv .cvt p"); if (p && CALL.state === "talk") p.innerHTML = `<span class="num">${String(Math.floor(CALL.sec / 60)).padStart(2, "0")}:${String(CALL.sec % 60).padStart(2, "0")}</span>`; }, 1000);
  (lines || []).forEach((l, i) => CALL.timers.push(setTimeout(() => { CALL.line = l; const box = $("#cvl"); if (box) { const nm = P(CALL.who) ? P(CALL.who).name : ""; box.innerHTML = `<p class="${l.me ? "me" : ""}">${l.me ? "나" : esc(nm)}<br><b>${esc(l.text)}</b></p>`; } }, 1000 + i * 2800)));
  if (lines && lines.length) CALL.timers.push(setTimeout(() => endCall("hang"), 1000 + lines.length * 2800 + 1200));
}
function endCall(why) {
  if (!CALL.on || CALL.state === "ended") return;
  clearTimeout(CALL.t1); clearInterval(CALL.tick); (CALL.timers || []).forEach(clearTimeout);
  if (CALL.answered || CALL.dir === "out") SND.hangup(); else SND.stop();
  const type = CALL.dir === "out" ? "out" : why === "miss" ? "miss" : why === "rej" ? "rej" : "in";
  CS.add.push({ id: "a" + Date.now(), who: CALL.who, num: CALL.num, d: MSG_TODAY.d, t: CALL.startT, type, dur: CALL.answered ? CALL.sec : 0 });
  if ((type === "miss" || type === "rej") && CALL.ev && CALL.ev.retry) CS.re = { id: CALL.ev.id, at: MS.el + CALL.ev.retry };
  saveCS(); updBadges();
  CALL.answered = false;
  CALL.endTx = why === "noans" ? "응답 없음" : why === "hang" ? "상대방이 통화를 종료했습니다" : why === "miss" ? "부재중 전화" : "통화 종료";
  CALL.state = "ended"; callScreen();
  setTimeout(() => {
    $("#callv").classList.remove("on"); CALL.on = false;
    const top = curTop(); if (top && top.app === "call") { const y = $(".csc") ? $(".csc").scrollTop : 0; render(); if ($(".csc")) $(".csc").scrollTop = y; }
  }, 1400);
}
updBadges();
window.__callReady = true; updBadges();

// =====================================================================
// 설정 앱 — 바꾼 설정이 실제로 단말기에 반영돼요 (상태: SET)
// =====================================================================
Object.assign(IC, {
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8"/>',
  plane: '<path d="M10.5 3.5c0-.8.7-1.5 1.5-1.5s1.5.7 1.5 1.5v5.5l7 4v2l-7-2.2v4.7l2 1.5v1.5l-3.5-1-3.5 1V19l2-1.5v-4.7l-7 2.2v-2l7-4z"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.2a9.5 9.5 0 0 1 13 0M8.6 15.3a5 5 0 0 1 6.8 0"/><circle cx="12" cy="18.6" r="1"/>',
  bt: '<path d="M7 7.5l10 9-5 4.5V3l5 4.5-10 9"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  img: '<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><circle cx="9" cy="10" r="1.6"/><path d="M3.5 17l5-4.5 4 3.5 3-2.5 5 4"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="M8.8 12l2.2 2.2 4.2-4.4"/>',
  sun: '<circle cx="12" cy="12" r="3.8"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M5.5 18.5l1.6-1.6M16.9 7.1l1.6-1.6"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  batt: '<rect x="3" y="7.5" width="16" height="9" rx="2"/><path d="M21 10.5v3"/><path d="M6 10.5h4v3H6z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
  chev: '<path d="M9.5 6l6 6-6 6"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4"/>'
});
// 홈 화면의 설정 아이콘 (아이콘 목록이 홈보다 늦게 준비돼서 여기서 채워요)
{ const g = document.querySelector('[data-app="set"] .ico svg'); if (g) g.innerHTML = IC.set; }
const SET_KEY = "wooju-set-1";
var SET = {};
try { SET = JSON.parse(localStorage.getItem(SET_KEY) || "{}") || {}; } catch (e) { SET = {}; }
SET = Object.assign({ air: false, wifi: false, bt: false, dnd: false, sound: true, preview: true, bright: 85, saver: false, wall: "star" }, SET);
const saveSET = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) {} };

// 설정을 화면에 반영
function applySET() {
  const u = $("#ui");
  u.classList.toggle("s-air", SET.air);
  u.classList.toggle("s-wifi", SET.wifi && !SET.air);
  u.classList.toggle("s-saver", SET.saver);
  ["star", "black", "dawn"].forEach(w => u.classList.toggle("wall-" + w, SET.wall === w));
  $("#dimv").style.opacity = ((100 - SET.bright) / 100 * .75).toFixed(2);
  renderLockNotifs();
}
$("#screen").insertAdjacentHTML("beforeend", `<div class="dimv" id="dimv"></div>`);
$("#ui").insertAdjacentHTML("beforeend", `<div class="toast" id="toast"></div><div class="dlg" id="dlg"></div>`);
let toastT;
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("on"), 2200); }

const WALLS = [{ id: "star", name: "별" }, { id: "black", name: "검정" }, { id: "dawn", name: "새벽" }];
const BT_DEV = [{ n: "무선 이어폰", s: "연결 안 됨" }];
const tog = (k, on) => `<button class="tg${on ? " on" : ""}" data-tog-set="${k}" role="switch" aria-checked="${on}"><i></i></button>`;
const row = (ic, label, right, attr = "") => `<div class="sr"${attr}><span class="si">${svg(ic)}</span><span class="sl">${label}</span>${right}</div>`;
const go = (val) => `<span class="sv">${val || ""}</span><span class="sc">${svg("chev")}</span>`;
const head = (title, backTx) => `<header class="chd"><button class="pill" data-sback>‹${backTx ? " " + backTx : ""}</button><span></span><span></span></header><h2 class="cbig">${title}</h2>`;

VIEWS.set = top => {
  const v = top.view, wrap = h => ({ bare: true, full: true, html: `<div class="cap"><div class="csc sset">${h}<div class="cpad sm"></div></div></div>` });
  if (v === "profile") return wrap(head("프로필", "설정") + `
    <div class="chead"><span class="cav xl">${esc(avTxt(PHONE.owner))}</span><h3>${esc(PHONE.owner)}</h3></div>
    <div class="sg">${row("info", "기기 이름", `<span class="sv">${esc(PHONE.owner)}의 단말기</span>`)}${row("ph", "모델", `<span class="sv num">DW-21 · K-40</span>`)}${row("set", "소프트웨어", `<span class="sv num">K-OS 14.2</span>`)}</div>
    <div class="sg"><div class="sr col"><span class="sl">저장 공간</span><div class="bar"><i style="width:19%"></i></div><small class="sv">64GB 중 12.4GB 사용</small></div></div>`);
  if (v === "bt") return wrap(head("Bluetooth", "설정") + `
    <div class="sg">${row("bt", "Bluetooth", tog("bt", SET.bt))}</div>
    ${SET.bt ? `<p class="sh">내 기기</p><div class="sg">${BT_DEV.map(d => `<div class="sr"><span class="sl">${esc(d.n)}</span><span class="sv">${esc(d.s)}</span></div>`).join("")}</div>` : `<p class="sh">Bluetooth가 꺼져 있습니다.</p>`}`);
  if (v === "notif") return wrap(head("알림", "설정") + `
    <div class="sg">${row("moon", "방해 금지 모드", tog("dnd", SET.dnd))}${row("bell", "미리보기 표시", tog("preview", SET.preview))}</div>
    <p class="sh">방해 금지 모드에서는 알림 배너가 뜨지 않고, 걸려 온 전화는 부재중으로 남아요. 미리보기를 끄면 잠금 화면과 배너에 내용이 보이지 않아요.</p>`);
  if (v === "wall") return wrap(head("배경화면", "설정") + `
    <p class="sh">잠금 화면</p><div class="wl">${WALLS.map(w => `<button class="wp w-${w.id}${SET.wall === w.id ? " on" : ""}" data-wall="${w.id}"><span class="wpi"><b class="num">${hm()}</b></span><span>${w.name}</span></button>`).join("")}</div>`);
  if (v === "privacy") return wrap(head("개인정보 보호 및 보안", "설정") + `
    <div class="sg">${row("lock", "화면 잠금", `<span class="sv">패턴</span>`)}${row("shield", "위치 서비스", `<span class="sv">끔</span>`)}</div>
    <div class="sg">${row("reset", "<span class=\"red\">단말기 기록 초기화</span>", go(), ' data-sgo="reset"')}</div>
    <p class="sh">보낸 문자, 통화 기록, 읽음 표시를 처음 상태로 되돌려요.</p>`);
  if (v === "display") return wrap(head("디스플레이", "설정") + `
    <p class="sh">밝기</p><div class="sg"><div class="sr"><span class="si">${svg("sun")}</span><input class="rng" id="bright" type="range" min="25" max="100" value="${SET.bright}"></div></div>`);
  if (v === "battery") return wrap(head("배터리", "설정") + `
    <div class="sg"><div class="sr col"><span class="sl">배터리 잔량</span><div class="bar${SET.saver ? " sv-on" : ""}"><i style="width:${PHONE.battery}%"></i></div><small class="sv num">${PHONE.battery}%</small></div>
    ${row("batt", "절전 모드", tog("saver", SET.saver))}</div>
    <p class="sh">절전 모드를 켜면 화면이 조금 어두워져요.</p>`);
  // 첫 화면
  return wrap(`<header class="chd"><button class="pill" data-shome>‹</button><span></span><span></span></header><h2 class="cbig">설정</h2>
    <div class="sg"><div class="sr prof" data-sgo="profile"><span class="cav big">${esc(avTxt(PHONE.owner))}</span><span class="sl"><b>${esc(PHONE.owner)}</b><small>프로필 및 설정</small></span><span class="sc">${svg("chev")}</span></div></div>
    <div class="sg">${row("plane", "에어플레인 모드", tog("air", SET.air))}${row("wifi", "Wi-Fi", tog("wifi", SET.wifi))}${row("bt", "Bluetooth", go(SET.bt ? "켬" : "끔"), ' data-sgo="bt"')}</div>
    <div class="sg">${row("spk", "소리", tog("sound", SET.sound))}${row("bell", "알림", go(SET.dnd ? "방해 금지" : ""), ' data-sgo="notif"')}${row("sun", "디스플레이", go(), ' data-sgo="display"')}${row("img", "배경화면", go("변경하기"), ' data-sgo="wall"')}${row("shield", "개인정보 보호 및 보안", go(), ' data-sgo="privacy"')}</div>
    <div class="sg"><div class="sr" data-sgo="battery"><span class="sl">배터리</span><span class="sv num">${PHONE.battery}%</span><span class="bat sbat"><b style="--p:${PHONE.battery / 100}"></b></span></div>
      <div class="sr"><span class="sl">날짜</span><span class="sv">${esc(PHONE.date)} ${esc(PHONE.dow)}</span></div>
      <div class="sr"><span class="sl">시간</span><span class="sv num" data-clock>${hm()}</span></div></div>`);
};
function setRefresh() { const y = $(".csc") ? $(".csc").scrollTop : 0; render(); if ($(".csc")) $(".csc").scrollTop = y; }
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "set") return;
  const b = s => e.target.closest(s); let x;
  if ((x = b("[data-tog-set]"))) {
    const k = x.dataset.togSet; SET[k] = !SET[k];
    if (k === "air" && SET.air) { SET.wifi = false; SET.bt = false; }
    if (k === "wifi" && SET.wifi && SET.air) SET.air = false;
    if (k === "saver") SET.bright = SET.saver ? Math.min(SET.bright, 60) : Math.max(SET.bright, 85);
    saveSET(); applySET(); setRefresh();
    if (k === "air") toast(SET.air ? "에어플레인 모드 켬 · 문자와 전화가 오지 않아요" : "에어플레인 모드 끔");
    return;
  }
  if ((x = b("[data-sgo]"))) {
    if (x.dataset.sgo === "reset") return askReset();
    stack.push({ app: "set", view: x.dataset.sgo }); return render();
  }
  if ((x = b("[data-wall]"))) { SET.wall = x.dataset.wall; saveSET(); applySET(); setRefresh(); toast("잠금 화면 배경을 바꿨어요"); return; }
  if (b("[data-sback]")) return back();
  if (b("[data-shome]")) return closeApp();
});
$("#ab").addEventListener("input", e => {
  if (e.target.id === "bright") { SET.bright = +e.target.value; applySET(); saveSET(); }
});
// 초기화 확인 창 (페이지 안에서 직접 그림)
function askReset() {
  $("#dlg").innerHTML = `<div class="dbox"><b>단말기 기록 초기화</b><p>보낸 문자와 통화 기록이 모두 지워지고 처음 상태로 돌아가요.</p>
    <div class="dbt"><button data-dlg="no">취소</button><button class="red" data-dlg="yes">초기화</button></div></div>`;
  $("#dlg").classList.add("on");
}
$("#dlg").addEventListener("click", e => {
  const b = e.target.closest("[data-dlg]");
  if (!b && e.target.id !== "dlg") return;
  $("#dlg").classList.remove("on");
  if (b && b.dataset.dlg === "yes") {
    try { localStorage.removeItem(LS_KEY); localStorage.removeItem(CS_KEY); } catch (e) {}
    MS = { add: {}, read: {}, fired: {}, pend: {}, free: {}, el: 0 };
    CS = { add: [], del: {}, fired: {}, seen: {} }; calls().forEach(c => { if (c.type === "miss") CS.seen[c.id] = 1; });
    saveMS(); saveCS(); updBadges(); renderLockNotifs();
    toast("초기화했어요");
  }
});
applySET();

// =====================================================================
// 캘린더 앱 — 일정 추가·수정·삭제 (상태: KS, 브라우저에 저장)
// =====================================================================
Object.assign(IC, { plus: '<path d="M12 5v14M5 12h14"/>', pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>' });
const KS_KEY = "wooju-cal-1";
var KS = null;
try { KS = JSON.parse(localStorage.getItem(KS_KEY) || "null"); } catch (e) { KS = null; }
if (!KS || !Array.isArray(KS.ev)) KS = { ev: CAL_EVENTS.map((e, i) => ({ id: "k" + i, ...e })) };
const saveKS = () => { try { localStorage.setItem(KS_KEY, JSON.stringify(KS)); } catch (e) {} };
// 단말기 연도(data.js PHONE.year, 2060년)
const CAL_Y = PHONE.year;
const pad2 = n => String(n).padStart(2, "0");
const calUI = { y: CAL_Y, m: md(MSG_TODAY.d)[0], sel: MSG_TODAY.d };
const evOn = d => KS.ev.filter(e => e.d === d).sort((a, b) => (a.start || "").localeCompare(b.start || ""));
const timeTx = e => e.start ? `<span class="num">${esc(e.start)}${e.end ? " – " + esc(e.end) : ""}</span>` : "하루 종일";

VIEWS.cal = top => {
  if (top.view === "edit") return calEdit(top);
  const { y, m } = calUI, first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
  const today = MSG_TODAY.d;
  let cells = "";
  for (let i = 0; i < first; i++) cells += "<span></span>";
  for (let d = 1; d <= days; d++) {
    const k = pad2(m) + "." + pad2(d);
    cells += `<button class="kday${k === today ? " today" : ""}${k === calUI.sel ? " sel" : ""}" data-day="${k}"><span class="num">${d}</span>${evOn(k).length ? "<i></i>" : ""}</button>`;
  }
  const list = evOn(calUI.sel), [sm, sd] = md(calUI.sel);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-kh>‹</button><span></span><button class="pill ic" data-knew aria-label="새 일정">${svg("plus")}</button></header>
    <div class="csc"><h2 class="cbig">캘린더</h2>
    <div class="kcard"><div class="kmh"><button data-km="-1" aria-label="이전 달">${svg("back")}</button><b>${y !== CAL_Y ? y + "년 " : ""}${m}월</b><button data-km="1" aria-label="다음 달" class="nx">${svg("back")}</button></div>
      <div class="kw">${"일월화수목금토".split("").map(w => `<span>${w}</span>`).join("")}</div>
      <div class="kgrid">${cells}</div></div>
    <p class="khd">${sm}월 ${sd}일 ${esc(dayTitle(calUI.sel).split(" ").pop())}</p>
    <div class="klist">${list.length ? list.map(e => `<button class="ke" data-kev="${e.id}"><i></i><span><b>${esc(e.title)}</b>
      <small>${sm}월 ${sd}일 <em>|</em> ${timeTx(e)}</small>${e.place ? `<small class="pl">${esc(e.place)}</small>` : ""}</span></button>`).join("")
      : `<p class="cnone">일정 없음</p>`}</div>
    <div class="cpad sm"></div></div></div>` };
};
function calEdit(top) {
  const e = top.id ? KS.ev.find(x => x.id === top.id) : { d: calUI.sel, start: "09:00", end: "10:00", title: "", place: "", memo: "" };
  if (!e) return VIEWS.cal({});
  const [m, d] = md(e.d);
  const opt = (n, v) => Array.from({ length: n }, (_, i) => `<option value="${i + 1}"${i + 1 === v ? " selected" : ""}>${i + 1}</option>`).join("");
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-kcancel>취소</button><b>${top.id ? "일정 편집" : "새 일정"}</b><button class="pill hi" data-ksave>저장</button></header>
    <div class="csc"><form class="kf" id="kf" onsubmit="return false">
      <div class="sg"><div class="sr"><input id="kt" placeholder="제목" value="${esc(e.title)}" autocomplete="off"></div>
        <div class="sr"><span class="si">${svg("pin")}</span><input id="kp" placeholder="장소" value="${esc(e.place)}" autocomplete="off"></div></div>
      <div class="sg"><div class="sr"><span class="sl">날짜</span><select id="kmo">${opt(12, m)}</select><span class="sv">월</span><select id="kda">${opt(31, d)}</select><span class="sv">일</span></div>
        <div class="sr"><span class="sl">하루 종일</span>${tog("kall", !e.start)}</div>
        <div class="sr kt"${!e.start ? " hidden" : ""}><span class="sl">시작</span><input id="ks" type="time" value="${esc(e.start || "09:00")}"></div>
        <div class="sr kt"${!e.start ? " hidden" : ""}><span class="sl">종료</span><input id="ke" type="time" value="${esc(e.end || "10:00")}"></div></div>
      <div class="sg"><div class="sr"><textarea id="km" rows="3" placeholder="메모">${esc(e.memo || "")}</textarea></div></div>
      ${top.id ? `<div class="sg"><button class="sr kdel" type="button" data-kdel>일정 삭제</button></div>` : ""}
      <p class="kerr" id="kerr"></p>
    </form><div class="cpad sm"></div></div></div>` };
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "cal") return;
  const b = s => e.target.closest(s); let x;
  if (b("[data-kh]")) return closeApp();
  if ((x = b("[data-km]"))) { calUI.m += +x.dataset.km; if (calUI.m < 1) { calUI.m = 12; calUI.y--; } if (calUI.m > 12) { calUI.m = 1; calUI.y++; } return render(); }
  if ((x = b("[data-day]"))) { calUI.sel = x.dataset.day; const y = $(".csc").scrollTop; render(); $(".csc").scrollTop = y; return; }
  if (b("[data-knew]")) { stack.push({ app: "cal", view: "edit" }); render(); setTimeout(() => $("#kt") && $("#kt").focus(), 50); return; }
  if ((x = b("[data-kev]"))) { stack.push({ app: "cal", view: "edit", id: x.dataset.kev }); return render(); }
  if (b("[data-kcancel]")) return back();
  if ((x = b('[data-tog-set="kall"]'))) { x.classList.toggle("on"); document.querySelectorAll(".kf .kt").forEach(r => r.hidden = x.classList.contains("on")); return; }
  if (b("[data-kdel]")) {
    $("#dlg").innerHTML = `<div class="dbox"><b>이 일정을 삭제할까요?</b><p>${esc($("#kt").value || "제목 없음")}</p><div class="dbt"><button data-kdlg="no">취소</button><button class="red" data-kdlg="yes">삭제</button></div></div>`;
    $("#dlg").classList.add("on"); return;
  }
  if (b("[data-ksave]")) {
    const title = $("#kt").value.trim();
    if (!title) { $("#kerr").textContent = "제목을 입력해 주세요"; $("#kt").focus(); return; }
    const mo = +$("#kmo").value, da = +$("#kda").value;
    if (da > new Date(CAL_Y, mo, 0).getDate()) { $("#kerr").textContent = `${mo}월에는 ${da}일이 없어요`; return; }
    const all = $('[data-tog-set="kall"]').classList.contains("on");
    let st = all ? "" : $("#ks").value, en = all ? "" : $("#ke").value;
    if (!all && en && st && en < st) { $("#kerr").textContent = "종료 시간이 시작보다 빨라요"; return; }
    const rec = { d: pad2(mo) + "." + pad2(da), start: st, end: en, title, place: $("#kp").value.trim(), memo: $("#km").value };
    if (top.id) Object.assign(KS.ev.find(x => x.id === top.id), rec); else KS.ev.push({ id: "n" + Date.now(), ...rec });
    saveKS(); calUI.sel = rec.d; calUI.m = mo; back(); toast(top.id ? "일정을 수정했어요" : "일정을 추가했어요");
  }
});
$("#dlg").addEventListener("click", e => {
  const b = e.target.closest("[data-kdlg]"); if (!b) return;
  $("#dlg").classList.remove("on");
  if (b.dataset.kdlg === "yes") { const top = curTop(); KS.ev = KS.ev.filter(x => x.id !== top.id); saveKS(); back(); toast("일정을 삭제했어요"); }
});

// =====================================================================
// 결제 앱 — 카드, 내역, 분류, 상세, 메모 수정 (메모는 브라우저에 저장)
// =====================================================================
Object.assign(IC, { pen: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/>', wal: '<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M3.5 9.5h17"/><circle cx="16" cy="14" r="1.2"/>' });
const PY_KEY = "wooju-pay-1";
var PY = {};
try { PY = JSON.parse(localStorage.getItem(PY_KEY) || "{}") || {}; } catch (e) { PY = {}; }
PY.memo = PY.memo || {};
const savePY = () => { try { localStorage.setItem(PY_KEY, JSON.stringify(PY)); } catch (e) {} };
const won = n => n.toLocaleString("ko-KR") + "원";
// 결제 뒤 잔액: 현재 잔액에서 거꾸로 더해 가며 계산
const pays = (() => { let bal = PAY_CARD.balance; return PAYMENTS.map((p, i) => { const r = { id: "p" + i, ...p, after: bal }; bal += p.amt; return r; }); })();
const memoOf = p => PY.memo[p.id] ?? p.memo;
const payUI = { cat: "전체" };
VIEWS.pay = top => {
  if (top.view === "detail") return payDetail(top.id);
  const cats = ["전체", ...new Set(PAYMENTS.map(p => p.cat))];
  const list = pays.filter(p => payUI.cat === "전체" || p.cat === payUI.cat);
  const [m] = md(MSG_TODAY.d), total = pays.filter(p => md(p.d)[0] === m).reduce((a, p) => a + p.amt, 0);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-ph>‹</button><span></span><span></span></header>
    <div class="csc"><h2 class="cbig pyt">결제</h2><p class="pys">${m}월</p>
    <div class="pcard"><span class="pci">${svg("wal")}</span><span class="pcb"><small>잔액</small><b class="num">${won(PAY_CARD.balance)}</b></span>
      <span class="pcn"><b>${esc(PHONE.owner)}</b><span class="num">${esc(PAY_CARD.name)} •••• ${esc(PAY_CARD.last4)}</span></span></div>
    <div class="psum"><span>${m}월 사용</span><b class="num">${won(total)}</b></div>
    <div class="pchips">${cats.map(c => `<button data-pcat="${esc(c)}" class="${payUI.cat === c ? "on" : ""}">${esc(c)}</button>`).join("")}</div>
    <div class="plist">${list.map(p => { const [pm, pd] = md(p.d), mm = memoOf(p); return `<button class="pi" data-pay="${p.id}">
      <span class="pl"><b>${esc(p.who)}</b><small>${esc(p.cat)} <em>|</em> ${pm}월 ${pd}일</small>${mm ? `<small class="pm">${svg("pen")}${esc(mm)}</small>` : ""}</span>
      <span class="pa num">-${won(p.amt)}</span></button>`; }).join("") || `<p class="cnone">내역 없음</p>`}</div>
    <div class="cpad sm"></div></div></div>` };
};
function payDetail(id) {
  const p = pays.find(x => x.id === id); if (!p) return VIEWS.pay({});
  const [pm, pd] = md(p.d);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-pback>‹ 결제</button><span></span><button class="pill hi" data-psave>저장</button></header>
    <div class="csc"><div class="pdh"><small>${esc(p.who)}</small><b class="num">-${won(p.amt)}</b></div>
    <div class="sg">
      <div class="sr"><span class="sl">일시</span><span class="sv">${pm}월 ${pd}일 <span class="num">${esc(p.t)}</span></span></div>
      <div class="sr"><span class="sl">분류</span><span class="sv">${esc(p.cat)}</span></div>
      <div class="sr"><span class="sl">결제 수단</span><span class="sv">${esc(PAY_CARD.name)} <span class="num">•••• ${esc(PAY_CARD.last4)}</span></span></div>
      <div class="sr"><span class="sl">결제 후 잔액</span><span class="sv num">${won(p.after)}</span></div></div>
    <p class="sh">메모</p>
    <div class="sg kf"><div class="sr"><span class="si">${svg("pen")}</span><textarea id="pmemo" rows="2" placeholder="메모 추가">${esc(memoOf(p))}</textarea></div></div>
    <div class="cpad sm"></div></div></div>` };
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "pay") return;
  const b = s => e.target.closest(s); let x;
  if (b("[data-ph]")) return closeApp();
  if ((x = b("[data-pcat]"))) { payUI.cat = x.dataset.pcat; return render(); }
  if ((x = b("[data-pay]"))) { stack.push({ app: "pay", view: "detail", id: x.dataset.pay }); return render(); }
  if (b("[data-pback]")) return back();
  if (b("[data-psave]")) { PY.memo[top.id] = $("#pmemo").value.trim(); savePY(); back(); toast("메모를 저장했어요"); }
});

// =====================================================================
// 갤러리 앱 — 날짜별 사진 격자, 누르면 크게 보기(좌우 넘기기), 즐겨찾기·정보
Object.assign(IC, {
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.4"/>',
});
const GL_KEY = "wooju-gal-1";
var GL = {};
try { GL = JSON.parse(localStorage.getItem(GL_KEY) || "{}") || {}; } catch (e) { GL = {}; }
GL.fav = GL.fav || {};
const saveGL = () => { try { localStorage.setItem(GL_KEY, JSON.stringify(GL)); } catch (e) {} };
const gals = GALLERY.map((g, i) => ({ id: "g" + i, ...g })).sort((a, b) => a.d.localeCompare(b.d));
const galUI = { tab: "all", info: false };
const galDay = d => { const [m, dd] = md(d); return `${m}월 ${dd}일 ${WD[new Date(PHONE.year, m - 1, dd).getDay()]}요일`; };
VIEWS.gal = top => {
  if (top.view === "photo") return galPhoto(top);
  const list = gals.filter(g => galUI.tab === "all" || GL.fav[g.id]);
  const days = [...new Set(list.map(g => g.d))];
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-gh>‹</button><span></span><span></span></header>
    <div class="csc"><h2 class="cbig">갤러리</h2><p class="pys"><span class="num">${PHONE.year}</span>년 · 사진 <span class="num">${list.length}</span>장</p>
    <div class="pchips"><button data-gtab="all" class="${galUI.tab === "all" ? "on" : ""}">모든 사진</button><button data-gtab="fav" class="${galUI.tab === "fav" ? "on" : ""}">즐겨찾기</button></div>
    ${days.map(d => `<p class="khd">${galDay(d)}</p><div class="ggrid">${list.filter(g => g.d === d).map(g =>
      `<button class="gth" data-gp="${g.id}"><img src="${esc(g.src)}" alt="" loading="lazy">${GL.fav[g.id] ? `<i>${svg("heart")}</i>` : ""}</button>`).join("")}</div>`).join("")
      || `<p class="cnone">즐겨찾기한 사진이 없어요</p>`}
    <div class="cpad sm"></div></div></div>` };
};
function galPhoto(top) {
  const list = gals.filter(g => top.tab === "all" || GL.fav[g.id] || g.id === top.id);
  const i = list.findIndex(g => g.id === top.id), g = list[i]; if (!g) return VIEWS.gal({});
  const [m, d] = md(g.d);
  return { bare: true, full: true, html: `<div class="gv">
    <header class="chd"><button class="pill" data-gback>‹</button><b class="gdt"><span>${m}월 ${d}일</span><small class="num">${PHONE.year}</small></b><span class="num gct">${i + 1} / ${list.length}</span></header>
    <div class="gimg" id="gimg"><img src="${esc(g.src)}" alt=""></div>
    ${galUI.info ? `<div class="sg ginfo"><div class="sr"><span class="sl">날짜</span><span class="sv"><span class="num">${PHONE.year}</span>년 ${galDay(g.d)}</span></div>
      <div class="sr"><span class="sl">기기</span><span class="sv">${esc(PHONE.owner)}의 단말기</span></div></div>` : ""}
    <footer class="gbar"><button data-gmove="-1" ${i ? "" : "disabled"} aria-label="이전">${svg("back")}</button>
      <button data-gfav class="${GL.fav[g.id] ? "on" : ""}" aria-label="즐겨찾기">${svg("heart")}</button>
      <button data-ginfo class="${galUI.info ? "on" : ""}" aria-label="정보">${svg("info")}</button>
      <button data-gmove="1" class="nx" ${i < list.length - 1 ? "" : "disabled"} aria-label="다음">${svg("back")}</button></footer></div>`,
    after() {
      const el = $("#gimg"); let sx = null;
      el.addEventListener("pointerdown", e => { sx = e.clientX; });
      el.addEventListener("pointerup", e => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) galMove(dx < 0 ? 1 : -1); });
    } };
}
function galMove(step) {
  const top = curTop(); if (!top || top.view !== "photo") return;
  const list = gals.filter(g => top.tab === "all" || GL.fav[g.id] || g.id === top.id);
  const n = list[list.findIndex(g => g.id === top.id) + step]; if (n) { top.id = n.id; render(); }
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "gal") return;
  const b = s => e.target.closest(s); let x;
  if (b("[data-gh]")) return closeApp();
  if ((x = b("[data-gtab]"))) { galUI.tab = x.dataset.gtab; return render(); }
  if ((x = b("[data-gp]"))) { stack.push({ app: "gal", view: "photo", id: x.dataset.gp, tab: galUI.tab }); return render(); }
  if (b("[data-gback]")) { galUI.info = false; return back(); }
  if ((x = b("[data-gmove]"))) return galMove(+x.dataset.gmove);
  if (b("[data-gfav]")) { GL.fav[top.id] = !GL.fav[top.id]; if (!GL.fav[top.id]) delete GL.fav[top.id]; saveGL(); render(); return toast(GL.fav[top.id] ? "즐겨찾기에 추가했어요" : "즐겨찾기에서 뺐어요"); }
  if (b("[data-ginfo]")) { galUI.info = !galUI.info; return render(); }
});

// =====================================================================
// 메모 앱 — 목록(최신순)·검색, 열어서 고치기, 새 메모, 삭제 (브라우저에 저장)
// =====================================================================
Object.assign(IC, {
  trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
  srch: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
});
const MM_KEY = "wooju-memo-1";
var MM = null;
try { MM = JSON.parse(localStorage.getItem(MM_KEY) || "null"); } catch (e) { MM = null; }
if (!MM || !Array.isArray(MM.list)) MM = { list: MEMOS.map((m, i) => ({ id: "m" + i, ...m })) };
const saveMM = () => { try { localStorage.setItem(MM_KEY, JSON.stringify(MM)); } catch (e) {} };
const mmSorted = () => MM.list.slice().sort((a, b) => b.d.localeCompare(a.d) || (b.t || 0) - (a.t || 0));
const mmTitle = m => (m.title || "").trim() || (m.body || "").split("\n").find(l => l.trim()) || "새로운 메모";
const mmPrev = m => { const ls = (m.body || "").split("\n").filter(l => l.trim()); if (!(m.title || "").trim()) ls.shift(); return ls[0] || "추가 텍스트 없음"; };
const mmDate = d => { const [m, dd] = md(d); return `${m}. ${dd}.`; };
VIEWS.memo = top => {
  if (top.view === "edit") return memoEdit(top);
  const list = mmSorted(), months = [...new Set(list.map(m => md(m.d)[0]))];
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-mh>‹</button><span></span><button class="pill ic" data-mnew aria-label="새 메모">${svg("pen")}</button></header>
    <div class="csc"><h2 class="cbig">메모</h2>
    <label class="msrch">${svg("srch")}<input id="msq" placeholder="검색" autocomplete="off"></label>
    ${months.map(mo => `<div class="mgrp"><p class="khd">${mo}월</p><div class="klist">${list.filter(m => md(m.d)[0] === mo).map(m =>
      `<button class="mi" data-mo="${m.id}" data-q="${esc((m.title + " " + m.body).toLowerCase())}"><b>${esc(mmTitle(m))}</b><small><span class="num">${mmDate(m.d)}</span>${esc(mmPrev(m))}</small></button>`).join("")}</div></div>`).join("")
      || `<p class="cnone">메모가 없어요</p>`}
    <p class="cnone" id="mnone" hidden>검색 결과 없음</p>
    <p class="mcnt"><span class="num">${list.length}</span>개의 메모</p>
    <div class="cpad sm"></div></div></div>`,
    after() {
      $("#msq").addEventListener("input", e => {
        const q = e.target.value.trim().toLowerCase(); let any = 0;
        document.querySelectorAll(".mi").forEach(el => { el.hidden = !!q && !el.dataset.q.includes(q); any += !el.hidden; });
        document.querySelectorAll(".mgrp").forEach(g => g.hidden = !g.querySelector(".mi:not([hidden])"));
        $("#mnone").hidden = !!any;
      });
    } };
};
function memoEdit(top) {
  const m = top.id ? MM.list.find(x => x.id === top.id) : { d: MSG_TODAY.d, title: "", body: "" };
  if (!m) return VIEWS.memo({});
  const [mo, d] = md(m.d);
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-mback>‹ 메모</button><span></span>
      <span class="mbt">${top.id ? `<button class="pill ic" data-mdel aria-label="삭제">${svg("trash")}</button>` : ""}<button class="pill hi" data-mdone>완료</button></span></header>
    <div class="csc med"><p class="mdt"><span class="num">${PHONE.year}</span>년 ${mo}월 ${d}일</p>
      <input id="mtt" placeholder="제목" value="${esc(m.title)}" autocomplete="off">
      <textarea id="mbd" placeholder="내용을 적어 주세요">${esc(m.body)}</textarea></div></div>`,
    after() {
      const ta = $("#mbd"), fit = () => { ta.style.height = "auto"; ta.style.height = Math.max(ta.scrollHeight, 240) + "px"; };
      ta.addEventListener("input", fit); fit();
    } };
}
// 완료·뒤로: 내용이 있으면 저장, 새 메모가 비어 있으면 그냥 버려요
function memoSave(top) {
  const title = $("#mtt").value.trim(), body = $("#mbd").value.replace(/\s+$/, "");
  if (top.id) {
    const m = MM.list.find(x => x.id === top.id);
    if (m.title === title && m.body === body) return false;
    if (!title && !body.trim()) { MM.list = MM.list.filter(x => x.id !== top.id); saveMM(); return "del"; }
    Object.assign(m, { title, body }); saveMM(); return "edit";
  }
  if (!title && !body.trim()) return false;
  MM.list.push({ id: "n" + Date.now(), d: MSG_TODAY.d, t: Date.now(), title, body }); saveMM(); return "new";
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "memo") return;
  const b = s => e.target.closest(s); let x;
  if (b("[data-mh]")) return closeApp();
  if (b("[data-mnew]")) { stack.push({ app: "memo", view: "edit" }); render(); setTimeout(() => $("#mtt") && $("#mtt").focus(), 50); return; }
  if ((x = b("[data-mo]"))) { stack.push({ app: "memo", view: "edit", id: x.dataset.mo }); return render(); }
  if (b("[data-mback]") || b("[data-mdone]")) {
    const r = memoSave(top); back();
    if (r) toast({ new: "메모를 추가했어요", edit: "메모를 저장했어요", del: "빈 메모를 지웠어요" }[r]);
    return;
  }
  if (b("[data-mdel]")) {
    $("#dlg").innerHTML = `<div class="dbox"><b>이 메모를 삭제할까요?</b><p>${esc($("#mtt").value.trim() || mmTitle({ body: $("#mbd").value }))}</p><div class="dbt"><button data-mdlg="no">취소</button><button class="red" data-mdlg="yes">삭제</button></div></div>`;
    $("#dlg").classList.add("on");
  }
});
$("#dlg").addEventListener("click", e => {
  const b = e.target.closest("[data-mdlg]"); if (!b) return;
  $("#dlg").classList.remove("on");
  if (b.dataset.mdlg === "yes") { const top = curTop(); MM.list = MM.list.filter(x => x.id !== top.id); saveMM(); back(); toast("메모를 삭제했어요"); }
});

// =====================================================================
// 브라우저 앱 — 최근 기록(검색·사이트), 눌러서 보기, 새 검색, 기록 지우기
// =====================================================================
Object.assign(IC, { more: '<circle cx="12" cy="5.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="18.5" r="1.3"/>' });
const WB_KEY = "wooju-web-1";
var WB = null;
try { WB = JSON.parse(localStorage.getItem(WB_KEY) || "null"); } catch (e) { WB = null; }
if (!WB || !Array.isArray(WB.list)) WB = { list: WEB_HISTORY.map((h, i) => ({ id: "w" + i, ...h })) };
const saveWB = () => { try { localStorage.setItem(WB_KEY, JSON.stringify(WB)); } catch (e) {} };
const ampm = t => { const [h, m] = t.split(":").map(Number); return `${h < 12 ? "오전" : "오후"} ${h % 12 || 12}:${pad2(m)}`; };
const wbWhen = h => h.d === MSG_TODAY.d ? ampm(h.t) : `${md(h.d)[0]}월 ${md(h.d)[1]}일`;
const wbSorted = () => WB.list.slice().sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t) || (b.n || 0) - (a.n || 0));
const wbUI = { menu: false };
VIEWS.web = top => {
  if (top.view === "page") return webPage(top.id);
  const list = wbSorted();
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-wh>‹</button><span></span><button class="pill ic" data-wmenu aria-label="더보기">${svg("more")}</button></header>
    ${wbUI.menu ? `<div class="wmenu"><button data-wclear>기록 모두 지우기</button></div>` : ""}
    <div class="csc"><h2 class="cbig pyt">인터넷</h2><p class="pys">최근 기록</p>
    <form class="msrch wsrch" id="wform">${svg("srch")}<input id="wq" placeholder="검색" autocomplete="off" enterkeyhint="search"></form>
    <div class="klist wlist">${list.map(h => `<button class="wi" data-wo="${h.id}" data-q="${esc(h.q.toLowerCase())}"><span class="wic">${svg(h.kind === "site" ? "web" : "srch")}</span>
      <span class="wt"><b>${esc(h.q)}</b><small>${h.kind === "site" ? esc(h.src || "") : "검색"}</small></span><span class="ww">${wbWhen(h)}</span></button>`).join("")
      || `<p class="cnone">기록이 없어요</p>`}</div>
    <div class="cpad sm"></div></div></div>`,
    after() {
      $("#wq").addEventListener("input", e => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll(".wi").forEach(el => el.hidden = !!q && !el.dataset.q.includes(q));
      });
      $("#wform").addEventListener("submit", e => {
        e.preventDefault(); const q = $("#wq").value.trim(); if (!q) return;
        const h = { id: "n" + Date.now(), n: Date.now(), d: MSG_TODAY.d, t: PHONE.time, kind: "search", q, text: "" };
        WB.list.push(h); saveWB(); $("#wq").blur();
        stack.push({ app: "web", view: "page", id: h.id }); render();
      });
    } };
};
function webPage(id) {
  const h = WB.list.find(x => x.id === id); if (!h) return VIEWS.web({});
  const site = h.kind === "site";
  return { bare: true, full: true, html: `<div class="cap"><header class="chd"><button class="pill" data-wback>‹</button><span class="wurl">${svg(site ? "web" : "srch")}<span>${esc(site ? h.src : h.q)}</span></span><span></span></header>
    <div class="csc wpg"><p class="wsrc">${site ? esc(h.src) : "검색"} · ${wbWhen(h)}</p><h3>${esc(h.q)}</h3>
    ${h.text ? `<div class="sg wtx">${esc(h.text).split("\n").map(l => `<p>${l}</p>`).join("")}</div>` : `<p class="cnone">검색 결과를 불러오지 못했어요</p>`}
    <div class="cpad sm"></div></div></div>` };
}
$("#ab").addEventListener("click", e => {
  const top = curTop(); if (!top || top.app !== "web") return;
  const b = s => e.target.closest(s); let x;
  if (b("[data-wh]")) { wbUI.menu = false; return closeApp(); }
  if (b("[data-wmenu]")) { wbUI.menu = !wbUI.menu; return render(); }
  if (b("[data-wclear]")) {
    wbUI.menu = false; render();
    $("#dlg").innerHTML = `<div class="dbox"><b>방문 기록을 모두 지울까요?</b><p>검색과 사이트 기록이 모두 사라져요.</p><div class="dbt"><button data-wdlg="no">취소</button><button class="red" data-wdlg="yes">지우기</button></div></div>`;
    $("#dlg").classList.add("on"); return;
  }
  if (wbUI.menu && !b(".wmenu")) { wbUI.menu = false; render(); }
  if ((x = b("[data-wo]"))) { stack.push({ app: "web", view: "page", id: x.dataset.wo }); return render(); }
  if (b("[data-wback]")) return back();
});
$("#dlg").addEventListener("click", e => {
  const b = e.target.closest("[data-wdlg]"); if (!b) return;
  $("#dlg").classList.remove("on");
  if (b.dataset.wdlg === "yes") { WB.list = []; saveWB(); render(); toast("기록을 지웠어요"); }
});

// 주소 끝에 #phone이 있으면 바로 단말기부터
if (location.hash === "#phone") toPhone();
