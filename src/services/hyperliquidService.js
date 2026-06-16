'use strict';

const axios = require('axios');
const AppError = require('../utils/AppError');

const HYPERLIQUID_API = 'https://api.hyperliquid.xyz/info';
const TIMEOUT_MS = 10000;

const client = axios.create({
    timeout: TIMEOUT_MS,
    headers: { 'Content-Type': 'application/json' },
});

const postHL = async (body) => {
    try {
        const res = await client.post(HYPERLIQUID_API, body);
        return res.data;
    } catch (err) {
        if (err.code === 'ECONNABORTED') {
            throw new AppError(
                'HyperLiquid API request timed out.',
                504,
                'UPSTREAM_TIMEOUT'
            );
        }

        if (err.response) {
            throw new AppError(
                `HyperLiquid API returned an error: ${err.response.status}`,
                502,
                'UPSTREAM_ERROR'
            );
        }

        throw new AppError(
            'Failed to reach HyperLiquid API.',
            502,
            'UPSTREAM_UNREACHABLE'
        );
    }
};

const generateDateRange = (start, end) => {
    const dates = [];
    const current = new Date(start);
    const endDate = new Date(end);
    while (current <= endDate) {
        dates.push(current.toISOString().split('T')[0]);
        current.setDate(current.getDate() + 1);
    }
    return dates;
};

const fetchWalletPnl = async (wallet, start, end) => {
    const startTs = new Date(start).getTime();
    const endTs = new Date(end).getTime() + 86400000;

    const [userFills, userFunding, clearinghouseState] = await Promise.all([
        postHL({ type: 'userFills', user: wallet, aggregateByTime: false }),
        postHL({ type: 'userFunding', user: wallet, startTime: startTs }),
        postHL({ type: 'clearinghouseState', user: wallet }),
    ]);

    const dateRange = generateDateRange(start, end);

    const dailyMap = {};
    dateRange.forEach((date) => {
        dailyMap[date] = {
            date,
            realized_pnl_usd: 0,
            unrealized_pnl_usd: 0,
            fees_usd: 0,
            funding_usd: 0,
            net_pnl_usd: 0,
            equity_usd: 0,
        };
    });

    if (Array.isArray(userFills)) {
        userFills.forEach((fill) => {
            const fillTs = fill.time;
            if (fillTs < startTs || fillTs > endTs) return;
            const date = new Date(fillTs).toISOString().split('T')[0];
            if (!dailyMap[date]) return;
            dailyMap[date].realized_pnl_usd += parseFloat(fill.closedPnl || 0);
            dailyMap[date].fees_usd += parseFloat(fill.fee || 0);
        });
    }

    if (Array.isArray(userFunding)) {
        userFunding.forEach((entry) => {
            const date = new Date(entry.time).toISOString().split('T')[0];
            if (!dailyMap[date]) return;
            dailyMap[date].funding_usd += parseFloat(entry.fundingPayment || 0);
        });
    }

    // Unrealized PnL from open positions — assigned to last day in range only
    const positions = clearinghouseState?.assetPositions || [];
    const lastDate = dateRange[dateRange.length - 1];
    positions.forEach((pos) => {
        const unrealized = parseFloat(pos.position?.unrealizedPnl || 0);
        dailyMap[lastDate].unrealized_pnl_usd += unrealized;
    });

    // Fix: equity starts from current account value and walks BACKWARDS
    // so the last day's ending equity = current account value
    const currentAccountValue = parseFloat(
        clearinghouseState?.marginSummary?.accountValue || 0
    );

    // First pass: calculate net_pnl per day
    dateRange.forEach((date) => {
        const d = dailyMap[date];
        d.realized_pnl_usd = parseFloat(d.realized_pnl_usd.toFixed(2));
        d.unrealized_pnl_usd = parseFloat(d.unrealized_pnl_usd.toFixed(2));
        d.fees_usd = parseFloat(d.fees_usd.toFixed(2));
        d.funding_usd = parseFloat(d.funding_usd.toFixed(2));
        d.net_pnl_usd = parseFloat(
            (d.realized_pnl_usd + d.unrealized_pnl_usd - d.fees_usd + d.funding_usd).toFixed(2)
        );
    });

    // Second pass: walk backwards from current equity to assign equity_usd
    let equity = currentAccountValue;
    for (let i = dateRange.length - 1; i >= 0; i--) {
        const d = dailyMap[dateRange[i]];
        d.equity_usd = parseFloat(equity.toFixed(2));
        equity -= d.net_pnl_usd;
    }

    const daily = dateRange.map((date) => dailyMap[date]);

    const summary = {
        total_realized_usd: parseFloat(
            daily.reduce((s, d) => s + d.realized_pnl_usd, 0).toFixed(2)
        ),
        total_unrealized_usd: parseFloat(
            daily.reduce((s, d) => s + d.unrealized_pnl_usd, 0).toFixed(2)
        ),
        total_fees_usd: parseFloat(
            daily.reduce((s, d) => s + d.fees_usd, 0).toFixed(2)
        ),
        total_funding_usd: parseFloat(
            daily.reduce((s, d) => s + d.funding_usd, 0).toFixed(2)
        ),
        net_pnl_usd: parseFloat(
            daily.reduce((s, d) => s + d.net_pnl_usd, 0).toFixed(2)
        ),
    };

    return {
        wallet,
        start,
        end,
        daily,
        summary,
        diagnostics: {
            data_source: 'hyperliquid_api',
            last_api_call: new Date().toISOString(),
            notes: 'PnL calculated using daily close prices. Unrealized PnL reflects current open positions.',
        },
    };
};

module.exports = { fetchWalletPnl };