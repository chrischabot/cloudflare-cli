import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import { CloudflareError, ExitCode } from './errors.js';

export interface Config {
  accountId?: string;
  defaultOutput?: 'json' | 'yaml' | 'table';
  apiToken?: string; // Fallback if keytar is not available
}

const CONFIG_DIR = join(homedir(), '.cloudflare');
const CONFIG_FILE = join(CONFIG_DIR, 'config.json');

export function ensureConfigDir(): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  }
}

export function loadConfig(): Config {
  ensureConfigDir();
  
  if (!existsSync(CONFIG_FILE)) {
    return {};
  }

  try {
    const content = readFileSync(CONFIG_FILE, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    throw new CloudflareError(
      'Failed to load configuration file',
      ExitCode.GeneralError,
      error
    );
  }
}

export function saveConfig(config: Config): void {
  ensureConfigDir();

  try {
    writeFileSync(
      CONFIG_FILE,
      JSON.stringify(config, null, 2),
      { mode: 0o600 }
    );
  } catch (error) {
    throw new CloudflareError(
      'Failed to save configuration file',
      ExitCode.GeneralError,
      error
    );
  }
}

export function updateConfig(updates: Partial<Config>): void {
  const config = loadConfig();
  const newConfig = { ...config, ...updates };
  saveConfig(newConfig);
}

export function getConfigValue<K extends keyof Config>(
  key: K
): Config[K] | undefined {
  const config = loadConfig();
  return config[key];
}