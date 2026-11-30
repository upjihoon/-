// 랭킹: 서버(/api/ranking)가 있으면 공유 랭킹, 없으면 이 브라우저(localStorage). 랭킹 코드로 수동 공유도 가능.
const PC_RANK_KEY = 'pc_rank_v1', PC_NICK_KEY = 'pc_nick', PC_RANK_MAX = 200;
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 저장 불가 환경은 무시 */ } };
const rint = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null; };

// 서버와 같은 규칙으로 기록을 검증한다 (가져온 코드는 믿지 않는다)
function pcRankClean(e) {
  if (!e || typeof e !== 'object') return null;
  const nick = String(e.nick == null ? '' : e.nick).replace(/[\u0000-\u001f\u007f<>&"']/g, '').trim().slice(0, 12);
  const id = String(e.id || ''), grade = String(e.grade || ''), at = new Date(e.at);
  const v = [rint(e.score, 0, 1000), rint(e.deaths, 0, 10000), rint(e.cumInf, 0, 10000), rint(e.overloadDays, 0, 30), rint(e.minTrust, 0, 100), rint(e.day, 0, 30)];
  if (!nick || !/^[A-Za-z0-9_-]{6,40}$/.test(id) || !/^[SABCF]$/.test(grade) || v.some(x => x === null)) return null;
  const diff = PC_DIFF_IDS.includes(e.diff) ? e.diff : 'normal'; // 난이도 구분이 없던 옛 기록은 중급
  return { id, nick, diff, score: v[0], grade, day: v[5], deaths: v[1], cumInf: v[2], overloadDays: v[3], minTrust: v[4], at: isNaN(at) ? new Date().toISOString() : at.toISOString() };
}
const pcRankSort = l => l.slice().sort((a, b) => b.score - a.score || a.deaths - b.deaths || (a.at < b.at ? -1 : 1)).slice(0, PC_RANK_MAX);
function pcRankMerge(...lists) {
  const m = new Map();
  for (const l of lists) for (const e of l) { const c = pcRankClean(e); if (c && !m.has(c.id)) m.set(c.id, c); }
  return pcRankSort([...m.values()]);
}
function pcRankLocal() { try { return pcRankMerge(JSON.parse(lsGet(PC_RANK_KEY) || '[]')); } catch (e) { return []; } }
const pcRankLocalSave = list => lsSet(PC_RANK_KEY, JSON.stringify(list));

async function pcRankServer() {
  try {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 2500);
    const r = await fetch('/api/ranking', { cache: 'no-store', signal: ac.signal });
    clearTimeout(t);
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null;
    const a = await r.json();
    return Array.isArray(a) ? a : null;
  } catch (e) { return null; }
}
async function pcRankPost(entries) {
  try {
    const r = await fetch('/api/ranking', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entries) });
    return r.ok;
  } catch (e) { return false; }
}
// 서버가 있으면 이 브라우저에만 있던 기록도 서버로 올려 합친다
async function pcRankAll() {
  const local = pcRankLocal(), srv = await pcRankServer();
  if (!srv) return { list: local, mode: 'local' };
  const have = new Set(srv.map(e => e.id)), missing = local.filter(e => !have.has(e.id));
  if (missing.length) await pcRankPost(missing.slice(0, 100));
  return { list: pcRankMerge(missing.length ? (await pcRankServer()) || srv : srv, local), mode: 'server' };
}

function pcRankTable(list, mineId) {
  if (!list.length) return '<p>아직 기록이 없습니다. 첫 번째 기록의 주인공이 되어 보세요.</p>';
  const row = (e, i) => `<tr class="${e.id === mineId ? 'mine' : ''}"><td>${i + 1}</td><td>${pcEsc(e.nick)}</td><td><span class="gchip g${e.grade}">${e.grade}</span></td><td>${e.score}</td><td>${e.deaths}</td><td>${e.overloadDays}일</td></tr>`;
  const rows = list.slice(0, 10).map(row);
  const mi = list.findIndex(e => e.id === mineId);
  if (mi >= 10) rows.push('<tr class="gap"><td colspan="6">⋮</td></tr>', row(list[mi], mi));
  return `<table class="rtable"><tr><th>순위</th><th>닉네임</th><th>등급</th><th>점수</th><th>사망</th><th>초과일</th></tr>${rows.join('')}</table>`;
}

