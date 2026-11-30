// 퀴즈 출제·채점·보상/패널티 적용 (화면과 분리된 로직)
// 퀴즈 출제 규칙: 최소 2일 간격, 한 게임 최대 8개, 같은 문제 반복 없음
const PC_QUIZ_MAX = 8, PC_QUIZ_GAP = 2;
// 상황이 급할수록 먼저 출제한다 (병상 초과 > 병상 80% > R_t > 신뢰도 > E2 > 감소세)
const PC_URGENCY = { over: 1.5, near: 1.25, rt: 1, trust: 0.75, e2: 0.5, decline: 0.25, ev_beds: 2.2, ev_fatigue: 2.2, ev_e2: 2.2, ev_reopen: 2.2 };

// 현재 상태에서 활성화된 출제 조건 6가지를 읽는다
function pcQuizTriggers(s) {
  const c = s.c, cap = pcCap(s), h = s.history, n = h.length, t = new Set();
  if (c.H > cap) t.add('over');
  else if (c.H >= cap * 0.8) t.add('near');
  if (s.rt > 1.2) t.add('rt');
  if (s.pol.distance.lvl >= 2 && s.trust < 50) t.add('trust');
  if (c.E2 >= PC.N * 0.003) t.add('e2');
  if (n >= 4 && h[n - 1].inf < h[n - 2].inf && h[n - 2].inf < h[n - 3].inf && h[n - 3].inf < h[n - 4].inf) t.add('decline');
  const f = s.events && s.events.flag; // 이벤트를 해결한 직후 후속 퀴즈
  if (f && s.day - f.day <= 1) t.add('ev_' + f.id);
  return t;
}

// 개념 우선순위: 안 푼 개념 > 틀린 개념 > 맞힌 개념(낮지만 0은 아님)
function pcConceptNeed(s, concept) {
  const r = s.quiz.by[concept];
  if (!r) return 1.5;
  if (r.w > 0 && r.w >= r.r) return 1.2;
  if (r.w > 0) return 0.6;
  return 0.1;
}

function pcQuizPick(s) {
  const qs = s.quiz;
  if (s.over || qs.postponed || qs.asked.length >= PC_QUIZ_MAX || s.day - qs.lastDay < PC_QUIZ_GAP) return null; // 보류한 퀴즈가 있으면 새로 내지 않는다
  // 후반에도 문제가 남도록 날짜에 따라 누적 출제 수를 제한한다
  if (qs.asked.length >= Math.floor(s.day * PC_QUIZ_MAX / PC.DAYS) + 1) return null;
  const trig = pcQuizTriggers(s);
  const cands = PC_QUIZZES.filter(q => !qs.asked.includes(q.id) && trig.has(q.trigger) && s.day >= q.minDay);
  if (!cands.length) return null;
  // 초반 초급 → 중반 중급 → 후반(21일~) 고급 응용 문제
  const target = s.day <= 10 ? 1 : s.day <= 20 ? 2 : 3;
  let best = null, bestScore = -99;
  for (const q of cands) {
    const r = qs.by[q.concept];
    const correctOnly = r && r.r > 0 && r.w === 0;
    const sc = PC_URGENCY[q.trigger] + 2 * pcConceptNeed(s, q.concept) - 1.5 * Math.abs(q.level - target)
      + (correctOnly && q.level >= 2 ? 0.5 : 0) + Math.random() * 0.3; // 맞힌 개념은 더 어려운 문제로 다시 나올 수 있다
    if (sc > bestScore) { best = q; bestScore = sc; }
  }
  return pcQuizBuild(s, best);
}

// '다음에 풀기': 퀴즈를 보관한다. 출제 횟수(최대 8개)에는 포함되지 않고, 상황이 바뀌면 사라진다.
function pcQuizPostpone(s, quiz) {
  const qs = s.quiz, again = qs.postponed && qs.postponed.id === quiz.def.id;
  qs.skipped++;
  qs.lastDay = s.day;
  qs.postponed = { id: quiz.def.id, day: s.day, offers: again ? qs.postponed.offers + 1 : 1 };
}

