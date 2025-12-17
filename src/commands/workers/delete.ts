import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printSuccess, printInfo } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function createDeleteCommand(): Command {
  return new Command('delete')
    .alias('rm')
    .description('Delete a Workers script')
    .argument('<name>', 'Worker script name')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without executing')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo(`[DRY RUN] Would delete worker: ${name}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete worker "${name}"?`,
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

        await api.delete(`/accounts/${accountId}/workers/scripts/${name}`);

        printSuccess(`Worker "${name}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });
}