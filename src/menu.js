export async function getMenu() {
  const url = "http://127.0.0.1:3003/menu.json";
  const startedAt = Date.now();
  console.info(`[Menu] Fetching ${url}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Menu request failed (${res.status} ${res.statusText})`);
  const menu = await res.json();
  console.info(`[Menu] Loaded ${Array.isArray(menu) ? menu.length : "unknown number of"} items in ${Date.now() - startedAt} ms`);
  return menu;
}