// 하루 진행 후 호출: 보관한 퀴즈가 유효한지 확인하고(2일 뒤 한 번 더 제안), 없으면 새 퀴즈를 고른다.
function pcQuizNext(s) {
  const qs = s.quiz, p = qs.postponed;
  if (!p) { const q = pcQuizPick(s); return q ? { quiz: q } : null; }
  const def = PC_QUIZZES.find(q => q.id === p.id);
  if (!pcQuizTriggers(s).has(def.trigger)) { qs.postponed = null; return { expired: def, quiz: pcQuizPick(s) }; }
  if (p.offers < 2 && s.day - p.day >= 2 && !s.over) return { quiz: pcQuizBuild(s, def), again: true };
  return null; // 보관 중에는 새 퀴즈를 내지 않는다
}

// 문제를 만들고 선택지를 섞는다. 정답 위치는 매번 달라진다.
function pcQuizBuild(s, def) {
  const d = def.make(s);
  const opts = d.options.map(([t, ok]) => ({ t, ok: !!ok }));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return { def, d, opts, hinted: false };
}

function pcQuizAnswer(s, quiz, idx) {
  const qs = s.quiz, def = quiz.def;
  const correct = idx >= 0 && quiz.opts[idx].ok;
  qs.asked.push(def.id);
  qs.lastDay = s.day;
  qs.postponed = null;
  const rec = qs.by[def.concept] || (qs.by[def.concept] = { r: 0, w: 0 });
  if (correct) { qs.right++; rec.r++; } else { qs.wrong++; rec.w++; }
  const items = pcApplyEffects(s, correct ? def.reward : def.penalty);
  s.rt = pcRt(s);
  return { correct, items };
}

function pcQuizHint(s, quiz) {
  if (quiz.hinted) return true;
  if (s.hints <= 0) return false;
  s.hints--;
  quiz.hinted = true;
  return true;
}

