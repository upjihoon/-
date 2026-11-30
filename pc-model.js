// Pandemic Command 모델: S-E1-E2-I1-I2-H-R-D (하루 단위, 유량 기반이라 총인구 보존)
const PC = {
  N: 10000, DAYS: 30, START_BUDGET: 1000, START_TRUST: 70, START_BEDS: 20,
  contacts: 12, pBase: 0.03, e1Rate: 0.5, e2Rate: 0.5, severe: 0.2, i1Rate: 1 / 6,
  i2Admit: 0.35, i2Death: 0.004, hRecover: 1 / 10, hDeath: 0.012,
  wE2: 0.8, wI1: 1, wI2: 0.5, income: 25,
};
const PC_KEYS = ['S', 'E1', 'E2', 'I1', 'I2', 'H', 'R', 'D'];
const PC_POL_IDS = ['distance', 'mask', 'test', 'beds', 'vaccine', 'campaign'];

function pcNew(diffId) {
  const pol = {}, dc = pcDiff(diffId);
  for (const id of PC_POL_IDS) pol[id] = { lvl: 0, left: 0 };
  const s = {
    diff: dc.id, dc, day: 1, over: false,
    c: { S: PC.N - 20, E1: 8, E2: 6, I1: 6, I2: 0, H: 0, R: 0, D: 0 },
    budget: dc.budget, trust: PC.START_TRUST, minTrust: PC.START_TRUST,
    bedsAdd: 0, capBonus: 0, pol,
    cumInf: 20, cumDeaths: 0, newInf: 0, newDeaths: 0, overloadDays: 0, spent: 0,
    buff: { days: 0, bonus: 0 }, slow: { days: 0, mult: 1 },
    pen: { infDays: 0, infMult: 1, e2Days: 0, e2Mult: 1 },
    death: { days: 0, mult: 1 }, events: { done: [], lastDay: -9, flag: null },
    costMult: 1, free: {}, hints: dc.hints, hintOff: false, warn: '',
    quiz: { asked: [], right: 0, wrong: 0, by: {}, lastDay: -9, postponed: null, skipped: 0 }, prevRt: 0, rt: 0, flags: {}, log: [], history: [],
  };
  s.rt = pcRt(s);
  s.history.push(pcPoint(s));
  return s;
}

function pcPoint(s) {
  const c = s.c;
  return { day: s.day - 1, inf: c.E1 + c.E2 + c.I1 + c.I2 + c.H, hosp: c.H, cap: pcCap(s), newInf: s.newInf };
}
function pcCap(s) { return PC.START_BEDS + s.bedsAdd + s.capBonus; }

// 정책 단계 -> 실제 모형 값
function pcDerive(s) {
  const L = id => s.pol[id].lvl;
  const bonus = 1 + (s.buff.days > 0 ? s.buff.bonus : 0) + (L('campaign') > 0 ? 0.1 : 0);
  const red = x => Math.min(0.85, x * bonus);
  return {
    contacts: PC.contacts * (1 - red(0.2 * L('distance'))),
    p: PC.pBase * s.dc.pMult * (1 - red(0.15 * L('mask'))),
    iso: 1 - red(0.2 * L('test')),
    susc: 1 - red(0.12 * L('vaccine')),
    mult: s.slow.mult * (s.pen.infDays > 0 ? s.pen.infMult : 1),
    e2w: PC.wE2 * (s.pen.e2Days > 0 ? s.pen.e2Mult : 1),
    cap: pcCap(s),
  };
}

function pcRt(s, q) {
  q = q || pcDerive(s);
  const alive = PC.N - s.c.D;
  const dur = q.e2w / PC.e2Rate * q.iso + (1 - PC.severe) * PC.wI1 / PC.i1Rate * q.iso
            + PC.severe * PC.wI2 / (PC.i2Admit + PC.i2Death);
  return q.contacts * q.p * q.susc * q.mult * (s.c.S / alive) * dur;
}

