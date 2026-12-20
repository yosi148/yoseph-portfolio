// Open /api/health?test=1 in a browser to check the setup. Never shows the secret values.
// It tests every model the assistant can use and shows which ones answer and how fast.
export default async function handler(req, res) {
  const key = process.env.GEMINI_API_KEY;
  const main = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const voice = process.env.GEMINI_VOICE_MODEL || "gemini-flash-lite-latest";
  const backups = (process.env.GEMINI_BACKUP_MODELS || "gemini-flash-latest,gemini-flash-lite-latest").split(",").map(x => x.trim()).filter(Boolean);
  const out = { GEMINI_API_KEY: !!key, TELEGRAM_BOT_TOKEN: !!process.env.TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID: !!process.env.TELEGRAM_CHAT_ID, tests: {} };
  if (req.query && req.query.test && key) {
    const models = [...new Set([voice, main, ...backups])];
    await Promise.all(models.map(async m => {
      const t0 = Date.now(), ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 12000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say OK" }] }], generationConfig: { maxOutputTokens: 256 } })
        });
        const t = await r.text(); const s = ((Date.now() - t0) / 1000).toFixed(1) + "s";
        out.tests[m] = r.ok ? `OK in ${s}` : `FAIL ${r.status}: ${(() => { try { return JSON.parse(t).error.message } catch (e) { return t.slice(0, 160) } })()}`;
      } catch (e) { out.tests[m] = e.name === "AbortError" ? "FAIL: no answer in 12s" : "FAIL network: " + e.message; }
      finally { clearTimeout(tm); }
    }));
  }
  res.status(200).json(out);
}
