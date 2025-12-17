import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface Zone {
  id: string;
  name: string;
  status: string;
  name_servers: string[];
  created_on: string;
}

export function createZonesCommand(): Command {
  const zones = new Command('zones')
    .description('Manage DNS zones');

  // List zones
  zones
    .command('list')
    .alias('ls')
    .description('List all DNS zones')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const zonesList = await api.getAllPages<Zone>('/zones');

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Domain', width: 30 },
            { key: 'id', label: 'Zone ID', width: 35 },
            { key: 'status', label: 'Status', width: 15 },
          ];
          printOutput(zonesList, format, columns);
        } else {
          printOutput(zonesList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create zone
  zones
    .command('create')
    .description('Create a new DNS zone')
    .argument('<domain>', 'Domain name')
    .option('--jump-start', 'Attempt to automatically scan for DNS records')
    .action(async (domain, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        printInfo(`Creating zone for: ${domain}`);

        const result = await api.post<Zone>('/zones', {
          name: domain,
          account: { id: accountId },
          jump_start: options.jumpStart || false,
        });

        printSuccess(`Zone created: ${result.name}`);
        
        if (!globalOpts.quiet) {
          printInfo(`Zone ID: ${result.id}`);
          printInfo(`Status: ${result.status}`);
          printInfo('Name servers:');
          result.name_servers.forEach(ns => printInfo(`  - ${ns}`));
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete zone
  zones
    .command('delete')
    .alias('rm')
    .description('Delete a DNS zone')
    .argument('<zone-id>', 'Zone ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (zoneId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete zone ${zoneId}?`,
            initial: false,
          });

          if (!confirm) {
            printInfo('Deletion cancelled');
            return;
          }
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.delete(`/zones/${zoneId}`);

        printSuccess(`Zone ${zoneId} deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return zones;
}