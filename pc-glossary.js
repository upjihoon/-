// 전문용어 설명: 용어 옆 ? 버튼을 누르면(터치 포함) 일상 예시로 쉬운 설명이 작은 창으로 뜬다.
const PC_TERMS = {
  rt: { t: '감염재생산지수 (R<sub>t</sub>)', one: '감염자 한 명이 다른 사람 몇 명에게 병을 옮기는지를 나타내는 숫자입니다.',
    ex: '1.5라면 감염자 2명이 약 3명에게 옮긴다는 뜻이라 환자가 점점 늘어납니다. 0.8이라면 환자 5명이 4명에게만 옮겨서 점점 줄어듭니다. 1보다 크면 늘고, 1보다 작으면 줄어듭니다.' },
  incub: { t: '잠복기 (E1)', one: '병균이 몸에 들어왔지만 아직 남에게 옮기지 못하는 기간입니다.',
    ex: '씨앗을 심었지만 아직 싹이 나지 않은 때와 비슷합니다. 본인도 모르고 주변도 아직 안전하지만, 곧 다음 단계로 넘어갑니다.' },
  asym: { t: '무증상 전파 (E2)', one: '아무 증상이 없는데도 다른 사람에게 병을 옮길 수 있는 상태입니다.',
    ex: '열도 기침도 없어서 평소처럼 출근하고 모임에 나갑니다. 아픈 사람만 쉬게 해서는 막기 어려워서, 검사로 미리 찾아내는 것이 중요합니다.' },
  beds: { t: '병상 사용률 (의료 용량)', one: '병원이 받을 수 있는 환자 자리 중 지금 몇 %가 찼는지를 나타냅니다.',
    ex: '식당에 자리가 20개인데 손님 15명이 앉아 있으면 75%입니다. 100%를 넘으면 자리가 없어 기다리는 환자가 생기고, 치료가 늦어져 위험해집니다.' },
  newinf: { t: '신규 감염자', one: '오늘 새로 감염된 사람 수입니다.',
    ex: '매일 새로 생기는 환자 수라서, 이 숫자가 어제보다 커지고 있다면 확산이 빨라지고 있다는 신호입니다.' },
  trust: { t: '시민 신뢰도', one: '시민들이 정부의 방역 지침을 얼마나 믿고 따르는지를 나타냅니다.',
    ex: '강한 규제가 오래 이어지면 사람들이 지쳐서 지침을 덜 따르게 됩니다. 신뢰도가 0이 되면 작전이 실패하므로, 규제의 강도와 기간을 함께 고민해야 합니다.' },
};
const pcTip = k => `<button type="button" class="tip" data-tip="${k}" aria-label="${PC_TERMS[k].t.replace(/<[^>]+>/g, '')} 설명 보기">?</button>`;

function pcTipClose() { const b = document.getElementById('tipbox'); if (b) b.remove(); }
function pcTipOpen(btn) {
  const k = btn.dataset.tip, d = PC_TERMS[k];
  pcTipClose();
  const box = document.createElement('div');
  box.id = 'tipbox'; box.className = 'tipbox'; box.setAttribute('role', 'dialog');
  box.innerHTML = `<b>${d.t}</b><p>${d.one}</p><p class="tex">💡 ${d.ex}</p><button type="button" class="btn mini" id="tipClose">닫기</button>`;
  document.body.appendChild(box);
  const r = btn.getBoundingClientRect(), w = Math.min(320, innerWidth - 16);
  box.style.width = w + 'px';
  box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
  const below = r.bottom + 8, h = box.offsetHeight;
  box.style.top = (below + h > innerHeight && r.top - h - 8 > 0 ? r.top - h - 8 : below) + 'px'; // 아래 공간이 모자라면 위로
  document.getElementById('tipClose').onclick = pcTipClose;
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.tip');
  if (b) { e.preventDefault(); const same = document.getElementById('tipbox') && document.getElementById('tipbox').dataset.k === b.dataset.tip; pcTipClose(); if (!same) { pcTipOpen(b); document.getElementById('tipbox').dataset.k = b.dataset.tip; } return; }
  if (!(e.target.closest && e.target.closest('#tipbox'))) pcTipClose();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') pcTipClose(); });