// 난이도별 랭킹: 위쪽 탭으로 초급/중급/고급을 바꿔 본다. 돌려주는 list와 rank는 고른 난이도 안의 값이다.
async function pcRankDraw(p, mineId, diff) {
  diff = diff || G.rankDiff || G.diff || 'normal';
  G.rankDiff = diff;
  const { list: all, mode } = await pcRankAll();
  const list = all.filter(e => e.diff === diff);
  $(p + 'Mode').textContent = mode === 'server' ? '🌐 공유 랭킹: 이 서버에 접속한 모든 브라우저와 함께 집계됩니다.' : '💾 이 브라우저에만 저장됩니다. 아래 랭킹 코드로 다른 사람과 공유할 수 있습니다.';
  const tabs = PC_DIFF_IDS.map(id => `<button type="button" class="rtab ${id === diff ? 'on' : ''}" data-rd="${id}">${PC_DIFFS[id].icon} ${PC_DIFFS[id].name} <small>${all.filter(e => e.diff === id).length}</small></button>`).join('');
  $(p + 'Table').innerHTML = `<div class="rtabs">${tabs}</div>${pcRankTable(list, mineId)}`;
  $(p + 'Table').querySelectorAll('[data-rd]').forEach(b => b.onclick = () => pcRankDraw(p, mineId, b.dataset.rd));
  const mi = list.findIndex(e => e.id === mineId);
  return { list, mode, rank: mi < 0 ? null : mi + 1 };
}

// 랭킹 코드: 기록을 문자열로 만들거나 붙여넣어 가져온다
function pcRankToolsHtml(p) {
  return `<div class="rtools"><div class="rrow"><button class="btn" id="${p}Exp">📋 랭킹 코드 만들기</button><button class="btn" id="${p}Imp">📥 코드 가져오기</button></div>
    <textarea id="${p}Code" rows="3" placeholder="다른 사람의 랭킹 코드를 붙여넣고 가져오기를 누르세요. 코드 만들기를 누르면 내 랭킹 코드가 여기에 나타납니다."></textarea><div class="rmsg" id="${p}Msg"></div></div>`;
}
function pcRankToolsBind(p, refresh) {
  const msg = t => { $(p + 'Msg').textContent = t; };
  $(p + 'Exp').onclick = async () => {
    const { list } = await pcRankAll();
    const bytes = new TextEncoder().encode(JSON.stringify(list.slice(0, 30)));
    let bin = ''; bytes.forEach(b => { bin += String.fromCharCode(b); });
    const code = 'PCR1:' + btoa(bin);
    $(p + 'Code').value = code;
    try { await navigator.clipboard.writeText(code); msg(`기록 ${Math.min(30, list.length)}개를 코드로 만들어 복사했습니다. 다른 사람에게 보내 주세요.`); }
    catch (e) { $(p + 'Code').select(); msg('코드를 만들었습니다. 선택된 코드를 Ctrl+C로 복사하세요.'); }
  };
  $(p + 'Imp').onclick = async () => {
    const code = $(p + 'Code').value.trim();
    if (!code.startsWith('PCR1:') || code.length > 150000) return msg('올바른 랭킹 코드가 아닙니다. PCR1: 로 시작해야 합니다.');
    let arr;
    try { const bin = atob(code.slice(5)); arr = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))); } catch (e) { return msg('코드를 해석하지 못했습니다. 복사가 잘렸는지 확인하세요.'); }
    if (!Array.isArray(arr)) return msg('코드 내용이 올바르지 않습니다.');
    const clean = arr.slice(0, 100).map(pcRankClean).filter(Boolean);
    if (!clean.length) return msg('유효한 기록이 없습니다.');
    const before = new Set(pcRankLocal().map(e => e.id)), fresh = clean.filter(e => !before.has(e.id));
    pcRankLocalSave(pcRankMerge(pcRankLocal(), clean));
    await pcRankPost(clean);
    msg(`기록 ${fresh.length}개를 새로 가져왔습니다${clean.length - fresh.length ? ` (이미 있던 기록 ${clean.length - fresh.length}개)` : ''}.`);
    refresh();
  };
}

