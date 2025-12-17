#!/usr/bin/env node

import { Command } from 'commander';
import { handleError } from './lib/errors.js';
import { registerAuthCommands } from './commands/auth/index.js';
import { registerWorkersCommands } from './commands/workers/index.js';
import { registerDNSCommands } from './commands/dns/index.js';
import { registerKVCommands } from './commands/kv/index.js';
import { registerR2Commands } from './commands/r2/index.js';
import { registerD1Commands } from './commands/d1/index.js';
import { registerQueuesCommands } from './commands/queues/index.js';
import { registerPagesCommands } from './commands/pages/index.js';
import { registerFirewallCommands } from './commands/firewall/index.js';
import { registerCacheCommands } from './commands/cache/index.js';
import { registerAccessCommands } from './commands/access/index.js';
import { registerTunnelsCommands } from './commands/tunnels/index.js';

const program = new Command();

program
  .name('cf')
  .description('Cloudflare CLI - Manage Cloudflare resources from the command line')
  .version('0.1.0');

// Global options
program
  .option('-o, --output <format>', 'Output format (json, yaml, table)', 'table')
  .option('-a, --account-id <id>', 'Cloudflare account ID')
  .option('-q, --quiet', 'Suppress non-essential output')
  .option('-d, --debug', 'Enable debug logging');

// Register command groups
registerAuthCommands(program);
registerWorkersCommands(program);
registerDNSCommands(program);
registerKVCommands(program);
registerR2Commands(program);
registerD1Commands(program);
registerQueuesCommands(program);
registerPagesCommands(program);
registerFirewallCommands(program);
registerCacheCommands(program);
registerAccessCommands(program);
registerTunnelsCommands(program);

// Parse and handle errors
try {
  await program.parseAsync(process.argv);
} catch (error) {
  handleError(error);
}