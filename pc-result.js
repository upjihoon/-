// 결과 화면: 등급·점수, 핵심 지표, 선택 복기(별로였던 선택 vs 최선), 학습 성취도, 랭킹 자리
const pcEsc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PC_GRADE_TEXT = {
  S: '감염병 확산과 사회적 비용을 모두 효과적으로 관리했습니다.', A: '전반적으로 안정적인 대응이었습니다.',
  B: '일부 문제가 있었지만 도시 운영에 성공했습니다.', C: '의료 용량 초과 또는 신뢰도 하락이 반복되었습니다.',
  F: '도시의 의료체계가 붕괴했거나 대응에 실패했습니다.',
};

// 하루를 넘기기 직전의 판단 상황을 기록한다 (정책을 고른 뒤의 단계 포함)
function pcLogDecision(s) {
  if (!G.log) return;
  const lvls = {};
  for (const id of PC_POL_IDS) lvls[id] = s.pol[id].lvl;
  G.log.decisions.push({ day: s.day, rt: s.rt, hr: s.c.H / pcCap(s), H: s.c.H, cap: pcCap(s), trust: s.trust, budget: s.budget, E2: s.c.E2, lvls });
}

function pcShowResult() {
  const s = G.s, fb = pcFeedback(s, G.log), c = pcRound(s.c);
  G.result = fb;
  pcCloseModal();
  const tile = (a, b, t) => `<div><span>${a}</span><b class="${t || ''}">${b}</b></div>`;
  const parts = fb.parts.map(([n, v, max]) => `<div class="frow"><span>${n}</span><div class="fbar"><div class="ffill ${v / max >= 0.6 ? 'gain' : 'loss'}" style="width:${v / max * 100}%"></div></div><b>${v.toFixed(1)}/${max}</b></div>`).join('');
  const bp = fb.best
    ? `<b>${PC_POLICIES.find(p => p.id === fb.best.id).icon} ${pcName(fb.best.id)}</b><p>${fb.best.days}일 적용${PC_COEF[fb.best.id] && fb.best.id !== 'beds' ? `, 추정 평균 R<sub>t</sub> −${fb.best.avg}%` : ''}${fb.best.id === 'beds' ? `, 병상 +${s.bedsAdd}` : ''}</p>`
    : '<b>없음</b><p>사용한 정책이 없습니다.</p>';
  const big = fb.biggest ? `<b>${pcEsc(fb.biggest.title)}</b><p>${pcEsc(fb.biggest.choice)}</p>` : '<b>큰 실수 없음</b><p>눈에 띄는 대응 실수가 없었습니다.</p>';
  const review = fb.mistakes.slice(0, 3).map(m => `<div class="rev"><div class="rev-t">⚠ ${pcEsc(m.title)}${m.day ? ` · ${m.day}일차` : ''}</div>
    <div class="rev-bad"><small>별로였던 선택</small>${pcEsc(m.choice)}</div><div class="rev-good"><small>최선의 선택</small>${pcEsc(m.best)}</div>
    <div class="rev-why">💡 ${pcEsc(m.why)}</div></div>`).join('') || '<p>복기할 만큼 큰 실수가 없었습니다. 훌륭합니다.</p>';
  const goods = fb.goods.map(g => `<li>${pcEsc(g)}</li>`).join('');
  const evs = (G.log.events || []).map(e => `<div class="evrow ${e.ok ? 'ok' : 'ng'}">${e.ok ? '✔' : '✖'} ${e.day}일차 ${pcEsc(e.name)} → <b>${pcEsc(e.key + '. ' + e.label)}</b>${e.ok ? '' : ` <small>(더 나은 선택: ${pcEsc(e.bestKey + '. ' + e.bestLabel)})</small>`}</div>`).join('');
  const L = fb.learn;
  const learn = L.asked ? `<p>맞힌 퀴즈 <b class="gold">${s.quiz.right}</b> · 틀린 퀴즈 <b class="red">${s.quiz.wrong}</b> · 최종 학습 점수 <b>${L.score}점</b>${s.quiz.skipped ? ` · 다음에 풀기 ${s.quiz.skipped}회` : ''}</p>
    <p>가장 잘 이해한 개념: <b class="green">${L.best ? pcEsc(L.best.name) : '아직 없음'}</b> · 자주 틀린 개념: <b class="red">${L.weak.length ? L.weak.map(w => pcEsc(w.name) + '(' + w.w + ')').join(', ') : '없음'}</b></p>`
    : '<p>이번 판에는 출제된 퀴즈가 없어 학습 성취도를 계산하지 못했습니다.</p>';
  const qr = fb.quizReview.map(q => `<details class="qrev ${q.ok ? 'ok' : 'ng'}"><summary>${q.ok ? '✔' : '✖'} ${q.day}일차 · ${pcEsc(q.concept)}</summary>
    <p><b>내 선택</b> ${pcEsc(q.chosen)}</p><p><b>정답</b> ${pcEsc(q.correct)}</p><p>${pcEsc(q.why)}</p></details>`).join('');

  $('scr-result').innerHTML = `<div class="rwrap">
    <div class="rhead g${fb.grade}"><div class="bigG">${fb.grade}<small>등급</small></div><div><h1>${fb.survived ? '30일 작전 종료' : '작전 실패'}</h1>
      <p>${PC_GRADE_TEXT[fb.grade]}</p><b class="score">최종 점수 ${fb.score} / 1000</b>${fb.collapsed ? '<p class="red">의료체계 붕괴 또는 신뢰도 0으로 F등급입니다.</p>' : ''}</div></div>
    <div class="rstats">${tile('도시 생존', fb.survived ? '유지됨' : '실패', fb.survived ? 'green' : 'red')}${tile('누적 감염자', Math.round(s.cumInf).toLocaleString())}${tile('누적 사망자', c.D, c.D ? 'red' : '')}
      ${tile('의료 용량 초과', s.overloadDays + '일', s.overloadDays ? 'red' : 'green')}${tile('최저 신뢰도', Math.round(s.minTrust))}${tile('사용한 예산', Math.round(s.spent))}</div>
    <div class="rbox"><h3>점수 구성</h3>${parts}</div>
    <div class="rgrid"><div class="rbox"><h3>🏅 가장 효과적이었던 정책</h3>${bp}</div><div class="rbox bad"><h3>⛔ 가장 큰 실수</h3>${big}</div></div>
    <div class="rbox"><h3>선택 복기 · 별로였던 선택과 최선의 선택</h3>${review}${goods ? `<h4>잘한 선택</h4><ul class="goodl">${goods}</ul>` : ''}${evs ? `<h4>이벤트 대응</h4>${evs}` : ''}</div>
    <div class="rbox"><h3>학습 성취도</h3>${learn}${qr ? `<h4>퀴즈 복기 (오답 먼저)</h4>${qr}` : ''}</div>
    <div class="rbox" id="reviewBox"></div>
    <div class="rbox" id="rankBox"></div>
    <div class="btn-row"><button class="btn primary big" id="rAgain">다시 플레이</button><button class="btn" id="rHome">시작 화면</button></div></div>`;
  $('rAgain').onclick = () => pcStartGame(s.practice ? { mode: 'practice' } : undefined);
  $('rHome').onclick = () => pcShow('scr-start');
  pcShow('scr-result');
  pcReviewInit(s);
  if (typeof pcRankInit === 'function') pcRankInit(fb, s, c);
}
