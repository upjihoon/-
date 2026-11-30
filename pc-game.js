// 메인 게임 화면: 상태 표시, 정책 카드, 하루 진행, 효과 연출
function pcFloat(text, tone, x, y) {
  const el = document.createElement('div');
  el.className = 'float ' + tone;
  el.textContent = text;
  el.style.left = Math.max(8, Math.min(innerWidth - 120, x)) + 'px';
  el.style.top = y + 'px';
  $('fx').appendChild(el);
  setTimeout(() => el.remove(), 1600);
}
function pcPenaltyFx() {
  const app = $('app');
  app.classList.remove('shake', 'flash-red'); void app.offsetWidth;
  app.classList.add('shake', 'flash-red');
  setTimeout(() => app.classList.remove('shake', 'flash-red'), 700);
}
function pcGoldFlash() {
  const box = $('mbox');
  box.style.boxShadow = '0 0 60px rgba(251,191,36,.7)';
  setTimeout(() => box.style.boxShadow = '', 900);
}

// mode: 'tutorial' | 'practice' | 없음(실제 게임). 클릭 이벤트가 넘어와도 실제 게임으로 시작한다.
function pcStartGame(o) {
  const mode = (o && o.mode) || 'real';
  G.s = pcNew(mode === 'tutorial' ? 'easy' : G.diff);
  G.s.practice = mode !== 'real'; // 연습·튜토리얼은 랭킹에 올리지 않는다
  G.quiz = null;
  G.prev = null;
  G.evals = [];
  G.log = { decisions: [], policies: [], quizzes: [], events: [] };
  pcCloseModal();
  pcShow('scr-game');
  G.showDesc = G.s.diff === 'easy';       // 초급은 정책 설명을 켠 채 시작
  $('moreStats').open = G.s.diff === 'hard'; // 고급은 세부 통계를 펼친 채 시작
  pcCityEnsureGame();
  pcRender();
  if (mode === 'tutorial') { G.tut = { i: 0 }; pcTutGo(0); } else pcTutEnd();
}

const rtState = rt => rt > 1.05 ? ['유행 증가', 'red'] : rt >= 0.95 ? ['유행 유지', 'orange'] : ['유행 감소', 'green'];