// 결과 화면: 닉네임을 입력해 랭킹에 등록하고 내 순위를 확인한다
function pcRankInit(fb, s, c) {
  const box = $('rankBox');
  if (s.practice) { box.innerHTML = '<h3>🧪 연습 모드</h3><div class="rmsg">연습 모드의 결과는 랭킹에 반영되지 않습니다. 랭킹에 도전하려면 "작전 시작"으로 실제 게임을 해 보세요.</div>'; return; }
  box.innerHTML = `<h3>🏆 랭킹</h3><div class="rsave"><input id="rkNick" maxlength="12" placeholder="닉네임 (최대 12자)" value="${pcEsc(lsGet(PC_NICK_KEY) || '')}">
    <button class="btn primary" id="rkBtn">랭킹에 등록</button></div><div class="rmsg" id="rkMsg">닉네임을 입력하고 등록하면 내 순위가 표시됩니다.</div>
    <div class="rmsg" id="rkMode"></div><div id="rkTable">불러오는 중…</div>${pcRankToolsHtml('rk')}`;
  pcRankToolsBind('rk', () => pcRankDraw('rk', G.rankMine));
  G.rankMine = null;
  pcRankDraw('rk', null, s.diff);
  $('rkBtn').onclick = async () => {
    const nick = $('rkNick').value.replace(/[\u0000-\u001f\u007f<>&"']/g, '').trim().slice(0, 12);
    if (!nick) { $('rkMsg').textContent = '닉네임을 입력해 주세요.'; return; }
    const rnd = new Uint8Array(8); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(rnd) : rnd.forEach((_, i) => { rnd[i] = Math.random() * 256; });
    const entry = { diff: s.diff, id: 'p' + Array.from(rnd, b => b.toString(16).padStart(2, '0')).join(''), nick, score: fb.score, grade: fb.grade,
      day: Math.min(PC.DAYS, s.day - 1), deaths: c.D, cumInf: Math.round(s.cumInf), overloadDays: s.overloadDays, minTrust: Math.round(s.minTrust), at: new Date().toISOString() };
    $('rkBtn').disabled = true; $('rkNick').disabled = true;
    lsSet(PC_NICK_KEY, nick);
    pcRankLocalSave(pcRankMerge(pcRankLocal(), [entry]));
    await pcRankPost([entry]);
    G.rankMine = entry.id;
    const r = await pcRankDraw('rk', entry.id, s.diff);
    $('rkBtn').textContent = '등록 완료';
    $('rkMsg').innerHTML = r.rank ? `🎉 <b class="gold">${pcEsc(nick)}</b> 님의 순위는 <b class="gold">${r.rank}위</b> / ${PC_DIFFS[s.diff].name} 전체 ${r.list.length}명입니다.` : '등록했습니다.';
  };
}

// 시작 화면의 "랭킹 보기"
function pcRankModal() {
  pcModal(`<h2>🏆 랭킹</h2><div class="rmsg" id="rmMode"></div><div id="rmTable">불러오는 중…</div>${pcRankToolsHtml('rm')}
    <div class="btn-row"><button class="btn primary" onclick="pcCloseModal()">닫기</button></div>`);
  pcRankToolsBind('rm', () => pcRankDraw('rm', null));
  pcRankDraw('rm', null, G.diff);
}
