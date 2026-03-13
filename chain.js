/**
 * chain.js
 * Renders the options chain table, handles expiry switching,
 * live LTP simulation, and strike selection for strategy builder.
 */

'use strict';

let _chainData = [];
let _chainInterval = null;

function renderExpiryButtons(expiries, active) {
  const grp = document.getElementById('expiryGroup');
  grp.innerHTML = '';
  expiries.forEach(e => {
    const btn = document.createElement('button');
    btn.className = 'expiry-btn' + (e === active ? ' active' : '');
    btn.textContent = e;
    btn.onclick = () => {
      document.querySelectorAll('.expiry-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('chainExpiry').textContent = e;
      STATE.currentExpiry = e;
      loadChain();
    };
    grp.appendChild(btn);
  });
}

function loadChain() {
  const sym   = STATE.currentSymbol;
  const cfg   = SYMBOLS[sym];
  const spot  = Math.round(getCurrentPrice(sym));

  document.getElementById('chainTitle').textContent   = cfg.name + ' Options Chain';
  document.getElementById('chainLot').textContent     = 'Lot: ' + cfg.lotSize;
  document.getElementById('chainExpiry').textContent  = STATE.currentExpiry;
  document.getElementById('spotDisplay').textContent  = formatPrice(spot);

  _chainData = generateOptionsChain(sym, spot, STATE.currentExpiry);
  renderChainTable(spot);
  startChainUpdates(spot);
}

function renderChainTable(spot) {
  const body    = document.getElementById('chainBody');
  const cfg     = SYMBOLS[STATE.currentSymbol];
  const atm     = Math.round(spot / cfg.stepSize) * cfg.stepSize;
  const maxOI   = Math.max(..._chainData.flatMap(r => [r.call.oi, r.put.oi]));

  body.innerHTML = '';
  _chainData.forEach(row => {
    const isATM = row.strike === atm;
    const tr = document.createElement('tr');

    if (isATM)           tr.classList.add('atm-row');
    else if (row.call.itm) tr.classList.add('itm-c');
    else if (row.put.itm)  tr.classList.add('itm-p');

    const callSel  = isLegSelected(row.strike, 'call');
    const putSel   = isLegSelected(row.strike, 'put');
    const callBarW = Math.max(2, Math.round((row.call.oi / maxOI) * 80));
    const putBarW  = Math.max(2, Math.round((row.put.oi  / maxOI) * 80));

    tr.innerHTML = `
      <td>${formatNum(row.call.oi)}<br><div class="oi-bar c" style="width:${callBarW}px"></div></td>
      <td>${formatNum(row.call.volume)}</td>
      <td>${row.call.iv.toFixed(1)}</td>
      <td>${row.call.delta.toFixed(2)}</td>
      <td class="ltp-c" id="c-ltp-${row.strike}">${row.call.ltp.toFixed(2)}</td>
      <td class="add-cell">
        <button class="add-btn ${callSel?'added':''}" id="add-c-${row.strike}"
          onclick="toggleLeg(${row.strike},'call',${row.call.ltp},event)">
          ${callSel?'✓':'+C'}
        </button>
        <span style="color:var(--txt3);font-size:9px;margin:0 4px">|</span>
        <button class="add-btn ${putSel?'added':''}" id="add-p-${row.strike}"
          onclick="toggleLeg(${row.strike},'put',${row.put.ltp},event)">
          ${putSel?'✓':'+P'}
        </button>
      </td>
      <td class="strike-cell${isATM?' atm':''}">
        ${row.strike.toLocaleString('en-IN')}
        ${isATM ? '<span class="atm-tag">ATM</span>' : ''}
      </td>
      <td class="ltp-p" id="p-ltp-${row.strike}">${row.put.ltp.toFixed(2)}</td>
      <td>${row.put.delta.toFixed(2)}</td>
      <td>${row.put.iv.toFixed(1)}</td>
      <td>${formatNum(row.put.volume)}</td>
      <td>${formatNum(row.put.oi)}<br><div class="oi-bar p" style="width:${putBarW}px"></div></td>
    `;
    body.appendChild(tr);
  });
}

function startChainUpdates(spot) {
  clearInterval(_chainInterval);
  _chainInterval = setInterval(() => {
    _chainData = _chainData.map(row => ({
      ...row,
      call: { ...row.call, ltp: Math.max(0.05, row.call.ltp + (Math.random()-0.5)*1.8) },
      put:  { ...row.put,  ltp: Math.max(0.05, row.put.ltp  + (Math.random()-0.5)*1.8) },
    }));

    // Patch only LTP cells (avoid full re-render flicker)
    _chainData.forEach(row => {
      const cCell = document.getElementById(`c-ltp-${row.strike}`);
      const pCell = document.getElementById(`p-ltp-${row.strike}`);
      if (cCell) cCell.textContent = row.call.ltp.toFixed(2);
      if (pCell) pCell.textContent = row.put.ltp.toFixed(2);
    });
  }, 1600);
}

/* ─── Leg selection (bridging chain ↔ strategy) ──────────────────── */
function isLegSelected(strike, type) {
  return STATE.legs.some(l => l.strike === strike && l.type === type);
}

function toggleLeg(strike, type, premium, evt) {
  evt && evt.stopPropagation();
  const existing = STATE.legs.findIndex(l => l.strike === strike && l.type === type);
  if (existing > -1) {
    STATE.legs.splice(existing, 1);
  } else {
    STATE.legs.push({
      id: Date.now() + Math.random(),
      strike, type, premium: +premium.toFixed(2),
      action: 'buy', qty: 1,
    });
  }
  updateChainFooter();
  refreshStrategyUI();
  refreshPayoffUI();

  // Update button state
  const cBtn = document.getElementById(`add-c-${strike}`);
  const pBtn = document.getElementById(`add-p-${strike}`);
  if (type === 'call' && cBtn) {
    cBtn.className = 'add-btn' + (isLegSelected(strike,'call')?' added':'');
    cBtn.textContent = isLegSelected(strike,'call') ? '✓' : '+C';
  }
  if (type === 'put' && pBtn) {
    pBtn.className = 'add-btn' + (isLegSelected(strike,'put')?' added':'');
    pBtn.textContent = isLegSelected(strike,'put') ? '✓' : '+P';
  }
}

function clearLegs() {
  STATE.legs = [];
  loadChain();           // re-render chain with cleared buttons
  refreshStrategyUI();
  refreshPayoffUI();
  updateChainFooter();
}

function updateChainFooter() {
  const footer = document.getElementById('chainFooter');
  const count  = document.getElementById('selectedCount');
  if (STATE.legs.length > 0) {
    footer.style.display = 'flex';
    count.textContent = STATE.legs.length + ' leg' + (STATE.legs.length !== 1 ? 's' : '') + ' selected';
  } else {
    footer.style.display = 'none';
  }
}
