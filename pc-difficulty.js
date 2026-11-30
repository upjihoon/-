// 난이도 설정: 초급 / 중급 / 고급. 게임 시작 시 고른 난이도가 s.dc(설정)와 s.diff(이름)에 담긴다.
//  budget: 시작 예산, income: 하루 세수, pMult: 접촉당 전파 확률 배율, hints: 시작 힌트 토큰, policies: 쓸 수 있는 정책
const PC_DIFF_KEY = 'pc_diff';
const PC_DIFF_IDS = ['easy', 'normal', 'hard'];
const PC_DIFFS = {
  easy: { id: 'easy', icon: '🌱', name: '초급', tag: '처음이라면 여기부터',
    desc: '핵심 지표와 기본 정책 4종(거리두기·마스크·검사·병상)으로 진행합니다. 예산이 넉넉하고 힌트를 3개 줍니다.',
    budget: 1200, income: 30, pMult: 0.85, hints: 3, policies: ['distance', 'mask', 'test', 'beds'] },
  normal: { id: 'normal', icon: '🧭', name: '중급', tag: '기본 난이도',
    desc: '정책 6종을 모두 쓰는 기본 게임입니다. 예산과 확산 속도는 기존 그대로입니다.',
    budget: 1000, income: 25, pMult: 1, hints: 1, policies: ['distance', 'mask', 'test', 'beds', 'vaccine', 'campaign'] },
  hard: { id: 'hard', icon: '🔥', name: '고급', tag: '복합적인 판단',
    desc: '정책 6종을 모두 쓰되 예산이 빠듯하고 감염이 더 빨리 퍼집니다. 비용과 효과를 따져 조합해야 합니다.',
    budget: 800, income: 20, pMult: 1.15, hints: 1, policies: ['distance', 'mask', 'test', 'beds', 'vaccine', 'campaign'] },
};
const pcDiff = id => PC_DIFFS[id] || PC_DIFFS.normal;
const pcAllowed = (s, id) => s.dc.policies.includes(id);

// 시작 화면의 난이도 선택 카드
function pcDiffRender() {
  const box = $('diffPick');
  if (!box) return;
  const cur = pcDiff(G.diff);
  box.innerHTML = `<div class="dlabel">난이도 선택</div><div class="dgrid" role="radiogroup" aria-label="난이도">${PC_DIFF_IDS.map(id => {
    const d = PC_DIFFS[id];
    return `<button type="button" class="dcard ${id === cur.id ? 'on' : ''}" role="radio" aria-checked="${id === cur.id}" data-diff="${id}">
      <b>${d.icon} ${d.name}</b><small>${d.tag}</small></button>`;
  }).join('')}</div><p class="ddesc">${cur.desc}</p>`;
  box.querySelectorAll('[data-diff]').forEach(b => b.onclick = () => {
    G.diff = b.dataset.diff; lsSet(PC_DIFF_KEY, G.diff); pcDiffRender();
  });
}
