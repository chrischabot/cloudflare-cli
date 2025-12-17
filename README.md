# Cloudflare CLI

A comprehensive command-line interface for managing Cloudflare resources including Workers, DNS, KV, and more.

## Features

- 🔐 Secure credential storage with cross-platform keychain support
- 🎨 Multiple output formats (JSON, YAML, table)
- 🚀 Full Workers management (deploy, delete, tail logs, secrets)
- 🌐 DNS and zone management
- 💾 KV namespace and key operations
- 🔄 Pagination support for large datasets
- ✅ Dry-run mode for destructive operations

## Installation

```bash
# Install dependencies
bun install

# Build the CLI
bun run build

# Link globally (optional)
npm link
```

## Configuration

### Initial Setup

```bash
# Configure with your Cloudflare API token
cf auth login

# Or configure manually
cf auth configure
```

### API Token

You'll need a Cloudflare API token with appropriate permissions. Create one at:
https://dash.cloudflare.com/profile/api-tokens

Required permissions depend on the resources you want to manage:
- Workers: `Workers Scripts:Edit`, `Workers KV Storage:Edit`
- DNS: `Zone:Read`, `DNS:Edit`
- Zones: `Zone:Edit`

## Usage

### Authentication

```bash
# Login interactively or paste token
cf auth login

# Configure token and default account
cf auth configure --token YOUR_TOKEN --account-id YOUR_ACCOUNT_ID

# Check current authentication
cf auth whoami
```

### Workers

```bash
# List all workers
cf workers list

# Deploy a worker
cf workers deploy --name my-worker --script ./worker.js

# Delete a worker
cf workers delete my-worker

# Tail worker logs
cf workers tail my-worker

# Manage secrets
cf workers secrets put MY_SECRET --name my-worker
cf workers secrets list --name my-worker
cf workers secrets delete MY_SECRET --name my-worker

# Manage routes
cf workers routes list --name my-worker
cf workers routes add --name my-worker --pattern "example.com/*"
```

### DNS

```bash
# List zones
cf dns zones list

# Create a zone
cf dns zones create example.com

# List DNS records
cf dns records list --zone-id ZONE_ID

# Create a DNS record
cf dns records create --zone-id ZONE_ID --type A --name www --content 192.0.2.1

# Update a DNS record
cf dns records update RECORD_ID --zone-id ZONE_ID --content 192.0.2.2

# Delete a DNS record
cf dns records delete RECORD_ID --zone-id ZONE_ID
```

### KV Storage

```bash
# List namespaces
cf kv namespaces list

# Create a namespace
cf kv namespaces create my-namespace

# List keys in a namespace
cf kv keys list --namespace-id NAMESPACE_ID

# Get a key value
cf kv keys get my-key --namespace-id NAMESPACE_ID

# Put a key-value pair
cf kv keys put my-key --value "my value" --namespace-id NAMESPACE_ID

# Delete a key
cf kv keys delete my-key --namespace-id NAMESPACE_ID
```

### Global Options

```bash
# Output format (json, yaml, table)
cf workers list --output json

# Specify account ID
cf workers list --account-id YOUR_ACCOUNT_ID

# Quiet mode (minimal output)
cf workers list --quiet

# Debug mode (verbose logging)
cf workers list --debug

# Dry run (preview changes without applying)
cf workers delete my-worker --dry-run
```

## Configuration File

Configuration is stored in `~/.cloudflare/config.json`:

```json
{
  "accountId": "your-account-id",
  "defaultOutput": "table"
}
```

API tokens are stored securely in your system keychain via keytar, or as a fallback in the config file (less secure).

## Development

```bash
# Run without building
bun run dev -- workers list

# Type check
bun run type-check

# Build for distribution
bun run build
```

## Exit Codes

- `0`: Success
- `1`: General error
- `2`: Authentication error

## License

MIT License - see LICENSE file for details