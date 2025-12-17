import { Command } from 'commander';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface WorkerScript {
  id: string;
  created_on: string;
  modified_on: string;
  etag: string;
}

export function createListCommand(): Command {
  return new Command('list')
    .alias('ls')
    .description('List all Workers scripts')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const workers = await api.getAllPages<WorkerScript>(
          `/accounts/${accountId}/workers/scripts`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'id', label: 'Name', width: 30 },
            { key: 'created_on', label: 'Created', width: 25 },
            { key: 'modified_on', label: 'Modified', width: 25 },
          ];
          printOutput(workers, format, columns);
        } else {
          printOutput(workers, format);
        }

      } catch (error) {
        handleError(error);
      }
    });
}