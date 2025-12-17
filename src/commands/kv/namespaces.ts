import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface KVNamespace {
  id: string;
  title: string;
  supports_url_encoding: boolean;
}

export function createNamespacesCommand(): Command {
  const namespaces = new Command('namespaces')
    .alias('ns')
    .description('Manage KV namespaces');

  // List namespaces
  namespaces
    .command('list')
    .alias('ls')
    .description('List all KV namespaces')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const namespacesList = await api.getAllPages<KVNamespace>(
          `/accounts/${accountId}/storage/kv/namespaces`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'title', label: 'Title', width: 30 },
            { key: 'id', label: 'Namespace ID', width: 35 },
          ];
          printOutput(namespacesList, format, columns);
        } else {
          printOutput(namespacesList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create namespace
  namespaces
    .command('create')
    .description('Create a new KV namespace')
    .argument('<title>', 'Namespace title')
    .action(async (title, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        printInfo(`Creating KV namespace: ${title}`);

        const result = await api.post<KVNamespace>(
          `/accounts/${accountId}/storage/kv/namespaces`,
          { title }
        );

        printSuccess(`KV namespace created: ${result.title}`);
        
        if (!globalOpts.quiet) {
          printInfo(`Namespace ID: ${result.id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete namespace
  namespaces
    .command('delete')
    .alias('rm')
    .description('Delete a KV namespace')
    .argument('<namespace-id>', 'Namespace ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (namespaceId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete namespace ${namespaceId}? All keys will be lost.`,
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

        await api.delete(`/accounts/${accountId}/storage/kv/namespaces/${namespaceId}`);

        printSuccess(`KV namespace ${namespaceId} deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return namespaces;
}