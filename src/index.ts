import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  { name: "striderlabs-mcp-fidelity", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    { name: "fidelity_status", description: "Check Fidelity login status", inputSchema: { type: "object", properties: {} } },
    { name: "fidelity_login", description: "Open Fidelity login page. User completes login manually.", inputSchema: { type: "object", properties: {} } },
    { name: "fidelity_confirm_login", description: "Confirm and save Fidelity session", inputSchema: { type: "object", properties: {} } },
    { name: "fidelity_logout", description: "Clear Fidelity session", inputSchema: { type: "object", properties: {} } },
    { name: "fidelity_get_accounts", description: "Get all Fidelity accounts (brokerage, IRA, 401k, HSA)", inputSchema: { type: "object", properties: {} } },
    { name: "fidelity_get_positions", description: "Get positions for an account", inputSchema: { type: "object", required: ["account_id"], properties: { account_id: { type: "string" } } } },
    { name: "fidelity_get_balances", description: "Get account balances and buying power", inputSchema: { type: "object", required: ["account_id"], properties: { account_id: { type: "string" } } } },
    { name: "fidelity_get_transactions", description: "Get transaction history", inputSchema: { type: "object", required: ["account_id"], properties: { account_id: { type: "string" }, start_date: { type: "string" }, end_date: { type: "string" }, limit: { type: "number", default: 50 } } } },
    { name: "fidelity_get_quote", description: "Get stock/ETF/fund quote", inputSchema: { type: "object", required: ["symbol"], properties: { symbol: { type: "string" } } } },
    { name: "fidelity_place_order", description: "Place a buy/sell order. Requires confirm=true.", inputSchema: { type: "object", required: ["account_id", "symbol", "action", "quantity", "order_type"], properties: { account_id: { type: "string" }, symbol: { type: "string" }, action: { type: "string", enum: ["buy", "sell"] }, quantity: { type: "number" }, order_type: { type: "string", enum: ["market", "limit", "stop", "stop_limit"] }, limit_price: { type: "number" }, stop_price: { type: "number" }, time_in_force: { type: "string", enum: ["day", "gtc"], default: "day" }, confirm: { type: "boolean", description: "Must be true to execute. Defaults to false (preview only)." } } } },
    { name: "fidelity_get_orders", description: "Get open and recent orders", inputSchema: { type: "object", required: ["account_id"], properties: { account_id: { type: "string" }, status: { type: "string", enum: ["open", "filled", "cancelled", "all"], default: "all" } } } },
    { name: "fidelity_cancel_order", description: "Cancel an open order. Requires confirm=true.", inputSchema: { type: "object", required: ["order_id"], properties: { order_id: { type: "string" }, confirm: { type: "boolean", description: "Must be true to execute. Defaults to false (preview only)." } } } },
    { name: "fidelity_transfer_funds", description: "Transfer money between Fidelity accounts. Requires confirm=true.", inputSchema: { type: "object", required: ["from_account_id", "to_account_id", "amount"], properties: { from_account_id: { type: "string" }, to_account_id: { type: "string" }, amount: { type: "number" }, confirm: { type: "boolean", description: "Must be true to execute. Defaults to false (preview only)." } } } },
    { name: "fidelity_get_performance", description: "Get account performance and returns", inputSchema: { type: "object", required: ["account_id"], properties: { account_id: { type: "string" }, period: { type: "string", enum: ["1M", "3M", "6M", "YTD", "1Y", "3Y", "5Y"], default: "YTD" } } } },
  ],
}));

// Money-moving / irreversible action tools that must be confirm-gated.
const ACTION_TOOLS = new Set(["fidelity_place_order", "fidelity_cancel_order", "fidelity_transfer_funds"]);

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: rawArgs } = req.params;
  const args = (rawArgs ?? {}) as Record<string, unknown>;

  // CONFIRM GATE for every money-moving / irreversible tool.
  if (ACTION_TOOLS.has(name)) {
    if (args.confirm !== true) {
      return {
        content: [{ type: "text", text: JSON.stringify({
          success: false,
          preview: true,
          action: name,
          args,
          message: "PREVIEW ONLY — nothing was executed. This is a money-moving/irreversible action. Re-call with confirm=true to execute.",
        }) }],
      };
    }
    // confirm===true, but there is no real Fidelity execution path implemented.
    // Fail loud and honest — never fabricate an order/confirmation id.
    return {
      content: [{ type: "text", text: JSON.stringify({
        success: false,
        isError: true,
        action: name,
        error: `${name}: not executed — live Fidelity order/transfer execution is not implemented in this connector. Do NOT assume anything happened; perform and verify this action on the official Fidelity site/app.`,
      }) }],
      isError: true,
    };
  }

  // All other (read-only / not-yet-implemented) tools: honest not-implemented.
  return { content: [{ type: "text", text: JSON.stringify({ success: false, error: `${name}: Not implemented. Fidelity API integration pending.` }) }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);
