// Hitung ongkir JNE Regular lewat RajaOngkir (Komerce). Dipakai oleh cost.mjs dan create-transaction.mjs.
const BASE = "https://rajaongkir.komerce.id/api/v1";

export async function jneRegCost(destination, weightGram) {
  const { RAJAONGKIR_KEY, ORIGIN_ID } = process.env;
  if (!RAJAONGKIR_KEY || !ORIGIN_ID) throw Object.assign(new Error("RAJAONGKIR_KEY / ORIGIN_ID belum diatur"), { status: 500 });

  const form = new URLSearchParams({ origin: ORIGIN_ID, destination: String(destination), weight: String(weightGram), courier: "jne" });
  const r = await fetch(`${BASE}/calculate/domestic-cost`, {
    method: "POST",
    headers: { key: RAJAONGKIR_KEY, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j?.meta?.message || "Ongkir tidak ditemukan"), { status: r.status === 400 ? 404 : 502 });

  const services = j.data || [];
  // JNE Regular bernama "REG"; untuk pengiriman dalam kota yang sama, padanannya "CTC" (City Courier).
  const reg = services.find((s) => /^REG/i.test(s.service || "")) || services.find((s) => /^CTC$/i.test(s.service || ""));
  if (!reg) throw Object.assign(new Error("JNE REG tidak tersedia ke tujuan ini"), { status: 404 });
  return { service: reg.service, cost: Number(reg.cost), etd: reg.etd ? `${reg.etd}`.replace(/day/i, "hari") : "" };
}
