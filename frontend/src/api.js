const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

class ApiClient {
  constructor() {
    this.accessToken = localStorage.getItem('access_token');
    this.refreshToken = localStorage.getItem('refresh_token');
  }

  setTokens(accessToken, refreshToken) {
    this.accessToken = accessToken;
    this.refreshToken = refreshToken;
    if (accessToken) localStorage.setItem('access_token', accessToken);
    else localStorage.removeItem('access_token');

    if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
    else localStorage.removeItem('refresh_token');
  }

  clearTokens() {
    this.setTokens(null, null);
  }

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    let res = await fetch(`${BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });

    // Handle token refresh on 401
    if (res.status === 401 && this.refreshToken && !options._retry) {
      options._retry = true;
      try {
        const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: this.refreshToken }),
        });

        if (refreshRes.ok) {
          const data = await refreshRes.json();
          this.setTokens(data.accessToken, data.refreshToken);
          headers['Authorization'] = `Bearer ${data.accessToken}`;
          return fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
        } else {
          this.clearTokens();
          window.location.reload();
        }
      } catch (e) {
        this.clearTokens();
      }
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errorMsg = data?.error?.message || 'An error occurred during request';
      const error = new Error(errorMsg);
      error.status = res.status;
      error.details = data?.error;
      throw error;
    }

    return data;
  }

  // Auth Endpoints
  async register(name, email, password, role, teamId) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role, teamId }),
    });
  }

  async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async logout() {
    try {
      await this.request('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });
    } finally {
      this.clearTokens();
    }
  }

  async getMe() {
    return this.request('/users/me');
  }

  // Operation Records Endpoints
  async getRecords() {
    return this.request('/records');
  }

  async createRecord(title, description, category) {
    return this.request('/records', {
      method: 'POST',
      body: JSON.stringify({ title, description, category }),
    });
  }

  async updateRecordStatus(id, status) {
    return this.request(`/records/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }

  // Admin Endpoints
  async getUsers() {
    return this.request('/users');
  }

  async getAuditLogs() {
    return this.request('/users/audit-logs');
  }
}

export const api = new ApiClient();
