// 퀴즈 화면: 집중 모드, 제한 시간 바, 힌트, 채점 결과와 해설
const QUIZ_SECONDS = 25;
let pcQuizTimer = null;

function pcShowQuiz(quiz, onDone) {
  const s = G.s;
  G.quiz = quiz;
  G.hudPrev = { budget: s.budget, trust: s.trust, cap: pcCap(s) }; // 닫을 때 상태바 변화 연출용
  document.body.classList.add('focus');
  const stateHtml = quiz.d.state.map(t => `<span>${t}</span>`).join('');
  const lv = ['', '초급', '중급', '고급'][quiz.def.level];
  $('mbox').className = 'mbox quiz';
  $('mbox').innerHTML = `
    <div><span class="qtag">${lv}</span><span class="qtag" style="background:#334155">${quiz.def.concept}</span></div>
    <div class="qsit"><b>📡 현재 도시 상황</b><br>${stateHtml}</div>
    <div class="qq">${quiz.d.q}</div>
    <div class="timer"><div id="qTimer"></div></div>
    <div id="qOpts">${quiz.opts.map((o, i) => `<button class="opt" data-i="${i}">${'ABCD'[i]}. ${o.t}</button>`).join('')}</div>
    <div id="qHint"></div>
    <div class="btn-row" id="qFoot">${s.hintOff ? '<span class="hint">🙈 힌트를 꺼 둔 상태입니다.</span>' : `<button class="btn" id="qHintBtn">💡 힌트 보기 (토큰 ${s.hints})</button>`}</div>`;
  $('modal').classList.remove('hidden');

  const finish = idx => {
    clearInterval(pcQuizTimer);
    pcQuizResult(quiz, idx, onDone);
  };
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => finish(+b.dataset.i));
  if (!s.hintOff) $('qHintBtn').onclick = () => {
    if (!quiz.hinted && s.hints <= 0) { $('qHint').innerHTML = '<div class="hint">힌트 토큰이 없습니다.</div>'; return; }
    pcQuizHint(s, quiz);
    $('qHint').innerHTML = `<div class="hint">💡 ${quiz.d.hint}</div>`;
    $('qHintBtn').textContent = `💡 힌트 보기 (토큰 ${s.hints})`;
  };

  const t0 = performance.now();
  clearInterval(pcQuizTimer);
  pcQuizTimer = setInterval(() => {
    const left = 1 - (performance.now() - t0) / (QUIZ_SECONDS * 1000);
    const bar = $('qTimer');
    if (!bar) return clearInterval(pcQuizTimer);
    bar.style.width = Math.max(0, left * 100) + '%';
    bar.style.background = left < 0.25 ? '#ef4444' : left < 0.5 ? '#fb923c' : '#22c55e';
    if (left <= 0) finish(-1); // 시간 초과는 오답
  }, 100);
}

// 퀴즈가 발생했을 때: 바로 풀지, 다음에 풀지 고른다
function pcQuizOffer(quiz, onDone, again) {
  G.quiz = quiz;
  document.body.classList.add('focus');
  const lv = ['', '초급', '중급', '고급'][quiz.def.level];
  $('mbox').className = 'mbox quiz offer';
  $('mbox').innerHTML = `<div class="offer-h">📡 상황 퀴즈 ${again ? '다시 제안' : '발생'}</div>
    <div><span class="qtag">${lv}</span><span class="qtag" style="background:#334155">${quiz.def.concept}</span></div>
    <div class="qsit"><b>📡 현재 도시 상황</b><br>${quiz.d.state.map(t => `<span>${t}</span>`).join('')}</div>
    <p>지금 상황에서 <b>${quiz.def.concept}</b> 개념을 묻는 문제입니다. 맞히면 보상, 틀리면 패널티가 있고 제한 시간은 ${QUIZ_SECONDS}초입니다.</p>
    <div class="btn-row"><button class="btn primary big" id="qGo">📝 퀴즈 풀기</button><button class="btn" id="qLater">⏭ 다음에 풀기</button></div>
    <p class="offer-note">${again ? '이번이 마지막 제안입니다. 다시 미루면 하단 버튼에서만 풀 수 있습니다. ' : ''}"다음에 풀기"를 누르면 하단의 [보류한 퀴즈 풀기] 버튼에 보관됩니다. 상황이 바뀌면 사라지고, 보관 중에는 새 퀴즈가 나오지 않습니다.</p>`;
  $('modal').classList.remove('hidden');
  $('qGo').onclick = () => pcShowQuiz(quiz, onDone);
  $('qLater').onclick = () => { pcQuizPostpone(G.s, quiz); pcCloseModal(); onDone(); };
}

// 하단 [보류한 퀴즈 풀기] 버튼
function pcSolvePostponed() {
  const s = G.s, p = s.quiz.postponed;
  if (!p || s.over || !$('modal').classList.contains('hidden')) return;
  const def = PC_QUIZZES.find(q => q.id === p.id);
  if (!pcQuizTriggers(s).has(def.trigger)) {
    s.quiz.postponed = null;
    pcFloat('📝 상황이 바뀌어 보류한 퀴즈가 사라졌습니다', 'loss', innerWidth / 2 - 130, 150);
    pcRender();
    return;
  }
  pcShowQuiz(pcQuizBuild(s, def), () => pcRender());
}
