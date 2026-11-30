// p5.js 그래프: 현재 감염자, 입원자, 신규 감염자, 병상 용량선
function pcChartSize() {
  const w = Math.max(260, document.getElementById('chart').clientWidth || 300);
  return [w, w < 500 ? 230 : 300];
}
function setup() {
  const [w, h] = pcChartSize();
  createCanvas(w, h).parent('chart');
  textFont('sans-serif');
}
function windowResized() { const [w, h] = pcChartSize(); resizeCanvas(w, h); }
function pcChartResize() { const [w, h] = pcChartSize(); if (w !== width || h !== height) resizeCanvas(w, h); }

function draw() {
  background('#0d1626');
  const hist = G.s ? G.s.history : [];
  const L = 42, R = 10, T = 10, B = 26, w = width - L - R, h = height - T - B;
  const xMax = PC.DAYS;
  let yMax = 60;
  for (const p of hist) yMax = Math.max(yMax, p.inf, p.hosp, p.cap, p.newInf);
  yMax *= 1.12;
  const X = d => L + d / xMax * w, Y = v => T + h - v / yMax * h;

  textSize(11);
  for (let i = 0; i <= 4; i++) {
    const v = yMax * i / 4;
    stroke('#22324d'); strokeWeight(1); line(L, Y(v), L + w, Y(v));
    noStroke(); fill('#8fa3c0'); textAlign(RIGHT, CENTER); text(Math.round(v), L - 5, Y(v));
  }
  noStroke(); fill('#8fa3c0'); textAlign(CENTER, TOP);
  for (let d = 0; d <= xMax; d += 5) text(d + '일', X(d), T + h + 7);

  // 입원자가 병상을 넘은 구간 표시
  noStroke(); fill(185, 28, 28, 70);
  for (let i = 1; i < hist.length; i++) {
    if (hist[i].hosp > hist[i].cap) rect(X(hist[i - 1].day), T, X(hist[i].day) - X(hist[i - 1].day), h);
  }

  noFill();
  const series = (key, col, dash) => {
    stroke(col); strokeWeight(2.5);
    drawingContext.setLineDash(dash ? [6, 4] : []);
    beginShape();
    for (const p of hist) vertex(X(p.day), Y(p[key]));
    endShape();
    drawingContext.setLineDash([]);
  };
  series('cap', '#22c55e', true);
  series('newInf', '#fbbf24');
  series('inf', '#ef4444');
  series('hosp', '#3b82f6');
}
