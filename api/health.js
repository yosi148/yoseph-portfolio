// Open /api/health in a browser to check the setup. Never shows the secret values.
// Add ?test=1 to also send one test question to Gemini.
export default async function handler(req, res) {
  const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const out = {
    GEMINI_API_KEY: !!process.env.GEMINI_API_KEY,
    TELEGRAM_BOT_TOKEN: !!process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_CHAT_ID: !!process.env.TELEGRAM_CHAT_ID,
    model
  };
  if (req.query && req.query.test && process.env.GEMINI_API_KEY) {
    try {
      const t0 = Date.now();
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say OK" }] }], generationConfig: { maxOutputTokens: 256, thinkingConfig: { thinkingLevel: "low" } } })
      });
      const t = await r.text();
      out.seconds = ((Date.now() - t0) / 1000).toFixed(1);
      out.gemini_test = r.ok ? "OK" : `${r.status} ${(() => { try { return JSON.parse(t).error.message } catch (e) { return t.slice(0, 200) } })()}`;
    } catch (e) { out.gemini_test = "Network error: " + e.message; }
  }
  res.status(200).json(out);
}
