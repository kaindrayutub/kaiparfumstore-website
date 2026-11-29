// Katalog produk Kai Parfum Store.
// Sumber utama: Google Sheet yang dipublikasikan sebagai CSV (environment variable SHEET_CSV_URL).
// Kalau SHEET_CSV_URL belum diatur atau sheet gagal dibaca, dipakai daftar cadangan di bawah.
// Harga yang ditagih Midtrans SELALU diambil dari sini (server), bukan dari browser.

export const KG_PER_BOTTLE = 0.4;
export const PACK_KG = 0.2;
export const billedKg = (bottles) => Math.max(1, Math.ceil(bottles * KG_PER_BOTTLE + PACK_KG));

const FALLBACK = [
  { id: 1, show: true, brand: "Fragrance World", name: "Proud Of You Intense", type: "Eau de Parfum · 100ml · BNIB", normal: 325000, discount: 0, stock: 1, mood: "Malam", img: "img/p1.jpg", url: "https://shopee.co.id/FRAG-WORLD-Proud-Of-You-Intense-EDP-100ml-BNIB-i.310942577.54509802310" },
  { id: 2, show: true, brand: "Fragrance World", name: "Jacques Yves Imaginari", type: "Eau de Parfum · 100ml", normal: 375000, discount: 0, stock: 0, mood: "Serbaguna", img: "img/p2.jpg", url: "https://shopee.co.id/Fragrance-World-Jacques-Yves-Imaginary-100ml-Eau-De-Parfum-i.310942577.50165637024" },
  { id: 3, show: true, brand: "Khadlaj", name: "Island Dreams", type: "Extrait de Parfum · 100ml · BNIB", normal: 435000, discount: 0, stock: 0, mood: "Serbaguna", img: "img/p3.jpg", url: "https://shopee.co.id/Khadlaj-Island-Dreams-100ml-BNIB-Extrait-De-Parfum-i.310942577.49811367054" },
  { id: 4, show: true, brand: "Khadlaj", name: "Shiyaaka Snow", type: "Eau de Parfum · 100ml", normal: 380000, discount: 0, stock: 0, mood: "Serbaguna", img: "img/p4.jpg", url: "https://shopee.co.id/Khadlaj-Ziyaka-Snow-100ml-Eau-De-Parfum-i.310942577.48061758479" },
  { id: 5, show: true, brand: "Fragrance World", name: "One Self OG", type: "Eau de Parfum · 100ml · BNIB", normal: 344000, discount: 0, stock: 0, mood: "Serbaguna", img: "img/p5.jpg", url: "https://shopee.co.id/FRAG-WORLD-One-Self-og-100ml-BNIB-i.310942577.45959832556" },
];

// Pembacaan CSV sederhana yang mendukung tanda kutip, koma dan baris baru di dalam sel.
export function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

// Angka bulat (harga, stok, id): ambil digitnya saja, jadi "Rp325.000", "325,000" dan "325000" sama-sama terbaca 325000.
const int = (v) => { const d = String(v ?? "").replace(/[^\d]/g, ""); return d ? Number(d) : NaN; };
// Persen diskon: "15", "15%", "12,5" atau "12.5".
const dec = (v) => { const s = String(v ?? "").replace(/[%\s]/g, "").replace(",", "."); return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN; };
const yes = (v) => !/^(tidak|no|n|false|0|sembunyi)$/i.test(String(v ?? "").trim());

// Foto boleh berupa: nama file di repo (img/p1.jpg), link gambar https://..., atau link berbagi Google Drive
// (https://drive.google.com/file/d/<ID>/view?usp=sharing). Link Drive diubah jadi alamat gambar langsung.
export function photoUrl(v) {
  const s = String(v ?? "").trim();
  if (!s) return "img/logo-light.png";
  const m = s.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=|thumbnail\?id=)([\w-]{20,})/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w1200`;
  if (/^https?:\/\//i.test(s) || /^img\//.test(s)) return s;
  return "img/" + s.replace(/^\/+/, "");
}

// Ubah baris sheet menjadi produk. Header (baris 1) dibaca berdasarkan nama kolom, jadi urutan kolom boleh berubah.
export function rowsToProducts(rows) {
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const col = (r, name) => r[head.indexOf(name)] ?? "";
  const out = [], seen = new Set();
  for (const r of rows.slice(1)) {
    const id = int(col(r, "id"));
    const name = col(r, "nama_produk").trim();
    const normal = int(col(r, "harga_normal"));
    if (!(id > 0) || !name || !(normal > 0) || seen.has(id)) continue;
    seen.add(id);
    let discount = dec(col(r, "diskon_persen")); discount = Number.isFinite(discount) ? Math.min(90, Math.max(0, discount)) : 0;
    let stock = int(col(r, "stok")); stock = stock > 0 ? stock : 0;
    out.push({
      id, show: yes(col(r, "tampilkan")), brand: col(r, "merek").trim(), name, type: col(r, "jenis").trim(),
      normal, discount, stock, mood: col(r, "cocok_untuk").trim() || "Serbaguna",
      img: photoUrl(col(r, "foto")), url: col(r, "link_shopee").trim(),
    });
  }
  return out;
}

// Tambahkan harga akhir (setelah diskon), dibulatkan ke Rp100 terdekat.
const finalize = (list) => list.map((p) => ({ ...p, price: Math.round((p.normal * (100 - p.discount)) / 100 / 100) * 100 }));

let cache = { at: 0, data: null, source: "" };
export async function loadCatalog({ maxAgeMs = 60_000 } = {}) {
  if (cache.data && Date.now() - cache.at < maxAgeMs) return cache;
  const url = process.env.SHEET_CSV_URL;
  if (url) {
    try {
      const r = await fetch(url, { redirect: "follow" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const list = rowsToProducts(parseCSV(await r.text()));
      if (!list.length) throw new Error("sheet kosong / kolom tidak cocok");
      cache = { at: Date.now(), data: finalize(list), source: "sheet" };
      return cache;
    } catch (e) {
      console.error("Gagal membaca Google Sheet:", e.message);
      if (cache.data) return cache; // pakai data terakhir yang berhasil
    }
  }
  cache = { at: Date.now(), data: finalize(FALLBACK), source: "fallback" };
  return cache;
}
