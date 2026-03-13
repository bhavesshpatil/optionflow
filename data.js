/**
 * data.js
 * Market data engine — Black-Scholes pricing, options chain generator,
 * live tick simulation for NIFTY & BANKNIFTY.
 *
 * Replace generateOptionsChain() / startLiveTicks() with real broker APIs
 * (Zerodha Kite, Upstox, Angel One) for production use.
 */

'use strict';

/* ─── Symbol Config ──────────────────────────────────────────────── */
const SYMBOLS = {
  NIFTY: {
    name: 'NIFTY 50',
    basePrice: 22450,
    lotSize: 50,
    stepSize: 50,       // strike gap
    strikeWindow: 14,   // ±14 strikes from ATM
    r: 0.065,           // risk-free rate
  },
  BANKNIFTY: {
    name: 'BANKNIFTY',
    basePrice: 48210,
    lotSize: 15,
    stepSize: 100,
    strikeWindow: 14,
    r: 0.065,
  },
};

/* ─── Expiry calendar (nearest weekly + monthly) ────────────────── */
function getExpiries() {
  const dates = [];
  const today = new Date();
  // Find next 4 Thursdays (NSE weekly/monthly expiry)
  let d = new Date(today);
  let found = 0;
  while (found < 5) {
    d = new Date(d.getTime() + 86400000);
    if (d.getDay() === 4) { // Thursday
      dates.push(new Date(d));
      found++;
    }
  }
  return dates.map(dt =>
    dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  );
}

/* ─── Math helpers ───────────────────────────────────────────────── */
function normCDF(x) {
  const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);
  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5*t+a4)*t)+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);
  return 0.5 * (1 + sign * y);
}

function blackScholes(S, K, T, r, sigma, type) {
  if (T <= 0) return type==='call' ? Math.max(0,S-K) : Math.max(0,K-S);
  const d1 = (Math.log(S/K) + (r + 0.5*sigma*sigma)*T) / (sigma*Math.sqrt(T));
  const d2 = d1 - sigma*Math.sqrt(T);
  if (type==='call') return S*normCDF(d1) - K*Math.exp(-r*T)*normCDF(d2);
  return K*Math.exp(-r*T)*normCDF(-d2) - S*normCDF(-d1);
}

function calcDelta(S, K, T, r, sigma, type) {
  if (T <= 0) return type==='call' ? (S>K?1:0) : (K>S?-1:0);
  const d1 = (Math.log(S/K) + (r + 0.5*sigma*sigma)*T) / (sigma*Math.sqrt(T));
  return type==='call' ? normCDF(d1) : normCDF(d1)-1;
}

function calcGamma(S, K, T, r, sigma) {
  if (T <= 0) return 0;
  const d1 = (Math.log(S/K) + (r + 0.5*sigma*sigma)*T) / (sigma*Math.sqrt(T));
  return Math.exp(-d1*d1/2) / (S*sigma*Math.sqrt(T)*Math.sqrt(2*Math.PI));
}

