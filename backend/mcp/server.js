// PrepApp MCP server (stdio). An AI app such as Claude Desktop starts this program
// and talks to it over stdin/stdout. So NEVER use console.log here: it would corrupt
// the conversation. Use console.error for debugging, it goes to a log instead.
require("dotenv").config({ quiet: true });
const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { listBooks } = require("../src/services/book.service");

const uid = process.env.PREPAPP_UID;
if (!uid) {
  console.error("Set PREPAPP_UID in .env to your Firebase user id.");
  process.exit(1);
}

const server = new McpServer({ name: "prepapp", version: "1.0.0" });

server.registerTool(
  "list_books",
  {
    title: "List my books",
    description: "Lists the books the student has uploaded to PrepApp, with their ids and page counts.",
    inputSchema: {},
  },
  async () => {
    const books = await listBooks(uid);
    const rows = books.map((b) => ({
      id: b.id,
      title: b.title,
      pages: b.pageCount,
      indexed: b.indexStatus === "indexed",
    }));
    return { content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] };
  }
);

async function main() {
  await server.connect(new StdioServerTransport());
  console.error("PrepApp MCP server ready");
}
main().catch((err) => {
  console.error("MCP server failed:", err);
  process.exit(1);
});