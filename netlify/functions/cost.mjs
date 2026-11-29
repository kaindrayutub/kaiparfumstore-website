// POST /api/cost   body: {"destination": <id dari /api/destination>, "weight": <gram>}
// Menghitung ongkir JNE Regular (REG, atau CTC untuk dalam kota) dari lokasi toko (ORIGIN_ID).
import { jneRegCost } from "../lib/ongkir.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Gunakan POST" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Body harus JSON" }, 400); }
  const destination = String(body.destination || "").replace(/\D/g, "");
  const weight = Math.round(Number(body.weight));
  if (!destination) return json({ error: "destination wajib diisi" }, 400);
  if (!(weight >= 1 && weight <= 30000)) return json({ error: "weight harus 1–30000 gram" }, 400);

  try {
    return json(await jneRegCost(destination, weight));
  } catch (e) {
    return json({ cost: null, error: e.message }, e.status || 502);
  }
};
