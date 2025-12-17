import { Command } from 'commander';
import { createZonesCommand } from './zones.js';
import { createRecordsCommand } from './records.js';

export function registerDNSCommands(program: Command): void {
  const dns = program
    .command('dns')
    .description('Manage DNS zones and records');

  dns.addCommand(createZonesCommand());
  dns.addCommand(createRecordsCommand());
}