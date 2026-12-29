AI Agent = Intelligence (LLM) + Action (Tools)

Ex. What is the cost of Paneer Roll at Saiteja Eats?

- Create empty repo
- npm init -y
- Installed OpenAI packed
- created public/ask.js
- create .env file with OpenAI API key
- installed dotenv
- Make a call to LLM
- Create getMenu
- Pass menu in the API call 
- git init and create gitignore 
 
This example answers questions about Saiteja Eats Restaurant and calls `getMenu`
for current menu and price information.

## Configuration

Add your Groq and Jina keys to `.env`:

```env
GROQ_API_KEY=your_groq_api_key
JINA_API_KEY=your_jina_api_key
# Optional. Defaults to openai/gpt-oss-120b.
GROQ_MODEL=openai/gpt-oss-120b
```

Run with a question as an argument, for example:

```sh
node src/ask.js "What is the cost of Paneer Roll at Saiteja Eats?"
```

The LangChain examples use the same Groq and local data tools:

```sh
node langchain/chat.js "Tell me Saiteja Eats' location and opening hours."
node langchain/agent.js "Is Paneer Roll available right now?"
node langchain/streamChat.js "Tell me Saiteja Eats' location and opening hours."
```

The menu and stock tools expect JSON files at
`http://127.0.0.1:3003/menu.json` and `http://127.0.0.1:3003/stock.json`.
Start the local file server with `npx http-server -p 3003 -c-1`.

Groq handles chat and tool calls through its OpenAI-compatible API. Both
assistants can call `webSearch` for general searches with Jina Reader.
`getRestaurantDetails` reads local sample data from
`http://127.0.0.1:3003/restaurant.json`. That data is clearly marked as demo
content in the JSON file. Each source file has an ordered list of sample
commands in comments for trying its tools. The previous OpenAI implementations
remain commented in `src/ask.js` and `src/agent.js`.
