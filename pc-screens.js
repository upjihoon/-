// 화면 전환, 시작 화면 지도, 개념 학습 카드, 게임 방법
const G = { s: null, quiz: null };
const $ = id => document.getElementById(id);

function pcShow(id) {
  for (const el of document.querySelectorAll('.scr')) el.classList.toggle('hidden', el.id !== id);
  window.scrollTo(0, 0);
  if (id === 'scr-game') setTimeout(pcChartResize, 0);
}
function pcModal(html) { $('mbox').className = 'mbox'; $('mbox').innerHTML = html; $('modal').classList.remove('hidden'); }
function pcCloseModal() { $('modal').classList.add('hidden'); document.body.classList.remove('focus'); }

// 지도 블록: 순서는 고정(의사 난수)이라 감염이 퍼지는 모양이 매번 같다
const PC_BLOCK_ORDER = (() => {
  const a = [...Array(60).keys()];
  let seed = 7;
  for (let i = a.length - 1; i > 0; i--) { seed = (seed * 16807) % 2147483647; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
})();
function pcMapHtml(s, cls) {
  const n = s ? PC.N : PC.N;
  const inf = s ? s.c.E1 + s.c.E2 + s.c.I1 + s.c.I2 : 20;
  const hosp = s ? s.c.H : 0;
  const red = Math.min(60, Math.max(1, Math.round(inf / n * 60 * 4)));
  const blue = Math.min(60 - red, Math.round(hosp / n * 60 * 12));
  const state = Array(60).fill('ok');
  PC_BLOCK_ORDER.slice(0, red).forEach(i => state[i] = 'i');
  PC_BLOCK_ORDER.slice(red, red + blue).forEach(i => state[i] = 'h');
  return `<div class="${cls}">${state.map(t => `<div class="blk ${t}"></div>`).join('')}</div>`;
}

const PC_LEARN = [
  { t: '감염병의 구획 모형', one: '사람들을 감염 단계에 따라 8개 구획으로 나누어 이동을 계산합니다.',
    icon: ['S', 'E1', 'E2', 'I1', 'I2', 'H', 'R', 'D'].map((k, i) => `<span class="chip" style="background:${['#64748b','#d97706','#ea580c','#ef4444','#b91c1c','#2563eb','#16a34a','#334155'][i]}">${k}</span>`).join(''),
    detail: 'S 감수성자 · E1 감염됐지만 아직 전파 불가 · E2 증상 없이 전파 가능 · I1 경증 · I2 중증 · H 입원자 · R 회복자 · D 사망자',
    use: '화면의 구획 현황 줄에서 매일 인원이 어떻게 옮겨 가는지 볼 수 있습니다. 합계는 항상 10,000명입니다.' },
  { t: 'R_t의 의미', one: '감염자 한 명이 평균적으로 추가 감염시키는 사람 수입니다.', icon: '🔁',
    detail: 'R_t가 1보다 크면 유행 증가, 1보다 작으면 유행 감소입니다.',
    use: '상단 상태바의 R_t를 보며 정책을 골라 1 아래로 내려 보세요.' },
  { t: '유행곡선 평탄화', one: '감염 확산 속도를 늦춰 의료 용량 초과를 막는 전략입니다.', icon: '📉',
    detail: '총 감염자가 같아도 천천히 퍼지면 정점이 낮아져 병원이 감당할 수 있습니다.',
    use: '그래프에서 파란 입원자 선이 초록 점선(병상 용량) 아래에 머물게 하는 것이 목표입니다.' },
  { t: '의료 용량', one: '병상, 인력, 장비로 동시에 치료할 수 있는 최대 환자 수입니다.', icon: '🏥',
    detail: '입원자가 용량을 넘으면 치료가 늦어지고 사망 위험이 올라갑니다.',
    use: '시작 병상은 20개입니다. 병상 확충 카드(+10병상/단계)와 퀴즈·이벤트 보상으로 늘릴 수 있습니다.' },
  { t: '증상 전 전파', one: '증상이 나타나기 전에도 전파가 가능할 수 있습니다.', icon: '🫥',
    detail: 'E2 단계는 증상이 없어 본인도 모르고 퍼뜨립니다. 증상자만 격리하는 방식으로는 충분하지 않을 수 있습니다.',
    use: '검사 및 격리 카드가 E2와 I1의 실제 전파 기회를 줄입니다.' },
  { t: '방역정책의 상충', one: '방역을 강화하면 감염은 줄지만 경제적·사회적 비용이 증가할 수 있습니다.', icon: '⚖️',
    detail: '강한 거리두기는 접촉을 줄이지만 예산과 시민 신뢰도를 깎습니다.',
    use: '예산과 시민 신뢰도를 지키면서 감염을 줄이는 균형점을 찾으세요.' },
];

function pcLearn(i, fromGame) {
  pcShow('scr-learn');
  const c = PC_LEARN[i], last = i === PC_LEARN.length - 1;
  $('scr-learn').innerHTML = `<div class="lcard">
    <div class="lstep">개념 ${i + 1} / ${PC_LEARN.length}</div>
    <div class="lbar"><div style="width:${(i + 1) / PC_LEARN.length * 100}%"></div></div>
    <div class="licon">${c.icon}</div>
    <h2>${c.t}</h2>
    <p class="lone"><b>${c.one}</b></p>
    <p class="lone" style="margin-top:6px">${c.detail}</p>
    <div class="luse"><b>게임에서는?</b> ${c.use}</div>
    <div class="btn-row">
      ${i > 0 ? '<button class="btn" id="lPrev">이전</button>' : '<button class="btn" id="lBack">처음으로</button>'}
      <button class="btn primary" id="lNext">${last ? '이제 도시를 구하러 가기' : '다음'}</button>
    </div></div>`;
  $('lNext').onclick = () => last ? pcStartGame() : pcLearn(i + 1);
  if (i > 0) $('lPrev').onclick = () => pcLearn(i - 1);
  else $('lBack').onclick = () => pcShow('scr-start');
}

function pcHowTo() {
  pcModal(`<h2>게임 방법</h2><ul>
    <li><b>목표:</b> 30일 동안 확산을 통제하고, 입원자가 병상 용량을 넘지 않게 하며, 예산과 시민 신뢰도를 지킵니다.</li>
    <li><b>정책 카드:</b> 사용하면 예산을 쓰고 단계가 오릅니다(최대 3단계). 효과는 일정 기간 유지됩니다.</li>
    <li><b>하루 진행:</b> 정책을 정한 뒤 눌러 하루를 넘깁니다. 상황에 따라 퀴즈가 나옵니다.</li>
    <li><b>퀴즈:</b> 지금 도시 상황을 읽고 푸는 문제입니다. 맞히면 보상, 틀리면 패널티가 있습니다. 힌트는 토큰 1개를 씁니다.</li>
    <li><b>색 구분:</b> <span class="red">빨강 위험</span> · <span class="orange">주황 주의</span> · <span class="green">초록 안전</span> · <span class="blue">파랑 선택지</span> · <span class="gold">금색 보상</span></li>
  </ul><div class="btn-row"><button class="btn primary" onclick="pcCloseModal()">닫기</button></div>`);
}

function pcInitStart() {
  const saved = lsGet(PC_DIFF_KEY);
  G.diff = PC_DIFFS[saved] ? saved : 'normal';
  pcDiffRender();
  G.startCity = pcCityCreate($('startMap'), { demo: true });
  $('btnStart').onclick = pcStartGame;
  $('btnHow').onclick = pcHowTo;
  $('btnPractice').onclick = () => pcStartGame({ mode: 'practice' });
  $('btnTutorial').onclick = pcTutStart;
  $('btnLearn').onclick = () => pcLearn(0);
  $('btnRank').onclick = pcRankModal;
}
