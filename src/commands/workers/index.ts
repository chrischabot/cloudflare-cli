import { Command } from 'commander';
import { createListCommand } from './list.js';
import { createDeployCommand } from './deploy.js';
import { createDeleteCommand } from './delete.js';

export function registerWorkersCommands(program: Command): void {
  const workers = program
    .command('workers')
    .description('Manage Cloudflare Workers');

  workers.addCommand(createListCommand());
  workers.addCommand(createDeployCommand());
  workers.addCommand(createDeleteCommand());
}