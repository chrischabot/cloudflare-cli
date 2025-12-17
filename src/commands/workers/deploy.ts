import { Command } from 'commander';
import { readFileSync } from 'fs';
import { CloudflareAPI } from '../../lib/api.js';
import { printSuccess, printInfo, printError } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function createDeployCommand(): Command {
  return new Command('deploy')
    .description('Deploy a Workers script')
    .requiredOption('-n, --name <name>', 'Worker script name')
    .requiredOption('-s, --script <path>', 'Path to Worker script file')
    .option('--dry-run', 'Preview deployment without uploading')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would deploy worker:');
          printInfo(`  Name: ${options.name}`);
          printInfo(`  Script: ${options.script}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        printInfo(`Deploying worker: ${options.name}`);

        // Read script file
        const scriptContent = readFileSync(options.script, 'utf-8');

        // Upload script
        const formData = new FormData();
        formData.append('script', new Blob([scriptContent], { type: 'application/javascript' }));

        const result = await api.put(
          `/accounts/${accountId}/workers/scripts/${options.name}`,
          formData
        );

        printSuccess(`Worker "${options.name}" deployed successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`Script ID: ${result.id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });
}