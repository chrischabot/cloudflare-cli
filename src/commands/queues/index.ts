import { Command } from 'commander';
import prompts from 'prompts';
import { CloudflareAPI } from '../../lib/api.js';
import { printOutput, printSuccess, printInfo, OutputFormat, TableColumn } from '../../lib/output.js';
import { handleError } from '../../lib/errors.js';

interface Queue {
  queue_id: string;
  queue_name: string;
  created_on: string;
  modified_on: string;
  producers_total_count?: number;
  consumers_total_count?: number;
}

interface Consumer {
  consumer_id: string;
  queue_name: string;
  script_name: string;
  environment?: string;
  settings?: any;
}

interface Message {
  id: string;
  body: any;
  timestamp_ms: number;
  attempts: number;
}

interface PullMessagesResponse {
  messages: Message[];
}

export function registerQueuesCommands(program: Command): void {
  const queues = program
    .command('queues')
    .description('Manage Cloudflare Queues');

  // List queues
  queues
    .command('list')
    .alias('ls')
    .description('List queues')
    .action(async (options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const queuesList = await api.getAllPages<Queue>(
          `/accounts/${accountId}/queues`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'queue_name', label: 'Queue Name', width: 30 },
            { key: 'queue_id', label: 'Queue ID', width: 40 },
            { key: 'producers_total_count', label: 'Producers', width: 12, align: 'right' },
            { key: 'consumers_total_count', label: 'Consumers', width: 12, align: 'right' },
            { key: 'created_on', label: 'Created', width: 30 },
          ];
          printOutput(queuesList, format, columns);
        } else {
          printOutput(queuesList, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Create queue
  queues
    .command('create')
    .description('Create a new queue')
    .argument('<name>', 'Queue name')
    .option('--dry-run', 'Preview creation without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would create queue:');
          printInfo(`  Name: ${name}`);
          return;
        }

        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        await api.post(`/accounts/${accountId}/queues`, {
          queue_name: name,
        });

        printSuccess(`Queue "${name}" created successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // Delete queue
  queues
    .command('delete')
    .alias('rm')
    .description('Delete a queue')
    .argument('<name>', 'Queue name')
    .option('-f, --force', 'Skip confirmation prompt')
    .option('--dry-run', 'Preview deletion without making changes')
    .action(async (name, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};

        if (options.dryRun) {
          printInfo('[DRY RUN] Would delete queue:');
          printInfo(`  Name: ${name}`);
          return;
        }

        if (!options.force) {
          const { confirm } = await prompts({
            type: 'confirm',
            name: 'confirm',
            message: `Are you sure you want to delete queue "${name}"?`,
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

        await api.delete(`/accounts/${accountId}/queues/${name}`);

        printSuccess(`Queue "${name}" deleted successfully`);

      } catch (error) {
        handleError(error);
      }
    });

  // List consumers
  queues
    .command('consumers')
    .description('List consumers for a queue')
    .argument('<queue-name>', 'Queue name')
    .action(async (queueName, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();
        const consumers = await api.getAllPages<Consumer>(
          `/accounts/${accountId}/queues/${queueName}/consumers`
        );

        const format = globalOpts.output as OutputFormat;

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'script_name', label: 'Script Name', width: 30 },
            { key: 'environment', label: 'Environment', width: 20 },
            { key: 'consumer_id', label: 'Consumer ID', width: 40 },
          ];
          printOutput(consumers, format, columns);
        } else {
          printOutput(consumers, format);
        }

      } catch (error) {
        handleError(error);
      }
    });

  // Send message (for testing)
  queues
    .command('send')
    .description('Send a message to a queue (for testing)')
    .argument('<queue-name>', 'Queue name')
    .requiredOption('-m, --message <body>', 'Message body (string or JSON)')
    .option('--delay-seconds <seconds>', 'Delay before message becomes visible')
    .action(async (queueName, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        // Try to parse message as JSON, otherwise use as string
        let body: any;
        try {
          body = JSON.parse(options.message);
        } catch {
          body = options.message;
        }

        const payload: any = {
          messages: [{ body }],
        };

        if (options.delaySeconds) {
          payload.messages[0].delay_seconds = parseInt(options.delaySeconds);
        }

        await api.post(
          `/accounts/${accountId}/queues/${queueName}/messages`,
          payload
        );

        printSuccess(`Message sent to queue "${queueName}"`);

      } catch (error) {
        handleError(error);
      }
    });

  // Receive/pull messages (for testing)
  queues
    .command('receive')
    .alias('pull')
    .description('Pull messages from a queue (for testing)')
    .argument('<queue-name>', 'Queue name')
    .option('-n, --batch-size <size>', 'Number of messages to pull (max 100)', '10')
    .option('--visibility-timeout <seconds>', 'Visibility timeout in seconds', '30')
    .action(async (queueName, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        const result = await api.post<PullMessagesResponse>(
          `/accounts/${accountId}/queues/${queueName}/messages/pull`,
          {
            batch_size: parseInt(options.batchSize),
            visibility_timeout_ms: parseInt(options.visibilityTimeout) * 1000,
          }
        );

        const messages = result.messages || [];

        const format = globalOpts.output as OutputFormat;

        if (messages.length === 0) {
          printInfo('No messages in queue');
          return;
        }

        if (format === 'table') {
          const columns: TableColumn[] = [
            { key: 'id', label: 'Message ID', width: 40 },
            { key: 'body', label: 'Body', width: 50 },
            { key: 'attempts', label: 'Attempts', width: 10, align: 'right' },
          ];
          // Transform body to string for display
          const displayMessages = messages.map(m => ({
            ...m,
            body: typeof m.body === 'object' ? JSON.stringify(m.body) : String(m.body),
          }));
          printOutput(displayMessages, format, columns);
        } else {
          printOutput(messages, format);
        }

        printInfo(`Received ${messages.length} message(s)`);

      } catch (error) {
        handleError(error);
      }
    });

  // Acknowledge messages (for testing)
  queues
    .command('ack')
    .description('Acknowledge messages (mark as processed)')
    .argument('<queue-name>', 'Queue name')
    .requiredOption('--message-ids <ids...>', 'Message IDs to acknowledge (space-separated)')
    .action(async (queueName, options, command) => {
      try {
        const globalOpts = command.parent?.parent?.opts() || {};
        const api = new CloudflareAPI({
          accountId: globalOpts.accountId,
          debug: globalOpts.debug,
        });

        const accountId = api.getAccountId();

        await api.post(
          `/accounts/${accountId}/queues/${queueName}/messages/ack`,
          {
            acks: options.messageIds.map((id: string) => ({ lease_id: id })),
          }
        );

        printSuccess(`Acknowledged ${options.messageIds.length} message(s)`);

      } catch (error) {
        handleError(error);
      }
    });
}