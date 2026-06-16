'use strict';

const request = require('supertest');
const app = require('../src/app');

jest.mock('../src/services/coingeckoService');
jest.mock('../src/services/aiService');
jest.mock('../src/services/hyperliquidService');

const { fetchTokenData } = require('../src/services/coingeckoService');
const { getAIInsight } = require('../src/services/aiService');
const { fetchWalletPnl } = require('../src/services/hyperliquidService');

const mockTokenData = {
    id: 'bitcoin',
    symbol: 'btc',
    name: 'Bitcoin',
    market_data: {
        current_price_usd: 50000,
        market_cap_usd: 1000000000,
        total_volume_usd: 50000000,
        price_change_percentage_24h: 2.5,
    },
    price_history: [
        { date: '2025-01-01', price: 49000 },
        { date: '2025-01-02', price: 50000 },
    ],
};

const mockInsight = {
    reasoning: 'Strong upward momentum with high volume.',
    sentiment: 'Bullish',
};

const mockPnlResult = {
    wallet: '0x855b4d4de5e83954a944a72beab0fd5ef2a0a36e',
    start: '2025-01-01',
    end: '2025-01-03',
    daily: [
        {
            date: '2025-01-01',
            realized_pnl_usd: 100,
            unrealized_pnl_usd: 0,
            fees_usd: 1,
            funding_usd: 0,
            net_pnl_usd: 99,
            equity_usd: 10099,
        },
    ],
    summary: {
        total_realized_usd: 100,
        total_unrealized_usd: 0,
        total_fees_usd: 1,
        total_funding_usd: 0,
        net_pnl_usd: 99,
    },
    diagnostics: {
        data_source: 'hyperliquid_api',
        last_api_call: '2025-01-01T00:00:00.000Z',
        notes: 'PnL calculated using daily close prices.',
    },
};

describe('POST /api/token/:id/insight', () => {
    test('200 — returns token data and AI insight', async () => {
        fetchTokenData.mockResolvedValue(mockTokenData);
        getAIInsight.mockResolvedValue(mockInsight);

        const res = await request(app)
            .post('/api/token/bitcoin/insight')
            .send({ vs_currency: 'usd', history_days: 30 });

        expect(res.status).toBe(200);
        expect(res.body.source).toBe('coingecko');
        expect(res.body.token).toEqual(mockTokenData);
        expect(res.body.insight).toEqual(mockInsight);
        expect(res.body.model).toHaveProperty('provider', 'openrouter');
    });

    test('404 — token not found on CoinGecko', async () => {
        const AppError = require('../src/utils/AppError');
        fetchTokenData.mockRejectedValue(
            new AppError('Token not found on CoinGecko.', 404, 'TOKEN_NOT_FOUND')
        );

        const res = await request(app)
            .post('/api/token/invalidtoken123/insight')
            .send({ vs_currency: 'usd', history_days: 30 });

        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('TOKEN_NOT_FOUND');
    });

    test('400 — invalid vs_currency rejected', async () => {
        const res = await request(app)
            .post('/api/token/bitcoin/insight')
            .send({ vs_currency: 'xyz', history_days: 30 });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_CURRENCY');
    });

    test('400 — invalid history_days rejected', async () => {
        const res = await request(app)
            .post('/api/token/bitcoin/insight')
            .send({ vs_currency: 'usd', history_days: -5 });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_HISTORY_DAYS');
    });

    test('429 — upstream rate limit surfaces correctly', async () => {
        const AppError = require('../src/utils/AppError');
        fetchTokenData.mockRejectedValue(
            new AppError('CoinGecko rate limit reached.', 429, 'UPSTREAM_RATE_LIMITED')
        );

        const res = await request(app)
            .post('/api/token/bitcoin/insight')
            .send({ vs_currency: 'usd', history_days: 30 });

        expect(res.status).toBe(429);
        expect(res.body.error.code).toBe('UPSTREAM_RATE_LIMITED');
    });
});

describe('GET /api/hyperliquid/:wallet/pnl', () => {
    const VALID_WALLET = '0x855b4d4de5e83954a944a72beab0fd5ef2a0a36e';

    test('200 — returns daily PnL for valid wallet and date range', async () => {
        fetchWalletPnl.mockResolvedValue(mockPnlResult);

        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl?start=2025-01-01&end=2025-01-03`
        );

        expect(res.status).toBe(200);
        expect(res.body.wallet).toBe(VALID_WALLET);
        expect(Array.isArray(res.body.daily)).toBe(true);
        expect(res.body).toHaveProperty('summary');
        expect(res.body).toHaveProperty('diagnostics');
    });

    test('400 — missing start and end params', async () => {
        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl`
        );

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('MISSING_DATES');
    });

    test('400 — invalid date format', async () => {
        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl?start=01-01-2025&end=05-01-2025`
        );

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_DATE_FORMAT');
    });

    test('400 — start date after end date', async () => {
        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl?start=2025-01-10&end=2025-01-01`
        );

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_DATE_ORDER');
    });

    test('400 — date range exceeds 90 days', async () => {
        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl?start=2025-01-01&end=2025-06-01`
        );

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('DATE_RANGE_TOO_LARGE');
    });

    test('400 — invalid wallet address', async () => {
        const res = await request(app).get(
            `/api/hyperliquid/notawallet/pnl?start=2025-01-01&end=2025-01-03`
        );

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('INVALID_WALLET');
    });

    test('502 — upstream HyperLiquid error surfaces correctly', async () => {
        const AppError = require('../src/utils/AppError');
        fetchWalletPnl.mockRejectedValue(
            new AppError('HyperLiquid API returned an error: 503', 502, 'UPSTREAM_ERROR')
        );

        const res = await request(app).get(
            `/api/hyperliquid/${VALID_WALLET}/pnl?start=2025-01-01&end=2025-01-03`
        );

        expect(res.status).toBe(502);
        expect(res.body.error.code).toBe('UPSTREAM_ERROR');
    });
});

describe('GET /health', () => {
    test('200 — returns ok status', async () => {
        const res = await request(app).get('/health');
        expect(res.status).toBe(200);
        expect(res.body.status).toBe('ok');
        expect(res.body).toHaveProperty('timestamp');
        expect(res.body).toHaveProperty('uptime');
    });
});

describe('Unknown routes', () => {
    test('404 — unknown route returns structured error', async () => {
        const res = await request(app).get('/api/doesnotexist');
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe('NOT_FOUND');
    });
});