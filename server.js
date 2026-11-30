#!/usr/bin/env node
// Pandemic Command 서버: 정적 파일 + 공유 랭킹 API + 브라우저 오류 기록 (의존 패키지 없음)
//   node ~/ftc/server.js       (8080 포트, Cloud Shell 웹 미리보기로 연다)
// - GET /api/ranking        랭킹 목록(점수순)
// - POST /api/ranking       기록 1개 또는 배열 추가 (입력 검증 후 ~/ftc/ranking.json 에 저장)
// - POST /__ftc/error       브라우저 오류를 ~/ftc/.logs/browser-errors.log 에 적는다 (HTML에 수집 코드를 자동으로 끼워 넣음)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = __dirname, PORT = Number(process.env.PORT || 8080);
const RANK_FILE = path.join(ROOT, 'ranking.json');
const LOG_DIR = path.join(ROOT, '.logs'), ERR_LOG = path.join(LOG_DIR, 'browser-errors.log');
const RANK_MAX = 200, BODY_MAX = 200 * 1024, ERR_LOG_MAX = 200 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const BLOCKED = new Set(['ranking.json', 'server.js']); // 직접 내려받지 않고 API로만 다룬다

// ---- 오류 수집 코드 (HTML <head> 바로 뒤에 삽입) ----
const RELAY = `<script>(function(){var sent={},n=0;
function post(o){try{o.page=location.pathname;var k=o.type+'|'+o.message;if(sent[k]||n>=50)return;sent[k]=1;n++;var b=JSON.stringify(o);
if(navigator.sendBeacon){navigator.sendBeacon('/__ftc/error',b)}else{fetch('/__ftc/error',{method:'POST',body:b,keepalive:true})}}catch(_){}}
function str(a){try{return typeof a==='string'?a:(a&&a.stack)?String(a.stack):JSON.stringify(a)}catch(_){return String(a)}}
function args(x){return Array.prototype.map.call(x,str).join(' ').slice(0,1500)}
window.addEventListener('error',function(e){
 if(e.target&&e.target!==window&&(e.target.src||e.target.href)){post({type:'불러오기 실패',message:String(e.target.src||e.target.href)});return}
 post({type:'오류',message:String(e.message),source:e.filename||null,line:e.lineno||null,col:e.colno||null,stack:e.error&&e.error.stack?String(e.error.stack).slice(0,1500):null})},true);
window.addEventListener('unhandledrejection',function(e){var r=e.reason;post({type:'Promise 오류',message:String(r&&r.message||r),stack:r&&r.stack?String(r.stack).slice(0,1500):null})});
var ce=console.error;console.error=function(){post({type:'console.error',message:args(arguments)});return ce.apply(console,arguments)};
['warn','log'].forEach(function(m){var o=console[m];console[m]=function(){var s=args(arguments);if(s.indexOf('p5.js says')>=0)post({type:'p5.js 안내',message:s});return o.apply(console,arguments)}});
})();</script>`;

function hhmmss() { return new Date().toTimeString().slice(0, 8); }
function codeHash() {
  const h = crypto.createHash('sha1');
  for (const f of fs.readdirSync(ROOT).sort()) if (/\.(html|css|js)$/.test(f)) { h.update(f); h.update(fs.readFileSync(path.join(ROOT, f))); }
  return h.digest('hex').slice(0, 12);
}
function appendLog(text) {
  try {
    fs.mkdirSync(LOG_DIR, { recursive: true });
    if (fs.existsSync(ERR_LOG) && fs.statSync(ERR_LOG).size > ERR_LOG_MAX) {
      const t = fs.readFileSync(ERR_LOG, 'utf8'); fs.writeFileSync(ERR_LOG, t.slice(t.length / 2));
    }
    fs.appendFileSync(ERR_LOG, text);
  } catch (e) { console.error('로그 쓰기 실패', e.message); }
}

