// 체험형 튜토리얼: 실제 게임 화면에서 ①감염 상황 확인 → ②정책 선택 → ③하루 진행 → ④결과 확인 순서로 직접 눌러 본다.
// 튜토리얼과 연습 모드(s.practice)의 기록은 랭킹에 올라가지 않는다. 튜토리얼 중에는 이벤트·퀴즈가 나오지 않는다.
const PC_TUT = [
  { sel: ['#hud .key'], title: '① 감염 상황 확인', next: true,
    text: '맨 위 네 칸이 핵심 지표입니다. <b>신규 감염자</b>, <b>재생산지수(R<sub>t</sub>)</b>, <b>병상 사용률</b>, <b>예산</b>을 먼저 보세요. 옆의 <b>?</b>를 누르면 뜻을 알려 줍니다. 지금은 R<sub>t</sub>가 1보다 커서 환자가 늘어나는 상황입니다.' },
  { sel: ['#cards', '[data-pol="mask"]'], title: '② 방역 정책 선택', wait: 'policy',
    text: '오른쪽 정책 카드로 확산을 늦춥니다. <b>마스크와 환기</b> 카드의 <b>[사용]</b> 버튼을 눌러 보세요. 예산이 줄고 R<sub>t</sub>가 내려갑니다.' },
  { sel: ['#btnDay'], title: '③ 하루 진행', wait: 'day',
    text: '정책을 정했다면 <b>[▶ 하루 진행]</b>을 눌러 하루를 넘깁니다. 정책의 효과는 하루가 지나야 결과로 나타납니다.' },
  { sel: ['#hud .key', '#chart', '.verdict'], title: '④ 결과 확인', next: true,
    text: '하루가 지났습니다. 신규 감염자와 R<sub>t</sub>가 어떻게 바뀌었는지 보세요. 아래 그래프에는 감염 흐름이, 왼쪽 <b>대응 평가</b>에는 이번 선택에 대한 평가가 나옵니다.' },
  { sel: [], title: '🎓 튜토리얼 완료', done: true,
    text: '기본 흐름을 모두 익혔습니다. 이 튜토리얼의 결과는 <b>랭킹에 반영되지 않습니다</b>. 이제 어떻게 할까요?' },
];

function pcTutStart() {
  pcStartGame({ mode: 'tutorial' });
}
function pcTutHighlight() {
  document.querySelectorAll('.tut-hl').forEach(e => e.classList.remove('tut-hl'));
  if (!G.tut) return;
  for (const q of PC_TUT[G.tut.i].sel) document.querySelectorAll(q).forEach(e => e.classList.add('tut-hl'));
}
function pcTutGo(i, scroll) {
  G.tut.i = i;
  const st = PC_TUT[i], box = $('tutbox'), shown = PC_TUT.length - 1;
  box.className = 'tutbox';
  box.innerHTML = `<div class="tstep">${st.done ? '완료' : `튜토리얼 ${i + 1} / ${shown}`}</div><b>${st.title}</b><p>${st.text}</p>
    ${st.wait ? '<p class="twait">👆 반짝이는 부분을 직접 눌러 보세요.</p>' : ''}
    <div class="btn-row">${st.next ? '<button class="btn primary" id="tNext">다음 ▶</button>' : ''}
    ${st.done ? '<button class="btn primary" id="tReal">🎮 실제 게임 시작</button><button class="btn" id="tPrac">🧪 연습 모드로 계속</button><button class="btn" id="tAgain">🔁 다시 보기</button>' : ''}
    <button class="btn" id="tSkip">${st.done ? '처음으로' : '건너뛰기'}</button></div>`;
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on('tNext', () => pcTutGo(G.tut.i + 1, true));
  on('tSkip', () => { pcTutEnd(); pcShow('scr-start'); });
  on('tReal', () => { pcTutEnd(); pcStartGame(); });
  on('tPrac', () => { pcTutEnd(); G.s.practice = true; pcRender(); });
  on('tAgain', pcTutStart);
  const bar = document.querySelector('#scr-game .actions');
  box.style.bottom = ((bar ? bar.offsetHeight : 60) + 8) + 'px'; // 하단 버튼 줄 바로 위에 둔다
  pcTutHighlight();
  const t = document.querySelector('.tut-hl');
  if (scroll !== false && t && t.scrollIntoView) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function pcTutEnd() {
  G.tut = null;
  $('tutbox').className = 'tutbox hidden';
  document.querySelectorAll('.tut-hl').forEach(e => e.classList.remove('tut-hl'));
}
// 정책을 썼을 때('policy'), 하루를 넘겼을 때('day') 호출된다
function pcTutEvent(kind) {
  if (G.tut && PC_TUT[G.tut.i].wait === kind) pcTutGo(G.tut.i + 1, true);
}
