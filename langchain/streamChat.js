import dotenv from "dotenv";
import { createAgent } from "langchain";
import { model } from "./model.js";
import {
  menuTool,
  stockTool,
  restaurantDetailsTool,
  webSearchTool,
} from "./tools.js";

dotenv.config();

const question =
  // Test each tool in order by running one command at a time:
  // 1. node langchain/streamChat.js "What is the cost of Paneer Roll at Saiteja Eats?"
  // 2. node langchain/streamChat.js "Is Paneer Roll available right now?"
  // 3. node langchain/streamChat.js "Search the web for the official Saiteja Eats website and give me the source URL."
  // 4. node langchain/streamChat.js "Tell me Saiteja Eats' location, hours, contact details, and services."
  process.argv[2] ?? "What is the price of Paneer Roll?";

const agent = createAgent({
  model,
  tools: [menuTool, stockTool, restaurantDetailsTool, webSearchTool],
  systemPrompt: `You are a helpful assistant for Saiteja Eats. Use menu and stock tools for menu details and item availability. Use restaurantDetailsTool for questions about Saiteja Eats itself; its data is sample demo data, so identify it as such. Use webSearchTool for other current or external information and include complete source URLs. Do not invent details or stock information.`,
});

async function streamChat() {
  console.error(`[App] Starting streaming chat (question length: ${question.length} characters)`);
  const stream = await agent.stream(
    { messages: [{ role: "user", content: question }] },
    { recursionLimit: 20, streamMode: "messages" },
  );

  let answerStarted = false;
  for await (const [message] of stream) {
    if (message.type === "tool" || message.tool_calls?.length) continue;

    const content = typeof message.content === "string"
      ? message.content
      : Array.isArray(message.content)
        ? message.content
            .filter((part) => part.type === "text" && typeof part.text === "string")
            .map((part) => part.text)
            .join("")
        : "";

    if (content) {
      process.stdout.write(content);
      answerStarted = true;
    }
  }

  if (answerStarted) process.stdout.write("\n");
  else console.log("The model returned no text response.");
  console.error("[App] Streaming chat completed");
}

streamChat().catch((error) => {
  console.error(`[App] Streaming chat failed: ${error.message}`);
  process.exitCode = 1;
});
