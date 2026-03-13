/**
 * payoff.js
 * Renders the P&L payoff SVG chart with profit/loss zones,
 * spot line, breakeven markers, and legs legend.
 */

'use strict';

function refreshPayoffUI() {
  const legs  = STATE.legs;
  const sym   = STATE.currentSymbol;
  const spot  = getCurrentPrice(sym);
  const lot   = SYMBOLS[sym].lotSize;

  // Metrics strip
  const metricsEl = document.getElementById('payoffMetrics');

  if (!legs || legs.length === 0) {
    document.getElementById('payoffEmpty').style.display = 'block';
    document.getElementById('payoffChartWrap').style.display = 'none';
    document.getElementById('legsLegend').innerHTML = '';
    metricsEl.innerHTML = '';
    return;
  }

  document.getElementById('payoffEmpty').style.display = 'none';
  document.getElementById('payoffChartWrap').style.display = 'block';
  document.getElementById('payoffSymLabel').textContent = sym;

  const pts  = calculatePayoff(legs, spot);
  const pnls = pts.map(p => p.pnl);
  const maxP = Math.max(...pnls);
  const minP = Math.min(...pnls);

  // Breakevens
  const bes = [];
  for (let i=1;i<pts.length;i++) {
    if ((pts[i-1].pnl<0&&pts[i].pnl>=0)||(pts[i-1].pnl>=0&&pts[i].pnl<0)) {
      bes.push(((pts[i-1].price+pts[i].price)/2).toFixed(0));
    }
  }

  // Render metrics strip
  const netPrem = legs.reduce((a,l) =>
    a + (l.action==='buy'?-1:1)*l.premium*l.qty*lot, 0
  );

  metricsEl.innerHTML = [
    { lbl:'Max Profit', val: maxP > 200000 ? 'Unlimited' : '₹'+maxP.toLocaleString('en-IN',{maximumFractionDigits:0}), cls:'green' },
    { lbl:'Max Loss',   val: minP < -200000 ? 'Unlimited' : '₹'+Math.abs(minP).toLocaleString('en-IN',{maximumFractionDigits:0}), cls:'red' },
    { lbl:'Breakeven(s)', val: bes.length ? bes.join(' / ') : 'None', cls:'gold' },
    { lbl:'Net Premium',  val: (netPrem<0?'-':'')+'₹'+Math.abs(netPrem).toLocaleString('en-IN',{maximumFractionDigits:0}), cls: netPrem>=0?'green':'red' },
  ].map(m => `
    <div class="metric-card">
      <div class="metric-lbl">${m.lbl}</div>
      <div class="metric-val ${m.cls}" style="font-size:20px">${m.val}</div>
    </div>
  `).join('');

  drawPayoffSVG(pts, spot, bes, maxP, minP);
  renderLegsLegend(legs);
}

