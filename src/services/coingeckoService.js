'use strict';

const axios = require('axios');
const AppError = require('../utils/AppError');

const BASE_URL = 'https://api.coingecko.com/api/v3';
const TIMEOUT_MS = 10000;

const client = axios.create({
    baseURL: BASE_URL,
    timeout: TIMEOUT_MS,
});

const fetchTokenData = async (id, vs_currency = 'usd', history_days = 30) => {
    try {
        const [coinRes, chartRes] = await Promise.all([
            client.get(`/coins/${id}`),
            client.get(`/coins/${id}/market_chart`, {
                params: { vs_currency, days: history_days },
            }),
        ]);

        const coin = coinRes.data;
        const market = coin.market_data;

        return {
            id: coin.id,
            symbol: coin.symbol,
            name: coin.name,
            market_data: {
                current_price_usd: market.current_price[vs_currency],
                market_cap_usd: market.market_cap[vs_currency],
                total_volume_usd: market.total_volume[vs_currency],
                price_change_percentage_24h: market.price_change_percentage_24h,
            },
            price_history: chartRes.data.prices.slice(-7).map(([timestamp, price]) => ({
                date: new Date(timestamp).toISOString().split('T')[0],
                price,
            })),
        };
    } catch (err) {
        if (err.response) {
            const status = err.response.status;

            if (status === 404) {
                throw new AppError(
                    `Token '${id}' not found on CoinGecko.`,
                    404,
                    'TOKEN_NOT_FOUND'
                );
            }

            if (status === 429) {
                throw new AppError(
                    'CoinGecko rate limit reached. Please try again later.',
                    429,
                    'UPSTREAM_RATE_LIMITED'
                );
            }

            throw new AppError(
                `CoinGecko returned an error: ${status}`,
                502,
                'UPSTREAM_ERROR'
            );
        }

        if (err.code === 'ECONNABORTED') {
            throw new AppError(
                'CoinGecko request timed out. Please try again.',
                504,
                'UPSTREAM_TIMEOUT'
            );
        }

        throw new AppError(
            'Failed to reach CoinGecko. Please try again later.',
            502,
            'UPSTREAM_UNREACHABLE'
        );
    }
};

module.exports = { fetchTokenData };