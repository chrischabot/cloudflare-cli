import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printSuccess, printInfo } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

export function registerCacheCommands(program: Command): void {
  const cache = program
    .command('cache')
    .description('Manage Cloudflare cache');

  // Purge everything
  cache
    .command('purge-all')
    .description('Purge all cached content for a zone')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview purge without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would purge all cache for zone:');
          printInfo(`  Zone ID: ${options.zoneId}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to purge ALL cached content for zone "${options.zoneId}"?`,
            initial: false,
          });

          if (!confirm) {
            printInfo('Purge cancelled');
            return;
          }
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.post(`/zones/${options.zoneId}/purge_cache`, {
          purge_everything: true,
        });

        printSuccess(`All cache purged successfully for zone "${options.zoneId}"`);

      } catch (error) {
        handleError(error);
      }
    });

  // Purge by URLs
  cache
    .command('purge-urls')
    .description('Purge cache by URLs')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-u, --urls <urls...>', 'URLs to purge (space-separated)')
    .option('--dry-run', 'Preview purge without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would purge cache for URLs:');
          options.urls.forEach((url: string) => printInfo(`  - ${url}`));
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.post(`/zones/${options.zoneId}/purge_cache`, {
          files: options.urls,
        });

        printSuccess(`Cache purged successfully for ${options.urls.length} URL(s)`);

      } catch (error) {
        handleError(error);
      }
    });

  // Purge by tags
  cache
    .command('purge-tags')
    .description('Purge cache by cache tags')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-t, --tags <tags...>', 'Cache tags to purge (space-separated)')
    .option('--dry-run', 'Preview purge without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would purge cache for tags:');
          options.tags.forEach((tag: string) => printInfo(`  - ${tag}`));
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.post(`/zones/${options.zoneId}/purge_cache`, {
          tags: options.tags,
        });

        printSuccess(`Cache purged successfully for ${options.tags.length} tag(s)`);

      } catch (error) {
        handleError(error);
      }
    });

  // Purge by prefix
  cache
    .command('purge-prefix')
    .description('Purge cache by URL prefix')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-p, --prefixes <prefixes...>', 'URL prefixes to purge (space-separated)')
    .option('--dry-run', 'Preview purge without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would purge cache for prefixes:');
          options.prefixes.forEach((prefix: string) => printInfo(`  - ${prefix}`));
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.post(`/zones/${options.zoneId}/purge_cache`, {
          prefixes: options.prefixes,
        });

        printSuccess(`Cache purged successfully for ${options.prefixes.length} prefix(es)`);

      } catch (error) {
        handleError(error);
      }
    });

  // Purge by host
  cache
    .command('purge-hosts')
    .description('Purge cache by hosts')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-h, --hosts <hosts...>', 'Hosts to purge (space-separated)')
    .option('--dry-run', 'Preview purge without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would purge cache for hosts:');
          options.hosts.forEach((host: string) => printInfo(`  - ${host}`));
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        await api.post(`/zones/${options.zoneId}/purge_cache`, {
          hosts: options.hosts,
        });

        printSuccess(`Cache purged successfully for ${options.hosts.length} host(s)`);

      } catch (error) {
        handleError(error);
      }
    });
}