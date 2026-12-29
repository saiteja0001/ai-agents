import { menuTool, stockTool, restaurantDetailsTool, webSearchTool } from "./tools.js";

export async function runTool(call) {
  if (call.name === "menuTool") {
    return menuTool.invoke(call);
  } else if (call.name === "stockTool") {
    return stockTool.invoke(call);
  } else if (call.name === "restaurantDetailsTool") {
    return restaurantDetailsTool.invoke(call);
  } else if (call.name === "webSearchTool") {
    return webSearchTool.invoke(call);
  } else {
    throw new Error("Tool does not exists...");
  }
}
