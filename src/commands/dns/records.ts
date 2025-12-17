import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface DNSRecord {
  id: string;
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  created_on: string;
  modified_on: string;
}

export function createRecordsCommand(): Command {
  const records = new Command('records')
    .description('Manage DNS records');

  // List records
  records
    .command('list')
    .alias('ls')
    .description('List DNS records for a zone')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-t, --type <type>', 'Filter by record type (A, AAAA, CNAME, etc.)')
    .option('-n, --name <name>', 'Filter by record name')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        let endpoint = `/zones/${options.zoneId}/dns_records`;
        const params = new URLSearchParams();
        
        if (options.type) {
          params.append('type', options.type);
        }
        if (options.name) {
          params.append('name', options.name);
        }

        if (params.toString()) {
          endpoint += `?${params.toString()}`;
        }

        const recordsList = await api.getAllPages<DNSRecord>(endpoint);

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'type', label: 'Type', width: 8 },
            { key: 'name', label: 'Name', width: 30 },
            { key: 'content', label: 'Content', width: 35 },
            { key: 'proxied', label: 'Proxied', width: 10 },
            { key: 'ttl', label: 'TTL', width: 8 },
          ];
          printOutput(recordsList, format, columns);
        } else {
          printOutput(recordsList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create record
  records
    .command('create')
    .description('Create a DNS record')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-t, --type <type>', 'Record type (A, AAAA, CNAME, TXT, etc.)')
    .requiredOption('-n, --name <name>', 'Record name')
    .requiredOption('-c, --content <content>', 'Record content')
    .option('--ttl <seconds>', 'TTL in seconds (1 for automatic)', '1')
    .option('--proxied', 'Enable Cloudflare proxy', false)
    .option('--priority <priority>', 'Record priority (for MX, SRV)')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        printInfo(`Creating ${options.type} record: ${options.name}`);

        const recordData: any = {
          type: options.type,
          name: options.name,
          content: options.content,
          ttl: parseInt(options.ttl),
          proxied: options.proxied,
        };

        if (options.priority) {
          recordData.priority = parseInt(options.priority);
        }

        const result = await api.post<DNSRecord>(
          `/zones/${options.zoneId}/dns_records`,
          recordData
        );

        printSuccess(`DNS record created: ${result.name}`);
        
        if (!globalOpts.quiet) {
          printInfo(`Record ID: ${result.id}`);
          printInfo(`Type: ${result.type}`);
          printInfo(`Content: ${result.content}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Update record
  records
    .command('update')
    .description('Update a DNS record')
    .argument('<record-id>', 'DNS record ID')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-t, --type <type>', 'Record type')
    .option('-n, --name <name>', 'Record name')
    .option('-c, --content <content>', 'Record content')
    .option('--ttl <seconds>', 'TTL in seconds')
    .option('--proxied <boolean>', 'Enable/disable Cloudflare proxy')
    .action(async (recordId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        // Get current record
        const current = await api.get<DNSRecord>(
          `/zones/${options.zoneId}/dns_records/${recordId}`
        );

        const recordData: any = {
          type: options.type || current.type,
          name: options.name || current.name,
          content: options.content || current.content,
          ttl: options.ttl ? parseInt(options.ttl) : current.ttl,
          proxied: options.proxied !== undefined ? options.proxied === 'true' : current.proxied,
        };

        const result = await api.put<DNSRecord>(
          `/zones/${options.zoneId}/dns_records/${recordId}`,
          recordData
        );

        printSuccess(`DNS record updated: ${result.name}`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete record
  records
    .command('delete')
    .alias('rm')
    .description('Delete a DNS record')
    .argument('<record-id>', 'DNS record ID')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (recordId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete record ${recordId}?`,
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

        await api.delete(`/zones/${options.zoneId}/dns_records/${recordId}`);

        printSuccess(`DNS record ${recordId} deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return records;
}