/* ─── SVG chart ───────────────────────────────────────────────────── */
function drawPayoffSVG(pts, spot, bes, maxPnl, minPnl) {
  const svg = document.getElementById('payoffSvg');
  const W=860, H=300;
  const PAD={ t:24, r:20, b:42, l:76 };
  const CW = W-PAD.l-PAD.r;
  const CH = H-PAD.t-PAD.b;

  const prices = pts.map(p=>p.price);
  const minPrice = prices[0], maxPrice = prices[prices.length-1];

  const pnlMin = Math.min(0, minPnl) * 1.12;
  const pnlMax = Math.max(0, maxPnl) * 1.12 || 5000;

  const toX = p  => PAD.l + ((p - minPrice) / (maxPrice - minPrice)) * CW;
  const toY = v  => PAD.t + ((pnlMax - v) / (pnlMax - pnlMin)) * CH;
  const zY   = toY(0);
  const sX   = toX(spot);

  const fmtK = v => {
    const abs = Math.abs(v);
    if (abs>=100000) return (v/100000).toFixed(1)+'L';
    if (abs>=1000)   return (v/1000).toFixed(0)+'K';
    return v.toFixed(0);
  };

  // Build profit & loss polyline points
  const profPts = pts.filter(p=>p.pnl>=0).map(p=>`${toX(p.price).toFixed(1)},${toY(p.pnl).toFixed(1)}`).join(' ');
  const lossPts = pts.filter(p=>p.pnl<=0).map(p=>`${toX(p.price).toFixed(1)},${toY(p.pnl).toFixed(1)}`).join(' ');

  // Fill areas
  const profArea = pts.map((p,i) => (i===0?'M':'L')+`${toX(p.price).toFixed(1)},${toY(Math.max(0,p.pnl)).toFixed(1)}`).join(' ')
    + ` L${toX(prices[prices.length-1]).toFixed(1)},${zY.toFixed(1)} L${toX(prices[0]).toFixed(1)},${zY.toFixed(1)} Z`;
  const lossArea = pts.map((p,i) => (i===0?'M':'L')+`${toX(p.price).toFixed(1)},${toY(Math.min(0,p.pnl)).toFixed(1)}`).join(' ')
    + ` L${toX(prices[prices.length-1]).toFixed(1)},${zY.toFixed(1)} L${toX(prices[0]).toFixed(1)},${zY.toFixed(1)} Z`;

  // Y ticks
  const nTicks = 5;
  const yTicks = Array.from({length:nTicks+1},(_,i)=>pnlMin + i*(pnlMax-pnlMin)/nTicks);

  // X ticks (7)
  const xTicks = Array.from({length:7},(_,i)=>Math.round(minPrice + i*(maxPrice-minPrice)/6));

  let html = `
    <defs>
      <linearGradient id="gProf" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#1fd09a" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#1fd09a" stop-opacity="0.03"/>
      </linearGradient>
      <linearGradient id="gLoss" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stop-color="#ff4d4d" stop-opacity="0.32"/>
        <stop offset="100%" stop-color="#ff4d4d" stop-opacity="0.03"/>
      </linearGradient>
    </defs>
  `;

  // Grid lines + Y labels
  yTicks.forEach(v => {
    const y = toY(v).toFixed(1);
    html += `<line x1="${PAD.l}" y1="${y}" x2="${W-PAD.r}" y2="${y}" stroke="#1e304a" stroke-width="1"/>`;
    html += `<text x="${PAD.l-6}" y="${+y+4}" text-anchor="end" fill="#3d5a7a" font-size="10" font-family="JetBrains Mono,monospace">${fmtK(v)}</text>`;
  });

  // Zero baseline
  html += `<line x1="${PAD.l}" y1="${zY.toFixed(1)}" x2="${W-PAD.r}" y2="${zY.toFixed(1)}" stroke="#28406a" stroke-width="1.5" stroke-dasharray="5,4"/>`;
  html += `<text x="${PAD.l-6}" y="${zY+4}" text-anchor="end" fill="#7a9abf" font-size="10" font-family="JetBrains Mono,monospace">0</text>`;

  // Fill areas
  html += `<path d="${profArea}" fill="url(#gProf)"/>`;
  html += `<path d="${lossArea}" fill="url(#gLoss)"/>`;

  // Payoff lines
  if (profPts) html += `<polyline points="${profPts}" fill="none" stroke="#1fd09a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (lossPts) html += `<polyline points="${lossPts}" fill="none" stroke="#ff4d4d" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

  // Spot line
  html += `<line x1="${sX.toFixed(1)}" y1="${PAD.t}" x2="${sX.toFixed(1)}" y2="${H-PAD.b}" stroke="#f5a623" stroke-width="1.5" stroke-dasharray="6,3"/>`;
  html += `<text x="${sX.toFixed(1)}" y="${PAD.t-6}" text-anchor="middle" fill="#f5a623" font-size="10" font-family="JetBrains Mono,monospace">SPOT</text>`;

  // Breakeven markers
  bes.forEach(be => {
    const bx = toX(+be).toFixed(1);
    html += `<circle cx="${bx}" cy="${zY.toFixed(1)}" r="5" fill="#00d4e8" stroke="var(--bg0)" stroke-width="1.5"/>`;
    html += `<text x="${bx}" y="${zY-9}" text-anchor="middle" fill="#00d4e8" font-size="9" font-family="JetBrains Mono,monospace">${be}</text>`;
  });

  // X axis labels
  xTicks.forEach(p => {
    const x = toX(p).toFixed(1);
    html += `<text x="${x}" y="${H-PAD.b+16}" text-anchor="middle" fill="#3d5a7a" font-size="10" font-family="JetBrains Mono,monospace">${p.toLocaleString('en-IN')}</text>`;
  });

  // Axis border
  html += `<line x1="${PAD.l}" y1="${PAD.t}" x2="${PAD.l}" y2="${H-PAD.b}" stroke="#1e304a" stroke-width="1"/>`;
  html += `<line x1="${PAD.l}" y1="${H-PAD.b}" x2="${W-PAD.r}" y2="${H-PAD.b}" stroke="#1e304a" stroke-width="1"/>`;

  svg.innerHTML = html;
}

/* ─── Legs legend ────────────────────────────────────────────────── */
function renderLegsLegend(legs) {
  const el = document.getElementById('legsLegend');
  el.innerHTML = legs.map(l => `
    <div class="legend-item ${l.action}">
      <strong>${l.action.toUpperCase()}</strong>
      ${l.qty}× ${l.type.toUpperCase()} ${l.strike.toLocaleString('en-IN')} @ ₹${l.premium}
    </div>
  `).join('');
}
