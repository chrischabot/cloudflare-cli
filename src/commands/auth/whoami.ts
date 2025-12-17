import { Command } from 'commander';
import { getToken, getTokenInfo, getUserInfo } from '../../lib/auth.js';
import { loadConfig } from '../../lib/config.js';
import { printOutput, printError, OutputFormat } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function createWhoamiCommand(): Command {
  return new Command('whoami')
    .description('Display current authentication information')
    .action(async (options, command) => {
      try {
        const token = await getToken();
        if (!token) {
          printError('Not authenticated. Run "cf auth login" to authenticate.');
          process.exit(2);
        }

        const [tokenInfo, userInfo] = await Promise.all([
          getTokenInfo(token),
          getUserInfo(token),
        ]);

        const config = loadConfig();

        const output = {
          user: {
            id: userInfo.id,
            email: userInfo.email,
            name: userInfo.first_name && userInfo.last_name
              ? `${userInfo.first_name} ${userInfo.last_name}`
              : null,
          },
          token: {
            id: tokenInfo.id,
            status: tokenInfo.status,
            expires_on: tokenInfo.expires_on || 'Never',
          },
          config: {
            defaultAccountId: config.accountId || 'Not set',
            defaultOutput: config.defaultOutput || 'table',
          },
        };

        const format = command.parent?.opts().output as OutputFormat || 'json';
        printOutput(output, format);

      } catch (error) {
        handleError(error);
      }
    });
}