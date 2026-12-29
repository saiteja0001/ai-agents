import dotenv from "dotenv";
import { modelWithTools } from "./model.js";
import { runTool } from "./runTool.js";

dotenv.config();

const question =
  // Test each tool in order by running one command at a time:
  // 1. node langchain/chat.js "What is the cost of Paneer Roll at Saiteja Eats?"
  // 2. node langchain/chat.js "Is Paneer Roll available right now?"
  // 3. node langchain/chat.js "Search the web for the official Saiteja Eats website and give me the source URL."
  // 4. node langchain/chat.js "Tell me Saiteja Eats' location, hours, contact details, and services."
  process.argv[2] ?? "What is the price of Paneer Roll?";

const messages = [
  {
    role: "system",
    content: `You are a helpful assistant for Saiteja Eats. Use menu and stock tools for menu details and item availability. Use restaurantDetailsTool for questions about Saiteja Eats itself; its data is sample demo data, so identify it as such. Use webSearchTool for other current or external information, make at most one web search call, and include complete source URLs. Do not invent details or stock information.`,
  },
  { role: "user", content: question },
];

async function runChat() {
  console.info(`[App] Starting LangChain chat (question length: ${question.length} characters)`);

  for (let round = 1; round <= 5; round++) {
    console.info(`[LangChain] Model round ${round}`);
    const response = await modelWithTools.invoke(messages);
    const calls = response.tool_calls ?? [];

    if (calls.length === 0) {
      console.info("[App] Answer ready");
      console.log("\nLLM Response:", response.content);
      return;
    }

    messages.push(response);
    for (const call of calls) {
      console.info(`[Tool] Starting ${call.name}`);
      try {
        const result = await runTool(call);
        messages.push(result);
        console.info(`[Tool] ${call.name} completed`);
      } catch (error) {
        console.error(`[Tool] ${call.name} failed: ${error.message}`);
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({ error: error.message }),
        });
      }
    }
  }

  console.warn("[App] Reached the tool-call limit before completing the answer.");
}

runChat().catch((error) => {
  console.error(`[App] Failed: ${error.message}`);
  process.exitCode = 1;
});
