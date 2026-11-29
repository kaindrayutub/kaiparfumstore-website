// GET /api/order-status?id=KAI-...
// Mengecek status pembayaran langsung ke Midtrans (bukan percaya pada browser).
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export default async (req) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^KAI-\d{6}-[A-Z0-9]{6}$/.test(id)) return json({ error: "Nomor pesanan tidak valid" }, 400);
  const { MIDTRANS_SERVER_KEY, MIDTRANS_IS_PRODUCTION } = process.env;
  if (!MIDTRANS_SERVER_KEY) return json({ error: "MIDTRANS_SERVER_KEY belum diatur" }, 500);

  const base = MIDTRANS_IS_PRODUCTION === "true" ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
  try {
    const r = await fetch(`${base}/v2/${encodeURIComponent(id)}/status`, {
      headers: { Authorization: "Basic " + Buffer.from(MIDTRANS_SERVER_KEY + ":").toString("base64"), Accept: "application/json" },
    });
    const j = await r.json().catch(() => ({}));
    const status = j.transaction_status || "not_found";
    const paid = (status === "settlement" || status === "capture") && (j.fraud_status ? j.fraud_status === "accept" : true);
    return json({ order_id: id, status, paid, payment_type: j.payment_type || "", gross_amount: j.gross_amount || "" });
  } catch (e) {
    return json({ error: "Midtrans tidak bisa dihubungi" }, 502);
  }
};
