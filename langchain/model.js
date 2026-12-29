import { ChatOpenAI } from "@langchain/openai";
import dotenv from "dotenv";
import { menuTool, stockTool, restaurantDetailsTool, webSearchTool } from "./tools.js";

dotenv.config();

export const model = new ChatOpenAI({
  model: process.env.GROQ_MODEL ?? "openai/gpt-oss-120b",
  apiKey: process.env.GROQ_API_KEY,
  configuration: {
    baseURL: "https://api.groq.com/openai/v1",
  },
});

export const modelWithTools = model.bindTools([
  menuTool,
  stockTool,
  restaurantDetailsTool,
  webSearchTool,
]);
