'use strict';

const express = require('express');
const router = express.Router();
const { getTokenInsight } = require('../controllers/tokenController');
const { tokenLimiter } = require('../utils/rateLimiter');

router.post('/:id/insight', tokenLimiter, getTokenInsight);

module.exports = router;