// 도시 위험도: 의료 용량과 R_t를 함께 본다
function pcRisk(s) {
  const ratio = s.c.H / pcCap(s);
  if (ratio >= 1 || (s.rt > 1.3 && ratio > 0.6)) return { label: '위험', tone: 'red', lvl: 3, icon: '🚨' };
  if (ratio >= 0.6 || s.rt > 1.05) return { label: '주의', tone: 'orange', lvl: 2, icon: '⚠️' };
  return { label: '안정', tone: 'green', lvl: 1, icon: '✅' };
}

// 하루 진행 (요구사항 1~6, 9~10단계). 이벤트·퀴즈 판정(7~8)은 호출하는 쪽에서 한다.
function pcStep(s) {
  if (s.over) return;
  const c = s.c, q = pcDerive(s), alive = PC.N - c.D;
  const overload = Math.min(3, Math.max(0, c.H - q.cap) / q.cap);

  const pressure = q.e2w * c.E2 * q.iso + PC.wI1 * c.I1 * q.iso + PC.wI2 * c.I2;
  const lambda = q.contacts * q.p * q.susc * q.mult * pressure / alive;
  const fInf = c.S * (1 - Math.exp(-lambda));
  const fE1 = c.E1 * PC.e1Rate, fE2 = c.E2 * PC.e2Rate;
  const fI2 = fE2 * PC.severe, fI1 = fE2 - fI2;
  const fI1R = c.I1 * PC.i1Rate;
  const fI2H = c.I2 * PC.i2Admit / (1 + 2 * overload);
  const dm = s.death.days > 0 ? s.death.mult : 1; // 이벤트로 바뀐 사망 위험
  const fI2D = c.I2 * (PC.i2Death + 0.03 * Math.min(1, overload)) * dm;
  const fHR = c.H * PC.hRecover;
  const fHD = c.H * PC.hDeath * (1 + 4 * overload) * dm;

  c.S -= fInf; c.E1 += fInf - fE1; c.E2 += fE1 - fE2; c.I1 += fI1 - fI1R;
  c.I2 += fI2 - fI2H - fI2D; c.H += fI2H - fHR - fHD;
  c.R += fI1R + fHR; c.D += fI2D + fHD;

  s.newInf = fInf; s.cumInf += fInf;
  s.newDeaths = fI2D + fHD; s.cumDeaths = c.D;
  if (c.H > q.cap) s.overloadDays++;

  // 예산·신뢰도: 세수 유입, 거리두기 유지비, 의료 붕괴 시 신뢰도 하락
  const dl = s.pol.distance.lvl;
  s.budget += s.dc.income - 10 * dl;
  s.trust -= 1.2 * dl + (c.H > q.cap ? 3 : 0) + 0.3 * s.newDeaths;
  s.trust = Math.max(0, Math.min(100, s.trust));
  s.minTrust = Math.min(s.minTrust, s.trust);

  // 지속 효과 감소
  for (const id of PC_POL_IDS) {
    const p = s.pol[id];
    if (p.left > 0 && --p.left === 0) p.lvl = 0;
  }
  for (const b of [s.buff, s.slow]) if (b.days > 0 && --b.days === 0) { b.bonus = 0; b.mult = 1; }
  if (s.pen.infDays > 0) s.pen.infDays--;
  if (s.death.days > 0 && --s.death.days === 0) s.death.mult = 1;
  if (s.pen.e2Days > 0) s.pen.e2Days--;

  s.prevRt = s.rt;
  s.day++;
  s.rt = pcRt(s);
  s.history.push(pcPoint(s));
  if (s.day > PC.DAYS || s.trust <= 0) s.over = true;
}

// 합계가 정확히 N이 되는 반올림 (최대 잔여법)
function pcRound(c) {
  const out = {}, rem = [];
  let sum = 0;
  for (const k of PC_KEYS) { out[k] = Math.floor(c[k]); sum += out[k]; rem.push([k, c[k] - out[k]]); }
  rem.sort((a, b) => b[1] - a[1]);
  for (let i = 0; i < PC.N - sum; i++) out[rem[i][0]]++;
  return out;
}
