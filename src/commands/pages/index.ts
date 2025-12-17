import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface PagesProject {
  name: string;
  subdomain: string;
  domains: string[];
  source?: {
    type: string;
    config: any;
  };
  build_config?: any;
  created_on: string;
  production_branch?: string;
}

interface PagesDeployment {
  id: string;
  short_id: string;
  project_name: string;
  environment: string;
  url: string;
  created_on: string;
  modified_on: string;
  latest_stage: {
    name: string;
    status: string;
  };
  deployment_trigger: {
    type: string;
    metadata?: any;
  };
}

export function registerPagesCommands(program: Command): void {
  const pages = program
    .command('pages')
    .description('Manage Cloudflare Pages projects');

  // List projects
  pages
    .command('list')
    .alias('ls')
    .description('List Pages projects')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const projects = await api.getAllPages<PagesProject>(
          `/accounts/${accountId}/pages/projects`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'name', label: 'Project Name', width: 30 },
            { key: 'subdomain', label: 'Subdomain', width: 40 },
            { key: 'production_branch', label: 'Branch', width: 20 },
            { key: 'created_on', label: 'Created', width: 30 },
          ];
          printOutput(projects, format, columns);
        } else {
          printOutput(projects, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create project
  pages
    .command('create')
    .description('Create a new Pages project')
    .argument('<name>', 'Project name')
    .option('--production-branch <branch>', 'Production branch name', 'main')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create Pages project:');
          printInfo(`  Name: ${name}`);
          printInfo(`  Production Branch: ${options.productionBranch}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post(`/accounts/${accountId}/pages/projects`, {
          name,
          production_branch: options.productionBranch,
        });

        printSuccess(`Pages project "${name}" created successfully`);
        
        if (!globalOpts.quiet) {
          printInfo(`URL: https://${result.subdomain}.pages.dev`);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Delete project
  pages
    .command('delete')
    .alias('rm')
    .description('Delete a Pages project')
    .argument('<name>', 'Project name')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete Pages project:');
          printInfo(`  Name: ${name}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete project "${name}"? This cannot be undone.`,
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

        await api.delete(`/accounts/${accountId}/pages/projects/${name}`);

        printSuccess(`Pages project "${name}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // List deployments
  pages
    .command('deployments')
    .description('List deployments for a Pages project')
    .argument('<project-name>', 'Project name')
    .action(async (projectName, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const deployments = await api.getAllPages<PagesDeployment>(
          `/accounts/${accountId}/pages/projects/${projectName}/deployments`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'short_id', label: 'ID', width: 10 },
            { key: 'environment', label: 'Environment', width: 15 },
            { key: 'latest_stage.status', label: 'Status', width: 15 },
            { key: 'url', label: 'URL', width: 50 },
            { key: 'created_on', label: 'Created', width: 30 },
          ];
          printOutput(deployments, format, columns);
        } else {
          printOutput(deployments, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Rollback deployment
  pages
    .command('rollback')
    .description('Rollback to a previous deployment')
    .argument('<project-name>', 'Project name')
    .argument('<deployment-id>', 'Deployment ID to rollback to')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (projectName, deploymentId, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to rollback to deployment "${deploymentId}"?`,
            initial: false,
          });

          if (!confirm) {
            printInfo('Rollback cancelled');
            return;
          }
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        await api.post(
          `/accounts/${accountId}/pages/projects/${projectName}/deployments/${deploymentId}/rollback`,
          {}
        );

        printSuccess(`Rolled back to deployment "${deploymentId}"`);

      } catch (error) {
        handleError(error);
      }
    });
}