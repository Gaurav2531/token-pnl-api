'use strict';

const required = ['OPENROUTER_API_KEY'];

function validateEnv() {
    const missing = required.filter((key) => !process.env[key]);
    if (missing.length > 0) {
        console.error(`[FATAL] Missing required environment variables: ${missing.join(', ')}`);
        console.error('Copy .env.example to .env and fill in the values.');
        process.exit(1);
    }
}

module.exports = { validateEnv };