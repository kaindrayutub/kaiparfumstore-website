// GET /api/config — memberi tahu halaman apakah Midtrans aktif, plus Client Key (aman untuk publik).
// Server Key TIDAK pernah dikirim ke browser.
export default async () => {
  const clientKey = process.env.MIDTRANS_CLIENT_KEY || "";
  const ready = !!(clientKey && process.env.MIDTRANS_SERVER_KEY);
  return new Response(
    JSON.stringify({ midtrans: ready, clientKey: ready ? clientKey : "", production: process.env.MIDTRANS_IS_PRODUCTION === "true" }),
    { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } }
  );
};