// ---- 랭킹 ----
const GRADES = 'SABCF';
const int = (v, lo, hi) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null; };
function sanitize(e) {
  if (!e || typeof e !== 'object') return null;
  const nick = String(e.nick == null ? '' : e.nick).replace(/[\u0000-\u001f\u007f<>&"']/g, '').trim().slice(0, 12);
  const id = String(e.id || '');
  const score = int(e.score, 0, 1000), deaths = int(e.deaths, 0, 10000), cumInf = int(e.cumInf, 0, 10000);
  const over = int(e.overloadDays, 0, 30), trust = int(e.minTrust, 0, 100), day = int(e.day, 0, 30);
  const at = new Date(e.at); const grade = String(e.grade || '');
  if (!nick || !/^[A-Za-z0-9_-]{6,40}$/.test(id) || !GRADES.includes(grade) || grade.length !== 1) return null;
  if ([score, deaths, cumInf, over, trust, day].some(v => v === null)) return null;
  const diff = ['easy', 'normal', 'hard'].includes(e.diff) ? e.diff : 'normal'; // 옛 기록은 중급
  return { id, nick, diff, score, grade, day, deaths, cumInf, overloadDays: over, minTrust: trust, at: isNaN(at) ? new Date().toISOString() : at.toISOString() };
}
const byRank = (a, b) => b.score - a.score || a.deaths - b.deaths || (a.at < b.at ? -1 : 1);
function loadRank() {
  try { const a = JSON.parse(fs.readFileSync(RANK_FILE, 'utf8')); return Array.isArray(a) ? a.map(sanitize).filter(Boolean) : []; } catch (e) { return []; }
}
function addRank(entries) {
  const map = new Map(loadRank().map(e => [e.id, e]));
  let added = 0;
  for (const raw of entries) { const e = sanitize(raw); if (e && !map.has(e.id)) { map.set(e.id, e); added++; } }
  const list = [...map.values()].sort(byRank).slice(0, RANK_MAX);
  const tmp = RANK_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 1)); fs.renameSync(tmp, RANK_FILE);
  return { list, added };
}

// ---- HTTP ----
function readBody(req, res, cb) {
  let n = 0; const chunks = [];
  req.on('data', c => { n += c.length; if (n > BODY_MAX) { res.writeHead(413); res.end(); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { if (n <= BODY_MAX) cb(Buffer.concat(chunks).toString('utf8')); });
}
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': TYPES['.json'], 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }

function serveStatic(req, res, urlPath) {
  let rel; try { rel = decodeURIComponent(urlPath); } catch (e) { res.writeHead(400); return res.end(); }
  if (rel.endsWith('/')) rel += 'index.html';
  const file = path.resolve(ROOT, '.' + rel);
  const sub = path.relative(ROOT, file);
  if (sub.startsWith('..') || path.isAbsolute(sub) || sub.split(path.sep).some(p => p.startsWith('.')) || BLOCKED.has(sub)) { res.writeHead(404); return res.end('not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(file).toLowerCase();
    const head = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' };
    if (ext === '.html') {
      appendLog(`\n---- 화면 열림 ${hhmmss()} ${urlPath} (코드 ${codeHash()})\n`);
      data = Buffer.from(data.toString('utf8').replace(/<head[^>]*>/i, m => m + RELAY));
    }
    res.writeHead(200, head); res.end(data);
  });
}

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/api/ranking' && req.method === 'GET') return json(res, 200, loadRank().sort(byRank));
  if (p === '/api/ranking' && req.method === 'POST') {
    return readBody(req, res, body => {
      let v; try { v = JSON.parse(body); } catch (e) { return json(res, 400, { error: 'JSON 형식이 아닙니다' }); }
      const arr = Array.isArray(v) ? v.slice(0, 100) : [v];
      if (!arr.some(e => sanitize(e))) return json(res, 400, { error: '유효한 기록이 없습니다' });
      const r = addRank(arr); json(res, 200, { added: r.added, list: r.list });
    });
  }
  if (p === '/__ftc/error' && req.method === 'POST') {
    return readBody(req, res, body => {
      try {
        const o = JSON.parse(body);
        const where = o.source ? ` (${String(o.source).split('/').pop()}:${o.line}:${o.col})` : '';
        appendLog(`[${hhmmss()}] ${String(o.type).slice(0, 30)} ${String(o.page || '')}: ${String(o.message).slice(0, 1500)}${where}\n${o.stack ? '  ' + String(o.stack).slice(0, 1500).replace(/\n/g, '\n  ') + '\n' : ''}`);
      } catch (e) { /* 잘못된 본문은 무시 */ }
      res.writeHead(204); res.end();
    });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  serveStatic(req, res, p);
}).listen(PORT, '0.0.0.0', () => console.log(`${ROOT} 를 ${PORT} 포트로 보여 주는 중 (랭킹 API 포함). Cloud Shell 웹 미리보기에서 ${PORT} 포트를 열 것. 끄려면 Ctrl+C`))
  .on('error', e => { console.error(e.code === 'EADDRINUSE' ? `${PORT} 포트를 이미 다른 프로그램이 쓰는 중입니다. 확인: ss -ltnp | grep ${PORT}` : e.message); process.exit(1); });
