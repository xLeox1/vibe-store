
export default async (request) => {
  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" }
    });

  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  try {
    const webhook = process.env.DISCORD_ORDER_WEBHOOK;
    const supabaseUrl = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;

    if (!webhook || !supabaseUrl || !anonKey) {
      return json({ error: "Server environment is incomplete" }, 500);
    }

    const auth = request.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";

    if (!token) return json({ error: "Login required" }, 401);

    const userResponse = await fetch(
      `${supabaseUrl}/auth/v1/user`,
      { headers: { apikey: anonKey, Authorization: `Bearer ${token}` } }
    );

    if (!userResponse.ok) return json({ error: "Invalid session" }, 401);

    const user = await userResponse.json();
    const order = await request.json();

    if (!order.order_number || order.user_id !== user.id) {
      return json({ error: "Invalid order" }, 400);
    }

    const params = new URLSearchParams({
      order_number: `eq.${order.order_number}`,
      user_id: `eq.${user.id}`,
      select: "*"
    });

    const dbResponse = await fetch(
      `${supabaseUrl}/rest/v1/store_orders?${params}`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!dbResponse.ok) return json({ error: "Database verification failed" }, 500);

    const rows = await dbResponse.json();
    if (!rows.length) return json({ error: "Order not found" }, 404);

    const saved = rows[0];

    const items = (saved.items || [])
      .map(item => `${item.name} × ${item.quantity} — $${(Number(item.unit_price || 0) * Number(item.quantity || 0)).toFixed(2)}`)
      .join("\n")
      .slice(0, 1000);

    const discordResponse = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Vibe Store | الطلبات",
        embeds: [{
          title: "🛒 طلب جديد - Vibe Store",
          color: 0xA78BFA,
          fields: [
            { name: "رقم الطلب", value: String(saved.order_number), inline: true },
            { name: "الحالة", value: "قيد التأكيد - PENDING", inline: true },
            { name: "الزبون", value: String(saved.customer_name || "غير معروف") },
            { name: "البريد", value: String(saved.customer_email || "غير متوفر") },
            { name: "Discord", value: String(saved.discord_username || "غير متوفر") },
            { name: "Discord ID", value: String(saved.discord_id || "غير متوفر") },
            { name: "المنتجات", value: items || "غير متوفر" },
            { name: "المجموع", value: `$${Number(saved.total || 0).toFixed(2)}`, inline: true },
            { name: "طريقة الدفع", value: String(saved.payment_method || "غير معروف"), inline: true },
            { name: "TXID", value: String(saved.txid || "غير متوفر").slice(0, 1000) },
            { name: "المحفظة", value: String(saved.wallet_address || "غير متوفر").slice(0, 1000) }
          ],
          timestamp: new Date().toISOString(),
          footer: { text: "Vibe Store Order System" }
        }]
      })
    });

    if (!discordResponse.ok) {
      return json({ error: "Discord delivery failed" }, 502);
    }

    return json({ success: true, message: "Order notification sent" });

  } catch (error) {
    return json({ error: "Internal server error" }, 500);
  }
};
