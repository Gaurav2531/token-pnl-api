'use strict';

const AppError = require('./AppError');

const WALLET_REGEX = /^0x[a-fA-F0-9]{40}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_DATE_RANGE_DAYS = 90;
const VALID_CURRENCIES = ['usd', 'eur', 'btc', 'eth', 'gbp', 'jpy'];

function validateWalletAddress(wallet) {
    if (!wallet || !WALLET_REGEX.test(wallet)) {
        throw new AppError(
            'Invalid wallet address. Must be a 42-character hex string starting with 0x.',
            400,
            'INVALID_WALLET'
        );
    }
}

function validateDateRange(start, end) {
    if (!start || !end) {
        throw new AppError(
            'start and end query params are required.',
            400,
            'MISSING_DATES'
        );
    }

    if (!DATE_REGEX.test(start) || !DATE_REGEX.test(end)) {
        throw new AppError(
            'Dates must be in YYYY-MM-DD format.',
            400,
            'INVALID_DATE_FORMAT'
        );
    }

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        throw new AppError(
            'Invalid date values provided.',
            400,
            'INVALID_DATE_VALUE'
        );
    }

    if (startDate > endDate) {
        throw new AppError(
            'start date must be before or equal to end date.',
            400,
            'INVALID_DATE_ORDER'
        );
    }

    const diffDays = (endDate - startDate) / (1000 * 60 * 60 * 24);
    if (diffDays > MAX_DATE_RANGE_DAYS) {
        throw new AppError(
            `Date range cannot exceed ${MAX_DATE_RANGE_DAYS} days.`,
            400,
            'DATE_RANGE_TOO_LARGE'
        );
    }
}

function validateTokenParams(vs_currency, history_days) {
    if (vs_currency && !VALID_CURRENCIES.includes(vs_currency.toLowerCase())) {
        throw new AppError(
            `Invalid vs_currency. Supported: ${VALID_CURRENCIES.join(', ')}.`,
            400,
            'INVALID_CURRENCY'
        );
    }

    if (history_days !== undefined) {
        const days = Number(history_days);
        if (!Number.isInteger(days) || days < 1 || days > 365) {
            throw new AppError(
                'history_days must be an integer between 1 and 365.',
                400,
                'INVALID_HISTORY_DAYS'
            );
        }
    }
}

module.exports = { validateWalletAddress, validateDateRange, validateTokenParams };