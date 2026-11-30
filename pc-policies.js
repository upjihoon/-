// 정책 카드: 한 번 사용하면 예산을 쓰고 단계가 오른다. 효과는 duration일 동안 유지된다.
const PC_MAX_LVL = 3;
const PC_POLICIES = [
  { id: 'distance', icon: '🏙️', name: '사회적 거리두기', cost: 80, dur: 7,
    desc: '모임과 이동을 제한해 하루 접촉 수를 줄입니다.',
    effect: '접촉 수 -20%/단계 · 매일 신뢰도 -1.2, 유지비 -10 (7일)' },
  { id: 'mask', icon: '😷', name: '마스크와 환기', cost: 50, dur: 7,
    desc: '실내 마스크 착용과 환기로 접촉당 전파 확률을 낮춥니다.',
    effect: '전파 확률 -15%/단계 (7일)' },
  { id: 'test', icon: '🧪', name: '검사 및 격리', cost: 100, dur: 7,
    desc: '무증상·경증 감염자를 찾아내 격리해 실제 전파 기회를 줄입니다.',
    effect: 'E2·I1 전파 -20%/단계 (7일)' },
  { id: 'beds', icon: '🏥', name: '병상 확충', cost: 60, dur: Infinity,
    desc: '임시 병상과 인력을 확보해 의료 용량을 늘립니다.',
    effect: '병상 +10개/단계 (영구)' },
  { id: 'vaccine', icon: '💉', name: '예방접종', cost: 150, dur: 10,
    desc: '접종으로 감수성자가 감염될 가능성을 낮춥니다.',
    effect: '감염 가능성 -12%/단계 (10일)' },
  { id: 'campaign', icon: '📢', name: '시민 홍보 캠페인', cost: 60, dur: 7,
    desc: '방역 수칙 참여를 이끌어 신뢰도를 올리고 다른 정책 효과를 높입니다.',
    effect: '신뢰도 +8 · 정책 효과 +10% (7일)' },
];

function pcCost(s, p) {
  if (s.free[p.id]) return 0;
  return Math.round(p.cost * s.costMult);
}

// 정책 사용. 성공 여부와 메시지를 돌려준다.
function pcUsePolicy(s, id) {
  const p = PC_POLICIES.find(x => x.id === id), st = s.pol[id];
  if (s.over) return { ok: false, msg: '게임이 끝났습니다.' };
  if (!pcAllowed(s, id)) return { ok: false, msg: `${p.name}은(는) 이 난이도에서 쓸 수 없습니다.` };
  if (st.lvl >= PC_MAX_LVL) return { ok: false, msg: `${p.name}은(는) 이미 최대 단계입니다.` };
  const cost = pcCost(s, p);
  if (cost > s.budget) return { ok: false, msg: `예산이 부족합니다. (필요 ${cost})` };
  s.budget -= cost;
  s.spent += cost;
  s.costMult = 1; // 오답으로 올랐던 비용은 다음 사용 한 번에만 적용
  delete s.free[id];
  st.lvl++;
  st.left = p.dur;
  if (id === 'beds') s.bedsAdd += 10;
  if (id === 'campaign') s.trust = Math.min(100, s.trust + 8);
  s.lastUsed = id;
  s.rt = pcRt(s);
  return { ok: true, cost, msg: `${p.name} ${st.lvl}단계 적용`, trustGain: id === 'campaign' ? 8 : 0 };
}

// 단계 강화/완화: 완화는 비용 없이 한 단계 낮춘다 (환급 없음)
function pcRelax(s, id) {
  const st = s.pol[id];
  if (st.lvl <= 0 || id === 'beds') return false;
  st.lvl--;
  if (st.lvl === 0) st.left = 0;
  s.rt = pcRt(s);
  return true;
}
