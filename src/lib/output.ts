import chalk from 'chalk';
import Table from 'cli-table3';
import YAML from 'yaml';

export type OutputFormat = 'json' | 'yaml' | 'table';

export interface TableColumn {
  key: string;
  label: string;
  align?: 'left' | 'center' | 'right';
  width?: number;
}

export function formatOutput(
  data: any,
  format: OutputFormat,
  columns?: TableColumn[]
): string {
  switch (format) {
    case 'json':
      return JSON.stringify(data, null, 2);
    
    case 'yaml':
      return YAML.stringify(data);
    
    case 'table':
      if (Array.isArray(data) && columns) {
        return formatTable(data, columns);
      }
      // For single objects or arrays without columns, fall back to JSON
      return JSON.stringify(data, null, 2);
    
    default:
      return JSON.stringify(data, null, 2);
  }
}

export function formatTable(data: any[], columns: TableColumn[]): string {
  if (data.length === 0) {
    return chalk.yellow('No results found');
  }

  const table = new Table({
    head: columns.map(col => chalk.cyan.bold(col.label)),
    colAligns: columns.map(col => col.align || 'left'),
    colWidths: columns.map(col => col.width),
    style: {
      head: [],
      border: ['gray'],
    },
  });

  for (const item of data) {
    const row = columns.map(col => {
      const value = getNestedValue(item, col.key);
      return formatValue(value);
    });
    table.push(row);
  }

  return table.toString();
}

function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

function formatValue(value: any): string {
  if (value === null || value === undefined) {
    return chalk.gray('-');
  }

  if (typeof value === 'boolean') {
    return value ? chalk.green('✓') : chalk.red('✗');
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}

export function printOutput(
  data: any,
  format: OutputFormat,
  columns?: TableColumn[]
): void {
  const output = formatOutput(data, format, columns);
  console.log(output);
}

export function printSuccess(message: string): void {
  console.log(chalk.green('✓'), message);
}

export function printError(message: string): void {
  console.error(chalk.red('✗'), message);
}

export function printWarning(message: string): void {
  console.warn(chalk.yellow('⚠'), message);
}

export function printInfo(message: string): void {
  console.log(chalk.blue('ℹ'), message);
}