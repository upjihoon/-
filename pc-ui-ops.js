// 작전 본부 연출: 미션 브리핑, 현재 작전 목표, 경고 알림, 대응 평가, 보상/패널티 팝업 (시뮬레이션 상태는 읽기만 한다)
const PC_VERDICT_STYLE = { green: '선제 대응', blue: '진행 중', orange: '주의 필요', red: '대응 실패' };

function pcBriefing(s) {
  const cap = pcCap(s), ratio = s.c.H / cap, left = Math.max(0, PC.DAYS - s.day + 1);
  const sym = s.c.I1 + s.c.I2;
  let text;
  if (s.day === 1) text = `도시에서 감염자 20명이 확인되었습니다. 병상은 ${cap}개뿐입니다. 정책 카드를 골라 첫 대응을 지시하십시오.`;
  else if (ratio > 1) text = '의료 용량이 초과되었습니다. 치료가 지연되고 사망 위험이 오르고 있습니다. 병상 확충과 확산 억제가 최우선입니다.';
  else if (s.rt > 1.05 && ratio >= 0.4) text = `R_t ${s.rt.toFixed(2)}, 입원자가 병상의 ${Math.round(ratio * 100)}%입니다. 초과 전에 확산 속도를 늦춰야 합니다.`;
  else if (s.c.E2 > sym && s.day > 3) text = '정찰 보고: 증상 없는 전파자(E2)가 증상자보다 많습니다. 검사 및 격리를 검토하십시오.';
  else if (s.trust < 50) text = '여론 보고: 시민의 피로가 쌓이고 있습니다. 홍보 캠페인이나 정책 완화를 고려하십시오.';
  else if (s.rt < 0.95) text = '확산세가 꺾이고 있습니다. 예산과 신뢰도를 위해 정책 단계를 조정할 시점인지 판단하십시오.';
  else text = '유행이 유지되고 있습니다. 조금만 더 강화하면 감소세로 돌릴 수 있습니다.';
  if (!pcAdviceOn(s)) text = `R_t ${s.rt.toFixed(2)} · 병상 사용 ${Math.round(ratio * 100)}% · 신뢰도 ${Math.round(s.trust)} · 예산 ${Math.round(s.budget)}`; // 초급 외에는 상황 수치만 보여 준다
  return { title: `작전 ${Math.min(s.day, PC.DAYS)}일차 · 잔여 ${left}일`, text };
}

// 현재 작전 목표(우선순위가 가장 높은 하나)와 상시 목표 체크리스트
function pcObjectives(s) {
  const cap = pcCap(s), ratio = s.c.H / cap;
  let main;
  if (ratio > 1) main = { text: `입원자를 병상 ${cap}개 이하로 되돌려라`, now: `현재 ${Math.round(s.c.H)}명` };
  else if (s.rt > 1.05) main = { text: 'R_t를 1.0 아래로 낮춰라', now: `현재 ${s.rt.toFixed(2)}` };
  else if (s.trust < 50) main = { text: '시민 신뢰도를 50 이상으로 회복하라', now: `현재 ${Math.round(s.trust)}` };
  else main = { text: `${PC.DAYS}일까지 의료체계를 지켜라`, now: `병상 사용 ${Math.round(ratio * 100)}%` };
  const list = [
    { t: '입원자 &le; 병상 용량', ok: s.c.H <= cap },
    { t: 'R_t &lt; 1 (유행 감소)', ok: s.rt < 1 },
    { t: '시민 신뢰도 &ge; 50', ok: s.trust >= 50 },
    { t: '예산 100 이상 보유', ok: s.budget >= 100 },
  ];
  return { main, list };
}

function pcAlerts(s) {
  const cap = pcCap(s), ratio = s.c.H / cap, a = [];
  if (ratio > 1) a.push(['red', '🚨 의료 용량 초과', '입원자가 병상보다 많아 치료가 지연되고 있습니다.']);
  else if (ratio >= 0.8) a.push(['red', '🚨 병상 포화 임박', `병상의 ${Math.round(ratio * 100)}%가 찼습니다.`]);
  else if (ratio >= 0.6) a.push(['orange', '⚠ 병상 부담 증가', `병상의 ${Math.round(ratio * 100)}%가 찼습니다.`]);
  if (s.rt > 1.3) a.push(['red', '🚨 급속 확산', `R_t ${s.rt.toFixed(2)}: 유행이 빠르게 커지고 있습니다.`]);
  if (s.trust < 35) a.push(['red', '🚨 시민 신뢰도 위기', `신뢰도 ${Math.round(s.trust)}: 0이 되면 작전이 실패합니다.`]);
  else if (s.trust < 50) a.push(['orange', '⚠ 시민 피로 누적', `신뢰도 ${Math.round(s.trust)}`]);
  if (s.budget < 100) a.push(['orange', '⚠ 예산 부족', `남은 예산 ${Math.round(s.budget)}`]);
  if (s.warn) a.push(['red', '🚨 무증상 전파 경고', s.warn]);
  return a;
}

