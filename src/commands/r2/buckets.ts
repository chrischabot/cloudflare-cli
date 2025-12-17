import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface R2Bucket {
  name: string;
  creation_date: string;
  location?: string;
}

export function createBucketsCommand(): Command {
  const buckets = new Command('buckets')
    .description('Manage R2 buckets');

  // List buckets
  buckets
    .command('list')
    .alias('ls')
    .description('List R2 buckets')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const bucketsList = await api.getAllPages<R2Bucket>(
          `/accounts/${accountId}/r2/buckets`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Bucket Name', width: 40 },
            { key: 'creation_date', label: 'Created', width: 30 },
            { key: 'location', label: 'Location', width: 20 },
          ];
          printOutput(bucketsList, format, columns);
        } else {
          printOutput(bucketsList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create bucket
  buckets
    .command('create')
    .description('Create a new R2 bucket')
    .argument('<name>', 'Bucket name')
    .option('--location <hint>', 'Location hint (e.g., WNAM, ENAM, WEUR, EEUR, APAC)')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create R2 bucket:');
          printInfo(`  Name: ${name}`);
          if (options.location) {
            printInfo(`  Location: ${options.location}`);
          }
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const body: any = { name };
        if (options.location) {
          body.locationHint = options.location;
        }

        await api.post(`/accounts/${accountId}/r2/buckets`, body);

        printSuccess(`R2 bucket "${name}" created successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete bucket
  buckets
    .command('delete')
    .alias('rm')
    .description('Delete an R2 bucket')
    .argument('<name>', 'Bucket name')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete R2 bucket:');
          printInfo(`  Name: ${name}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete bucket "${name}"? This cannot be undone.`,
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

        await api.delete(`/accounts/${accountId}/r2/buckets/${name}`);

        printSuccess(`R2 bucket "${name}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return buckets;
}