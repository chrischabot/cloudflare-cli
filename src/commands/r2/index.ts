import { Command } from 'commander';
import { createBucketsCommand } from './buckets.js';
import { createObjectsCommand } from './objects.js';

export function registerR2Commands(program: Command): void {
  const r2 = program
    .command('r2')
    .description('Manage Cloudflare R2 object storage');

  r2.addCommand(createBucketsCommand());
  r2.addCommand(createObjectsCommand());
}