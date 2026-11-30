// 하늘과 낮밤 연출. p는 하루의 진행도: 0 = 오전 6시, 0.5 = 오후 6시, 1 = 다음 날 오전 6시
const PC_IDLE_P = 0.12; // 평소에는 오전 9시쯤
const PC_STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 0.6180339 * 7) % 1, y: ((i * 0.3819660 * 11) % 1) * 0.5, r: 0.7 + (i % 3) * 0.45 }));
const pcLerp = (a, b, t) => a + (b - a) * t;
const pcMixRGB = (A, B, t) => A.map((v, i) => pcLerp(v, B[i], t));
const pcCss = A => `rgb(${A.map(Math.round).join(',')})`;

// 빛의 세기(light), 밤 정도(night), 노을 정도(dusk)
function pcSkyState(p) {
  const sun = p < 0.5 ? Math.sin(Math.PI * p / 0.5) : 0;
  const light = Math.min(1, sun * 1.6);
  const near = x => Math.exp(-Math.pow((p - x) / 0.05, 2));
  return { light, night: 1 - light, dusk: Math.max(near(0), near(0.5), near(1)) };
}

function pcClock(p) {
  const h = Math.round(6 + p * 24) % 24, s = pcSkyState(p);
  const icon = s.light > 0.55 ? '☀️' : s.dusk > 0.3 ? '🌇' : '🌙';
  return `${icon} ${String(h).padStart(2, '0')}:00`;
}

function pcDrawSky(ctx, W, H, p, time) {
  const s = pcSkyState(p);
  let top = pcMixRGB([7, 13, 36], [59, 143, 224], s.light), bot = pcMixRGB([26, 38, 80], [191, 228, 255], s.light);
  top = pcMixRGB(top, [96, 58, 122], s.dusk * 0.7); bot = pcMixRGB(bot, [255, 154, 90], s.dusk * 0.85);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, pcCss(top)); g.addColorStop(1, pcCss(bot));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (s.night > 0.05) { // 별
    ctx.fillStyle = '#fff';
    for (const st of PC_STARS) { ctx.globalAlpha = s.night * (0.45 + 0.45 * Math.sin(time * 2 + st.x * 30)); ctx.fillRect(st.x * W, st.y * H, st.r, st.r); }
    ctx.globalAlpha = 1;
  }
  // 해(오전 6시~오후 6시)와 달(밤)이 하늘을 가로지른다
  const isSun = p < 0.5, q = isSun ? p / 0.5 : (p - 0.5) / 0.5;
  const cx = W * (-0.04 + 1.08 * q), cy = H * (0.4 - 0.3 * Math.sin(Math.PI * q)), r = Math.max(9, H * 0.055);
  const glow = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 4);
  glow.addColorStop(0, isSun ? 'rgba(255,214,102,.55)' : 'rgba(210,225,255,.35)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(cx - r * 4, cy - r * 4, r * 8, r * 8);
  ctx.fillStyle = isSun ? '#ffd45e' : '#e8eefc';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  if (!isSun) { ctx.fillStyle = 'rgba(150,165,200,.55)'; ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fill(); }
  // 구름
  ctx.fillStyle = `rgba(255,255,255,${0.12 + 0.4 * s.light})`;
  for (let i = 0; i < 3; i++) {
    const x = ((time * (6 + i * 3) + i * W * 0.4) % (W + 120)) - 60, y = H * (0.12 + i * 0.1);
    ctx.beginPath(); ctx.ellipse(x, y, 34, 9, 0, 0, Math.PI * 2); ctx.ellipse(x + 20, y - 6, 22, 8, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// 밤에는 장면 전체를 어둡고 푸르게 덮는다 (창문과 가로등은 이 위에 따로 밝게 그린다)
function pcDrawNightOverlay(ctx, W, H, p) {
  const s = pcSkyState(p);
  if (s.night < 0.02) return s;
  ctx.fillStyle = `rgba(8,16,48,${0.45 * s.night})`;
  ctx.fillRect(0, 0, W, H);
  return s;
}
