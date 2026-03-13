/**
 * strategy.js
 * Strategy builder — presets, multi-leg table, Greeks & metrics.
 */

'use strict';

const PRESETS = [
  {
    name: 'Bull Call Spread',
    build: (spot, step) => [
      { type:'call', action:'buy',  strike: atm(spot,step),        qty:1 },
      { type:'call', action:'sell', strike: atm(spot,step)+2*step, qty:1 },
    ],
  },
  {
    name: 'Bear Put Spread',
    build: (spot, step) => [
      { type:'put', action:'buy',  strike: atm(spot,step),        qty:1 },
      { type:'put', action:'sell', strike: atm(spot,step)-2*step, qty:1 },
    ],
  },
  {
    name: 'Long Straddle',
    build: (spot, step) => [
      { type:'call', action:'buy', strike: atm(spot,step), qty:1 },
      { type:'put',  action:'buy', strike: atm(spot,step), qty:1 },
    ],
  },
  {
    name: 'Short Straddle',
    build: (spot, step) => [
      { type:'call', action:'sell', strike: atm(spot,step), qty:1 },
      { type:'put',  action:'sell', strike: atm(spot,step), qty:1 },
    ],
  },
  {
    name: 'Strangle',
    build: (spot, step) => [
      { type:'put',  action:'buy', strike: atm(spot,step)-2*step, qty:1 },
      { type:'call', action:'buy', strike: atm(spot,step)+2*step, qty:1 },
    ],
  },
  {
    name: 'Iron Condor',
    build: (spot, step) => [
      { type:'put',  action:'buy',  strike: atm(spot,step)-4*step, qty:1 },
      { type:'put',  action:'sell', strike: atm(spot,step)-2*step, qty:1 },
      { type:'call', action:'sell', strike: atm(spot,step)+2*step, qty:1 },
      { type:'call', action:'buy',  strike: atm(spot,step)+4*step, qty:1 },
    ],
  },
  {
    name: 'Iron Butterfly',
    build: (spot, step) => [
      { type:'put',  action:'buy',  strike: atm(spot,step)-3*step, qty:1 },
      { type:'put',  action:'sell', strike: atm(spot,step),        qty:1 },
      { type:'call', action:'sell', strike: atm(spot,step),        qty:1 },
      { type:'call', action:'buy',  strike: atm(spot,step)+3*step, qty:1 },
    ],
  },
  {
    name: 'Covered Call',
    build: (spot, step) => [
      { type:'call', action:'sell', strike: atm(spot,step)+2*step, qty:1 },
    ],
  },
];

function atm(spot, step) { return Math.round(spot/step)*step; }

function mockPremium(type, strike, spot, stepSize) {
  const moneyness = Math.abs(strike - spot);
  const base = Math.max(5, 250 - moneyness * (1/stepSize) * 120) + Math.random()*25;
  return +base.toFixed(2);
}

/* ─── Render presets ──────────────────────────────────────────────── */
function renderPresets() {
  const wrap = document.getElementById('presetBtns');
  wrap.innerHTML = '';
  PRESETS.forEach(p => {
    const btn = document.createElement('button');
    btn.className = 'preset-btn' + (STATE.activePreset === p.name ? ' active' : '');
    btn.textContent = p.name;
    btn.onclick = () => loadPreset(p);
    wrap.appendChild(btn);
  });
}

function loadPreset(preset) {
  const sym   = STATE.currentSymbol;
  const spot  = getCurrentPrice(sym);
  const step  = SYMBOLS[sym].stepSize;

  STATE.activePreset = preset.name;
  STATE.legs = preset.build(spot, step).map(l => ({
    id: Date.now() + Math.random(),
    ...l,
    premium: mockPremium(l.type, l.strike, spot, step),
  }));
  refreshStrategyUI();
  refreshPayoffUI();
  renderPresets(); // highlight active
}

/* ─── Legs table ──────────────────────────────────────────────────── */
function refreshStrategyUI() {
  const sym = STATE.currentSymbol;
  document.getElementById('legSymLabel').textContent = sym + ' · LOT ' + SYMBOLS[sym].lotSize;

  const empty    = document.getElementById('legsEmpty');
  const table    = document.getElementById('legsTable');
  const hasLegs  = STATE.legs.length > 0;
  empty.style.display = hasLegs ? 'none' : 'block';
  table.style.display = hasLegs ? 'table' : 'none';

  if (hasLegs) renderLegsTable();
  updateMetrics();
}

