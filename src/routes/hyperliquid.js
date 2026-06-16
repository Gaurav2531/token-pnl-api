'use strict';

const express = require('express');
const router = express.Router();
const { getWalletPnl } = require('../controllers/hyperliquidController');
const { hyperliquidLimiter } = require('../utils/rateLimiter');

router.get('/:wallet/pnl', hyperliquidLimiter, getWalletPnl);

module.exports = router;