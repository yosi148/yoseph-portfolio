// Gemini voice (used for Amharic, which phone voices can't speak)
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.1-flash-tts-preview";
function wav(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: "Missing GEMINI_API_KEY" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const text = String(body.text || "").slice(0, 600).trim();
    if (!text) return res.status(400).json({ error: "No text" });
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${TTS_MODEL}:generateContent`, {
      method: "POST", signal: ctl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: body.lang === "en" ? `Say this in a warm, friendly young woman's voice, at a quick, lively pace: ${text}` : `Say this in natural, warm, fluent Amharic as a friendly young Ethiopian woman, at a quick, lively pace: ${text}` }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } } } }
      })
    });
    clearTimeout(t);
    if (!r.ok) { const e = await r.text(); console.error(e); return res.status(502).json({ error: "TTS error", detail: `${r.status} ${e.slice(0, 200)}` }); }
    const d = await r.json();
    const part = d?.candidates?.[0]?.content?.parts?.find(p => p.inlineData || p.inline_data);
    const inl = part && (part.inlineData || part.inline_data);
    if (!inl?.data) return res.status(502).json({ error: "No audio" });
    const m = /rate=(\d+)/.exec(inl.mimeType || inl.mime_type || "");
    const out = wav(Buffer.from(inl.data, "base64"), m ? +m[1] : 24000);
    res.setHeader("Content-Type", "audio/wav"); res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(out);
  } catch (e) {
    return res.status(500).json({ error: "TTS failed", detail: e.name === "AbortError" ? "Timeout" : String(e.message || e) });
  }
}
