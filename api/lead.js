// Vercel serverless function: sends contact-form messages to Yoseph's Telegram via his bot.
// Set in Vercel > Settings > Environment Variables:
//   TELEGRAM_BOT_TOKEN  (from BotFather)
//   TELEGRAM_CHAT_ID    (your chat id from /getUpdates)
const clip = (v, n) => String(v || "").trim().slice(0, n);
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return res.status(500).json({ error: "Telegram not configured" });
  try {
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const name = clip(b.name, 100), contact = clip(b.contact, 100), message = clip(b.message, 3000), email = clip(b.email, 120);
    if (!name || !contact || !message) return res.status(400).json({ error: "Missing fields" });
    const text = (b.kind === "deal" ? `🟢 <b>NEW DEAL from your AI assistant</b>` : `🟡 <b>New client message</b>`) + `\n\n<b>Name:</b> ${esc(name)}\n<b>Phone / Telegram:</b> ${esc(contact)}${email ? `\n<b>Email:</b> ${esc(email)}` : ""}\n<b>Language:</b> ${b.lang === "am" ? "Amharic" : "English"}\n\n${esc(message)}`;
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true })
    });
    if (!r.ok) { console.error(await r.text()); return res.status(502).json({ error: "Telegram error" }); }
    return res.status(200).json({ ok: true });
  } catch (e) { console.error(e); return res.status(500).json({ error: "Server error" }); }
}
