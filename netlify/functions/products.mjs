// GET /api/products — daftar produk dari Google Sheet (lewat catalog.mjs) untuk ditampilkan di website.
import { loadCatalog } from "../lib/catalog.mjs";

export default async () => {
  const { data, source } = await loadCatalog();
  const products = data.filter((p) => p.show).map(({ show, ...p }) => p);
  return new Response(JSON.stringify({ source, products }), {
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=30" },
  });
};
