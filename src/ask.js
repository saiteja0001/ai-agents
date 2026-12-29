import dotenv from "dotenv";
import { getMenu } from "./menu.js";
import { getRestaurantDetails } from "./restaurant.js";

dotenv.config();

// Previous OpenAI implementation kept here for reference. It can be restored
// when OpenAI API limits are no longer an issue.
/*
import OpenAI from "openai";
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const config = {
  model: "gpt-6.3-astra",
  instructions: "You are a helpful assistant that helps answer questions about Saiteja Eats Restaurant.",
};
const first = await client.responses.create({ ...config, input, tools: [menuTool] });
const call = first.output.find((item) => item.type === "function_call");
if (call) {
  const menu = await getMenu();
  input.push(...first.output, {
    type: "function_call_output",
    call_id: call.call_id,
    output: JSON.stringify(menu),
  });
  const final = await client.responses.create({ ...config, input });
  console.log(final.output_text);
} else {
  console.log(first.output_text);
}
*/

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";

async function groqChat(messages, tools, toolChoice = "auto") {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is missing from .env");

  const startedAt = Date.now();
  console.info(`[Groq] Request started (model: ${GROQ_MODEL})`);
  const response = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      ...(tools && toolChoice !== "none" ? { tools, tool_choice: toolChoice } : {}),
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
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Jina search error (${response.status}): ${body}`);
  }
  console.info(`[Jina] Search returned ${body.length} characters in ${Date.now() - startedAt} ms`);
  return body;
}

const question =
  // Test each tool in order by running one command at a time:
  // 1. node src/ask.js "What is the cost of Paneer Roll at Saiteja Eats?"
  // 2. node src/ask.js "Search the web for the official Saiteja Eats website and give me the source URL."
  // 3. node src/ask.js "Tell me Saiteja Eats' location, opening hours, contact details, and services."
  process.argv[2] ?? "What is the cost of Paneer Roll at Saiteja Eats?";

const menuTool = {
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
};

const webSearchTool = {
  type: "function",
  function: {
    name: "webSearch",
    description: "Search the web for current facts, news, or information not contained in the restaurant menu.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "A concise web search query." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
};

const restaurantDetailsTool = {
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
};

async function run() {
  console.info(`[App] Starting restaurant assistant (question length: ${question.length} characters)`);
  const messages = [
    {
      role: "system",
      content: "You are a helpful assistant for Saiteja Eats. Use getMenu for current menu or price questions. Use getRestaurantDetails for questions about Saiteja Eats, such as location, opening hours, contact details, services, or background; its returned data is sample demo data, so identify it as such. Use webSearch for other current or external information. Make at most one web search call per user question and include complete source URLs when using web search.",
    },
    { role: "user", content: question },
  ];

  const availableTools = [menuTool, webSearchTool, restaurantDetailsTool];
  let assistantMessage = await groqChat(messages, availableTools);
  let toolRounds = 0;
  let searchCompleted = false;
  let searchResult;

  while (assistantMessage?.tool_calls?.length && toolRounds < 5) {
    messages.push(assistantMessage);

    for (const call of assistantMessage.tool_calls) {
      const name = call.function?.name ?? "unknown";
      console.info(`[Tool] Starting ${name}`);
      let output;
      try {
        const args = JSON.parse(call.function.arguments || "{}");
        if (name === "getMenu") output = await getMenu();
        else if (name === "webSearch") {
          if (searchCompleted) {
            output = searchResult;
            console.info(`[Tool] Reusing the existing Jina search result for ${name}`);
          } else {
            output = await webSearch(args.query);
            searchCompleted = true;
            searchResult = output;
          }
        } else if (name === "getRestaurantDetails") output = await getRestaurantDetails();
        else throw new Error(`Unknown tool: ${name}`);
        console.info(`[Tool] ${name} completed`);
      } catch (error) {
        console.error(`[Tool] ${name} failed: ${error.message}`);
        output = { error: error.message };
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: typeof output === "string" ? output : JSON.stringify(output),
      });
    }

    toolRounds += 1;
    if (searchCompleted) {
      const evidence = messages
        .filter((message) => message.role === "tool")
        .map((message) => message.content);
      assistantMessage = await groqChat([
        { role: "system", content: "Answer using the provided tool results. For search results, state only supported facts and include a complete source URL. If the result does not verify a detail, say so." },
        { role: "user", content: `Question: ${question}\n\nTool results:\n${evidence.join("\n\n")}` },
      ]);
      break;
    }
    assistantMessage = await groqChat(messages, availableTools);
  }

  if (assistantMessage?.tool_calls?.length) {
    console.warn("[App] Reached the tool-call limit before completing the answer.");
  } else {
    console.info("[App] Answer ready");
    console.log(assistantMessage?.content ?? "The model returned no response.");
  }
}

run().catch((error) => {
  console.error(`[App] Failed: ${error.message}`);
  process.exitCode = 1;
});
