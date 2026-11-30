// 힌트: 플레이어가 [힌트] 버튼을 누를 때만 뜬다. 정답을 정해 주지 않고, 지금 상황의 사실과
// 고려할 만한 정책의 장단점을 보여 준다. (고급 난이도는 힌트를 끌 수 있다: s.hintOff)
const PC_PROCON = {
  distance: { pro: '접촉 자체를 줄여 R<sub>t</sub>를 가장 크게 낮출 수 있습니다.', con: '매일 시민 신뢰도가 떨어지고 유지비가 듭니다.' },
  mask: { pro: '비용이 적고 시민 부담이 작아 오래 유지하기 좋습니다.', con: '거리두기보다 한 단계당 효과가 작습니다.' },
  test: { pro: '증상 없는 전파자(E2)까지 찾아내 격리하고 신뢰도 부담이 거의 없습니다.', con: '비용이 높은 편입니다.' },
  beds: { pro: '병상이 늘어 입원자가 넘칠 위험이 줄고 사망 위험도 낮아집니다.', con: '감염 확산 자체(R<sub>t</sub>)는 줄이지 못하고, 한번 늘린 병상은 되돌릴 수 없습니다.' },
  vaccine: { pro: '10일 동안 감염될 가능성을 낮춰 줍니다.', con: '가장 비싸고, 단계당 효과는 비교적 작습니다.' },
  campaign: { pro: '신뢰도가 오르고 다른 정책의 효과가 조금 커집니다.', con: '그 자체로는 감염을 줄이지 않습니다.' },
};

// 자동으로 뜨는 조언 문구(브리핑·대응 평가)는 초급에서만 보여 준다. 중급 이상은 💡 힌트를 눌렀을 때만 조언을 본다.
const pcAdviceOn = s => s.diff === 'easy';

// 정책을 쓴다고 가정했을 때의 R_t (상태는 바꾸지 않는다)
function pcRtAfter(s, id) {
  const st = s.pol[id];
  if (st.lvl >= PC_MAX_LVL || id === 'beds') return null;
  st.lvl++; const r = pcRt(s); st.lvl--;
  return r;
}

// 지금 상황과 관련이 큰 정책인지 (정답 추천이 아니라 "고려해 볼 만한가")
function pcHintRelevant(s, id) {
  const cap = pcCap(s), ratio = s.c.H / cap, rising = s.rt > 1.05;
  if (id === 'distance' || id === 'mask') return rising;
  if (id === 'test') return rising && s.c.E2 > s.c.I1 + s.c.I2 || s.rt > 1.2;
  if (id === 'beds') return ratio >= 0.5;
  if (id === 'vaccine') return rising && s.day <= 15 && s.budget >= 200;
  if (id === 'campaign') return s.trust < 60;
  return false;
}

function pcHintCard(s, p) {
  const st = s.pol[p.id], cost = pcCost(s, p), pc = PC_PROCON[p.id], after = pcRtAfter(s, p.id);
  const st1 = st.lvl >= PC_MAX_LVL ? '이미 최대 단계입니다.' : cost > s.budget ? `예산이 부족합니다 (필요 ${cost}).` : `비용 ${cost || '무료'} · 현재 ${st.lvl}단계`;
  const eff = after !== null ? ` · R<sub>t</sub> ${s.rt.toFixed(2)} → 약 ${after.toFixed(2)}` : p.id === 'beds' ? ` · 병상 ${pcCap(s)} → ${pcCap(s) + 10}` : '';
  return `<div class="hcard"><b>${p.icon} ${p.name}</b><small>${st1}${eff}</small>
    <div class="pro">👍 ${pc.pro}</div><div class="con">👎 ${pc.con}</div></div>`;
}

function pcHints() {
  const s = G.s;
  if (s.hintOff) return;
  const c = pcRound(s.c), cap = pcCap(s), ratio = s.c.H / cap, [rl] = rtState(s.rt);
  const prev = s.history[s.history.length - 2], trend = prev ? Math.round(s.newInf) - Math.round(prev.newInf) : 0;
  const facts = [
    `R<sub>t</sub>는 <b>${s.rt.toFixed(2)}</b>로 <b>${rl}</b> 상태입니다 (어제 ${s.prevRt.toFixed(2)}).`,
    `병상 사용률은 <b>${Math.round(ratio * 100)}%</b> (${c.H}/${cap}명)이고, 오늘 신규 감염자는 ${Math.round(s.newInf)}명입니다${prev ? ` (어제보다 ${trend >= 0 ? '+' : ''}${trend}명)` : ''}.`,
    c.E2 > c.I1 + c.I2 ? '증상이 있는 사람보다 <b>증상 없이 전파하는 사람(E2)</b>이 더 많습니다.' : '증상 없는 전파자(E2)는 증상자보다 많지 않습니다.',
    `시민 신뢰도 ${Math.round(s.trust)}, 예산 ${Math.round(s.budget)}.`,
  ];
  const ps = PC_POLICIES.filter(p => pcAllowed(s, p.id)), rel = ps.filter(p => pcHintRelevant(s, p.id)), rest = ps.filter(p => !rel.includes(p));
  pcModal(`<h2>💡 힌트 · ${Math.min(s.day, PC.DAYS)}일차</h2>
    <p class="hnote">정답이 아니라 판단 재료입니다. 무엇을 할지는 직접 정하세요.</p>
    <h3>지금 상황</h3><ul>${facts.map(f => `<li>${f}</li>`).join('')}</ul>
    <h3>${rel.length ? '고려해 볼 수 있는 정책' : '지금 눈에 띄는 위험 신호는 없습니다'}</h3>
    ${rel.map(p => pcHintCard(s, p)).join('') || '<p>정책을 새로 쓰지 않고 지켜보는 것도 선택지입니다. 예산을 아끼는 대신, 확산이 시작되면 대응이 늦어질 수 있습니다.</p>'}
    ${rest.length ? `<details class="more"><summary>그 밖의 정책 ${rest.length}개 보기</summary>${rest.map(p => pcHintCard(s, p)).join('')}</details>` : ''}
    <div class="btn-row"><button class="btn primary" onclick="pcCloseModal()">닫기</button></div>`);
}

// 고급 난이도: 힌트 끄기/켜기. 끄면 힌트 버튼, 퀴즈 힌트, 브리핑·평가의 조언 문구가 모두 숨겨진다.
function pcHintToggle() { G.s.hintOff = !G.s.hintOff; pcRender(); }
