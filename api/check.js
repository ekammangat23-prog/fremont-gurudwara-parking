// Vercel serverless function: receives photos, asks Claude, returns the verdict JSON.
const PROMPT = `You are a calm parking checker for a gurdwara parking lot. You get one photo of a parked car. Judge whether it is parked correctly.
If no parked car is visible, verdict is cannot_tell.
Silently consider: inside the lines, centered, straight, not blocking other spaces or lanes, room for neighbors to open doors, curb distance, fire lane, no-parking or reserved signs. Never guess what the photo can’t show.
summary: one short plain sentence, max 12 words. pins: up to 3 problem spots only, x and y as fractions 0 to 1 of the photo, severity fail or warn. tips: 0 to 2 short, friendly instructions, only if something needs fixing (for example “Pull forward a little and straighten the wheel.”). verdict: correct, slightly_off, incorrect or cannot_tell.
Also give Punjabi (Gurmukhi script) translations in simple, respectful spoken Punjabi, as short as the English: summary_pa and tips_pa (same order as tips).
Reply with ONLY JSON, no markdown fences:
{"verdict":"","summary":"","summary_pa":"","pins":[{"x":0.5,"y":0.5,"severity":""}],"tips":[""],"tips_pa":[""]}`;

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const LIMIT_PER_HOUR = 15;      // checks per visitor per hour (best effort)
const hits = new Map();

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

  const ip = String(req.headers["x-forwarded-for"] || "x").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  if (recent.length >= LIMIT_PER_HOUR) return res.status(429).json({ error: "Too many checks" });
  recent.push(now);
  hits.set(ip, recent);

  const imgs = req.body && req.body.images;
  if (!Array.isArray(imgs) || imgs.length < 1 || imgs.length > 3) {
    return res.status(400).json({ error: "Send 1 to 3 photos" });
  }
  const content = [];
  for (const d of imgs) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(d));
    if (!m || m[1].length > 2500000) return res.status(400).json({ error: "Bad photo" });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: m[1] } });
  }
  content.push({ type: "text", text: PROMPT });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model: MODEL, max_tokens: 1200, messages: [{ role: "user", content }] }),
    });
    if (!r.ok) return res.status(502).json({ error: "Upstream error" });
    const data = await r.json();
    const text = (data.content || []).map((b) => b.text || "").join("").replace(/```json|```/g, "").trim();
    return res.status(200).json(JSON.parse(text));
  } catch (e) {
    return res.status(500).json({ error: "Could not analyze" });
  }
};
