const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export class ApiError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode: number = 500, code: string = 'UNKNOWN_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const json = await response.json();

  if (!response.ok || json.success === false) {
    const errorMsg = json.message || json.error?.message || 'API request failed';
    const statusCode = json.statusCode || response.status;
    const errorCode = json.code || 'API_ERROR';
    throw new ApiError(errorMsg, statusCode, errorCode);
  }

  return (json.data !== undefined ? json.data : json) as T;
}

export const api = {
  auth: {
    register: (data: any) => request<any>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login: (data: any) => request<any>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
    me: () => request<any>('/auth/me', { method: 'GET' }),
  },
  documents: {
    create: (data: { name: string; documentHash: string; mimeType: string; pageCount: number }) =>
      request<any>('/documents', { method: 'POST', body: JSON.stringify(data) }),
    list: () => request<any>('/documents', { method: 'GET' }),
    get: (id: string) => request<any>(`/documents/${id}`, { method: 'GET' }),
    delete: (id: string) => request<any>(`/documents/${id}`, { method: 'DELETE' }),
    getAudit: (id: string) => request<any>(`/documents/${id}/audit`, { method: 'GET' }),
  },
  signingRequests: {
    create: (documentId: string, data: any) =>
      request<any>(`/documents/${documentId}/signing-requests`, { method: 'POST', body: JSON.stringify(data) }),
    send: (id: string) => request<any>(`/signing-requests/${id}/send`, { method: 'POST' }),
    get: (id: string) => request<any>(`/signing-requests/${id}`, { method: 'GET' }),
  },
  signingSession: {
    get: (token: string) => request<any>(`/signing-session/${token}`, { method: 'GET' }),
    verifyHash: (token: string, documentHash: string) =>
      request<any>(`/signing-session/${token}/verify-hash`, { method: 'POST', body: JSON.stringify({ documentHash }) }),
    markFieldCompletion: (token: string, fieldId: string, completed: boolean) =>
      request<any>(`/signing-session/${token}/field-completion`, {
        method: 'POST',
        body: JSON.stringify({ fieldId, completed }),
      }),
    complete: (token: string, documentHash: string) =>
      request<any>(`/signing-session/${token}/complete`, {
        method: 'POST',
        body: JSON.stringify({ documentHash }),
      }),
    decline: (token: string, reason: string) =>
      request<any>(`/signing-session/${token}/decline`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }),
  },
};
