// Cloudflare Pages Function: /api/chat
// Add a Workers AI binding named AI in the Cloudflare Pages project.
const MODEL = "@cf/zai-org/glm-4.7-flash";
const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
function json(data, status = 200) { return new Response(JSON.stringify(data), { status, headers: HEADERS }); }
export async function onRequestPost({ request, env }) {
  if (!env.AI || typeof env.AI.run !== "function") return json({ error: "Falta configurar el binding Workers AI llamado AI en Cloudflare." }, 503);
  let body; try { body = await request.json(); } catch { return json({ error: 'JSON no válido.' }, 400); }
  if (!Array.isArray(body.messages) || !body.messages.length) return json({ error: 'Envía al menos un mensaje.' }, 400);
  const messages = body.messages.slice(-14).map(m => ({ role: ["system","user","assistant"].includes(m?.role) ? m.role : "user", content: typeof m?.content === "string" ? m.content.slice(0,12000) : "" })).filter(m => m.content.trim());
  if (!messages.some(m => m.role === "user")) return json({ error: "No se encontró una pregunta." }, 400);
  try {
    const result = await env.AI.run(MODEL, { messages, temperature: 0.25, max_tokens: 4096 });
    const reply = result?.response || result?.choices?.[0]?.message?.content || result?.result?.response;
    if (typeof reply !== "string" || !reply.trim()) return json({ error: "El modelo no devolvió texto." }, 502);
    return json({ reply });
  } catch (error) {
    const msg = String(error?.message || "AI error");
    const overloaded = /rate|limit|quota|capacity|overload|unavailable|503/i.test(msg);
    return json({ error: overloaded ? "La IA está ocupada o alcanzó temporalmente su límite. Inténtalo más tarde." : "La IA integrada no pudo completar la respuesta." }, overloaded ? 503 : 502);
  }
}
export async function onRequest(context) { if (context.request.method !== "POST") return json({ error: "Usa POST." }, 405); return onRequestPost(context); }