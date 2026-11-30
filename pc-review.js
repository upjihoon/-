// 쉬운 설명과 복습: 퀴즈를 틀렸을 때 일상 비유로 다시 설명하고, 게임이 끝나면 헷갈린 개념을 골라 복습한다.
// learn은 PC_LEARN(개념 카드)의 번호다.
const PC_CONCEPTS = {
  'R_t': { learn: 1, easy: '불씨 하나가 다른 불씨를 몇 개 만드는지와 같습니다. 1보다 크면 불이 번지고, 1보다 작으면 점점 꺼집니다.' },
  '유행곡선 평탄화': { learn: 2, easy: '출근 시간에 모두가 한꺼번에 몰리면 지하철이 터지지만, 시간을 나누면 같은 사람 수도 태울 수 있습니다. 환자가 한꺼번에 몰리지 않게 퍼지는 속도를 늦추는 것이 핵심입니다.' },
  '의료 용량': { learn: 3, easy: '병상은 식당 자리와 같습니다. 자리가 꽉 차면 새 손님은 기다려야 하고, 환자는 기다리는 동안 더 위험해집니다.' },
  '증상 전 전파': { learn: 4, easy: '아직 기침도 열도 없는 사람이 이미 병을 옮기고 있을 수 있습니다. 아픈 사람만 막아서는 부족해서, 검사로 미리 찾아내야 합니다.' },
  '정책 상충': { learn: 5, easy: '현관문을 꽁꽁 잠그면 도둑은 막지만 생활은 불편해집니다. 방역을 세게 할수록 감염은 줄지만 비용과 시민 피로가 커지므로 균형이 중요합니다.' },
};

// 퀴즈를 틀린 직후 해설 창에 붙이는 쉬운 설명
function pcEasyHtml(concept) {
  const c = PC_CONCEPTS[concept];
  return c ? `<div class="easy">🙂 <b>쉽게 말하면</b> ${c.easy}</div>` : '';
}

// 개념 카드를 창으로 띄워 복습한다. ids는 PC_LEARN 번호 목록
function pcReviewCard(ids, k) {
  const c = PC_LEARN[ids[k]], name = Object.keys(PC_CONCEPTS).find(n => PC_CONCEPTS[n].learn === ids[k]);
  pcModal(`<div class="lstep">복습 ${k + 1} / ${ids.length}</div><div class="licon">${c.icon}</div><h2>${c.t}</h2>
    <p class="lone"><b>${c.one}</b></p><p class="lone" style="margin-top:6px">${c.detail}</p>
    ${name ? pcEasyHtml(name) : ''}<div class="luse"><b>게임에서는?</b> ${c.use}</div>
    <div class="btn-row">${k > 0 ? '<button class="btn" id="rvPrev">이전</button>' : ''}
    ${k < ids.length - 1 ? '<button class="btn primary" id="rvNext">다음</button>' : ''}<button class="btn ${k === ids.length - 1 ? 'primary' : ''}" id="rvClose">닫기</button></div>`);
  if ($('rvPrev')) $('rvPrev').onclick = () => pcReviewCard(ids, k - 1);
  if ($('rvNext')) $('rvNext').onclick = () => pcReviewCard(ids, k + 1);
  $('rvClose').onclick = pcCloseModal;
}

// 결과 화면의 "복습할 개념" 상자. 틀린 적이 있는 개념을 많이 헷갈린 순서로 보여 준다.
function pcReviewInit(s) {
  const box = $('reviewBox'), by = s.quiz.by;
  const weak = Object.keys(by).filter(k => by[k].w > 0 && PC_CONCEPTS[k]).sort((a, b) => (by[b].w - by[b].r) - (by[a].w - by[a].r));
  const allIds = [1, 2, 3, 4, 5];
  const lastWrong = n => (G.log.quizzes || []).filter(q => q.concept === n && !q.ok).pop();
  const rows = weak.map(n => {
    const v = by[n], lw = lastWrong(n), still = v.r <= v.w;
    return `<div class="rvrow"><div class="rvhead"><b>${n}</b><span class="rvchip ${still ? 'ng' : 'ok'}">${still ? '아직 헷갈려요' : '거의 이해했어요'}</span><small>틀림 ${v.w} · 맞힘 ${v.r}</small></div>
      <p>${PC_CONCEPTS[n].easy}</p>${lw ? `<p class="rvq"><small>마지막 오답: 내 선택 "${pcEsc(lw.chosen)}" → 정답 "${pcEsc(lw.correct)}"</small></p>` : ''}
      <button class="btn mini" data-rv="${PC_CONCEPTS[n].learn}">📖 이 개념 복습</button></div>`;
  }).join('');
  const none = s.quiz.right + s.quiz.wrong === 0 ? '이번 판에는 퀴즈가 없었습니다. 핵심 개념을 한 번 훑어볼까요?' : '틀린 개념이 없습니다. 모든 개념을 잘 이해하고 있어요! 🎉';
  box.innerHTML = `<h3>🔁 복습할 개념</h3>${rows || `<p>${none}</p>`}
    <div class="btn-row">${weak.length ? '<button class="btn primary" id="rvWeak">📖 헷갈린 개념 모두 복습</button>' : ''}<button class="btn" id="rvAll">📚 핵심 개념 전체 보기</button></div>`;
  box.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => pcReviewCard([+b.dataset.rv], 0));
  if ($('rvWeak')) $('rvWeak').onclick = () => pcReviewCard(weak.map(n => PC_CONCEPTS[n].learn), 0);
  $('rvAll').onclick = () => pcReviewCard(allIds, 0);
}
