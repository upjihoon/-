// 시민(에이전트): 구획 인원 비율에 맞춰 상태를 나누고, 도로를 걸어 다니며, 정책에 따라 행동이 달라진다.
// 시민 1명 = 실제 약 67명(10,000명 / 150명). 감염·입원·사망 구획은 눈에 띄도록 3배로 확대해 보여 주고, 0보다 크면 구획마다 최소 1명은 보인다.
const PC_AGENTS = 150, PC_AMP = 3;
const PC_ROAD = [0.5, 3.5, 6.5, 9.5]; // 도로 중심선 좌표 (타일 단위)
const PC_ST = ['D', 'H', 'I2', 'I1', 'E2', 'E1', 'R', 'S'];
const PC_COL = { S: '#4ade80', E1: '#4ade80', E2: '#4ade80', I1: '#ef4444', I2: '#b91c1c', H: '#3b82f6', R: '#22d3ee', D: '#6b7280' };

function pcRng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function pcAgentsMake() {
  const r = pcRng(11), a = [];
  for (let i = 0; i < PC_AGENTS; i++) {
    const axis = r() < 0.5 ? 0 : 1, lock = PC_ROAD[Math.floor(r() * 4)], mov = 0.5 + r() * 9;
    // axis 0: x축으로 이동(y 고정), axis 1: y축으로 이동(x 고정)
    a.push({ x: axis ? lock : mov, y: axis ? mov : lock, axis, dir: r() < 0.5 ? 1 : -1, speed: 0.45 + r() * 0.5,
      home: r(), mask: r(), ph: r() * 6.28, st: 'S', k: 0, hide: false });
  }
  return a;
}

// 구획 인원(반올림된 정수) → 시민 수. 합계는 항상 PC_AGENTS
function pcAgentCounts(c) {
  const out = {}; let used = 0;
  for (const k of ['D', 'H', 'I2', 'I1', 'E2', 'E1']) { out[k] = c[k] > 0 ? Math.max(1, Math.round(c[k] / PC.N * PC_AGENTS * PC_AMP)) : 0; used += out[k]; }
  out.R = Math.max(0, Math.min(PC_AGENTS - used, Math.round(c.R / PC.N * PC_AGENTS)));
  out.S = PC_AGENTS - used - out.R;
  return out;
}

function pcAgentsAssign(agents, counts) {
  let i = 0;
  for (const st of PC_ST) for (let k = 0; k < counts[st] && i < agents.length; k++, i++) { agents[i].st = st; agents[i].k = k; }
}

function pcAgentsUpdate(inst, dt) {
  const lv = inst.st.lv, dist = lv.distance || 0, test = lv.test || 0;
  for (const a of inst.agents) {
    // 거리두기: 집에 머무는 시민이 늘어난다. 검사·격리: 무증상·경증 감염자가 집에 격리된다.
    a.hide = (a.st === 'H' || a.st === 'D') ? false : a.home < 0.18 * dist + ((a.st === 'E2' || a.st === 'I1') ? 0.25 * test : 0);
    if (a.st === 'H' || a.st === 'D' || a.hide) continue;
    const step = a.speed * dt * (1 - 0.15 * dist) * (a.st === 'I2' ? 0.6 : 1);
    const key = a.axis ? 'y' : 'x', prev = a[key];
    a[key] += a.dir * step;
    if (a[key] < 0.5) { a[key] = 0.5; a.dir = 1; } else if (a[key] > 9.5) { a[key] = 9.5; a.dir = -1; }
    for (const n of PC_ROAD) { // 교차로에서 방향을 바꾼다
      if ((prev - n) * (a[key] - n) < 0 && Math.random() < 0.45) {
        a[key] = n; a.axis = 1 - a.axis; a.dir = Math.random() < 0.5 ? 1 : -1; break;
      }
    }
  }
}

// 병원 앞·묘역에 서 있는 시민의 위치. 병상이 넘치면 입원 대기 줄이 도로로 늘어난다.
function pcAgentPos(inst, a, queueN) {
  if (a.st === 'H') {
    if (a.k < queueN) return [PC_HOSP.x + 0.3 + a.k * 0.34, 6.45, true];
    const k = a.k - queueN;
    return [PC_HOSP.x + 0.25 + (k % 6) * 0.28, 5.78 + (Math.floor(k / 6) % 2) * 0.16, false];
  }
  if (a.st === 'D') return [7.35 + (a.k % 5) * 0.3, 7.6 + Math.floor(a.k / 5) * 0.3, false];
  return [a.x, a.y, false];
}

function pcAgentDrawables(inst, out, time) {
  const st = inst.st, over = st.H > st.cap;
  const queueN = over ? Math.max(1, Math.round((st.H - st.cap) / (PC.N / PC_AGENTS / PC_AMP))) : 0;
  const maskShare = Math.min(1, 0.1 + 0.3 * (st.lv.mask || 0));
  for (const a of inst.agents) {
    if (a.hide) continue;
    const [wx, wy, queued] = pcAgentPos(inst, a, queueN);
    out.push({ depth: wx + wy, draw: ctx => pcDrawAgent(ctx, inst, a, wx, wy, time, queued, a.mask < maskShare) });
  }
}

function pcDrawAgent(ctx, inst, a, wx, wy, time, queued, masked) {
  const [sx, sy] = pcIso(wx, wy), s = a.st, walking = s !== 'H' && s !== 'D';
  const bob = walking ? Math.sin(time * 8 + a.ph) * 0.7 : 0;
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(sx, sy, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
  if (s === 'D') { // 사망: 회색 십자
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(sx, sy - 9); ctx.lineTo(sx, sy); ctx.moveTo(sx - 3, sy - 6.5); ctx.lineTo(sx + 3, sy - 6.5); ctx.stroke();
    return;
  }
  if (s === 'I1' || s === 'I2') { // 감염 구역: 발밑에 붉은 빛
    ctx.fillStyle = `rgba(239,68,68,${0.16 + 0.1 * Math.sin(time * 3 + a.ph)})`;
    ctx.beginPath(); ctx.ellipse(sx, sy, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (s === 'I2') { // 중증: 퍼지는 파동
    const t = (time * 0.9 + a.ph) % 1;
    ctx.strokeStyle = `rgba(239,68,68,${0.55 * (1 - t)})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(sx, sy, 6 + 16 * t, 3 + 8 * t, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (inst.showHidden && (s === 'E1' || s === 'E2')) { // 겉보기엔 건강하지만 감염된 사람
    ctx.strokeStyle = s === 'E2' ? '#fb923c' : '#facc15'; ctx.lineWidth = s === 'E2' ? 1.6 : 1;
    ctx.beginPath(); ctx.ellipse(sx, sy, s === 'E2' ? 8.5 : 7, s === 'E2' ? 4.2 : 3.5, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (queued) { ctx.strokeStyle = `rgba(239,68,68,${0.5 + 0.4 * Math.sin(time * 6)})`; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(sx, sy, 7, 3.5, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = PC_COL[s]; ctx.fillRect(sx - 2.6, sy - 8 + bob, 5.2, 7);
  ctx.fillStyle = '#f3d2b3'; ctx.beginPath(); ctx.arc(sx, sy - 10.6 + bob, 2.5, 0, Math.PI * 2); ctx.fill();
  if (masked) { ctx.fillStyle = '#dff4ff'; ctx.fillRect(sx - 1.9, sy - 10.3 + bob, 3.8, 1.9); }
}
