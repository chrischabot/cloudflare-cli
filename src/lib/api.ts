import { requireToken } from './auth.js';
import { APIError, CloudflareError } from './errors.js';
import { getConfigValue } from './config.js';

const API_BASE_URL = 'https://api.cloudflare.com/client/v4';

export interface CloudflareResponse<T = any> {
  success: boolean;
  errors: Array<{
    code: number;
    message: string;
  }>;
  messages: string[];
  result: T;
  result_info?: {
    page: number;
    per_page: number;
    total_pages: number;
    count: number;
    total_count: number;
  };
}

export interface APIOptions {
  accountId?: string;
  token?: string;
  debug?: boolean;
}

export class CloudflareAPI {
  private token: string | null = null;
  private accountId: string | null = null;
  private debug: boolean = false;

  constructor(options: APIOptions = {}) {
    this.token = options.token || null;
    this.accountId = options.accountId || getConfigValue('accountId') || null;
    this.debug = options.debug || false;
  }

  private async getToken(): Promise<string> {
    if (!this.token) {
      this.token = await requireToken();
    }
    return this.token;
  }

  private log(message: string, data?: any): void {
    if (this.debug) {
      console.error(`[DEBUG] ${message}`);
      if (data) {
        console.error(JSON.stringify(data, null, 2));
      }
    }
  }

  /**
   * Make a request to the Cloudflare API
   * Handles JSON responses with success/result structure
   */
  async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = await this.getToken();

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token}`,
    };

    let body = options.body;

    // Handle different body types
    if (body !== undefined && body !== null) {
      if (body instanceof FormData) {
        // Let fetch set the Content-Type with boundary for FormData
        // Don't set Content-Type header manually
        this.log(`Request: ${options.method || 'GET'} ${url}`);
        this.log('Request body: [FormData]');
      } else if (typeof body === 'object') {
        // Serialize plain objects as JSON
        body = JSON.stringify(body);
        headers['Content-Type'] = 'application/json';
        this.log(`Request: ${options.method || 'GET'} ${url}`);
        try {
          this.log('Request body:', JSON.parse(body as string));
        } catch {
          this.log('Request body (raw):', body);
        }
      } else if (typeof body === 'string') {
        // String body - assume JSON unless Content-Type is set
        if (!options.headers || !(options.headers as Record<string, string>)['Content-Type']) {
          headers['Content-Type'] = 'application/json';
        }
        this.log(`Request: ${options.method || 'GET'} ${url}`);
        try {
          this.log('Request body:', JSON.parse(body));
        } catch {
          this.log('Request body (raw):', body);
        }
      }
    } else {
      this.log(`Request: ${options.method || 'GET'} ${url}`);
    }

    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options.headers as Record<string, string> || {}),
      },
      body,
    });

    const data: CloudflareResponse<T> = await response.json();

    this.log(`Response status: ${response.status}`);
    this.log('Response data:', data);

    if (!data.success) {
      const errorMessage = data.errors?.length
        ? data.errors.map(e => e.message).join('; ')
        : 'API request failed';

      throw new APIError(errorMessage, response.status, data.errors);
    }

    return data.result;
  }

  /**
   * Make a request that returns raw text (e.g., KV value retrieval)
   */
  async requestText(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<string> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = await this.getToken();

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token}`,
      ...(options.headers as Record<string, string> || {}),
    };

    this.log(`Request (text): ${options.method || 'GET'} ${url}`);

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      // Try to parse error as JSON if possible
      try {
        const errorData = await response.json();
        if (errorData.errors?.length) {
          throw new APIError(
            errorData.errors.map((e: any) => e.message).join('; '),
            response.status,
            errorData.errors
          );
        }
      } catch {
        // Not JSON, throw generic error
      }
      throw new APIError(`Request failed with status ${response.status}`, response.status);
    }

    return response.text();
  }

  /**
   * Make a raw request with a text/binary body (e.g., KV value write)
   */
  async requestRaw<T = any>(
    endpoint: string,
    body: string | Uint8Array,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = await this.getToken();

    const headers: Record<string, string> = {
      'Authorization': `Bearer ${token}`,
      ...(options.headers as Record<string, string> || {}),
    };

    this.log(`Request (raw): ${options.method || 'PUT'} ${url}`);

    const response = await fetch(url, {
      method: 'PUT',
      ...options,
      headers,
      body,
    });

    // KV write returns success/result JSON
    const data: CloudflareResponse<T> = await response.json();

    this.log(`Response status: ${response.status}`);
    this.log('Response data:', data);

    if (!data.success) {
      const errorMessage = data.errors?.length
        ? data.errors.map(e => e.message).join('; ')
        : 'API request failed';

      throw new APIError(errorMessage, response.status, data.errors);
    }

    return data.result;
  }

  async get<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T = any>(endpoint: string, body: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body,
    });
  }

  async put<T = any>(endpoint: string, body: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body,
    });
  }

  async patch<T = any>(endpoint: string, body: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body,
    });
  }

  async delete<T = any>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE' });
  }

  /**
   * Paginate through all results
   */
  async *paginate<T = any>(
    endpoint: string,
    perPage: number = 50
  ): AsyncGenerator<T, void, unknown> {
    let page = 1;
    let hasMore = true;
    const token = await this.getToken();

    while (hasMore) {
      const url = endpoint.includes('?')
        ? `${endpoint}&page=${page}&per_page=${perPage}`
        : `${endpoint}?page=${page}&per_page=${perPage}`;

      const response = await fetch(`${API_BASE_URL}${url}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      const data: CloudflareResponse<T[]> = await response.json();

      if (!data.success) {
        throw new APIError(
          data.errors?.map(e => e.message).join('; ') || 'API request failed',
          response.status
        );
      }

      for (const item of data.result) {
        yield item;
      }

      hasMore = data.result_info
        ? page < data.result_info.total_pages
        : false;

      page++;
    }
  }

  /**
   * Get all paginated results as an array
   */
  async getAllPages<T = any>(endpoint: string): Promise<T[]> {
    const results: T[] = [];
    for await (const item of this.paginate<T>(endpoint)) {
      results.push(item);
    }
    return results;
  }

  getAccountId(): string {
    if (!this.accountId) {
      throw new CloudflareError(
        'Account ID not configured. Use --account-id or run "cf auth configure"'
      );
    }
    return this.accountId;
  }

  setAccountId(accountId: string): void {
    this.accountId = accountId;
  }

  /**
   * Get the base API URL (useful for direct fetch calls)
   */
  static getBaseUrl(): string {
    return API_BASE_URL;
  }
}