// 이벤트 화면: 사건 브리핑 → A/B 선택 → 결과 연출 (퀴즈 결과 화면과 같은 보상/패널티 연출을 쓴다)
function pcShowEvent(ev, onDone) {
  const s = G.s, bestKey = ev.best(s);
  document.body.classList.add('focus');
  G.hudPrev = { budget: s.budget, trust: s.trust, cap: pcCap(s) };
  const chips = [`R<sub>t</sub> ${s.rt.toFixed(2)}`, `입원자 ${Math.round(s.c.H)} / 병상 ${pcCap(s)}`, `신뢰도 ${Math.round(s.trust)}`, `예산 ${Math.round(s.budget)}`];
  const card = k => {
    const o = ev.opts[k], dis = pcEventCost(o) > s.budget;
    return `<button class="evopt" data-k="${k}" ${dis ? 'disabled' : ''}><b>${k}. ${o.label}</b><small>${o.sum}</small>${dis ? '<em>예산이 부족합니다</em>' : ''}</button>`;
  };
  $('mbox').className = 'mbox quiz evbox';
  $('mbox').innerHTML = `<div class="ev-h ${ev.tone}">⚡ 긴급 사건 · ${Math.min(s.day, PC.DAYS)}일차</div>
    <h2>${ev.icon} ${ev.name}</h2><p class="ev-desc">${ev.desc(s)}</p>
    <div class="qsit"><b>📡 현재 상황</b><br>${chips.map(c => `<span>${c}</span>`).join('')}</div>
    <div class="evopts">${card('A')}${card('B')}</div>
    <p class="offer-note">표시된 효과는 예상이며, 위험이 따르는 선택은 결과가 확률로 갈립니다.</p>`;
  $('modal').classList.remove('hidden');
  $('mbox').onclick = e => {
    const btn = e.target.closest ? e.target.closest('.evopt') : null;
    if (!btn || btn.disabled) return;
    $('mbox').onclick = null;
    pcEventResolve(ev, btn.dataset.k, onDone);
  };
}

function pcEventResolve(ev, key, onDone) {
  const s = G.s, before = { budget: s.budget, trust: s.trust, cap: pcCap(s), hints: s.hints };
  const res = pcEventChoose(s, ev, key), ok = res.ok, best = ev.opts[res.bestKey];
  const banner = ok ? '현명한 결정' : '아쉬운 결정';
  const cards = res.items.map((it, i) => `<div class="rcard ${it.tone}" style="animation-delay:${0.3 + i * 0.3}s">
    <span class="ricon">${it.icon}</span><div><b>${it.text}</b><small>${it.feel}</small></div></div>`).join('') || '<p>눈에 보이는 변화는 없습니다.</p>';
  const temp = res.items.filter(i => i.temp);
  const tbox = temp.length ? `<div class="tbox ${ok ? 'gain' : 'loss'}"><b>${ok ? '⏳ 이어지는 효과' : '⛓ 이어지는 효과'}</b>${temp.map(i => `<span>${i.icon} ${i.text}</span>`).join('')}</div>` : '';
  const sparks = ok ? Array.from({ length: 16 }, () => `<i class="spark" style="left:${Math.round(Math.random() * 100)}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s"></i>`).join('') : '';
  const short = ok ? `<div class="short ok">📌 판단 근거: ${ev.lesson}</div>`
    : `<div class="short ng">✅ 더 나은 선택: <b>${res.bestKey}. ${best.label}</b><br>${ev.lesson}</div>`;
  $('mbox').className = `mbox quiz evbox ${ok ? 'res-gain' : 'res-loss'}`;
  $('mbox').innerHTML = `${sparks}<div class="rbanner ${ok ? 'gain' : 'loss'}"><small>${ev.icon} ${ev.name}</small><h2>${banner}</h2></div>
    <div class="mine ${ok ? 'ok' : 'ng'}">내 선택: ${key}. ${res.opt.label}${ok ? ' · 최선의 선택' : ''}</div>
    <div class="rcards">${cards}</div>${pcFeelPanel(before, s)}${tbox}${short}
    <div class="btn-row"><button class="btn primary" id="evDone">계속</button></div>`;
  $('evDone').onclick = () => { pcCloseModal(); onDone(); G.hudPrev = null; };
  if (ok) pcGoldFlash(); else pcPenaltyFx();
  pcRender();
}
