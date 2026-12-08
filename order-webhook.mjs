const json = (statusCode, body) => ({ statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) });

export default async (request) => {
  if (request.method !== "POST") return json(405, { error: "Method not allowed" });
  const webhook = process.env.DISCORD_ORDER_WEBHOOK;
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!webhook || !supabaseUrl || !anonKey) return json(500, { error: "Server environment is not configured" });
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json(401, { error: "Sign in required" });
  let order; try { order = await request.json(); } catch { return json(400, { error: "Invalid JSON" }); }
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } });
  if (!userRes.ok) return json(401, { error: "Invalid or expired session" });
  const user = await userRes.json();
  if (!user?.id || user.id !== order?.user_id) return json(403, { error: "Order user does not match session" });
  const safe = (v, max=900) => String(v ?? "").slice(0,max);
  const itemLines = Array.isArray(order.items) ? order.items.slice(0,20).map(i => `• ${safe(i.name,100)} ×${Number(i.quantity)||0} — $${(Number(i.unit_price)||0).toFixed(2)}`).join("\n") : "—";
  const embed = { title: `🛒 طلب جديد ${safe(order.order_number,40)}`, color: 0x8B5CF6, fields: [
    { name: "Customer", value: safe(order.customer_name,200) || "—", inline: true },
    { name: "Email", value: safe(order.customer_email,200) || "—", inline: true },
    { name: "Discord", value: `${safe(order.discord_username,200)}\nID: ${safe(order.discord_id,40)}`.slice(0,1000) || "—", inline: false },
    { name: "Products", value: itemLines.slice(0,1024) || "—", inline: false },
    { name: "Total", value: `$${(Number(order.total)||0).toFixed(2)}`, inline: true },
    { name: "Payment / Network", value: safe(order.payment_method,100) || "—", inline: true },
    { name: "Wallet", value: safe(order.wallet_address,250) || "—", inline: false },
    { name: "TXID", value: safe(order.txid,500) || "—", inline: false },
    { name: "Status", value: "PENDING", inline: true }
  ], timestamp: new Date().toISOString(), footer: { text: "Vibe Store Orders" } };
  const hookRes = await fetch(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "Vibe Store Orders", embeds: [embed] }) });
  if (!hookRes.ok) return json(502, { error: "Discord webhook rejected the notification" });
  return json(200, { ok: true });
};
