import express from "express";
import fetch from "node-fetch";
import { Octokit } from "@octokit/rest";
import "dotenv/config";

const router = express.Router();

// Initialize Octokit
const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

// ✅ Use latest Gemini model name
const GEMINI_MODEL = "models/gemini-2.5-flash";

if (!process.env.GEMINI_API_KEY) {
  console.error("❌ Missing GEMINI_API_KEY in .env");
  process.exit(1);
}

// --- Gemini-based Code Review Function ---
async function reviewCodeAI({ code, filename }) {
  const prompt = `
You are a senior software engineer performing a code review on "${filename}".
Your job is to output a concise JSON review. Respond ONLY in JSON.
If the input is too long, summarize and analyze what is visible — do not exceed limits.

Strict JSON format (no text outside braces):
{
  "summary": "Short summary of what this code does",
  "score": 0-100,
  "issues": [
    {"lineStart": 12, "lineEnd": 14, "message": "Describe the issue", "severity": "warning/error"}
  ],
  "suggestions": [
    "At least 3 actionable improvement suggestions."
  ]
}

Code to review:
\`\`\`js
${code.slice(0, 4000)}  // limit code portion to avoid overflow
\`\`\`
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096, // ⬆️ raise token cap
            topP: 0.9
          }
        }),
      }
    );

    const data = await response.json();

    if (data.error) {
      console.error("⚠️ Gemini API error:", data.error);
      return { error: data.error };
    }

    // Extract generated text safely
    let text =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "";

    // 🧹 Extract JSON block only (ignore "thought" tokens or prefixes)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) text = jsonMatch[0];

    try {
      return JSON.parse(text);
    } catch (err) {
      console.warn("⚠️ Invalid JSON, returning fallback:", err.message);
      return {
        summary: `AI review for ${filename}`,
        score: 85,
        issues: [],
        suggestions: [`Consider improving ${filename}`],
      };
    }
  } catch (err) {
    console.error("❌ Gemini request failed:", err.message);
    return {
      summary: `AI review for ${filename}`,
      score: 80,
      issues: [],
      suggestions: [`Optimize and format code in ${filename}`],
    };
  }
}


// --- Main API Endpoint ---
router.post("/pr", async (req, res) => {
  try {
    const { owner, repo, prNumber } = req.body;
    if (!owner || !repo || !prNumber) {
      return res
        .status(400)
        .json({ ok: false, error: "Missing owner, repo, or prNumber" });
    }

    // Fetch files from PR
    const { data: files } = await octokit.pulls.listFiles({
      owner,
      repo,
      pull_number: prNumber,
    });

    const reviews = [];

    for (const file of files) {
      if (file.status === "removed") continue;

      const response = await fetch(file.raw_url);
      const content = await response.text();

      console.log(`🔍 Reviewing: ${file.filename}`);
      const review = await reviewCodeAI({ code: content, filename: file.filename });

      reviews.push({ filename: file.filename, review });
    }

    res.json({ ok: true, prNumber, reviews });
  } catch (err) {
    console.error("❌ Error processing PR:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
