# Token Insight API

A production-ready REST API that combines CoinGecko market data with AI-powered sentiment analysis, and provides daily PnL analytics for HyperLiquid wallets.

## Features

- Token market data + AI sentiment analysis via OpenRouter
- HyperLiquid wallet daily PnL breakdown (realized, unrealized, fees, funding)
- Input validation with structured error responses
- Rate limiting on all endpoints
- Request logging
- Health check endpoint
- 14 unit tests — no network calls required

## Tech Stack

- Node.js + Express 4
- Axios with timeouts on all external calls
- Morgan for request logging
- express-rate-limit for rate limiting
- Jest + Supertest for testing

## Setup

### 1. Clone the repo

```bash
git clone https://github.com/Gaurav2531/token-insight-api.git
cd token-insight-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Open `.env` and add your OpenRouter API key:
OPENROUTER_API_KEY=your_key_here

Get a free API key at [openrouter.ai](https://openrouter.ai).

### 4. Start the server

```bash
npm start
```

Server runs on `http://localhost:3000`.

## Docker

```bash
docker build -t token-insight-api .
docker run -p 3000:3000 --env-file .env token-insight-api
```

## Running Tests

No `.env` or internet connection required.

```bash
npm test
```

Expected output: 14 tests passing.

## API Reference

### Health Check
GET /health

Response:
```json
{
  "status": "ok",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "uptime": 123.45
}
```

---

### Token Insight
POST /api/token/:id/insight

| Parameter | Type | Description |
|-----------|------|-------------|
| `id` | path | CoinGecko token ID (e.g. `bitcoin`, `ethereum`) |
| `vs_currency` | body | Currency for pricing. Supported: `usd`, `eur`, `btc`, `eth`, `gbp`, `jpy`. Default: `usd` |
| `history_days` | body | Days of price history (1–365). Default: `30` |

Request:
```json
{
  "vs_currency": "usd",
  "history_days": 30
}
```

Response:
```json
{
  "source": "coingecko",
  "token": {
    "id": "bitcoin",
    "symbol": "btc",
    "name": "Bitcoin",
    "market_data": {
      "current_price_usd": 50000,
      "market_cap_usd": 1000000000,
      "total_volume_usd": 50000000,
      "price_change_percentage_24h": 2.5
    },
    "price_history": [
      { "date": "2025-01-01", "price": 49000 }
    ]
  },
  "insight": {
    "reasoning": "Strong upward momentum with high volume.",
    "sentiment": "Bullish"
  },
  "model": {
    "provider": "openrouter",
    "model": "openrouter/auto"
  }
}
```

Rate limit: 10 requests per minute.

---

### HyperLiquid Wallet PnL
GET /api/hyperliquid/:wallet/pnl?start=YYYY-MM-DD&end=YYYY-MM-DD

| Parameter | Type | Description |
|-----------|------|-------------|
| `wallet` | path | Ethereum wallet address (0x + 40 hex chars) |
| `start` | query | Start date in YYYY-MM-DD format |
| `end` | query | End date in YYYY-MM-DD format (max 90 day range) |

Response:
```json
{
  "wallet": "0xabc123...",
  "start": "2025-01-01",
  "end": "2025-01-03",
  "daily": [
    {
      "date": "2025-01-01",
      "realized_pnl_usd": 120.5,
      "unrealized_pnl_usd": -15.3,
      "fees_usd": 2.1,
      "funding_usd": -0.5,
      "net_pnl_usd": 102.6,
      "equity_usd": 10102.6
    }
  ],
  "summary": {
    "total_realized_usd": 120.5,
    "total_unrealized_usd": -15.3,
    "total_fees_usd": 2.1,
    "total_funding_usd": -0.5,
    "net_pnl_usd": 102.6
  },
  "diagnostics": {
    "data_source": "hyperliquid_api",
    "last_api_call": "2025-01-01T00:00:00.000Z",
    "notes": "PnL calculated using daily close prices. Unrealized PnL reflects current open positions."
  }
}
```

Rate limit: 20 requests per minute.

---

## Error Responses

All errors follow a consistent structure:

```json
{
  "error": {
    "code": "INVALID_WALLET",
    "message": "Invalid wallet address. Must be a 42-character hex string starting with 0x."
  }
}
```

| Code | Status | Description |
|------|--------|-------------|
| `TOKEN_NOT_FOUND` | 404 | Token ID not found on CoinGecko |
| `INVALID_CURRENCY` | 400 | Unsupported vs_currency value |
| `INVALID_HISTORY_DAYS` | 400 | history_days out of range |
| `INVALID_WALLET` | 400 | Wallet address format invalid |
| `MISSING_DATES` | 400 | start or end param missing |
| `INVALID_DATE_FORMAT` | 400 | Date not in YYYY-MM-DD format |
| `INVALID_DATE_ORDER` | 400 | start date is after end date |
| `DATE_RANGE_TOO_LARGE` | 400 | Range exceeds 90 days |
| `UPSTREAM_RATE_LIMITED` | 429 | CoinGecko rate limit hit |
| `UPSTREAM_ERROR` | 502 | External API returned an error |
| `UPSTREAM_TIMEOUT` | 504 | External API timed out |
| `RATE_LIMITED` | 429 | Too many requests to this API |
| `INTERNAL_ERROR` | 500 | Unexpected server error |