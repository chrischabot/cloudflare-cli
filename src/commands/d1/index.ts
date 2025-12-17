import { Command } from 'commander';
import { readFileSync } from 'fs';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface D1Database {
  uuid: string;
  name: string;
  version: string;
  created_at: string;
  num_tables?: number;
  file_size?: number;
}

interface D1QueryResult {
  results: any[];
  success: boolean;
  meta: {
    duration: number;
    rows_read: number;
    rows_written: number;
  };
}

export function registerD1Commands(program: Command): void {
  const d1 = program
    .command('d1')
    .description('Manage Cloudflare D1 databases');

  // List databases
  d1
    .command('list')
    .alias('ls')
    .description('List D1 databases')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const databases = await api.getAllPages<D1Database>(
          `/accounts/${accountId}/d1/database`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Database Name', width: 30 },
            { key: 'uuid', label: 'UUID', width: 40 },
            { key: 'version', label: 'Version', width: 15 },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(databases, format, columns);
        } else {
          printOutput(databases, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create database
  d1
    .command('create')
    .description('Create a new D1 database')
    .argument('<name>', 'Database name')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create D1 database:');
          printInfo(`  Name: ${name}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post(`/accounts/${accountId}/d1/database`, {
          name,
        });

        printSuccess(`D1 database "${name}" created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`UUID: ${result.uuid}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete database
  d1
    .command('delete')
    .alias('rm')
    .description('Delete a D1 database')
    .argument('<uuid>', 'Database UUID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (uuid, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete D1 database:');
          printInfo(`  UUID: ${uuid}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete database "${uuid}"? This cannot be undone.`,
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

        await api.delete(`/accounts/${accountId}/d1/database/${uuid}`);

        printSuccess(`D1 database "${uuid}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Query database
  d1
    .command('query')
    .description('Execute SQL query on a D1 database')
    .argument('<uuid>', 'Database UUID')
    .option('-q, --query <sql>', 'SQL query to execute')
    .option('-f, --file <path>', 'SQL file to execute')
    .action(async (uuid, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        let sql: string;
        
        if (options.file) {
          sql = readFileSync(options.file, 'utf-8');
        } else if (options.query) {
          sql = options.query;
        } else {
          throw new Error('Must provide either --query or --file');
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post<D1QueryResult[]>(
          `/accounts/${accountId}/d1/database/${uuid}/query`,
          { sql }
        );

        const format = globalOpts.output as OutputFormat;

        if (result && result.length > 0 && result[0].results) {
          const queryResult = result[0];
          
          if (format === 'table' && queryResult.results.length > 0) {
            // Extract columns from first result
            const columns: TableColumn[] = Object.keys(queryResult.results[0]).map(key => ({
              key,
              label: key,
              width: 20,
            }));
            printOutput(queryResult.results, format, columns);
          } else {
            printOutput(queryResult.results, format);
          }

          if (!globalOpts.quiet && queryResult.meta) {
            printInfo(`Query executed in ${queryResult.meta.duration}ms`);
            printInfo(`Rows read: ${queryResult.meta.rows_read}, Rows written: ${queryResult.meta.rows_written}`);
          }
        } else {
          printSuccess('Query executed successfully (no results)');
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Import SQL file
  d1
    .command('import')
    .description('Import SQL file to D1 database')
    .argument('<uuid>', 'Database UUID')
    .requiredOption('-f, --file <path>', 'SQL file to import')
    .action(async (uuid, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const sql = readFileSync(options.file, 'utf-8');

        await api.post(
          `/accounts/${accountId}/d1/database/${uuid}/import`,
          { sql }
        );

        printSuccess(`SQL file imported successfully`);

      } catch (error) {
        handleError(error);
      }
    });
}