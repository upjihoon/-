// 퀴즈 결과 연출: 정답은 금색 보상 연출, 오답은 경고 연출. 변화가 눈에 보이도록 전/후 수치를 애니메이션한다.
function pcCountTo(el, from, to, suffix) {
  if (!el || typeof setInterval === 'undefined') return;
  let n = 0;
  const t = setInterval(() => {
    n++;
    el.textContent = Math.round(from + (to - from) * Math.min(1, n / 20)) + (suffix || '');
    if (n >= 20) clearInterval(t);
  }, 30);
}

// 전/후 변화 패널: 막대가 움직이고 숫자가 올라가거나 내려간다
function pcFeelPanel(before, s) {
  const rows = [
    ['💰 예산', before.budget, s.budget, 1500],
    ['🤝 시민 신뢰도', before.trust, s.trust, 100],
    ['🛏️ 병상', before.cap, pcCap(s), 150],
    ['💡 힌트 토큰', before.hints, s.hints, 5],
  ].filter(r => Math.round(r[1]) !== Math.round(r[2]));
  if (!rows.length) return '';
  const html = rows.map(([label, a, b, max]) => {
    const tone = b > a ? 'gain' : 'loss';
    return `<div class="frow"><span>${label}</span><div class="fbar"><div class="ffill ${tone}" style="width:${Math.min(100, a / max * 100)}%" data-w="${Math.min(100, b / max * 100)}"></div></div>
      <b class="fnum ${tone}" data-from="${a}" data-to="${b}">${Math.round(a)}</b></div>`;
  }).join('');
  return `<div class="feel"><h4>도시에 일어난 변화</h4>${html}</div>`;
}

function pcQuizResult(quiz, idx, onDone) {
  const s = G.s;
  const before = { budget: s.budget, trust: s.trust, cap: pcCap(s), hints: s.hints };
  const res = pcQuizAnswer(s, quiz, idx), ok = res.correct, d = quiz.d;
  const ci = quiz.opts.findIndex(o => o.ok);
  const correctText = `${'ABCD'[ci]}. ${quiz.opts[ci].t}`;
  const mine = idx < 0 ? '시간 초과' : `${'ABCD'[idx]}. ${quiz.opts[idx].t}`;
  if (G.log) G.log.quizzes.push({ day: s.day, id: quiz.def.id, concept: quiz.def.concept, ok, chosen: mine, correct: correctText, why: d.why, next: d.next });
  const banner = ok ? (quiz.def.level >= 2 ? '작전 성공' : '분석 적중') : '판단 오류';

  const cards = res.items.map((it, i) => `<div class="rcard ${it.tone}" style="animation-delay:${0.3 + i * 0.3}s">
    <span class="ricon">${it.icon}</span><div><b>${it.text}</b><small>${it.feel}</small></div></div>`).join('');
  const temp = res.items.filter(i => i.temp);
  const tbox = ok
    ? `<div class="tbox gain"><b>⏳ 다음 정책에 적용되는 임시 보너스</b>${temp.length ? temp.map(i => `<span>${i.icon} ${i.text}</span>`).join('') : '<small>이번 보상은 즉시 적용되었습니다.</small>'}</div>`
    : (temp.length ? `<div class="tbox loss"><b>⛓ 이어지는 패널티</b>${temp.map(i => `<span>${i.icon} ${i.text}</span>`).join('')}</div>` : '');
  const sparks = ok ? Array.from({ length: 18 }, () => `<i class="spark" style="left:${Math.round(Math.random() * 100)}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s"></i>`).join('') : '';
  const short = ok
    ? `<div class="short ok">📌 분석 근거: ${d.why}</div>`
    : `<div class="short ng">✅ 올바른 판단: <b>${correctText}</b><br>${d.why}</div>`;

  $('mbox').className = `mbox quiz ${ok ? 'res-gain' : 'res-loss'}`;
  $('mbox').innerHTML = `${sparks}<div class="rbanner ${ok ? 'gain' : 'loss'}"><small>${ok ? '✨ 보상 획득' : '⚠ 패널티 발생'}</small><h2>${banner}</h2></div>
    <div class="mine ${ok ? 'ok' : 'ng'}">내 선택: ${mine}</div>
    <div class="rcards">${cards}</div>${pcFeelPanel(before, s)}${tbox}${short}${ok ? '' : pcEasyHtml(quiz.def.concept)}
    <details class="full" open><summary>자세한 해설 보기</summary><dl><dt>정답</dt><dd>${correctText}</dd><dt>왜 정답일까요?</dt><dd>${d.why}</dd>
    <dt>현재 도시 상황과의 관계</dt><dd>${d.link}</dd><dt>다음에 비슷한 상황이라면</dt><dd>${d.next}</dd></dl></details>
    <div class="btn-row"><button class="btn primary" id="qDone">계속</button></div>`;
  $('qDone').onclick = () => { pcCloseModal(); onDone(); G.hudPrev = null; };

  if (ok) pcGoldFlash(); else pcPenaltyFx();
  pcRender();
  // 막대와 숫자를 전 → 후 값으로 움직인다
  setTimeout(() => {
    document.querySelectorAll('.ffill').forEach(el => { el.style.width = el.dataset.w + '%'; });
    document.querySelectorAll('.fnum').forEach(el => pcCountTo(el, +el.dataset.from, +el.dataset.to));
  }, 400);
}
