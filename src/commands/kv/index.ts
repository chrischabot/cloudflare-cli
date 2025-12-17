import { Command } from 'commander';
import { createNamespacesCommand } from './namespaces.js';
import { createKeysCommand } from './keys.js';

export function registerKVCommands(program: Command): void {
  const kv = program
    .command('kv')
    .description('Manage Workers KV storage');

  kv.addCommand(createNamespacesCommand());
  kv.addCommand(createKeysCommand());
}