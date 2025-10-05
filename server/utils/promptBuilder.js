// server/utils/promptBuilder.js

/**
 * Build messages array for OpenAI Chat Completion API.
 * The system prompt enforces JSON-only output with the required schema.
 *
 * Schema required in the response (VALID JSON ONLY):
 * {
 *   "summary": "short one-line summary",
 *   "score": 0-100,
 *   "issues": [
 *     {
 *       "lineStart": 1,
 *       "lineEnd": 3,
 *       "severity": "error"|"warning"|"info",
 *       "message": "what's wrong",
 *       "suggestion": "how to fix"
 *     },
 *     ...
 *   ],
 *   "suggestions": ["general improvement 1", "improvement 2"]
 * }
 */

function buildMessages({ code, filename = 'file', language = 'unknown' }) {
  const system = {
    role: 'system',
    content:
      'You are an experienced software engineer performing automated code reviews. ' +
      'Your output MUST BE valid JSON only (no surrounding text, no markdown, no backticks). ' +
      'Return a JSON object with these keys: summary (string), score (number 0-100), issues (array), suggestions (array of strings). ' +
      'Each issue object should have: lineStart (int), lineEnd (int), severity ("error"|"warning"|"info"), message (string), suggestion (string). ' +
      'Keep messages concise and actionable. If you cannot determine line numbers, set lineStart and lineEnd to 0. ' +
      'Do NOT include any extra fields. Do NOT wrap the JSON in markdown or code fences.'
  };

  const user = {
    role: 'user',
    content:
      `File: ${filename}\nLanguage: ${language}\n\n` +
      'Please analyze the following code for: readability, maintainability, potential bugs, security issues, and best-practices violations. ' +
      'Return the output strictly as valid JSON matching the schema described.\n\n' +
      '---BEGIN CODE---\n' +
      code +
      '\n---END CODE---'
  };

  return [system, user];
}

module.exports = { buildMessages };
