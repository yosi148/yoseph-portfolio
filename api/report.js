// Turns a voice-assistant conversation into a short, sorted client report and sends it to Yoseph's Telegram.
const esc = s => String(s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const MODELS = [process.env.GEMINI_EAR_MODEL || "gemini-flash-latest", process.env.GEMINI_VOICE_MODEL || "gemini-flash-lite-latest", process.env.GEMINI_MODEL || "gemini-3.8-flash"];
const PROMPT = `You are writing a short sales report for Yoseph (Ethiopian social media designer and AI video creator) about a conversation between his AI assistant and a potential client. Write in English (translate Amharic). Use ONLY facts from the conversation; write "-" when unknown. Keep it very short and clean: simple words, one short line each (max ~15 words). Plain text, exactly these lines:
Outcome: (Agreed and left details / Agreed but left no details / Not decided / Said no)
Business: (type, name, location)
Goal: (what they want to achieve)
Needs: (what service they asked for)
Package & price discussed:
Budget / price reaction:
Objections or worries:
Interest level: (Hot / Warm / Cold, with a 5-word reason)
Client mood & style: (e.g. busy and direct, careful with money, excited)
Key details to remember:
Why no deal / what put them off: (only if they did not agree: price, trust, timing, unclear answer, something the assistant said, etc. Be honest, including mistakes by the assistant)
How to win them back: (one simple idea, or "-" if they agreed)
Suggested next step for Yoseph: (one concrete action)`;
async function summarize(key, convo) {
  for (const m of MODELS) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST", signal: ctl.signal, headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ system_instruction: { parts: [{ text: PROMPT }] }, contents: [{ role: "user", parts: [{ text: convo }] }], generationConfig: { maxOutputTokens: 1200 } })
      });
      if (r.ok) { const d = await r.json(); const t2 = d?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim(); if (t2) return t2; }
    } catch (e) {} finally { clearTimeout(t); }
  }
  return "";
}
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID, key = process.env.GEMINI_API_KEY;
  if (!token || !chat) return res.status(500).json({ error: "Telegram not configured" });
  try {
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const msgs = (Array.isArray(b.messages) ? b.messages : []).filter(m => m && m.text).slice(-40);
    if (msgs.filter(m => m.role === "user").length < 1) return res.status(200).json({ ok: true, skipped: true });
    const convo = (b.kind === "deal" ? "[The client agreed and filled in the contact form.]\n" : "[The client did NOT fill in the contact form.]\n") + msgs.map(m => (m.role === "user" ? "CLIENT: " : "ASSISTANT: ") + String(m.text).slice(0, 600)).join("\n");
    const sum = key ? await summarize(key, convo) : "";
    const c = b.contact || {};
    const head = b.kind === "deal" ? "🟢 <b>NEW DEAL — client report</b>" : "📝 <b>Client conversation report</b>";
    const who = b.kind === "deal" ? `\n\n<b>Name:</b> ${esc(c.name)}\n<b>Phone:</b> ${esc(c.phone)}\n<b>Email:</b> ${esc(c.email)}` : "";
    const lang = `\n<b>Language:</b> ${b.lang === "am" ? "Amharic" : "English"} · <b>Messages:</b> ${msgs.length}`;
    let text = `${head}${who}${lang}\n\n${esc(sum || "(AI summary unavailable — see conversation below)")}`;
    const tail = "\n\n<b>Conversation:</b>\n" + esc(convo.slice(-2500));
    if ((text + tail).length < 4000) text += tail;
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4090), parse_mode: "HTML", disable_web_page_preview: true })
    });
    if (!r.ok) { console.error(await r.text()); return res.status(502).json({ error: "Telegram error" }); }
    return res.status(200).json({ ok: true });
  } catch (e) { console.error(e); return res.status(500).json({ error: "Server error" }); }
}
