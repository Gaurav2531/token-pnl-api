'use strict';

const express = require('express');
const requestLogger = require('./utils/requestLogger');
const errorHandler = require('./utils/errorHandler');
const tokenRoutes = require('./routes/token');
const hyperliquidRoutes = require('./routes/hyperliquid');

const app = express();

app.use(express.json());
app.use(requestLogger);

// Health check
app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
    });
});

app.use('/api/token', tokenRoutes);
app.use('/api/hyperliquid', hyperliquidRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).json({
        error: {
            code: 'NOT_FOUND',
            message: `Route ${req.method} ${req.path} does not exist.`,
        },
    });
});

// Global error handler — must be last
app.use(errorHandler);

module.exports = app;