function pcRender() {
  const s = G.s, c = pcRound(s.c), cap = pcCap(s), rk = pcRisk(s);
  const [rl, rtone] = rtState(s.rt);
  const over = s.c.H > cap, hr = s.c.H / cap;
  const infected = c.E1 + c.E2 + c.I1 + c.I2 + c.H;
  const dayShown = Math.min(s.day, PC.DAYS);
  const hp = G.hudPrev, now = { budget: s.budget, trust: s.trust, cap };
  const flash = k => !hp || !k ? '' : now[k] > hp[k] ? 'hup' : now[k] < hp[k] ? 'hdn' : '';
  const hrPct = Math.round(hr * 100);
  const hosp = over ? ['🚨', '초과', 'red'] : hr >= 0.8 ? ['🚨', '포화 임박', 'red'] : hr >= 0.6 ? ['⚠️', '주의', 'orange'] : ['✅', '여유', 'green'];
  const trustSt = s.trust < 30 ? ['🚨', '위기', 'red'] : s.trust < 50 ? ['⚠️', '낮음', 'orange'] : ['✅', '양호', 'green'];
  const rtIcon = { red: '🔺', orange: '➖', green: '🔻' }[rtone];
  // 핵심 지표 4개(크게)를 먼저, 보조 지표 3개(작게)를 아래에 둔다. 위험 상태는 색 + 아이콘 + 글자로 함께 표시한다.
  $('hud').innerHTML = [
    ['key', '신규 감염자 (오늘)' + pcTip('newinf'), `${Math.round(s.newInf)}명`, 'gold', '', `누적 ${Math.round(s.cumInf).toLocaleString()}명`],
    ['key', '재생산지수 R<sub>t</sub>' + pcTip('rt'), s.rt.toFixed(2), rtone, '', `${rtIcon} ${rl}`],
    ['key', '병상 사용률' + pcTip('beds'), `${hrPct}%`, hosp[2], 'cap', `${hosp[0]} ${hosp[1]} · ${c.H}/${cap}명`],
    ['key', '예산', `💰 ${Math.round(s.budget)}`, s.budget < 100 ? 'orange' : 'gold', 'budget', s.budget < 100 ? '⚠️ 부족' : '✅ 사용 가능'],
    ['sub', `날짜 · ${s.dc.icon} ${s.dc.name}${s.practice ? ' · 🧪연습' : ''}`, `${dayShown} / ${PC.DAYS}일차`, '', '', ''],
    ['sub', '시민 신뢰도' + pcTip('trust'), `🤝 ${Math.round(s.trust)}`, trustSt[2], 'trust', `${trustSt[0]} ${trustSt[1]}`],
    ['sub', '도시 위험도', `${rk.icon} ${rk.label}`, rk.tone, '', rk.lvl === 3 ? '의료체계 붕괴 위험' : rk.lvl === 2 ? '확산·병상 부담 증가' : '통제 가능'],
  ].map(([cl, a, b, t, k, sm]) => `<div class="${cl} ${flash(k)}"><span>${a}</span><b class="${t}">${b}</b>${sm ? `<small class="${t}">${sm}</small>` : ''}</div>`).join('');

  const fx = [];
  if (over) fx.push('<div class="warn">⚠ 의료 용량 초과: 치료가 지연되고 사망 위험이 올라갑니다.</div>');
  if (s.warn) fx.push(`<div class="warn">${s.warn}</div>`);
  if (s.buff.days > 0) fx.push(`<div class="gain">✨ 정책 효과 +${Math.round(s.buff.bonus * 100)}% (${s.buff.days}일)</div>`);
  if (s.slow.days > 0) fx.push(`<div class="gain">🛡 감염 확산 속도 감소 (${s.slow.days}일)</div>`);
  if (s.pen.infDays > 0) fx.push('<div class="warn">신규 감염 증가율 상승 중</div>');
  if (s.pen.e2Days > 0) fx.push(s.pen.e2Mult < 1 ? `<div class="gain">🧪 E2 전파 감소 중 (${s.pen.e2Days}일)</div>` : '<div class="warn">E2 전파 증가 중</div>');
  if (s.death.days > 0) fx.push(`<div class="${s.death.mult < 1 ? 'gain' : 'warn'}">🩺 사망 위험 ${s.death.mult < 1 ? '감소' : '증가'} 중 (${s.death.days}일)</div>`);
  if (s.quiz.postponed) fx.push('<div>📝 보류한 퀴즈가 있습니다 (하단 버튼)</div>');
  for (const id of Object.keys(s.free)) fx.push(`<div class="gain">🎁 ${PC_POLICIES.find(p => p.id === id).name} 1회 무료</div>`);
  if (s.costMult > 1) fx.push('<div class="warn">다음 정책 비용 증가</div>');
  $('colLeft').innerHTML = `<h2>도시 상황</h2>
    <div class="risk ${rk.tone}">${rk.icon} 위험 단계: ${rk.label}<small>${rk.lvl === 3 ? '의료체계 붕괴 위험' : rk.lvl === 2 ? '확산 또는 병상 부담 증가' : '통제 가능한 수준'}</small></div>
    <div class="nums"><div><span>감염자</span><b class="red">${infected}</b></div><div><span>입원자</span><b class="blue">${c.H}</b></div><div><span>사망자</span><b>${c.D}</b></div></div>
    <h2 style="margin-top:12px">진행 중인 효과·이벤트</h2>
    <div class="efx">${fx.join('') || '<div>진행 중인 이벤트가 없습니다.</div>'}</div>`;
  $('colLeft').innerHTML += pcRenderOps(s, pcEvaluate(s, G.prev), G.evals);

  $('trend').innerHTML = `<div><span>신규 감염자(오늘)</span><b class="gold">${Math.round(s.newInf)}명</b></div>
    <div><span>누적 감염 / 누적 사망</span><b>${Math.round(s.cumInf)} / ${c.D}</b></div>
    <div><span>유행 상태</span><b class="${rtone}">${rl}</b></div>`;
  const names = { S: '감수성', E1: '잠복', E2: '무증상', I1: '경증', I2: '중증', H: '입원', R: '회복', D: '사망' };
  $('strip').innerHTML = PC_KEYS.map(k => `<div>${k}·${names[k]}${k === 'E1' ? pcTip('incub') : k === 'E2' ? pcTip('asym') : ''}<b>${c[k].toLocaleString()}</b></div>`).join('')
    + `<div>합계<b>${PC_KEYS.reduce((a, k) => a + c[k], 0).toLocaleString()}</b></div>`;

  $('cards').innerHTML = PC_POLICIES.filter(p => pcAllowed(s, p.id)).map(p => {
    const st = s.pol[p.id], cost = pcCost(s, p), full = st.lvl >= PC_MAX_LVL;
    const pips = [1, 2, 3].map(i => `<span class="pip ${st.lvl >= i ? 'on' : ''}"></span>`).join('');
    const left = st.lvl > 0 && isFinite(st.left) ? ` · ${st.left}일 남음` : st.lvl > 0 ? ' · 영구' : '';
    return `<div class="pcard ${st.lvl ? 'active' : ''}"><div class="t"><span>${p.icon} ${p.name}</span>
      <span class="cost ${cost === 0 ? 'free' : ''}">${cost === 0 ? '무료' : '💰 ' + cost}</span></div>
      ${G.showDesc ? `<div class="d">${p.desc}</div>` : ''}<div class="e">${p.effect}</div>
      <div class="f"><div class="pips">${pips}<span>${st.lvl}단계${left}</span></div>
      <button class="btn primary" data-pol="${p.id}" ${full || s.over ? 'disabled' : ''}>${full ? '최대' : '사용'}</button></div></div>`;
  }).join('');
  document.querySelectorAll('[data-pol]').forEach(b => b.onclick = e => pcUse(b.dataset.pol, e));
  $('btnDay').disabled = s.over;
  $('btnQuiz').classList.toggle('hidden', !s.quiz.postponed);
  $('btnAnalyze').classList.toggle('hidden', !!s.hintOff);
  $('btnHint').classList.toggle('hidden', s.diff !== 'hard');
  $('btnHint').textContent = s.hintOff ? '💡 힌트 켜기' : '🙈 힌트 끄기';
  $('btnDesc').textContent = G.showDesc ? 'ℹ️ 설명 끄기' : 'ℹ️ 설명 켜기';
  pcCityApply(s);
  if (G.tut) pcTutHighlight();
}

