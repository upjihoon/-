// 조건부 이벤트 4개: 상황이 맞으면 하루 진행 후 사건이 발생하고, 플레이어가 A/B 선택지를 고른다.
// 하루 최대 1개, 이벤트 사이 3일 간격, 한 판 최대 6개, 같은 이벤트는 최대 2번.
const PC_EVENT_MAX = 6, PC_EVENT_GAP = 3, PC_EVENT_EACH = 2;

const PC_EVENTS = [
  { id: 'beds', icon: '🚨', name: '병상 부족 경고', tone: 'red', minDay: 3,
    cond: s => s.c.H > pcCap(s),
    desc: s => `입원자 ${Math.round(s.c.H)}명이 병상 ${pcCap(s)}개를 넘었습니다. 병원 복도까지 환자가 늘어서 치료가 늦어지고 있습니다.`,
    best: () => 'A',
    lesson: '병상이 부족한 날마다 치료 지연으로 사망 위험이 올라갑니다. 비용이 들어도 초과를 빨리 해소하는 쪽이 피해가 작습니다.',
    opts: {
      A: { label: '긴급 병상 확충', sum: '예산 -100 · 병상 +10 · 5일간 사망 위험 -30%', fx: { budget: -100, capBonus: 10, death: { days: 5, mult: 0.7 } } },
      B: { label: '병상 확충을 보류', sum: '예산 유지 · 신뢰도 -8 · 5일간 사망 위험 +30%', fx: { trust: -8, death: { days: 5, mult: 1.3 } } } } },

  { id: 'fatigue', icon: '😮‍💨', name: '시민들의 거리두기 피로감', tone: 'orange', minDay: 4,
    cond: s => s.pol.distance.lvl >= 2 && s.trust < 50,
    desc: s => `거리두기 ${s.pol.distance.lvl}단계가 이어지며 시민 신뢰도가 ${Math.round(s.trust)}까지 떨어졌습니다. "언제까지 참아야 하느냐"는 불만이 커지고 있습니다.`,
    best: s => (s.rt < 0.95 ? 'B' : 'A'),
    lesson: 'R_t가 1 아래로 내려가 있다면 거리두기를 한 단계 낮추는 것이 합리적입니다. 아직 유행이 크다면 홍보로 협조를 이끌어 효과를 유지해야 합니다.',
    opts: {
      A: { label: '홍보 캠페인 실행', sum: '예산 -60 · 신뢰도 +8 · 3일간 방역 효과 +10%', fx: { budget: -60, trust: 8, buff: { days: 3, bonus: 0.1 } } },
      B: { label: '거리두기 완화', sum: '신뢰도 +6 · 거리두기 1단계 완화 · 3일간 신규 감염 +8%', fx: { trust: 6, relax: 'distance', inf: { days: 3, mult: 1.08 } } } } },

  { id: 'e2', icon: '🫥', name: '무증상 감염 확산', tone: 'orange', minDay: 5,
    cond: s => s.c.E2 >= 35,
    desc: s => `증상이 없는 전파자(E2) ${Math.round(s.c.E2)}명이 일상 활동을 이어가고 있습니다. 확진자 수보다 실제 감염이 훨씬 빠르게 퍼지고 있을 수 있습니다.`,
    best: () => 'A',
    lesson: '증상 전 전파자는 증상자 중심 대응에서 빠져나가므로 검사로 찾아내야 합니다. 증상자 중심 유지는 운이 좋으면 넘어가지만 위험을 그대로 안고 가는 선택입니다.',
    opts: {
      A: { label: '검사 확대', sum: '예산 -80 · 5일간 E2 전파 -30%', fx: { budget: -80, e2: { days: 5, mult: 0.7 } } },
      B: { label: '증상자 중심 대응 유지', sum: '비용 없음 · 60% 확률로 3일간 신규 감염 +12%', fx: {},
        risk: { p: 0.6, fx: { inf: { days: 3, mult: 1.12 } }, missText: '이번에는 큰 확산이 없었지만 위험이 사라진 것은 아닙니다.' } } } },

  { id: 'reopen', icon: '🏫', name: '학교와 상점 재개방 요구', tone: 'orange', minDay: 6,
    cond: s => s.pol.distance.lvl >= 1,
    desc: s => `학부모와 상인들이 학교·상점 재개방을 요구합니다. 현재 R_t는 ${s.rt.toFixed(2)}, 병상 사용률은 ${Math.round(s.c.H / pcCap(s) * 100)}%입니다.`,
    best: s => (s.rt < 0.9 && s.c.H / pcCap(s) < 0.5 ? 'B' : 'A'),
    lesson: '재개방은 R_t가 1 아래에서 안정적이고 병상에 여유가 있을 때 부분적으로 하는 것이 안전합니다. 그렇지 않으면 확산이 되살아납니다.',
    opts: {
      A: { label: '제한 유지', sum: '예산 -50 · 신뢰도 -5 · 4일간 감염률 -8% (사회적 비용 증가)', fx: { budget: -50, trust: -5, slow: { days: 4, mult: 0.92 } } },
      B: { label: '부분 재개방', sum: '예산 +60 · 신뢰도 +4 · 4일간 신규 감염 +12% (감염 위험 증가)', fx: { budget: 60, trust: 4, inf: { days: 4, mult: 1.12 } } } } },
];

const pcEventCost = opt => (opt.fx.budget < 0 ? -opt.fx.budget : 0);

// 발생 조건이 맞는 이벤트 하나를 고른다 (우선순위: 병상 > 피로감 > 무증상 > 재개방)
function pcEventPick(s) {
  const e = s.events;
  if (s.over || e.done.length >= PC_EVENT_MAX || s.day - e.lastDay < PC_EVENT_GAP) return null;
  const ok = PC_EVENTS.filter(v => s.day >= v.minDay && v.cond(s) && e.done.filter(x => x === v.id).length < PC_EVENT_EACH);
  if (!ok.length || Math.random() > 0.7) return null;
  return ok[0];
}

// 선택을 적용한다. 위험이 있는 선택지는 확률로 결과가 갈린다.
function pcEventChoose(s, ev, key) {
  const opt = ev.opts[key], bestKey = ev.best(s), fx = { ...opt.fx };
  let hit = null;
  if (opt.risk) { hit = Math.random() < opt.risk.p; if (hit) Object.assign(fx, opt.risk.fx); }
  const items = pcApplyEffects(s, fx);
  if (opt.risk && !hit) items.push({ icon: '🍀', text: '이번에는 큰 확산 없음', tone: 'gain', feel: opt.risk.missText, temp: false });
  s.rt = pcRt(s);
  s.events.done.push(ev.id);
  s.events.lastDay = s.day;
  s.events.flag = { id: ev.id, day: s.day };
  const ok = key === bestKey;
  if (typeof G !== 'undefined' && G.log && G.log.events) {
    G.log.events.push({ day: s.day, id: ev.id, name: ev.name, key, label: opt.label, bestKey, bestLabel: ev.opts[bestKey].label, ok, lesson: ev.lesson, hit: !!hit });
  }
  return { items, ok, bestKey, opt, hit };
}
