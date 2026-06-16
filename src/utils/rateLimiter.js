'use strict';

const rateLimit = require('express-rate-limit');

const tokenLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Maximum 10 requests per minute for this endpoint.',
        },
    },
});

const hyperliquidLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Maximum 20 requests per minute for this endpoint.',
        },
    },
});

module.exports = { tokenLimiter, hyperliquidLimiter };