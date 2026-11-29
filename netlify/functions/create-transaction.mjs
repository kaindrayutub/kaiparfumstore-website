// POST /api/create-transaction
// body: {"items":[{"id":1,"qty":1}], "destination": <id RajaOngkir>, "destinationLabel": "...",
//        "customer": {"name":"...", "phone":"...", "address":"...", "postal":"...", "note":"..."}}
// Menghitung ulang harga + ongkir di server, lalu membuat transaksi Midtrans Snap.
// Environment variables: MIDTRANS_SERVER_KEY, MIDTRANS_IS_PRODUCTION ("true" untuk produksi), RAJAONGKIR_KEY, ORIGIN_ID
import { loadCatalog, billedKg } from "../lib/catalog.mjs";
import { jneRegCost } from "../lib/ongkir.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, max);

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Gunakan POST" }, 405);
  const { MIDTRANS_SERVER_KEY, MIDTRANS_IS_PRODUCTION } = process.env;
  if (!MIDTRANS_SERVER_KEY) return json({ error: "MIDTRANS_SERVER_KEY belum diatur" }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: "Body harus JSON" }, 400); }

  // 1. Validasi produk, stok & harga memakai katalog server (Google Sheet). Data stok dibaca segar (maks. 10 detik).
  const { data: catalog } = await loadCatalog({ maxAgeMs: 10_000 });
  const lines = [];
  for (const it of Array.isArray(body.items) ? body.items.slice(0, 20) : []) {
    const p = catalog.find((x) => x.id === Number(it.id) && x.show);
    const qty = Math.floor(Number(it.qty));
    if (!p || !(qty >= 1 && qty <= 20)) return json({ error: "Produk atau jumlah tidak valid" }, 400);
    if (p.stock < 1) return json({ error: `${p.name} sedang pre-order; pesan lewat WhatsApp` }, 409);
    if (qty > p.stock) return json({ error: `Stok ${p.name} tinggal ${p.stock}` }, 409);
    const label = `${p.brand} ${p.name}${p.discount ? ` (-${p.discount}%)` : ""}`;
    lines.push({ id: `P${p.id}`, name: label.slice(0, 50), price: p.price, quantity: qty });
  }
  if (!lines.length) return json({ error: "Keranjang kosong" }, 400);

  // 2. Data pembeli
  const c = body.customer || {};
  const name = clean(c.name, 50), phone = clean(c.phone, 20).replace(/[^\d+]/g, ""), address = clean(c.address, 200);
  const city = clean(body.destinationLabel, 120), postal = clean(c.postal, 10).replace(/\D/g, "");
  if (!name || !/^(\+?62|0)8\d{7,12}$/.test(phone) || address.length < 10) return json({ error: "Data pembeli belum lengkap" }, 400);

  // 3. Ongkir dihitung ulang di server
  const destination = String(body.destination || "").replace(/\D/g, "");
  if (!destination) return json({ error: "Tujuan pengiriman wajib dipilih" }, 400);
  const bottles = lines.reduce((a, l) => a + l.quantity, 0);
  const kg = billedKg(bottles);
  let ship;
  try { ship = await jneRegCost(destination, kg * 1000); }
  catch (e) { return json({ error: "Ongkir tidak tersedia ke tujuan ini: " + e.message }, 422); }
  lines.push({ id: "ONGKIR", name: `Ongkir JNE ${ship.service} ${kg} kg`.slice(0, 50), price: ship.cost, quantity: 1 });

  const gross = lines.reduce((a, l) => a + l.price * l.quantity, 0);
  const d = new Date(Date.now() + 7 * 3600e3); // WIB
  const orderId = `KAI-${d.toISOString().slice(2, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 8).padEnd(6, "0").toUpperCase()}`;

  // 4. Buat transaksi Snap
  const base = MIDTRANS_IS_PRODUCTION === "true" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
  const payload = {
    transaction_details: { order_id: orderId, gross_amount: gross },
    item_details: lines,
    customer_details: {
      first_name: name, phone,
      shipping_address: { first_name: name, phone, address, city: city.slice(0, 50), postal_code: postal, country_code: "IDN" },
    },
    custom_field1: clean(c.note, 200),
  };
  try {
    const r = await fetch(`${base}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(MIDTRANS_SERVER_KEY + ":").toString("base64"),
        Accept: "application/json", "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.token) return json({ error: (j.error_messages || ["Gagal membuat transaksi Midtrans"]).join("; ") }, 502);
    return json({ token: j.token, order_id: orderId, gross_amount: gross, shipping: { cost: ship.cost, etd: ship.etd, kg, service: ship.service } });
  } catch (e) {
    return json({ error: "Midtrans tidak bisa dihubungi" }, 502);
  }
};
