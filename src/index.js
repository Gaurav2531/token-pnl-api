'use strict';

const dotenv = require('dotenv');
dotenv.config();

const { validateEnv } = require('./config/env');
validateEnv();

const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`[server] Running on port ${PORT}`);
    console.log(`[server] Health check: http://localhost:${PORT}/health`);
});