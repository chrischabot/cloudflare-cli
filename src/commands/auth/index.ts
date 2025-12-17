import { Command } from 'commander';
import { createLoginCommand } from './login.js';
import { createConfigureCommand } from './configure.js';
import { createWhoamiCommand } from './whoami.js';

export function registerAuthCommands(program: Command): void {
  const auth = program
    .command('auth')
    .description('Authentication commands');

  auth.addCommand(createLoginCommand());
  auth.addCommand(createConfigureCommand());
  auth.addCommand(createWhoamiCommand());
}