'use strict';

const axios = require('axios');
const AppError = require('../utils/AppError');

const TIMEOUT_MS = 15000;

const client = axios.create({
    baseURL: 'https://openrouter.ai/api/v1',
    timeout: TIMEOUT_MS,
});

const getAIInsight = async (tokenData) => {
    const prompt = `You are a crypto market analyst. Based on the following token data, provide a brief market insight.
Token: ${tokenData.name} (${tokenData.symbol.toUpperCase()})
Current Price: $${tokenData.market_data.current_price_usd}
Market Cap: $${tokenData.market_data.market_cap_usd}
24h Volume: $${tokenData.market_data.total_volume_usd}
24h Price Change: ${tokenData.market_data.price_change_percentage_24h}%
Respond only with a valid JSON object in this exact format with no extra text, no markdown, no code blocks:
{"reasoning":"your market analysis here","sentiment":"Bullish"}
sentiment must be exactly Bullish, Bearish, or Neutral.`;

    try {
        const response = await client.post(
            '/chat/completions',
            {
                model: 'openrouter/auto',
                messages: [{ role: 'user', content: prompt }],
                max_tokens: 1000,
                temperature: 0.3,
            },
            {
                headers: {
                    Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        let raw = response.data.choices[0].message.content.trim();

        // If the entire response is a JSON string (wrapped in quotes), unwrap it
        if (raw.startsWith('"') && raw.endsWith('"')) {
            try {
                raw = JSON.parse(raw);
            } catch (e) {
                // not a quoted string, continue
            }
        }

        const stripped = raw
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();

        const jsonMatch = stripped.match(/\{[\s\S]*\}/);

        if (!jsonMatch) {
            throw new AppError('AI response was not valid JSON.', 502, 'AI_INVALID_RESPONSE');
        }

        let parsed;
        try {
            parsed = JSON.parse(jsonMatch[0]);
        } catch (e) {
            throw new AppError('AI response could not be parsed.', 502, 'AI_INVALID_RESPONSE');
        }

        if (!parsed.reasoning || !parsed.sentiment) {
            throw new AppError('AI response missing required fields.', 502, 'AI_INCOMPLETE_RESPONSE');
        }

        if (!['Bullish', 'Bearish', 'Neutral'].includes(parsed.sentiment)) {
            throw new AppError('AI returned an invalid sentiment value.', 502, 'AI_INVALID_SENTIMENT');
        }

        return parsed;
    } catch (err) {
        if (err.isOperational) throw err;

        if (err.response) {
            const status = err.response.status;
            if (status === 401) {
                throw new AppError('Invalid OpenRouter API key.', 502, 'AI_AUTH_ERROR');
            }
            if (status === 429) {
                throw new AppError('AI service rate limit reached.', 429, 'AI_RATE_LIMITED');
            }
            throw new AppError(`AI service returned an error: ${status}`, 502, 'AI_UPSTREAM_ERROR');
        }

        if (err.code === 'ECONNABORTED') {
            throw new AppError('AI service request timed out.', 504, 'AI_TIMEOUT');
        }

        throw new AppError('Failed to reach AI service.', 502, 'AI_UNREACHABLE');
    }
};

module.exports = { getAIInsight };