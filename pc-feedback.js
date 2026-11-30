// 결과 분석: 점수·등급, 가장 효과적이었던 정책, 별로였던 선택과 최선의 선택, 학습 성취도 (화면과 분리된 계산)
const PC_COEF = { distance: 0.20, mask: 0.15, test: 0.20, vaccine: 0.12, beds: 0.08, campaign: 0.05 };
const PC_SUPPRESS = ['distance', 'mask', 'test', 'vaccine'];
const pcClamp = x => Math.max(0, Math.min(1, x));
const pcName = id => PC_POLICIES.find(p => p.id === id).name;

// 점수(100점 만점): 의료 30 + 감염 억제 25 + 사망 15 + 신뢰도 15 + 예산 5 + 퀴즈 10, 표시는 10배(0~1000)
function pcScore(s) {
  const q = s.quiz, asked = q.right + q.wrong;
  const parts = [
    ['의료체계 안정', 30 * (1 - Math.min(1, s.overloadDays / 5)), 30],
    ['감염 억제', 25 * pcClamp(1 - s.cumInf / 1300), 25],
    ['사망 최소화', 15 * pcClamp(1 - s.c.D / 10), 15],
    ['시민 신뢰도', 15 * (0.5 * s.minTrust + 0.5 * s.trust) / 100, 15],
    ['예산 관리', 5 * pcClamp(s.budget / 1750), 5],
    ['퀴즈 판단', asked ? 10 * pcClamp((q.right - 0.5 * q.wrong) / Math.max(4, asked)) : 0, 10],
  ];
  const pct = parts.reduce((a, p) => a + p[1], 0);
  const collapsed = s.overloadDays >= 10 || s.trust <= 0; // 의료체계 붕괴 또는 신뢰도 0
  const grade = collapsed ? 'F' : pct >= 90 ? 'S' : pct >= 75 ? 'A' : pct >= 60 ? 'B' : pct >= 40 ? 'C' : 'F';
  return { parts, pct, score: Math.round(pct * 10), grade, collapsed };
}

// 정책별 추정 효과: 적용 일수와 단계로 평균 R_t 감소율을 어림한다
function pcBestPolicy(s, log) {
  let best = null;
  for (const id of PC_POL_IDS) {
    let days = 0, sum = 0;
    for (const d of log.decisions) { const l = d.lvls[id] || 0; if (l) days++; sum += PC_COEF[id] * l; }
    if (sum > 0 && (!best || sum > best.sum)) best = { id, days, sum, avg: Math.round(sum / Math.max(1, log.decisions.length) * 100) };
  }
  return best;
}

function pcGrowth(hist, from, to) { // 해당 기간 현재 감염자의 하루 평균 증가율(%)
  let a = 0, n = 0;
  for (let d = from; d <= to && d < hist.length; d++) if (hist[d - 1] && hist[d - 1].inf > 0) { a += hist[d].inf / hist[d - 1].inf; n++; }
  return n ? Math.round((a / n - 1) * 100) : 0;
}

