// 가상 도시 지도 (등각투영 2.5D). 건물·도로를 그리고, 시민·하늘·낮밤과 합성한다.
const PC_TW = 64, PC_TH = 32, PC_GRID = 10;
const PC_HOSP = { x: 4, y: 4 };
const PC_LAYOUT = [['park', 'apt', 'school'], ['house', 'hospital', 'office'], ['apt', 'house', 'park']];
const pcIso = (x, y) => [(x - y) * PC_TW / 2, (x + y) * PC_TH / 2];
const PC_CITIES = [];
let pcLit = []; // 이번 프레임에 밤에 켜질 창문들

function pcShade(hex, f) { return `rgb(${[1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).join(',')})`; }
const pcFaces = hex => [pcShade(hex, 1.08), pcShade(hex, 0.84), pcShade(hex, 0.62)]; // 윗면, 왼쪽 면, 오른쪽 면
function pcPoly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fill(); }
const pcUp = (p, h) => [p[0], p[1] - h];

function pcWindows(ctx, P1, P2, h, rows, cols, seed) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const u0 = (c + 0.22) / cols, u1 = (c + 0.78) / cols, v0 = 0.1 + 0.8 * (r + 0.2) / rows, v1 = 0.1 + 0.8 * (r + 0.7) / rows;
    const at = (u, v) => [P1[0] + (P2[0] - P1[0]) * u, P1[1] + (P2[1] - P1[1]) * u - h * v];
    const q = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
    ctx.fillStyle = 'rgba(32,58,92,.55)'; pcPoly(ctx, q);
    if ((seed * 7 + r * 5 + c * 3) % 3 !== 0) pcLit.push(q);
  }
}

function pcBox(ctx, x, y, w, d, h, col, rows, cols) {
  const A = pcIso(x, y), B = pcIso(x + w, y), C = pcIso(x + w, y + d), D = pcIso(x, y + d);
  ctx.fillStyle = col[2]; pcPoly(ctx, [B, C, pcUp(C, h), pcUp(B, h)]);
  ctx.fillStyle = col[1]; pcPoly(ctx, [D, C, pcUp(C, h), pcUp(D, h)]);
  ctx.fillStyle = col[0]; pcPoly(ctx, [pcUp(A, h), pcUp(B, h), pcUp(C, h), pcUp(D, h)]);
  if (rows) { const s = Math.round(x * 3 + y * 5); pcWindows(ctx, D, C, h, rows, cols, s); pcWindows(ctx, B, C, h, rows, cols, s + 1); }
}

function pcCross(ctx, cx, cy, s, color) { ctx.fillStyle = color; ctx.fillRect(cx - s, cy - s / 3, s * 2, s * 2 / 3); ctx.fillRect(cx - s / 3, cy - s, s * 2 / 3, s * 2); }

