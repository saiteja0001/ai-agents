import dotenv from "dotenv";
import { getMenu } from "./menu.js";
import { getStock } from "./stock.js";
import { getRestaurantDetails } from "./restaurant.js";

dotenv.config();

/* Previous OpenAI agent implementation, kept for reference:
import OpenAI from "openai";
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const config = {
  model: "gpt-4.1-mini",
  instructions: `You are a helpful and friendly AI assistant for Saiteja Eats Restaurant. Answer questions about the restaurant menu and item availability. Use menu and stock tools as needed, and never guess missing information.`,
};
const response = await client.responses.create({ ...config, input, tools: [menuTool, stockTool] });
*/

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";

const instructions = `You are a helpful and friendly AI assistant for Saiteja Eats Restaurant. Answer customer questions about the menu and availability.
Use getMenu for menu details and getStock for availability questions. If the customer asks about availability, check stock even when the item is on the menu. Use getRestaurantDetails for questions about Saiteja Eats itself, such as location, opening hours, contact details, services, or background; clearly identify its returned information as sample demo data. Use webSearch for other current or external information. Treat tool results as the source of truth; never invent menu items, descriptions, prices, or stock availability. If the data is missing, say you cannot confirm it. Reuse information already retrieved in this conversation and avoid unnecessary tool calls. When using webSearch, include at least one complete result URL exactly as returned by the tool; do not use numbered citation placeholders.`;

const question =
  // Test each tool in order by running one command at a time:
  // 1. node src/agent.js "What is the cost of Paneer Roll at Saiteja Eats?"
  // 2. node src/agent.js "Is Paneer Roll available right now?"
  // 3. node src/agent.js "Search the web for the official Saiteja Eats website and give me the source URL."
  // 4. node src/agent.js "Tell me Saiteja Eats' location, opening hours, contact details, and services."
  process.argv[2] ?? "What is the cost of Paneer Roll at Saiteja Eats?";

const tools = [
  {
    type: "function",
    function: {
      name: "getMenu",
      description: "Get the current menu items for Saiteja Eats Restaurant.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getStock",
      description: "Get the current stock availability for a menu item.",
      parameters: {
        type: "object",
        properties: {
          itemId: {
            type: "string",
            description: "The unique identifier of the menu item to check.",
          },
        },
        required: ["itemId"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "webSearch",
      description: "Search the web for current or external information.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "A concise web search query." },
        },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "getRestaurantDetails",
      description: "Get the local sample restaurant details for Saiteja Eats, including location, hours, contact, services, and background. This data is explicitly marked as demo data.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
        additionalProperties: false,
      },
    },
  },
];

async function groqChat(messages, toolChoice = "auto") {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is missing from .env");
  const startedAt = Date.now();
  console.info(`[Groq] Request started (model: ${GROQ_MODEL}, tool choice: ${toolChoice})`);
  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      ...(toolChoice === "none" ? {} : { tools, tool_choice: toolChoice }),
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(`Groq API error (${response.status}): ${result.error?.message ?? JSON.stringify(result)}`);
  }
  console.info(`[Groq] Response received in ${Date.now() - startedAt} ms`);
  return result.choices?.[0]?.message;
}

async function webSearch(query) {
  if (!process.env.JINA_API_KEY) throw new Error("JINA_API_KEY is missing from .env");
  const startedAt = Date.now();
  console.info("[Jina] Web search started");
  const url = new URL("https://s.jina.ai/");
  url.searchParams.set("q", query);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${process.env.JINA_API_KEY}`,
      "X-Respond-With": "no-content",
    },
  });
  const result = await response.text();
  if (!response.ok) throw new Error(`Jina search error (${response.status}): ${result}`);
  console.info(`[Jina] Search returned ${result.length} characters in ${Date.now() - startedAt} ms`);
  return result;
}

async function runTool(call) {
  const args = JSON.parse(call.function.arguments || "{}");
  console.info(`[Tool] Starting ${call.function.name}`);
  const startedAt = Date.now();
  switch (call.function.name) {
    case "getMenu": {
      const result = await getMenu();
      console.info(`[Tool] getMenu completed in ${Date.now() - startedAt} ms`);
      return result;
    }
    case "getStock": {
      const result = await getStock(args.itemId);
      console.info(`[Tool] getStock completed in ${Date.now() - startedAt} ms`);
      return result;
    }
    case "webSearch": {
      const result = await webSearch(args.query);
      console.info(`[Tool] webSearch completed in ${Date.now() - startedAt} ms`);
      return result;
    }
    case "getRestaurantDetails": {
      const result = await getRestaurantDetails();
      console.info(`[Tool] getRestaurantDetails completed in ${Date.now() - startedAt} ms`);
      return result;
    }
    default:
      throw new Error(`Unknown tool: ${call.function.name}`);
  }
}

async function runAgent() {
  console.info(`[App] Starting restaurant agent (question length: ${question.length} characters)`);
  const messages = [
    { role: "system", content: instructions },
    { role: "user", content: question },
  ];
  let searchCompleted = false;
  let searchResult;

  for (let loopCount = 0; loopCount <= 4; loopCount++) {
    console.log(`\nLLM Call #${loopCount + 1}...`);
    const assistantMessage = await groqChat(messages, loopCount === 4 ? "none" : "auto");
    const calls = assistantMessage?.tool_calls ?? [];
    if (!calls.length) return assistantMessage?.content ?? "The model returned no response.";

    messages.push(assistantMessage);
    for (const call of calls) {
      console.log(`TOOL CALL REQUIRED: ${call.function.name}`);
      let toolOutput;
      try {
        const name = call.function.name;
        if (name === "webSearch") {
          if (searchCompleted) {
            toolOutput = searchResult;
            console.info(`[Tool] Reusing the existing Jina search result for ${name}`);
          } else {
            toolOutput = await runTool(call);
            searchCompleted = true;
            searchResult = toolOutput;
          }
        } else {
          toolOutput = await runTool(call);
        }
      } catch (error) {
        console.error(`[Tool] ${call.function.name} failed: ${error.message}`);
        toolOutput = { error: error.message };
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: typeof toolOutput === "string" ? toolOutput : JSON.stringify(toolOutput),
      });
    }
    if (searchCompleted) {
      const evidence = messages
        .filter((message) => message.role === "tool")
        .map((message) => message.content);
      const finalMessages = [
        { role: "system", content: "Answer using the provided tool results. For search results, state only supported facts and include a complete source URL. If the result does not verify a detail, say so." },
        { role: "user", content: `Question: ${question}\n\nTool results:\n${evidence.join("\n\n")}` },
      ];
      return groqChat(finalMessages, "none").then((message) => message?.content ?? "The model returned no response.");
    }
  }
  return "I couldn't complete the answer within the tool-call limit.";
}

runAgent()
  .then((result) => {
    console.info("[App] Answer ready");
    console.log("\nFinal response:", result);
  })
  .catch((error) => {
    console.error(`[App] Failed: ${error.message}`);
    process.exitCode = 1;
  });
