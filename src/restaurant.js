export async function getRestaurantDetails() {
  const url = "http://127.0.0.1:3003/restaurant.json";
  const startedAt = Date.now();
  console.info(`[Restaurant] Fetching details from ${url}`);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Restaurant details request failed (${response.status} ${response.statusText})`);
  }
  const details = await response.json();
  console.info(`[Restaurant] Details loaded in ${Date.now() - startedAt} ms`);
  return details;
}