/* ─── Options chain generator ────────────────────────────────────── */
function generateOptionsChain(symbol, spotPrice, expiryStr) {
  const cfg = SYMBOLS[symbol];
  if (!cfg) return [];

  const today = new Date();
  const expDate = parseExpiry(expiryStr);
  const T = Math.max(1, Math.round((expDate - today) / 86400000)) / 365;

  const atm = Math.round(spotPrice / cfg.stepSize) * cfg.stepSize;
  const rows = [];

  for (let i = -cfg.strikeWindow; i <= cfg.strikeWindow; i++) {
    const strike = atm + i * cfg.stepSize;
    const moneyness = Math.abs((strike - spotPrice) / spotPrice);

    // Volatility smile
    const callIV = Math.max(8, 13 + moneyness * 85 + (Math.random() - 0.5) * 1.5);
    const putIV  = Math.max(8, 14 + moneyness * 80 + (Math.random() - 0.5) * 1.5);

    const callPrice = Math.max(0.05, blackScholes(spotPrice, strike, T, cfg.r, callIV/100, 'call') + (Math.random()-0.5)*1.2);
    const putPrice  = Math.max(0.05, blackScholes(spotPrice, strike, T, cfg.r, putIV/100,  'put')  + (Math.random()-0.5)*1.2);

    rows.push({
      strike,
      call: {
        ltp:    +callPrice.toFixed(2),
        iv:     +callIV.toFixed(1),
        oi:     Math.floor(Math.random()*500+50)*1000,
        volume: Math.floor(Math.random()*200+10)*1000,
        delta:  +calcDelta(spotPrice, strike, T, cfg.r, callIV/100, 'call').toFixed(3),
        gamma:  +calcGamma(spotPrice, strike, T, cfg.r, callIV/100).toFixed(5),
        theta:  +(-callPrice * 0.018).toFixed(2),
        itm:    strike < spotPrice,
      },
      put: {
        ltp:    +putPrice.toFixed(2),
        iv:     +putIV.toFixed(1),
        oi:     Math.floor(Math.random()*600+50)*1000,
        volume: Math.floor(Math.random()*250+10)*1000,
        delta:  +calcDelta(spotPrice, strike, T, cfg.r, putIV/100, 'put').toFixed(3),
        gamma:  +calcGamma(spotPrice, strike, T, cfg.r, putIV/100).toFixed(5),
        theta:  +(-putPrice * 0.018).toFixed(2),
        itm:    strike > spotPrice,
      },
    });
  }
  return rows;
}

/* ─── Payoff calculator ───────────────────────────────────────────── */
function calculatePayoff(legs, spotPrice) {
  if (!legs || legs.length === 0) return [];
  const step = SYMBOLS[window.STATE?.currentSymbol]?.stepSize || 50;
  const range = 18;
  const prices = Array.from({ length: 100 }, (_, i) =>
    spotPrice - range * step + i * ((range * 2 * step) / 99)
  );
  return prices.map(price => {
    const pnl = legs.reduce((sum, leg) => {
      const intrinsic = leg.type === 'call'
        ? Math.max(0, price - leg.strike)
        : Math.max(0, leg.strike - price);
      const mult = leg.action === 'buy' ? 1 : -1;
      return sum + mult * (intrinsic - leg.premium) * leg.qty * (SYMBOLS[window.STATE?.currentSymbol]?.lotSize || 50);
    }, 0);
    return { price: +price.toFixed(2), pnl: +pnl.toFixed(2) };
  });
}

/* ─── Live tick simulator ────────────────────────────────────────── */
let _tickCallbacks = {};
let _prices = {
  NIFTY:    { price: SYMBOLS.NIFTY.basePrice,    base: SYMBOLS.NIFTY.basePrice },
  BANKNIFTY:{ price: SYMBOLS.BANKNIFTY.basePrice, base: SYMBOLS.BANKNIFTY.basePrice },
  VIX:      { price: 14.32, base: 14.32 },
};
let _tickInterval = null;

function startLiveTicks(onTick) {
  if (_tickInterval) return;
  _tickInterval = setInterval(() => {
    // Gaussian drift
    ['NIFTY','BANKNIFTY','VIX'].forEach(sym => {
      const vol = sym === 'VIX' ? 0.004 : 0.0006;
      const drift = (_prices[sym].price * vol) * (Math.random() - 0.499);
      _prices[sym].price = Math.max(_prices[sym].base * 0.85, _prices[sym].price + drift);
    });
    onTick({ ..._prices });
  }, 1100);
}

function stopLiveTicks() {
  clearInterval(_tickInterval);
  _tickInterval = null;
}

function getCurrentPrice(symbol) {
  return _prices[symbol]?.price || SYMBOLS[symbol]?.basePrice || 0;
}

/* ─── Utilities ──────────────────────────────────────────────────── */
function parseExpiry(str) {
  // "27 Mar 2025" → Date
  if (!str) return new Date(Date.now() + 14 * 86400000);
  return new Date(str);
}

function formatNum(n) {
  if (n >= 10000000) return (n/10000000).toFixed(1)+'Cr';
  if (n >= 100000)   return (n/100000).toFixed(1)+'L';
  if (n >= 1000)     return (n/1000).toFixed(1)+'K';
  return n.toFixed(0);
}

function formatPrice(n) {
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