function pcTree(ctx, x, y) {
  const [sx, sy] = pcIso(x, y);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(sx, sy, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a2b'; ctx.fillRect(sx - 1.2, sy - 9, 2.4, 9);
  ctx.fillStyle = '#2f9e57'; ctx.beginPath(); ctx.arc(sx, sy - 14, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#44bd6c'; ctx.beginPath(); ctx.arc(sx - 2, sy - 16, 5, 0, Math.PI * 2); ctx.fill();
}

// 고정된 건물·나무 목록 (depth 순서로 그려진다)
function pcBuildScene() {
  const items = [], add = (depth, draw) => items.push({ depth, draw });
  const box = (x, y, w, d, h, hex, rows, cols, extra) => add(x + y + (w + d) / 2, ctx => { pcBox(ctx, x, y, w, d, h, pcFaces(hex), rows, cols); if (extra) extra(ctx); });
  PC_LAYOUT.forEach((row, i) => row.forEach((type, j) => {
    const bx = 1 + j * 3, by = 1 + i * 3;
    if (type === 'apt') box(bx + 0.2, by + 0.2, 1.6, 1.6, 54, '#cdbba8', 5, 3);
    else if (type === 'office') { box(bx + 0.15, by + 0.15, 1.3, 1.3, 76, '#7fa9d6', 7, 3); box(bx + 1.2, by + 1.2, 0.7, 0.7, 22, '#9aa7b8', 2, 1); }
    else if (type === 'school') { box(bx + 0.1, by + 0.1, 1.8, 0.9, 28, '#f1c84b', 2, 4); box(bx + 0.1, by + 1.0, 0.9, 0.9, 36, '#e6b93a', 3, 2); }
    else if (type === 'house') [['#e07a5f', 0.1, 0.1], ['#f2cc8f', 1.05, 0.1], ['#81b29a', 0.1, 1.05], ['#9bb7d4', 1.05, 1.05]].forEach(h => box(bx + h[1], by + h[2], 0.85, 0.85, 18, h[0], 1, 2));
    else if (type === 'hospital') box(bx + 0.2, by + 0.2, 1.5, 1.5, 44, '#f2f5fb', 3, 3, ctx => { const t = pcIso(bx + 0.95, by + 0.95); pcCross(ctx, t[0], t[1] - 44, 8, '#ef4444'); });
    else [[0.5, 0.5], [1.4, 0.7], [0.8, 1.5], [1.6, 1.6]].forEach(t => add(bx + t[0] + by + t[1], ctx => pcTree(ctx, bx + t[0], by + t[1])));
  }));
  return items;
}

// 정책이 도시에 보이는 시설: 검사 천막, 접종소, 임시 병상
function pcPolicyItems(inst, out) {
  const lv = inst.st.lv, tent = (x, y, hex, label) => out.push({ depth: x + y + 0.4, draw: ctx => {
    pcBox(ctx, x, y, 0.5, 0.5, 11, pcFaces(hex)); const t = pcIso(x + 0.25, y + 0.25); pcCross(ctx, t[0], t[1] - 11, 3.5, label);
  } });
  [[1.2, 1.2], [2.1, 1.2], [8.1, 8.3]].slice(0, lv.test || 0).forEach(p => tent(p[0], p[1], '#bfdbfe', '#2563eb'));
  if (lv.vaccine) tent(8.4, 7.1, '#bbf7d0', '#16a34a');
  const wings = Math.min(3, Math.round(inst.st.bedsAdd / 10));
  for (let i = 0; i < wings; i++) tent(5.62, 4.2 + i * 0.55, '#ffffff', '#ef4444');
}

function pcDrawGround(ctx) {
  const road = n => n % 3 === 0;
  for (let i = 0; i < PC_GRID; i++) for (let j = 0; j < PC_GRID; j++) {
    const park = !road(i) && !road(j) && PC_LAYOUT[Math.floor(j / 3)][Math.floor(i / 3)] === 'park';
    ctx.fillStyle = road(i) || road(j) ? '#4b5565' : park ? '#6fae63' : '#7a8f78';
    pcPoly(ctx, [pcIso(i, j), pcIso(i + 1, j), pcIso(i + 1, j + 1), pcIso(i, j + 1)]);
  }
  ctx.strokeStyle = 'rgba(229,231,235,.45)'; ctx.lineWidth = 1; ctx.setLineDash([6, 6]);
  for (const c of PC_ROAD) for (const pr of [[pcIso(c, 0), pcIso(c, PC_GRID)], [pcIso(0, c), pcIso(PC_GRID, c)]]) { ctx.beginPath(); ctx.moveTo(pr[0][0], pr[0][1]); ctx.lineTo(pr[1][0], pr[1][1]); ctx.stroke(); }
  ctx.setLineDash([]);
}

// 병원 위의 병상 게이지와, 의료 용량 초과 시 붉은 경고 고리
function pcDrawHospitalHud(ctx, inst, time) {
  const st = inst.st, ratio = st.H / Math.max(1, st.cap), c = pcIso(PC_HOSP.x + 0.95, PC_HOSP.y + 0.95), top = [c[0], c[1] - 66];
  if (ratio > 1) { ctx.strokeStyle = `rgba(239,68,68,${0.45 + 0.4 * Math.sin(time * 6)})`; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(c[0], c[1] + 6, 62, 31, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = 'rgba(8,14,30,.8)'; ctx.fillRect(top[0] - 31, top[1] - 8, 62, 15);
  ctx.fillStyle = ratio >= 1 ? '#ef4444' : ratio >= 0.6 ? '#fb923c' : '#22c55e'; ctx.fillRect(top[0] - 30, top[1] + 3, 60 * Math.min(1, ratio), 3);
  ctx.fillStyle = '#fff'; ctx.font = '9px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`병상 ${Math.round(st.H)}/${Math.round(st.cap)}`, top[0], top[1] + 1);
}

function pcCitySize(c) {
  const W = Math.max(240, Math.floor(c.box.clientWidth || 300)), H = Math.round(Math.max(210, Math.min(380, W * 0.6)));
  const d = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  if (W === c.W && H === c.H && d === c.dpr) return;
  Object.assign(c, { W, H, dpr: d, scale: Math.min(W / 680, H / 400) });
  c.ox = W / 2; c.oy = H / 2 - 145 * c.scale;
  c.cv.width = Math.round(W * d); c.cv.height = Math.round(H * d); c.cv.style.width = W + 'px'; c.cv.style.height = H + 'px';
}

function pcCityDraw(c) {
  const ctx = c.ctx, d = c.dpr;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  pcDrawSky(ctx, c.W, c.H, c.p, c.t);
  ctx.setTransform(d * c.scale, 0, 0, d * c.scale, d * c.ox, d * c.oy);
  pcLit = [];
  pcDrawGround(ctx);
  const items = c.scene.slice();
  pcPolicyItems(c, items); pcAgentDrawables(c, items, c.t);
  items.sort((a, b) => a.depth - b.depth).forEach(it => it.draw(ctx));
  pcDrawHospitalHud(ctx, c, c.t);
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const sky = pcDrawNightOverlay(ctx, c.W, c.H, c.p);
  ctx.setTransform(d * c.scale, 0, 0, d * c.scale, d * c.ox, d * c.oy);
  if (sky.night > 0.15) { // 밤: 켜진 창문과 가로등
    ctx.globalAlpha = Math.min(1, sky.night * 1.1); ctx.fillStyle = '#ffd98a';
    for (const q of pcLit) pcPoly(ctx, q);
    for (const a of PC_ROAD) for (const b of PC_ROAD) {
      const [lx, ly] = pcIso(a + 0.35, b + 0.35), g = ctx.createRadialGradient(lx, ly - 14, 1, lx, ly - 14, 22);
      g.addColorStop(0, 'rgba(255,225,150,.75)'); g.addColorStop(1, 'rgba(255,225,150,0)');
      ctx.fillStyle = g; ctx.fillRect(lx - 22, ly - 36, 44, 44); ctx.fillStyle = '#fff3c4'; ctx.fillRect(lx - 1, ly - 15, 2, 2); ctx.fillStyle = '#ffd98a';
    }
    ctx.globalAlpha = 1;
  }
  ctx.setTransform(d, 0, 0, d, 0, 0);
  const label = `${pcClock(c.p)} · ${c.st.day}일차`;
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,14,30,.6)'; ctx.fillRect(8, 8, ctx.measureText(label).width + 14, 22);
  ctx.fillStyle = '#fff'; ctx.fillText(label, 15, 23);
  if (!c.demo) { ctx.font = '10px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('시민 1명 ≈ 67명 · 감염·입원·사망은 3배 확대 표시', c.W - 8, c.H - 8); }
}

function pcCityFrame(c, dt) {
  pcCitySize(c);
  c.t += dt;
  if (c.demo) c.p = (c.p + dt / 50) % 1; // 시작 화면: 하루가 천천히 흐른다
  else if (c.cycle) { // 하루 진행: 해가 지고 달이 뜬 뒤 다음 날 아침이 온다
    c.cycle.t += dt;
    const k = Math.min(1, c.cycle.t / c.cycle.dur), e = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
    c.p = (PC_IDLE_P + e) % 1;
    if (k >= 1) { c.cycle = null; c.p = PC_IDLE_P; }
  }
  pcAgentsUpdate(c, dt);
  pcCityDraw(c);
}

function pcCityLoop(now) {
  const dt = Math.min(0.05, (now - (pcCityLoop.last || now)) / 1000); pcCityLoop.last = now;
  for (const c of PC_CITIES) if (c.box.offsetParent !== null) { try { pcCityFrame(c, dt); } catch (e) { console.error('도시 지도 그리기 오류', e); c.broken = (c.broken || 0) + 1; } }
  requestAnimationFrame(pcCityLoop);
}

function pcCityCreate(box, opts) {
  const cv = document.createElement('canvas'); cv.className = 'citycv'; box.appendChild(cv);
  const inst = { box, cv, ctx: cv.getContext('2d'), W: 0, H: 0, dpr: 1, scale: 1, ox: 0, oy: 0, agents: pcAgentsMake(), scene: pcBuildScene(),
    st: { counts: null, lv: {}, H: 0, cap: PC.START_BEDS, bedsAdd: 0, day: 1 }, p: PC_IDLE_P, cycle: null, demo: !!(opts && opts.demo), showHidden: true, t: 0 };
  inst.st.counts = pcAgentCounts({ S: 9980, E1: 8, E2: 6, I1: 6, I2: 0, H: 0, R: 0, D: 0 });
  pcAgentsAssign(inst.agents, inst.st.counts);
  if (inst.demo) inst.p = 0.42;
  PC_CITIES.push(inst);
  if (PC_CITIES.length === 1) requestAnimationFrame(pcCityLoop);
  return inst;
}

// 게임 상태 → 지도 반영 (시민 상태 배정, 정책 시설, 병상)
function pcCityApply(s) {
  const c = G.city;
  if (!c) return;
  const counts = pcAgentCounts(pcRound(s.c)), lv = {};
  for (const id of PC_POL_IDS) lv[id] = s.pol[id].lvl;
  if (JSON.stringify(counts) !== JSON.stringify(c.st.counts)) pcAgentsAssign(c.agents, counts);
  c.st = { counts, lv, H: s.c.H, cap: pcCap(s), bedsAdd: s.bedsAdd, day: Math.min(s.day, PC.DAYS) };
}

function pcCityDayCycle(c) { if (c) c.cycle = { t: 0, dur: 1.8 }; }

function pcCityEnsureGame() {
  if (G.city) return;
  G.city = pcCityCreate($('cityBox'), {});
  const dot = (c, t, ring) => `<span><i style="background:${c};${ring ? `box-shadow:0 0 0 2px ${ring}` : ''}"></i>${t}</span>`;
  $('cityLegend').innerHTML = dot('#4ade80', '건강(감수성자)') + dot('#4ade80', 'E1 잠복', '#facc15') + dot('#4ade80', 'E2 무증상 전파', '#fb923c') + dot('#ef4444', '경증')
    + dot('#b91c1c', '중증') + dot('#3b82f6', '입원') + dot('#22d3ee', '회복') + dot('#6b7280', '사망')
    + '<label><input type="checkbox" id="cityHidden" checked> 겉보기엔 건강한 감염자 표시</label>';
  $('cityHidden').onchange = e => { G.city.showHidden = e.target.checked; };
}
