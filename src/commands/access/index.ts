import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface AccessApp {
  id: string;
  name: string;
  domain: string;
  type: string;
  session_duration: string;
  auto_redirect_to_identity?: boolean;
  created_at: string;
  updated_at: string;
}

interface AccessPolicy {
  id: string;
  name: string;
  decision: string;
  precedence: number;
  created_at: string;
  updated_at: string;
}

interface AccessGroup {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
  include: any[];
  exclude?: any[];
  require?: any[];
}

export function registerAccessCommands(program: Command): void {
  const access = program
    .command('access')
    .description('Manage Cloudflare Access / Zero Trust');

  // List applications
  access
    .command('apps')
    .description('List Access applications')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const apps = await api.getAllPages<AccessApp>(
          `/accounts/${accountId}/access/apps`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Name', width: 30 },
            { key: 'domain', label: 'Domain', width: 40 },
            { key: 'type', label: 'Type', width: 20 },
            { key: 'session_duration', label: 'Session', width: 15 },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(apps, format, columns);
        } else {
          printOutput(apps, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create application
  access
    .command('create-app')
    .description('Create an Access application')
    .requiredOption('-n, --name <name>', 'Application name')
    .requiredOption('-d, --domain <domain>', 'Application domain')
    .option('--session-duration <duration>', 'Session duration (e.g., 24h)', '24h')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create Access application:');
          printInfo(`  Name: ${options.name}`);
          printInfo(`  Domain: ${options.domain}`);
          printInfo(`  Session Duration: ${options.sessionDuration}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post(`/accounts/${accountId}/access/apps`, {
          name: options.name,
          domain: options.domain,
          session_duration: options.sessionDuration,
        });

        printSuccess(`Access application "${options.name}" created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`App ID: ${result.id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete application
  access
    .command('delete-app')
    .description('Delete an Access application')
    .argument('<app-id>', 'Application ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (appId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete Access application:');
          printInfo(`  App ID: ${appId}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete Access application "${appId}"?`,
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

        await api.delete(`/accounts/${accountId}/access/apps/${appId}`);

        printSuccess(`Access application "${appId}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // List policies
  access
    .command('policies')
    .description('List Access policies for an application')
    .argument('<app-id>', 'Application ID')
    .action(async (appId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const policies = await api.getAllPages<AccessPolicy>(
          `/accounts/${accountId}/access/apps/${appId}/policies`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Name', width: 30 },
            { key: 'decision', label: 'Decision', width: 15 },
            { key: 'precedence', label: 'Precedence', width: 12, align: 'right' },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(policies, format, columns);
        } else {
          printOutput(policies, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create policy
  access
    .command('create-policy')
    .description('Create an Access policy')
    .argument('<app-id>', 'Application ID')
    .requiredOption('-n, --name <name>', 'Policy name')
    .requiredOption('-d, --decision <decision>', 'Decision (allow, deny, non_identity, bypass)')
    .option('--precedence <number>', 'Policy precedence', '1')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (appId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create Access policy:');
          printInfo(`  App ID: ${appId}`);
          printInfo(`  Name: ${options.name}`);
          printInfo(`  Decision: ${options.decision}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post(
          `/accounts/${accountId}/access/apps/${appId}/policies`,
          {
            name: options.name,
            decision: options.decision,
            precedence: parseInt(options.precedence),
            include: [{ everyone: {} }], // Default include everyone
          }
        );

        printSuccess(`Access policy "${options.name}" created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`Policy ID: ${result.id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // List groups
  access
    .command('groups')
    .description('List Access groups')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const groups = await api.getAllPages<AccessGroup>(
          `/accounts/${accountId}/access/groups`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Name', width: 40 },
            { key: 'id', label: 'ID', width: 35 },
            { key: 'created_at', label: 'Created', width: 30 },
          ];
          printOutput(groups, format, columns);
        } else {
          printOutput(groups, format);
        }

      } catch (error) {
        handleError(error);
      }
    });
}