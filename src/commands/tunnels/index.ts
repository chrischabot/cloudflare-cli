import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface Tunnel {
  id: string;
  name: string;
  status: string;
  created_at: string;
  connections: any[];
  conns_active_at?: string;
  conns_inactive_at?: string;
}

interface TunnelRoute {
  id: string;
  tunnel_id: string;
  network: string;
  comment?: string;
  created_at: string;
}

export function registerTunnelsCommands(program: Command): void {
  const tunnels = program
    .command('tunnels')
    .description('Manage Cloudflare Tunnels');

  // List tunnels
  tunnels
    .command('list')
    .alias('ls')
    .description('List Cloudflare Tunnels')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const tunnelsList = await api.getAllPages<Tunnel>(
          `/accounts/${accountId}/cfd_tunnel`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Tunnel Name', width: 30 },
            { key: 'id', label: 'Tunnel ID', width: 40 },
            { key: 'status', label: 'Status', width: 15 },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(tunnelsList, format, columns);
        } else {
          printOutput(tunnelsList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create tunnel
  tunnels
    .command('create')
    .description('Create a new Cloudflare Tunnel')
    .argument('<name>', 'Tunnel name')
    .option('--secret <secret>', 'Tunnel secret (base64 encoded, auto-generated if not provided)')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create Cloudflare Tunnel:');
          printInfo(`  Name: ${name}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const body: any = { name, tunnel_secret: options.secret };

        const result = await api.post(`/accounts/${accountId}/cfd_tunnel`, body);

        printSuccess(`Cloudflare Tunnel "${name}" created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`Tunnel ID: ${result.id}`);
          if (result.token) {
            printInfo(`Token: ${result.token}`);
          }
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete tunnel
  tunnels
    .command('delete')
    .alias('rm')
    .description('Delete a Cloudflare Tunnel')
    .argument('<tunnel-id>', 'Tunnel ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (tunnelId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete Cloudflare Tunnel:');
          printInfo(`  Tunnel ID: ${tunnelId}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete tunnel "${tunnelId}"?`,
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

        await api.delete(`/accounts/${accountId}/cfd_tunnel/${tunnelId}`);

        printSuccess(`Cloudflare Tunnel "${tunnelId}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // List routes
  tunnels
    .command('routes')
    .description('List routes for Cloudflare Tunnels')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const routes = await api.getAllPages<TunnelRoute>(
          `/accounts/${accountId}/teamnet/routes`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'network', label: 'Network', width: 25 },
            { key: 'tunnel_id', label: 'Tunnel ID', width: 40 },
            { key: 'comment', label: 'Comment', width: 30 },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(routes, format, columns);
        } else {
          printOutput(routes, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create route
  tunnels
    .command('create-route')
    .description('Create a route for a Cloudflare Tunnel')
    .requiredOption('-t, --tunnel-id <id>', 'Tunnel ID')
    .requiredOption('-n, --network <cidr>', 'Network CIDR (e.g., 10.0.0.0/24)')
    .option('-c, --comment <comment>', 'Route comment')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create tunnel route:');
          printInfo(`  Tunnel ID: ${options.tunnelId}`);
          printInfo(`  Network: ${options.network}`);
          if (options.comment) printInfo(`  Comment: ${options.comment}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const body: any = {
          tunnel_id: options.tunnelId,
          network: options.network,
        };
        if (options.comment) {
          body.comment = options.comment;
        }

        const result = await api.post(`/accounts/${accountId}/teamnet/routes`, body);

        printSuccess(`Tunnel route created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`Route ID: ${result.id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete route
  tunnels
    .command('delete-route')
    .description('Delete a tunnel route')
    .argument('<route-id>', 'Route ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (routeId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete tunnel route:');
          printInfo(`  Route ID: ${routeId}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete route "${routeId}"?`,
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

        await api.delete(`/accounts/${accountId}/teamnet/routes/${routeId}`);

        printSuccess(`Tunnel route "${routeId}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });
}