function pcUse(id, e) {
  const r = pcUsePolicy(G.s, id), rect = e.target.getBoundingClientRect();
  if (!r.ok) { pcFloat(r.msg, 'loss', rect.left - 120, rect.top - 10); pcPenaltyFx(); return; }
  if (G.log) G.log.policies.push({ day: G.s.day, id, lvl: G.s.pol[id].lvl, cost: r.cost });
  pcFloat(r.cost ? `-${r.cost} 예산` : '무료 사용', r.cost ? 'loss' : 'gain', rect.left - 20, rect.top - 10);
  if (r.trustGain) {
    pcFloat(`신뢰도 +${r.trustGain}`, 'gain', rect.left - 20, rect.top - 40);
    pcPopup('gain', '홍보 캠페인 효과', [`시민 신뢰도 +${r.trustGain}`, '정책 효과 +10%']);
  }
  pcRender();
  pcTutEvent('policy');
}

function pcAdvance() {
  const s = G.s;
  if (s.over || !$('modal').classList.contains('hidden')) return;
  const wasOver = s.c.H > pcCap(s);
  pcLogDecision(s);
  s.warn = '';
  G.prev = { trust: s.trust, rt: s.rt, H: s.c.H };
  pcStep(s);
  const ev = pcEvaluate(s, G.prev);
  G.evals.push({ day: s.day - 1, tone: ev.tone, head: ev.head });
  pcRender();
  pcCityDayCycle(G.city);
  if (!wasOver && s.c.H > pcCap(s)) {
    pcPenaltyFx();
    pcPopup('loss', '의료 용량 초과!', ['치료 지연 발생', '사망 위험 증가']);
  }
  const next = () => { pcRender(); if (s.over) pcEnd(); };
  const quizStep = () => { // 이벤트 → 퀴즈 순서 (이벤트를 해결한 직후 후속 퀴즈가 나올 수 있다)
    const r = pcQuizNext(s);
    if (r && r.expired) pcFloat('📝 상황이 바뀌어 보류한 퀴즈가 사라졌습니다', 'loss', innerWidth / 2 - 130, 150);
    if (r && r.quiz) setTimeout(() => pcQuizOffer(r.quiz, next, r.again), 350);
    else next();
  };
  if (G.tut) { next(); pcTutEvent('day'); return; } // 튜토리얼에서는 이벤트·퀴즈를 건너뛴다
  const evt = pcEventPick(s);
  if (evt) setTimeout(() => pcShowEvent(evt, quizStep), 350);
  else quizStep();
}

function pcEnd() { pcShowResult(); }

function pcReview() {
  const s = G.s;
  const rows = PC_POLICIES.filter(p => pcAllowed(s, p.id)).map(p => {
    const st = s.pol[p.id];
    return `<div class="pcard ${st.lvl ? 'active' : ''}"><div class="t"><span>${p.icon} ${p.name}</span><span>${st.lvl}단계</span></div>
      <div class="f"><div class="pips">${isFinite(st.left) && st.lvl ? st.left + '일 남음' : st.lvl ? '영구' : '미적용'}</div>
      <div><button class="btn" data-relax="${p.id}" ${st.lvl && p.id !== 'beds' ? '' : 'disabled'}>완화</button>
      <button class="btn primary" data-up="${p.id}" ${st.lvl >= PC_MAX_LVL ? 'disabled' : ''}>강화 (${pcCost(s, p) || '무료'})</button></div></div></div>`;
  }).join('');
  pcModal(`<h2>정책 검토</h2><p>현재 적용 중인 정책을 강화하거나 완화합니다. 완화해도 지출은 환급되지 않습니다.</p>${rows}
    <div class="btn-row"><button class="btn primary" onclick="pcCloseModal()">닫기</button></div>`);
  document.querySelectorAll('[data-up]').forEach(b => b.onclick = e => { pcUse(b.dataset.up, e); pcReview(); });
  document.querySelectorAll('[data-relax]').forEach(b => b.onclick = () => { pcRelax(s, b.dataset.relax); pcRender(); pcReview(); });
}

window.addEventListener('DOMContentLoaded', () => {
  pcInitStart();
  $('btnDay').onclick = pcAdvance;
  $('btnReview').onclick = pcReview;
  $('btnAnalyze').onclick = pcHints;
  $('btnHint').onclick = pcHintToggle;
  $('btnHelp').onclick = pcHowTo;
  $('btnQuiz').onclick = pcSolvePostponed;
  $('btnDesc').onclick = () => { G.showDesc = !G.showDesc; if (G.s) pcRender(); };
});
