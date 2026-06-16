'use strict';

const { fetchWalletPnl } = require('../services/hyperliquidService');
const { validateWalletAddress, validateDateRange } = require('../utils/validators');

const getWalletPnl = async (req, res, next) => {
    try {
        const { wallet } = req.params;
        const { start, end } = req.query;

        validateWalletAddress(wallet);
        validateDateRange(start, end);

        const result = await fetchWalletPnl(wallet, start, end);

        res.json(result);
    } catch (err) {
        next(err);
    }
};

module.exports = { getWalletPnl };