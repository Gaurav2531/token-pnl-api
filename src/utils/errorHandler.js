'use strict';

function errorHandler(err, req, res, next) {
    const statusCode = err.statusCode || 500;
    const isOperational = err.isOperational || false;

    if (process.env.NODE_ENV !== 'test') {
        console.error({
            timestamp: new Date().toISOString(),
            method: req.method,
            path: req.path,
            statusCode,
            code: err.code || 'INTERNAL_ERROR',
            message: err.message,
            stack: process.env.NODE_ENV === 'production' ? undefined : err.stack,
        });
    }

    if (isOperational) {
        return res.status(statusCode).json({
            error: {
                code: err.code,
                message: err.message,
            },
        });
    }

    return res.status(500).json({
        error: {
            code: 'INTERNAL_ERROR',
            message: 'An unexpected error occurred. Please try again later.',
        },
    });
}

module.exports = errorHandler;