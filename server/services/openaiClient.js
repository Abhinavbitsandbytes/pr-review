// server/services/openaiClient.js
require('dotenv').config();
const axios = require('axios');
const promptBuilder = require('../utils/promptBuilder');

const OPENAI_KEY = process.env.OPENAI_API_KEY;
if (!OPENAI_KEY) {
  console.warn('WARNING: OPENAI_API_KEY not set in environment. Requests to OpenAI will fail until you set it.');
}

const OPENAI_URL = 'https://api.openai.com/v1/chat/completions';
const MODEL = process.env.OPENAI_MODEL || 'gpt-3.5-turbo'; // change if you want another model
const MAX_TOKENS = 1200;

async function reviewCode({ code, filename = 'file', language = 'unknown' }) {
  if (!code) throw new Error('No code passed to reviewCode');

  // Build messages array for chat completion
  const messages = promptBuilder.buildMessages({ code, filename, language });

  const payload = {
    model: MODEL,
    messages,
    max_tokens: MAX_TOKENS,
    temperature: 0.0 // deterministic feedback preferred for reviews
  };

  try {
    const resp = await axios.post(OPENAI_URL, payload, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENAI_KEY}`
      },
      timeout: 30000
    });

    const reply = resp.data?.choices?.[0]?.message?.content || '';

    // Try to parse JSON strictly. If fails, try to extract JSON block.
    let parsed = null;
    try {
      parsed = JSON.parse(reply);
    } catch (err) {
      // attempt to extract the first {...} block
      const first = reply.indexOf('{');
      const last = reply.lastIndexOf('}');
      if (first !== -1 && last !== -1 && last > first) {
        const jsonChunk = reply.substring(first, last + 1);
        try {
          parsed = JSON.parse(jsonChunk);
        } catch (err2) {
          // final fallback: null
          parsed = null;
        }
      }
    }

    return { parsed, raw: reply };
  } catch (err) {
    // bubble up a helpful error
    const message = err.response?.data || err.message || 'Unknown error when calling OpenAI';
    throw new Error(typeof message === 'string' ? message : JSON.stringify(message));
  }
}

module.exports = {
  reviewCode
};
