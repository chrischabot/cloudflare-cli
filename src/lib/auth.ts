import keytar from 'keytar';
import { loadConfig, saveConfig, updateConfig } from './config.js';
import { AuthenticationError } from './errors.js';

const SERVICE_NAME = 'cloudflare-cli';
const ACCOUNT_NAME = 'api-token';

export interface TokenInfo {
  token: string;
  accountId?: string;
}

/**
 * Store API token securely using keytar (system keychain)
 * Falls back to config file if keytar is unavailable
 */
export async function storeToken(token: string): Promise<void> {
  try {
    await keytar.setPassword(SERVICE_NAME, ACCOUNT_NAME, token);
  } catch (error) {
    // Fallback to config file (less secure)
    console.warn('Warning: Could not store token in system keychain. Falling back to config file.');
    console.warn('This is less secure. Consider installing keytar properly for production use.');
    updateConfig({ apiToken: token });
  }
}

/**
 * Retrieve API token from keytar or config file fallback
 */
export async function getToken(): Promise<string | null> {
  try {
    const token = await keytar.getPassword(SERVICE_NAME, ACCOUNT_NAME);
    if (token) {
      return token;
    }
  } catch (error) {
    // Keytar not available, try config file
  }

  // Fallback to config file
  const config = loadConfig();
  return config.apiToken || null;
}

/**
 * Delete stored token
 */
export async function deleteToken(): Promise<void> {
  try {
    await keytar.deletePassword(SERVICE_NAME, ACCOUNT_NAME);
  } catch (error) {
    // Ignore errors, might not exist
  }

  // Also remove from config file
  const config = loadConfig();
  if (config.apiToken) {
    delete config.apiToken;
    saveConfig(config);
  }
}

/**
 * Get token or throw authentication error
 */
export async function requireToken(): Promise<string> {
  const token = await getToken();
  if (!token) {
    throw new AuthenticationError(
      'Not authenticated. Run "cf auth login" to authenticate.'
    );
  }
  return token;
}

/**
 * Verify token is valid by making a test API call
 */
export async function verifyToken(token: string): Promise<boolean> {
  try {
    const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      return false;
    }

    const data = await response.json();
    return data.success === true;
  } catch (error) {
    return false;
  }
}

/**
 * Get information about the current token
 */
export async function getTokenInfo(token: string): Promise<any> {
  const response = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new AuthenticationError('Invalid or expired token');
  }

  const data = await response.json();
  return data.result;
}

/**
 * Get user information
 */
export async function getUserInfo(token: string): Promise<any> {
  const response = await fetch('https://api.cloudflare.com/client/v4/user', {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new AuthenticationError('Failed to get user information');
  }

  const data = await response.json();
  return data.result;
}