// 보상/패널티를 상태에 반영하고, 화면에 보여 줄 변화 목록(아이콘·체감 설명·임시 효과 여부)을 돌려준다
function pcApplyEffects(s, e) {
  const items = [];
  const add = (icon, text, tone, feel, temp) => items.push({ icon, text, tone, feel, temp: !!temp });
  const clamp = v => Math.max(0, Math.min(100, v));
  const sg = n => (n > 0 ? '+' : '') + n;
  if (e.budget) {
    s.budget += e.budget;
    add(e.budget > 0 ? '💰' : '💸', `예산 ${sg(e.budget)}`, e.budget > 0 ? 'gain' : 'loss',
      e.budget > 0 ? '정책 카드를 더 쓸 여유가 생겼습니다.' : '다음 정책을 쓸 여유가 줄었습니다.');
  }
  if (e.trust) {
    s.trust = clamp(s.trust + e.trust); s.minTrust = Math.min(s.minTrust, s.trust);
    add('🤝', `시민 신뢰도 ${sg(e.trust)}`, e.trust > 0 ? 'gain' : 'loss',
      e.trust > 0 ? '시민들이 방역 지침을 더 잘 따르기 시작합니다.' : '시민 피로가 쌓여 지침 준수가 흔들립니다.');
  }
  if (e.capBonus) { s.capBonus += e.capBonus; add('🛏️', `병상 +${e.capBonus}`, 'gain', `병상이 ${pcCap(s)}개로 늘어 입원자를 더 받을 수 있습니다.`); }
  if (e.hint) { s.hints += e.hint; add('💡', `힌트 토큰 +${e.hint}`, 'gain', '다음 퀴즈에서 힌트를 볼 수 있습니다.'); }
  if (e.buff) {
    s.buff = { days: e.buff.days, bonus: e.buff.bonus };
    add('✨', `${e.buff.days}일간 방역정책 효과 +${Math.round(e.buff.bonus * 100)}%`, 'gain', '지금 적용 중인 정책의 감소 효과가 더 커집니다.', true);
  }
  if (e.slow) {
    s.slow = { days: e.slow.days, mult: e.slow.mult };
    add('🛡️', `${e.slow.days}일간 감염률 -${Math.round((1 - e.slow.mult) * 100)}%`, 'gain', '신규 감염이 그만큼 느려지고 R_t가 내려갑니다.', true);
  }
  if (e.free && !pcAllowed(s, e.free)) { // 이 난이도에 없는 정책 카드는 예산으로 바꿔 준다
    s.budget += 60;
    add('💰', '예산 +60', 'gain', '이 난이도에서는 쓸 수 없는 카드라 예산으로 받았습니다.', true);
  } else if (e.free) {
    s.free[e.free] = true;
    const p = PC_POLICIES.find(x => x.id === e.free);
    add(p.icon, `${p.name} 카드 1장 획득`, 'gain', '다음에 이 카드를 쓸 때 예산이 들지 않습니다.', true);
  }
  if (e.inf) {
    s.pen.infDays = e.inf.days; s.pen.infMult = e.inf.mult;
    add('📈', `다음 ${e.inf.days}일 신규 감염 +${Math.round((e.inf.mult - 1) * 100)}%`, 'loss', '확산이 빨라져 R_t가 올라갑니다.', true);
  }
  if (e.e2) {
    s.pen.e2Days = e.e2.days; s.pen.e2Mult = e.e2.mult;
    if (e.e2.mult < 1) add('🧪', `${e.e2.days}일간 E2 전파 -${Math.round((1 - e.e2.mult) * 100)}%`, 'gain', '찾아내 격리한 만큼 증상 없는 전파가 줄어듭니다.', true);
    else add('🫥', 'E2 전파 하루 동안 증가', 'loss', '증상 없는 전파자가 더 많이 퍼뜨립니다.', true);
  }
  if (e.death) {
    s.death = { days: e.death.days, mult: e.death.mult };
    const down = e.death.mult < 1, pct = Math.round(Math.abs(1 - e.death.mult) * 100);
    add(down ? '🩺' : '☠️', `${e.death.days}일간 사망 위험 ${down ? '-' : '+'}${pct}%`, down ? 'gain' : 'loss', down ? '치료가 제때 이뤄져 중증 환자를 더 살립니다.' : '치료가 늦어져 환자를 더 잃을 수 있습니다.', true);
  }
  if (e.relax === 'distance' && s.pol.distance.lvl > 0) {
    s.pol.distance.lvl--; if (s.pol.distance.lvl === 0) s.pol.distance.left = 0;
    add('🏙️', '거리두기 1단계 완화', 'loss', '접촉이 늘어 감염 위험은 커지지만 시민의 부담은 줄어듭니다.', true);
  }
  if (e.warn) { s.warn = e.warn; add('🚨', '무증상 전파 경고 발령', 'loss', '상황 패널에 경고가 표시됩니다.'); }
  if (e.costMult) { s.costMult = e.costMult; add('🧾', `다음 정책 비용 +${Math.round((e.costMult - 1) * 100)}%`, 'loss', '다음 카드를 쓸 때 예산이 더 듭니다.', true); }
  if (e.deaths) {
    const c = s.c, from = c.H >= e.deaths ? 'H' : 'I2', n = Math.min(e.deaths, c[from]);
    c[from] -= n; c.D += n; s.cumDeaths = c.D;
    add('☠️', `추가 사망자 ${n}명`, 'loss', '치료가 늦어져 환자를 잃었습니다.');
  }
  return items;
}

// 약점·강점 개념 (결과 화면용)
function pcConceptStats(s) {
  const rows = Object.entries(s.quiz.by).map(([name, v]) => ({ name, ...v }));
  return {
    best: rows.filter(r => r.r > 0).sort((a, b) => (b.r - b.w) - (a.r - a.w))[0] || null,
    weak: rows.filter(r => r.w > 0).sort((a, b) => b.w - a.w),
  };
}
