/**
 * app.js
 * Global state, tab switching, symbol switching,
 * live ticker bar, market clock.
 */

'use strict';

/* ─── Global state ───────────────────────────────────────────────── */
window.STATE = {
  currentSymbol: 'NIFTY',
  currentExpiry: '',
  legs: [],
  activePreset: null,
};

/* ─── Init ───────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Build expiry list
  const expiries = getExpiries();
  STATE.currentExpiry = expiries[0];

  renderExpiryButtons(expiries, expiries[0]);
  renderPresets();
  loadChain();

  // Start live ticks
  startLiveTicks(handleTick);
  startClock();
  setMarketStatus();
});

/* ─── Tab switching ──────────────────────────────────────────────── */
function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-panel').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(el => el.classList.remove('active'));
  const panel = document.getElementById('tab-' + tabId);
  if (panel) panel.classList.add('active');
  if (btn)   btn.classList.add('active');

  // Refresh payoff when switching to it
  if (tabId === 'payoff') refreshPayoffUI();
}

/* ─── Symbol switching ────────────────────────────────────────────── */
function switchSymbol(sym, btn) {
  STATE.currentSymbol = sym;
  STATE.legs = [];
  STATE.activePreset = null;

  document.querySelectorAll('.sym-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  const expiries = getExpiries();
  STATE.currentExpiry = expiries[0];
  renderExpiryButtons(expiries, expiries[0]);

  loadChain();
  renderPresets();
  refreshStrategyUI();
  refreshPayoffUI();
  updateChainFooter();
}

/* ─── Live ticker handler ─────────────────────────────────────────── */
function handleTick(prices) {
  const n   = prices.NIFTY;
  const bn  = prices.BANKNIFTY;
  const vix = prices.VIX;

  updateTickEl('nifty-price', 'nifty-chg', n.price, n.base);
  updateTickEl('bn-price',    'bn-chg',    bn.price, bn.base);
  updateTickEl('vix-price',   'vix-chg',   vix.price, vix.base, false);

  // Update spot badge if current symbol changed
  const sym  = STATE.currentSymbol;
  const spot = sym === 'NIFTY' ? n.price : bn.price;
  const el   = document.getElementById('spotDisplay');
  if (el) el.textContent = '₹' + Math.round(spot).toLocaleString('en-IN');
}

function updateTickEl(priceId, chgId, price, base, showSign=true) {
  const pEl = document.getElementById(priceId);
  const cEl = document.getElementById(chgId);
  if (!pEl || !cEl) return;

  pEl.textContent = price.toLocaleString('en-IN', {minimumFractionDigits:2, maximumFractionDigits:2});

  const diff = price - base;
  const pct  = (diff/base)*100;
  const up   = diff >= 0;
  cEl.textContent = (up ? '▲ ' : '▼ ') + Math.abs(diff).toFixed(2) + ' (' + Math.abs(pct).toFixed(2) + '%)';
  cEl.className   = 'tick-chg' + (up ? '' : ' down');
}

/* ─── Market clock ───────────────────────────────────────────────── */
function startClock() {
  function tick() {
    const now = new Date();
    const t = now.toLocaleTimeString('en-IN', {hour12:false, hour:'2-digit', minute:'2-digit', second:'2-digit'});
    const el = document.getElementById('marketClock');
    if (el) el.textContent = 'IST ' + t;
  }
  tick();
  setInterval(tick, 1000);
}

/* ─── Market status (9:15am–3:30pm IST Mon–Fri) ───────────────────── */
function setMarketStatus() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun,6=Sat
  const h = now.getHours(), m = now.getMinutes();
  const mins = h*60+m;
  const isWeekday  = day>=1 && day<=5;
  const isOpen     = isWeekday && mins>=555 && mins<=930; // 9:15–15:30 IST

  const dot  = document.getElementById('statusDot');
  const text = document.getElementById('statusText');
  if (dot && text) {
    if (isOpen) {
      dot.classList.remove('closed');
      text.textContent = 'LIVE';
      text.style.color = 'var(--grn)';
    } else {
      dot.classList.add('closed');
      text.textContent = 'CLOSED';
      text.style.color = 'var(--red)';
    }
  }
}
