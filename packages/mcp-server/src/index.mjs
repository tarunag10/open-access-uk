/**
 * Open Access UK MCP Server
 *
 * Exposes the suite's verified rules as MCP tools for AI assistants.
 * Every response embeds source and last-reviewed metadata.
 *
 * Tools:
 *   - calculate_deadline(rule_id, start_date, jurisdiction?)
 *   - list_deadline_rules(topic?)
 *   - get_escalation_route(issue, nation)
 *   - get_possession_grounds(regime?)
 *   - get_glossary_term(term)
 *   - get_jurisdiction_info(tool_id)
 *
 * No tool accepts or stores personal data beyond render fields.
 * Every response includes { last_reviewed, sources[], not_legal_advice: true }.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';

import { callTool, listTools } from './tools.mjs';

const server = new Server(
  { name: '@open-access-uk/mcp-server', version: '0.1.0' },
  { capabilities: { tools: {} } }
);

// List tools handler
server.setRequestHandler(ListToolsRequestSchema, async () => listTools());

// Call tool handler
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  return callTool(name, args || {});
});

// Start
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('Open Access UK MCP server running on stdio');