function renderLegsTable() {
  const sym  = STATE.currentSymbol;
  const cfg  = SYMBOLS[sym];
  const spot = Math.round(getCurrentPrice(sym));
  const body = document.getElementById('legsBody');
  body.innerHTML = '';

  // Build strike options
  const strikes = [];
  const a = Math.round(spot / cfg.stepSize) * cfg.stepSize;
  for (let i = -18; i <= 18; i++) strikes.push(a + i * cfg.stepSize);

  STATE.legs.forEach((leg, idx) => {
    const tr = document.createElement('tr');

    const actionBadge = leg.action === 'buy'
      ? `<span class="buy-tag">BUY</span>`
      : `<span class="sell-tag">SELL</span>`;

    const strikeOpts = strikes.map(s =>
      `<option value="${s}" ${s===leg.strike?'selected':''}>${s.toLocaleString('en-IN')}</option>`
    ).join('');

    tr.innerHTML = `
      <td>
        <select onchange="updateLeg(${idx},'action',this.value)">
          <option value="buy"  ${leg.action==='buy'?'selected':''}>BUY</option>
          <option value="sell" ${leg.action==='sell'?'selected':''}>SELL</option>
        </select>
      </td>
      <td>
        <select onchange="updateLeg(${idx},'type',this.value)">
          <option value="call" ${leg.type==='call'?'selected':''}>CALL</option>
          <option value="put"  ${leg.type==='put'?'selected':''}>PUT</option>
        </select>
      </td>
      <td>
        <select onchange="updateLeg(${idx},'strike',+this.value)">${strikeOpts}</select>
      </td>
      <td>
        <input type="number" value="${leg.premium}" min="0.05" step="0.05" style="width:70px"
          onchange="updateLeg(${idx},'premium',+this.value)" />
      </td>
      <td>
        <input type="number" value="${leg.qty}" min="1" max="100" style="width:55px"
          onchange="updateLeg(${idx},'qty',+this.value)" />
      </td>
      <td>
        <button onclick="removeLeg(${idx})"
          style="background:none;border:none;color:var(--red);cursor:pointer;font-size:16px;padding:0 4px">×</button>
      </td>
    `;
    body.appendChild(tr);
  });
}

function updateLeg(idx, field, value) {
  if (STATE.legs[idx]) {
    STATE.legs[idx][field] = value;
    refreshStrategyUI();
    refreshPayoffUI();
  }
}

function removeLeg(idx) {
  STATE.legs.splice(idx, 1);
  refreshStrategyUI();
  refreshPayoffUI();
  updateChainFooter();
}

function addBlankLeg() {
  const sym  = STATE.currentSymbol;
  const spot = Math.round(getCurrentPrice(sym));
  const step = SYMBOLS[sym].stepSize;
  STATE.legs.push({
    id: Date.now(),
    type: 'call', action: 'buy',
    strike: Math.round(spot/step)*step,
    premium: mockPremium('call', spot, spot, step),
    qty: 1,
  });
  refreshStrategyUI();
  refreshPayoffUI();
}

/* ─── Metrics & Greeks ────────────────────────────────────────────── */
function updateMetrics() {
  const legs   = STATE.legs;
  const sym    = STATE.currentSymbol;
  const lot    = SYMBOLS[sym].lotSize;

  const netPrem = legs.reduce((a,l) =>
    a + (l.action==='buy'?-1:1) * l.premium * l.qty * lot, 0
  );

  // Estimate max profit / loss from payoff curve
  const spot = getCurrentPrice(sym);
  const pts  = calculatePayoff(legs, spot);
  const pnls = pts.map(p => p.pnl);
  const maxP = pnls.length ? Math.max(...pnls) : 0;
  const maxL = pnls.length ? Math.min(...pnls) : 0;

  // Breakevens
  const bes = [];
  for (let i=1;i<pts.length;i++) {
    if ((pts[i-1].pnl<0&&pts[i].pnl>=0)||(pts[i-1].pnl>=0&&pts[i].pnl<0)) {
      bes.push(((pts[i-1].price+pts[i].price)/2).toFixed(0));
    }
  }

  // Greeks (simplified net)
  const delta = legs.reduce((a,l) => {
    const d = l.type==='call' ? 0.5 : -0.5;
    return a + (l.action==='buy'?1:-1)*d*l.qty;
  }, 0);

  set('m-net',     (netPrem<0?'-':'') + '₹' + Math.abs(netPrem).toLocaleString('en-IN',{maximumFractionDigits:0}));
  set('m-net-sub', netPrem>=0 ? 'Credit Received' : 'Debit Paid');
  set('m-profit',  maxP > 50000 ? 'Unlimited' : '₹'+maxP.toLocaleString('en-IN',{maximumFractionDigits:0}));
  set('m-loss',    maxL < -50000 ? 'Unlimited' : '₹'+Math.abs(maxL).toLocaleString('en-IN',{maximumFractionDigits:0}));
  set('m-be',      bes.length ? bes.join(' / ') : '—');
  set('g-delta',   delta.toFixed(3));
  set('g-gamma',   (legs.length*0.00085).toFixed(4));
  set('g-theta',   (-legs.length*12.5).toFixed(2));
  set('g-vega',    (legs.length*8.2).toFixed(2));

  // Colour net
  const netEl = document.getElementById('m-net');
  if (netEl) netEl.style.color = netPrem>=0 ? 'var(--grn)' : 'var(--red)';
}

function set(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
