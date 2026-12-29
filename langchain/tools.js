import { tool } from "langchain";
import * as z from "zod";
import { getMenu } from "../src/menu.js";
import { getStock } from "../src/stock.js";
import { getRestaurantDetails } from "../src/restaurant.js";

export const menuTool = tool(() => getMenu(), {
  name: "menuTool",
  description:
    "This is a tool to get information about the full menu Saiteja Eats Restaurant",
  schema: z.object({}),
});

export const stockTool = tool(({ itemId }) => getStock(itemId), {
  name: "stockTool",
  description:
    "This is a tool to fetch the stock availablity of the item with itemID",
  schema: z.object({
    itemId: z.string(),
  }),
});

export const restaurantDetailsTool = tool(() => getRestaurantDetails(), {
  name: "restaurantDetailsTool",
  description:
    "Get the local sample information about Saiteja Eats, including its location, hours, contact details, services, and background. The data is marked as demo data.",
  schema: z.object({}),
});

export const webSearchTool = tool(async ({ query }) => {
  const apiKey = process.env.JINA_API_KEY;
  if (!apiKey) throw new Error("JINA_API_KEY is missing from .env");

  const startedAt = Date.now();
  console.info("[Jina] Web search started");
  const url = new URL("https://s.jina.ai/");
  url.searchParams.set("q", query);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Respond-With": "no-content",
    },
  });
  const result = await response.text();
  if (!response.ok) {
    throw new Error(`Jina search error (${response.status}): ${result}`);
  }
  console.info(`[Jina] Search returned ${result.length} characters in ${Date.now() - startedAt} ms`);
  return result;
}, {
  name: "webSearchTool",
  description: "Search the web for current or external information and return result snippets and source URLs.",
  schema: z.object({
    query: z.string().describe("A concise web search query."),
  }),
});
