export async function getStock(itemId) {
  const url = "http://127.0.0.1:3003/stock.json";
  const startedAt = Date.now();
  console.info(`[Stock] Checking availability for ${itemId}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Stock request failed (${res.status} ${res.statusText})`);
  const stock = await res.json();
  const quantity = stock[itemId];
  console.info(`[Stock] Lookup ${quantity === undefined ? "found no record" : "completed"} in ${Date.now() - startedAt} ms`);
  return quantity;
}
