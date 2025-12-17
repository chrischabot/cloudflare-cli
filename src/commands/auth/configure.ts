import { Command } from 'commander';
import { storeToken, verifyToken } from '../../lib/auth.js';
import { updateConfig } from '../../lib/config.js';
import { printSuccess, printError } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function createConfigureCommand(): Command {
  return new Command('configure')
    .description('Configure authentication and default settings')
    .option('-t, --token <token>', 'Cloudflare API token')
    .option('-a, --account-id <id>', 'Default Cloudflare account ID')
    .action(async (options) => {
      try {
        if (options.token) {
          const isValid = await verifyToken(options.token);
          if (!isValid) {
            printError('Invalid token provided');
            process.exit(1);
          }

          await storeToken(options.token);
          printSuccess('API token saved');
        }

        if (options.accountId) {
          updateConfig({ accountId: options.accountId });
          printSuccess(`Default account ID set to: ${options.accountId}`);
        }

        if (!options.token && !options.accountId) {
          printError('No configuration options provided');
          printError('Use --token to set API token or --account-id to set default account');
          process.exit(1);
        }

      } catch (error) {
        handleError(error);
      }
    });
}