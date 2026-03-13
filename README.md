# 📈 OptionFlow — NIFTY & BANKNIFTY Options Platform

> A Sensibull-inspired options trading analysis platform built with **pure HTML, CSS & JavaScript** — zero dependencies, zero build step, open in browser directly.

![License](https://img.shields.io/badge/license-MIT-blue)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Deploy](https://github.com/yourusername/optionflow/actions/workflows/ci.yml/badge.svg)

---

## ✨ Features

| Feature | Description |
|---|---|
| **📊 Options Chain** | NIFTY & BANKNIFTY options chain with ITM/ATM/OTM highlighting, OI bars, IV, Delta, live LTP simulation |
| **🏗️ Strategy Builder** | 8 built-in strategy presets + fully editable multi-leg builder |
| **📉 P&L Payoff Chart** | SVG payoff diagram at expiry — profit/loss zones, breakeven markers, spot line |
| **📡 Live Tickers** | Simulated real-time price ticks for NIFTY, BANKNIFTY, India VIX |
| **🕐 Market Clock** | IST clock + live/closed market status (9:15am–3:30pm Mon–Fri) |
| **🔢 Net Greeks** | Delta, Gamma, Theta, Vega for entire strategy |
| **⚡ CI/CD** | GitHub Actions — validates & auto-deploys to GitHub Pages on push |

---

## 🚀 Quick Start

### Option 1 — Open directly in browser (no server needed)
```bash
git clone https://github.com/yourusername/optionflow.git
cd optionflow
open index.html          # macOS
start index.html         # Windows
xdg-open index.html      # Linux
```

### Option 2 — Serve locally (recommended for development)
```bash
# Python
python3 -m http.server 8080

# Node.js (npx)
npx serve .

# VS Code
# Install "Live Server" extension → right-click index.html → Open with Live Server
```

Then open [http://localhost:8080](http://localhost:8080)

---

## 📁 Project Structure

```
optionflow/
├── index.html              # Main entry — all tabs, layout
├── css/
│   └── style.css           # Dark trading terminal theme
├── js/
│   ├── data.js             # Black-Scholes engine, chain generator, live ticks
│   ├── chain.js            # Options chain table render + live updates
│   ├── strategy.js         # Strategy builder — presets, legs, metrics
│   ├── payoff.js           # SVG P&L payoff chart
│   └── app.js              # Global state, tab/symbol switching, ticker
└── .github/
    └── workflows/
        └── ci.yml          # GitHub Actions — validate + deploy to Pages
```

---

## 📊 Strategy Presets

| Strategy | Description |
|---|---|
| **Bull Call Spread** | Buy ATM call, sell OTM call — limited risk, limited reward |
| **Bear Put Spread** | Buy ATM put, sell lower put — bearish limited-risk play |
| **Long Straddle** | Buy ATM call + put — profits from large moves either way |
| **Short Straddle** | Sell ATM call + put — profits from low volatility |
| **Strangle** | Buy OTM call + put — cheaper straddle with wider breakevens |
| **Iron Condor** | Sell inner, buy outer on both sides — range-bound strategy |
| **Iron Butterfly** | Sell ATM call + put, buy OTM wings — maximum credit |
| **Covered Call** | Sell OTM call against existing long position |

---

## 🔢 Options Pricing

The platform uses a pure-JS implementation of the **Black-Scholes model** (`js/data.js`):

```js
// Example: price a NIFTY 22500 CE expiring in 14 days
const price = blackScholes(
  22450,   // spot
  22500,   // strike
  14/365,  // time to expiry (years)
  0.065,   // risk-free rate (6.5%)
  0.155,   // implied volatility (15.5%)
  'call'
);
```

Greeks calculated: **Delta**, **Gamma**, **Theta**, **Vega**

---

## 🔌 Connecting Real Market Data

Replace the mock generator in `js/data.js` with a real broker WebSocket:

### Zerodha Kite (KiteConnect)
```js
// In js/data.js — replace startLiveTicks()
const ticker = new KiteTicker({ api_key: 'YOUR_KEY', access_token: 'TOKEN' });
ticker.connect();
ticker.on('ticks', ticks => {
  ticks.forEach(t => updatePrice(t.instrument_token, t.last_price));
});
```

### Upstox WebSocket
```js
const ws = new WebSocket('wss://api.upstox.com/v2/feed/market-data-feed');
ws.onmessage = e => { /* decode binary proto, update prices */ };
```

**Supported brokers:** Zerodha · Upstox · Angel One · 5paisa · Fyers · Shoonya

---

## 🚀 Deploy to GitHub Pages

1. Push to `main` branch — GitHub Actions auto-deploys via `ci.yml`
2. Or manually: **Settings → Pages → Source: Deploy from branch → main → / (root)**
3. Your site will be live at `https://yourusername.github.io/optionflow`

---

## 🤝 Contributing

```bash
git checkout -b feature/your-feature
# make changes
git commit -m "feat: your feature description"
git push origin feature/your-feature
# open a Pull Request
```

**Commit convention:** `feat:` · `fix:` · `docs:` · `style:` · `refactor:`

---

## 🗺️ Roadmap

- [ ] Connect Zerodha / Upstox real-time WebSocket API
- [ ] Historical OI charts & PCR (Put-Call Ratio)
- [ ] Implied Volatility surface / skew chart
- [ ] Multi-expiry payoff diagram
- [ ] Position sizing & margin calculator
- [ ] Dark/light theme toggle
- [ ] Export strategy as image / PDF
- [ ] Mobile-responsive improvements

---

## ⚠️ Disclaimer

This project uses **simulated market data** and is for **educational purposes only**.
Do not use it for actual trading decisions. Options trading carries substantial risk of loss.

---

## 📄 License

MIT © 2025 — Built for the Indian F&O community 🇮🇳
