import { Command } from 'commander';
import prompts from 'prompts';
import { storeToken, verifyToken, getTokenInfo } from '../../lib/auth.js';
import { updateConfig } from '../../lib/config.js';
import { printSuccess, printError, printInfo } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function createLoginCommand(): Command {
  return new Command('login')
    .description('Authenticate with Cloudflare')
    .action(async () => {
      try {
        printInfo('Cloudflare CLI Authentication');
        printInfo('');
        printInfo('To authenticate, you need a Cloudflare API token.');
        printInfo('Create one at: https://dash.cloudflare.com/profile/api-tokens');
        printInfo('');

        const { token } = await prompts({
          type: 'password',
          name: 'token',
          message: 'Enter your Cloudflare API token:',
          validate: (value: string) => {
            if (!value || value.trim().length === 0) {
              return 'Token cannot be empty';
            }
            return true;
          },
        });

        if (!token) {
          printError('Authentication cancelled');
          process.exit(1);
        }

        printInfo('Verifying token...');

        const isValid = await verifyToken(token);
        if (!isValid) {
          printError('Invalid token. Please check and try again.');
          process.exit(1);
        }

        // Get token info
        const tokenInfo = await getTokenInfo(token);

        // Store token securely
        await storeToken(token);

        printSuccess('Authentication successful!');
        printInfo('');
        printInfo(`Token ID: ${tokenInfo.id}`);
        printInfo(`Status: ${tokenInfo.status}`);
        
        // Ask for default account ID
        const { accountId } = await prompts({
          type: 'text',
          name: 'accountId',
          message: 'Enter your default Cloudflare account ID (optional):',
        });

        if (accountId && accountId.trim()) {
          updateConfig({ accountId: accountId.trim() });
          printSuccess(`Default account ID set to: ${accountId.trim()}`);
        }

        printInfo('');
        printInfo('Run "cf auth whoami" to verify your authentication.');

      } catch (error) {
        handleError(error);
      }
    });
}