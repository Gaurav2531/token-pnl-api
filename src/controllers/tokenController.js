'use strict';

const { fetchTokenData } = require('../services/coingeckoService');
const { getAIInsight } = require('../services/aiService');
const { validateTokenParams } = require('../utils/validators');

const getTokenInsight = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { vs_currency = 'usd', history_days = 30 } = req.body;

        validateTokenParams(vs_currency, history_days);

        const tokenData = await fetchTokenData(id, vs_currency, Number(history_days));
        const insight = await getAIInsight(tokenData);

        res.json({
            source: 'coingecko',
            token: tokenData,
            insight,
            model: {
                provider: 'openrouter',
                model: 'openrouter/auto',
            },
        });
    } catch (err) {
        next(err);
    }
};

module.exports = { getTokenInsight };