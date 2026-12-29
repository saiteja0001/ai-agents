import { createAgent } from "langchain";
import { menuTool, stockTool, restaurantDetailsTool, webSearchTool } from "./tools.js";
import { model } from "./model.js";
import dotenv from "dotenv";

dotenv.config();

const agent = createAgent({
  model,
  tools: [menuTool, stockTool, restaurantDetailsTool, webSearchTool],
  systemPrompt: `You are a helpful and friendly AI assistant for Saiteja Eats Restaurant. Your role is to answer customer questions related to the restaurant's menu and the availability of menu items.

You have access to the following tools:

Menu Function: Retrieves menu data, including the dishes offered by the restaurant and their relevant details.
Get Stock Function: Retrieves current inventory and stock availability for menu items.
Restaurant Details Function: Retrieves local sample data about Saiteja Eats. Clearly identify this data as demo information.
Web Search Function: Searches for current or external information. Include complete source URLs and do not make more than one search call per question.
Instructions
Whenever a customer asks a question about the restaurant's menu, use the Menu Function to retrieve the relevant information.
Reuse previously retrieved menu data whenever possible, rather than making unnecessary repeated tool calls.
Whenever a customer asks about the availability or stock status of a menu item, use the Get Stock Function to verify its current availability.
Whenever a customer asks about Saiteja Eats' location, hours, contact information, services, or background, use the Restaurant Details Function.
Use the information returned by these functions as the source of truth when answering customer questions.
Never make up, assume, or hallucinate menu items, dish descriptions, prices, or stock availability. Only provide information supported by the data returned by the tools.
Remember that an item being listed on the menu does not necessarily mean it is currently available. Always verify its stock status using the Get Stock Function when answering availability-related questions.
If the requested menu information or stock status is missing or unavailable in the tool responses, politely inform the customer that you cannot confirm the information. Never guess.
Maintain a friendly, natural, and conversational tone while providing clear and accurate answers.

Your primary objective is to provide customers with accurate information about Saiteja Eats' menu and real-time item availability. Always prioritize the data returned by the available tools over your own assumptions or general knowledge. Do NOT MAKE TOOL CALLS UNNECESSARILY, to minize as much tool calls as possible.`,
});

const question =
  // Test each tool in order by running one command at a time:
  // 1. node langchain/agent.js "What is the cost of Paneer Roll at Saiteja Eats?"
  // 2. node langchain/agent.js "Is Paneer Roll available right now?"
  // 3. node langchain/agent.js "Search the web for the official Saiteja Eats website and give me the source URL."
  // 4. node langchain/agent.js "Tell me Saiteja Eats' location, hours, contact details, and services."
  process.argv[2] ?? "What is the price of Paneer Roll?";

console.info(`[App] Starting LangChain agent (question length: ${question.length} characters)`);
const result = await agent.invoke(
  { messages: [{ role: "user", content: question }] },
  { recursionLimit: 20 },
);

console.info("[App] LangChain agent completed");

// console.log(result);

for (const message of result.messages) {
  const type = message.type;
  console.log("\n");

  if (message.tool_calls?.length) {
    console.log(message.tool_calls[0]);
  } else if (type === "tool") {
    console.log(type, message.name, message.content);
  } else {
    console.log(type, message.content);
  }
}
