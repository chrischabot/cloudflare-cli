import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface FirewallRule {
  id: string;
  paused: boolean;
  description?: string;
  action: string;
  priority?: number;
  filter: {
    id: string;
    expression: string;
  };
  created_on: string;
  modified_on: string;
}

interface WAFManagedRuleset {
  id: string;
  name: string;
  description: string;
  kind: string;
  version: string;
  last_updated: string;
}

export function registerFirewallCommands(program: Command): void {
  const firewall = program
    .command('firewall')
    .description('Manage Cloudflare Firewall rules');

  // List firewall rules
  firewall
    .command('list')
    .alias('ls')
    .description('List firewall rules')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const rules = await api.getAllPages<FirewallRule>(
          `/zones/${options.zoneId}/firewall/rules`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'id', label: 'ID', width: 35 },
            { key: 'action', label: 'Action', width: 15 },
            { key: 'description', label: 'Description', width: 40 },
            { key: 'paused', label: 'Paused', width: 10 },
            { key: 'priority', label: 'Priority', width: 10, align: 'right' },
          ];
          printOutput(rules, format, columns);
        } else {
          printOutput(rules, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create firewall rule
  firewall
    .command('create')
    .description('Create a firewall rule')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .requiredOption('-e, --expression <expr>', 'Filter expression')
    .requiredOption('-a, --action <action>', 'Action (block, challenge, js_challenge, managed_challenge, allow, log, bypass)')
    .option('-d, --description <desc>', 'Rule description')
    .option('--priority <number>', 'Rule priority')
    .option('--paused', 'Create rule in paused state')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create firewall rule:');
          printInfo(`  Zone: ${options.zoneId}`);
          printInfo(`  Expression: ${options.expression}`);
          printInfo(`  Action: ${options.action}`);
          if (options.description) printInfo(`  Description: ${options.description}`);
          if (options.priority) printInfo(`  Priority: ${options.priority}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        // First create the filter
        const filter = await api.post(`/zones/${options.zoneId}/filters`, [{
          expression: options.expression,
        }]);

        // Then create the rule
        const rule = await api.post(`/zones/${options.zoneId}/firewall/rules`, [{
          action: options.action,
          filter: { id: filter[0].id },
          description: options.description,
          priority: options.priority ? parseInt(options.priority) : undefined,
          paused: options.paused || false,
        }]);

        printSuccess(`Firewall rule created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`Rule ID: ${rule[0].id}`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Update firewall rule
  firewall
    .command('update')
    .description('Update a firewall rule')
    .argument('<rule-id>', 'Rule ID')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-a, --action <action>', 'Action')
    .option('-d, --description <desc>', 'Rule description')
    .option('--paused <boolean>', 'Pause state (true/false)')
    .action(async (ruleId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const updates: any = {};
        if (options.action) updates.action = options.action;
        if (options.description) updates.description = options.description;
        if (options.paused !== undefined) updates.paused = options.paused === 'true';

        await api.patch(`/zones/${options.zoneId}/firewall/rules/${ruleId}`, updates);

        printSuccess(`Firewall rule "${ruleId}" updated successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete firewall rule
  firewall
    .command('delete')
    .alias('rm')
    .description('Delete a firewall rule')
    .argument('<rule-id>', 'Rule ID')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (ruleId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete firewall rule:');
          printInfo(`  Rule ID: ${ruleId}`);
          printInfo(`  Zone: ${options.zoneId}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete firewall rule "${ruleId}"?`,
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

        await api.delete(`/zones/${options.zoneId}/firewall/rules/${ruleId}`);

        printSuccess(`Firewall rule "${ruleId}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // List WAF managed rulesets
  firewall
    .command('waf')
    .description('List WAF managed rulesets')
    .requiredOption('-z, --zone-id <id>', 'Zone ID')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const rulesets = await api.getAllPages<WAFManagedRuleset>(
          `/zones/${options.zoneId}/rulesets`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Name', width: 40 },
            { key: 'id', label: 'ID', width: 35 },
            { key: 'kind', label: 'Kind', width: 20 },
            { key: 'version', label: 'Version', width: 15 },
          ];
          printOutput(rulesets, format, columns);
        } else {
          printOutput(rulesets, format);
        }

      } catch (error) {
        handleError(error);
      }
    });
}