function pcMistakes(s, log) {
  const out = [], dec = log.decisions, hist = s.history, q = s.quiz;
  // 1) 확산 중인데 억제 정책 없이 넘긴 날
  const late = dec.filter(d => d.rt > 1.2 && PC_SUPPRESS.every(k => !d.lvls[k]));
  if (late.length) {
    const d0 = late[0].day, g = pcGrowth(hist, d0, d0 + late.length);
    out.push({ sev: 10 + 3 * late.length, day: d0, title: '확산 중 대응 공백',
      choice: `${d0}일차에 R_t ${late[0].rt.toFixed(2)}인데 억제 정책이 하나도 없는 채로 하루를 넘겼고, 이런 날이 ${late.length}일 있었습니다.`,
      best: `${d0}일차에 마스크와 환기 + 검사 및 격리를 먼저 사용하기 (합계 150).`,
      why: `R_t가 1보다 큰 날 하루를 늦출 때마다 감염자가 약 ${g}%씩 늘어 정점이 높아집니다.` });
  }
  // 2) 의료 용량 초과
  if (s.overloadDays > 0) {
    const i = hist.findIndex(p => p.hosp > p.cap), d1 = Math.min(PC.DAYS, i + 1);
    const d60 = (dec.find(d => d.hr >= 0.6) || {}).day;
    const bedsBefore = log.policies.some(p => p.id === 'beds' && p.day < d1);
    out.push({ sev: 20 + 4 * s.overloadDays, day: d1, title: '의료 용량 초과',
      choice: `${d1}일차에 입원자가 병상을 넘었고 초과 상태가 총 ${s.overloadDays}일 이어졌습니다.${bedsBefore ? '' : ' 그 전에 병상 확충은 한 번도 쓰지 않았습니다.'}`,
      best: d60 ? `병상 사용률이 60%를 넘은 ${d60}일차에 병상 확충(+10병상)과 확산 억제 정책을 함께 시작하기.` : '병상 사용률이 60%에 닿기 전에 병상 확충과 확산 억제를 함께 시작하기.',
      why: '입원은 감염보다 며칠 늦게 나타나므로 초과 후에 대응하면 이미 치료 지연과 사망 위험이 올라간 상태입니다.' });
  }
  // 3) 시민 신뢰도 하락
  if (s.minTrust < 40) {
    const d3 = dec.filter(d => (d.lvls.distance || 0) >= 3).length;
    out.push({ sev: 15 + (40 - s.minTrust) / 2, day: (dec.find(d => d.trust < 40) || {}).day || 0, title: '시민 신뢰도 하락',
      choice: `신뢰도가 최저 ${Math.round(s.minTrust)}까지 떨어졌습니다.${d3 ? ` 거리두기 3단계를 ${d3}일 유지했습니다.` : ''}`,
      best: 'R_t가 1 아래로 내려가면 거리두기를 한 단계 낮추고, 홍보 캠페인(+8)과 마스크·검사로 효과를 이어가기.',
      why: '거리두기는 매일 신뢰도를 깎고 신뢰도가 0이 되면 작전이 실패합니다.' });
  }
  // 4) 같은 개념 반복 오답
  for (const [name, v] of Object.entries(q.by)) if (v.w >= 2) {
    const last = log.quizzes.filter(x => x.concept === name && !x.ok).pop();
    out.push({ sev: 8 + 3 * v.w, day: last ? last.day : 0, title: `'${name}' 개념 반복 오답`, choice: `'${name}' 퀴즈를 ${v.w}번 틀렸습니다.`,
      best: last ? last.next : '해설의 "다음에 비슷한 상황이라면" 요령을 다시 읽기.', why: '같은 개념을 반복해서 틀리면 같은 상황에서 같은 판단 실수가 반복됩니다.' });
  }
  // 5) 예산을 쓰지 않고 남김
  if (s.budget > 1400 && s.cumInf > 600) out.push({ sev: 6, day: 0, title: '예산 미사용',
    choice: `감염자가 ${Math.round(s.cumInf)}명으로 늘어나는 동안 예산 ${Math.round(s.budget)}을 쓰지 않고 남겼습니다.`,
    best: '위기 전에 병상 확충과 검사 및 격리에 선투자하기.', why: '예산은 쌓아 두는 점수가 아니라 확산을 늦추는 데 쓰라고 있는 자원입니다.' });
  // 6) 이벤트에서 더 나은 선택이 있었던 경우
  for (const e of (log.events || [])) if (!e.ok) out.push({ sev: e.id === 'beds' ? 22 : e.id === 'e2' ? 14 : 10, day: e.day, title: `이벤트 '${e.name}'`,
    choice: `${e.day}일차에 "${e.label}"을 선택했습니다.${e.hit ? ' 실제로 신규 감염이 늘어났습니다.' : ''}`, best: `"${e.bestLabel}"을 선택하기.`, why: e.lesson });
  return out.sort((a, b) => b.sev - a.sev);
}

function pcGoods(s, log) {
  const out = [], dec = log.decisions, first = dec.find(d => d.rt > 1.2);
  const early = first && PC_SUPPRESS.some(k => first.lvls[k]);
  if (early) out.push(`${first.day}일차 R_t ${first.rt.toFixed(2)}일 때 바로 억제 정책을 사용해 초기 확산을 눌렀습니다.`);
  if (s.overloadDays === 0) out.push('입원자를 끝까지 병상 용량 안에 유지해 의료체계를 지켰습니다.');
  const low = dec.find(d => d.rt < 1);
  if (low) out.push(`${low.day}일차에 R_t를 1 아래로 내려 유행을 감소세로 돌렸습니다.`);
  if (s.minTrust >= 50) out.push(`시민 신뢰도를 최저 ${Math.round(s.minTrust)}로 유지해 정책 비용을 관리했습니다.`);
  if (s.quiz.right >= 3 && s.quiz.right > s.quiz.wrong) out.push(`상황 퀴즈 ${s.quiz.right}개를 맞혀 판단 근거를 정확히 읽었습니다.`);
  const evOk = (log.events || []).filter(e => e.ok);
  if (evOk.length) out.unshift(`이벤트 ${evOk.length}번에서 최선의 선택을 했습니다 (${evOk.map(e => e.name).join(', ')}).`);
  return out.slice(0, 3);
}

function pcFeedback(s, log) {
  const sc = pcScore(s), st = pcConceptStats(s), q = s.quiz, asked = q.right + q.wrong;
  const mistakes = pcMistakes(s, log);
  return {
    ...sc, survived: s.trust > 0 && !sc.collapsed, best: pcBestPolicy(s, log), mistakes, goods: pcGoods(s, log),
    biggest: mistakes[0] || null,
    learn: { score: asked ? Math.round(100 * q.right / asked) : null, best: st.best, weak: st.weak, asked },
    quizReview: log.quizzes.slice().sort((a, b) => a.ok - b.ok),
  };
}
