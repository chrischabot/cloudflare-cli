import { Command } from 'commander';
import { readFileSync, writeFileSync } from 'fs';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface R2Object {
  key: string;
  size: number;
  etag: string;
  uploaded: string;
  httpMetadata?: any;
  customMetadata?: any;
}

export function createObjectsCommand(): Command {
  const objects = new Command('objects')
    .description('Manage R2 objects');

  // List objects
  objects
    .command('list')
    .alias('ls')
    .description('List objects in an R2 bucket')
    .requiredOption('-b, --bucket <name>', 'Bucket name')
    .option('--prefix <prefix>', 'Filter objects by prefix')
    .option('--delimiter <delimiter>', 'Delimiter for grouping')
    .option('--limit <number>', 'Maximum number of objects to return')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        
        let endpoint = `/accounts/${accountId}/r2/buckets/${options.bucket}/objects`;
        const params = new URLSearchParams();
        
        if (options.prefix) {
          params.append('prefix', options.prefix);
        }
        if (options.delimiter) {
          params.append('delimiter', options.delimiter);
        }
        if (options.limit) {
          params.append('limit', options.limit);
        }

        if (params.toString()) {
          endpoint += `?${params.toString()}`;
        }

        const result = await api.get<{ objects: R2Object[] }>(endpoint);
        const objectsList = result.objects || [];

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'key', label: 'Key', width: 50 },
            { key: 'size', label: 'Size (bytes)', width: 15, align: 'right' },
            { key: 'uploaded', label: 'Uploaded', width: 30 },
          ];
          printOutput(objectsList, format, columns);
        } else {
          printOutput(objectsList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Get object
  objects
    .command('get')
    .description('Download an object from R2')
    .argument('<key>', 'Object key')
    .requiredOption('-b, --bucket <name>', 'Bucket name')
    .option('-o, --output <path>', 'Output file path (defaults to object key)')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        
        const content = await api.requestText(
          `/accounts/${accountId}/r2/buckets/${options.bucket}/objects/${encodeURIComponent(key)}`
        );

        const outputPath = options.output || key;
        writeFileSync(outputPath, content);

        printSuccess(`Object "${key}" downloaded to "${outputPath}"`);

      } catch (error) {
        handleError(error);
      }
    });

  // Put object
  objects
    .command('put')
    .description('Upload an object to R2')
    .argument('<key>', 'Object key')
    .requiredOption('-b, --bucket <name>', 'Bucket name')
    .requiredOption('-f, --file <path>', 'File to upload')
    .option('--content-type <type>', 'Content-Type header')
    .option('--metadata <json>', 'Custom metadata as JSON')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const content = readFileSync(options.file);

        let endpoint = `/accounts/${accountId}/r2/buckets/${options.bucket}/objects/${encodeURIComponent(key)}`;
        
        const headers: Record<string, string> = {};
        if (options.contentType) {
          headers['Content-Type'] = options.contentType;
        }
        if (options.metadata) {
          headers['x-amz-meta-custom'] = options.metadata;
        }

        await api.requestRaw(endpoint, content, { 
          method: 'PUT',
          headers 
        });

        printSuccess(`Object "${key}" uploaded successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete object
  objects
    .command('delete')
    .alias('rm')
    .description('Delete an object from R2')
    .argument('<key>', 'Object key')
    .requiredOption('-b, --bucket <name>', 'Bucket name')
    .option('-f, --force', 'Skip confirmation prompt')
    .action(async (key, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.parent?.opts() || {};

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete object "${key}"?`,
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

        await api.delete(
          `/accounts/${accountId}/r2/buckets/${options.bucket}/objects/${encodeURIComponent(key)}`
        );

        printSuccess(`Object "${key}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  return objects;
}