// 직전 하루의 결과로 대응을 평가한다. prev는 하루 진행 전 스냅샷.
function pcEvaluate(s, prev) {
  const cap = pcCap(s), ratio = s.c.H / cap;
  const active = ['distance', 'mask', 'test', 'vaccine'].reduce((a, k) => a + s.pol[k].lvl, 0);
  if (!prev) return { tone: 'blue', head: '지휘 대기', note: '첫 지령을 내리면 대응 평가가 시작됩니다.' };
  if (ratio > 1) return { tone: 'red', head: '대응 실패', note: '병상 초과를 막지 못했습니다. 더 일찍 병상과 억제 정책을 썼어야 합니다.' };
  if (s.rt > 1.05 && active === 0) return { tone: 'orange', head: '대응 지연', note: '확산 중인데 억제 정책이 하나도 없습니다. 지금 바로 정책을 사용하세요.' };
  if (s.trust < 35 || s.trust < prev.trust - 3) return { tone: 'orange', head: '과잉 대응 우려', note: '신뢰도가 크게 떨어졌습니다. 홍보나 완화로 균형을 맞추세요.' };
  if (s.rt < 1 && ratio < 0.8) return { tone: 'green', head: '선제 대응', note: s.rt < prev.rt ? 'R_t가 내려가고 병상 여유도 있습니다. 좋은 판단입니다.' : '유행이 감소세이고 병상 여유가 있습니다.' };
  if (s.rt < prev.rt) return { tone: 'blue', head: '개선 중', note: 'R_t가 내려가고 있습니다. 같은 방향을 유지하세요.' };
  return { tone: 'blue', head: '관찰 중', note: '뚜렷한 개선이 없습니다. 정책을 추가할지 검토하세요.' };
}

function pcRenderOps(s, ev, evals) {
  const rk = pcRisk(s), b = pcBriefing(s), o = pcObjectives(s), al = pcAlerts(s);
  $('scr-game').dataset.risk = rk.tone;
  $('brief').innerHTML = `<div class="tag">📡 미션 브리핑</div><h3>${b.title}</h3><p>${b.text}</p>
    <div class="stage ${rk.tone}">${rk.icon} 경보 단계 ${rk.lvl} · ${rk.label}</div>`;
  $('obj').innerHTML = `<div class="tag">🎯 현재 작전 목표</div><h3>${o.main.text}</h3><p class="gold">${o.main.now}</p>
    <ul class="chk">${o.list.map(x => `<li class="${x.ok ? 'ok' : 'no'}">${x.ok ? '✔' : '✖'} ${x.t}</li>`).join('')}</ul>`;
  $('alerts').innerHTML = al.map(([t, h, d]) => `<div class="alert ${t}"><b>${h}</b> ${d}</div>`).join('');
  const chips = evals.slice(-6).map(e => `<span class="vchip ${e.tone}" title="${e.day}일차">${e.day}일 ${e.head}</span>`).join('');
  return `<h2 style="margin-top:12px">대응 평가</h2><div class="verdict ${ev.tone}"><b>${ev.head}</b>${pcAdviceOn(s) ? `<p>${ev.note}</p>` : ''}</div>
    <div class="vchips">${chips || '<span class="vchip blue">기록 없음</span>'}</div>`;
}

// 보상/패널티 팝업 카드
function pcPopup(kind, title, lines) {
  const el = document.createElement('div');
  el.className = 'popup ' + kind;
  el.innerHTML = `<b>${kind === 'gain' ? '🏅 ' : '⛔ '}${title}</b><div>${lines.map(l => `<span>${l}</span>`).join('')}</div>`;
  $('fx').appendChild(el);
  setTimeout(() => el.remove(), 2800);
}
