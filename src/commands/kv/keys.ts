import { Command } from 'commander';
import { readFileSync } from 'fs';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface KVKey {
  name: string;
  expiration?: number;
  metadata?: any;
}

export function createKeysCommand(): Command {
  const keys = new Command('keys')
    .description('Manage KV keys');

  // List keys
  keys
    .command('list')
    .alias('ls')
    .description('List keys in a KV namespace')
    .requiredOption('-n, --namespace-id <id>', 'Namespace ID')
    .option('--prefix <prefix>', 'Filter keys by prefix')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        
        let endpoint = `/accounts/${accountId}/storage/kv/namespaces/${options.namespaceId}/keys`;
        
        if (options.prefix) {
          endpoint += `?prefix=${encodeURIComponent(options.prefix)}`;
        }

        const keysList = await api.getAllPages<KVKey>(endpoint);

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Key Name', width: 50 },
            { key: 'expiration', label: 'Expiration', width: 20 },
          ];
          printOutput(keysList, format, columns);
        } else {
          printOutput(keysList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Get key value
  keys
    .command('get')
    .description('Get value for a key')
    .argument('<key>', 'Key name')
    .requiredOption('-n, --namespace-id <id>', 'Namespace ID')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        
        // KV values endpoint returns raw text, not JSON with success/result
        const value = await api.requestText(
          `/accounts/${accountId}/storage/kv/namespaces/${options.namespaceId}/values/${encodeURIComponent(key)}`
        );

        const format = globalOpts.output as OutputFormat;
        
        if (format === 'json') {
          // Try to parse as JSON if possible
          try {
            const parsed = JSON.parse(value);
            printOutput({ key, value: parsed }, format);
          } catch {
            printOutput({ key, value }, format);
          }
        } else if (format === 'yaml') {
          try {
            const parsed = JSON.parse(value);
            printOutput({ key, value: parsed }, format);
          } catch {
            printOutput({ key, value }, format);
          }
        } else {
          // For table format, just print the raw value
          console.log(value);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Put key-value pair
  keys
    .command('put')
    .description('Put a key-value pair')
    .argument('<key>', 'Key name')
    .requiredOption('-n, --namespace-id <id>', 'Namespace ID')
    .option('-v, --value <value>', 'Value (use --file for larger values)')
    .option('-f, --file <path>', 'Read value from file')
    .option('--expiration <timestamp>', 'Expiration timestamp (Unix time)')
    .option('--expiration-ttl <seconds>', 'Expiration TTL in seconds')
    .option('--metadata <json>', 'JSON metadata')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        let value: string;
        
        if (options.file) {
          value = readFileSync(options.file, 'utf-8');
        } else if (options.value) {
          value = options.value;
        } else {
          throw new Error('Must provide either --value or --file');
        }

        const accountId = api.getAccountId();
        
        // Build query parameters for expiration and metadata
        const params = new URLSearchParams();
        if (options.expiration) {
          params.append('expiration', options.expiration);
        }
        if (options.expirationTtl) {
          params.append('expiration_ttl', options.expirationTtl);
        }
        if (options.metadata) {
          params.append('metadata', options.metadata);
        }

        let endpoint = `/accounts/${accountId}/storage/kv/namespaces/${options.namespaceId}/values/${encodeURIComponent(key)}`;
        if (params.toString()) {
          endpoint += `?${params.toString()}`;
        }

        // KV write uses raw body, not FormData
        await api.requestRaw(endpoint, value, { method: 'PUT' });

        printSuccess(`Key "${key}" saved successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete key
  keys
    .command('delete')
    .alias('rm')
    .description('Delete a key')
    .argument('<key>', 'Key name')
    .requiredOption('-n, --namespace-id <id>', 'Namespace ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete key "${key}"?`,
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

        const accountId = api.getAccountId();

        await api.delete(
          `/accounts/${accountId}/storage/kv/namespaces/${options.namespaceId}/values/${encodeURIComponent(key)}`
        );

        printSuccess(`Key "${key}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return keys;
}