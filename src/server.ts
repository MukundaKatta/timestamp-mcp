#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const VERSION = '0.1.1';
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

export interface Converted {
  iso: string;
  unix_ms: number;
  unix_s: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: string;
}

export function convert(input: string | number): Converted {
  let d: Date;
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) {
      throw new Error(`unparseable input: ${JSON.stringify(input)}`);
    }
    // Heuristic: |n| < 10^11 = unix seconds (anything before year 5138), else ms.
    d = new Date(Math.abs(input) < 1e11 ? input * 1000 : input);
  } else if (typeof input === 'string') {
    // Strings: try numeric first (digits only), else Date.parse.
    const trimmed = input.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      d = new Date(Math.abs(n) < 1e11 ? n * 1000 : n);
    } else {
      d = new Date(trimmed);
    }
  } else {
    throw new Error(`unparseable input: ${JSON.stringify(input)}`);
  }
  if (Number.isNaN(d.getTime())) {
    throw new Error(`unparseable input: ${JSON.stringify(input)}`);
  }
  const ms = d.getTime();
  return {
    iso: d.toISOString(),
    unix_ms: ms,
    unix_s: Math.floor(ms / 1000),
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    weekday: WEEKDAYS[d.getUTCDay()],
  };
}

const server = new Server({ name: 'timestamp', version: VERSION }, { capabilities: { tools: {} } });

const TOOLS = [
  {
    name: 'convert',
    description:
      'Parse a timestamp or date string and return all common forms: ISO 8601, unix ms, unix seconds, plus broken-out year/month/day/hour/minute/second and weekday name. UTC.',
    inputSchema: {
      type: 'object',
      properties: {
        input: {
          oneOf: [{ type: 'string' }, { type: 'number' }],
          description:
            "Date string (ISO 8601 / RFC 3339), or unix timestamp as a number (seconds < 10^11, milliseconds otherwise). String digits also accepted.",
        },
      },
      required: ['input'],
    },
  },
] as const;

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    if (name !== 'convert') return errorResult('unknown tool: ' + name);
    const a = (args ?? {}) as { input?: string | number };
    return jsonResult(convert(a.input as string | number));
  } catch (err) {
    return errorResult('convert failed: ' + (err as Error).message);
  }
});

function jsonResult(value: unknown) {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}
function errorResult(message: string) {
  return { isError: true, content: [{ type: 'text', text: message }] };
}

// Only start the stdio server when run as a script — not when imported by tests.
if (import.meta.url === `file://${process.argv[1]}`) {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write(`timestamp MCP server v${VERSION} ready on stdio\n`);
}
