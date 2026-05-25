import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Attach the in-memory JWT to every request
apiClient.interceptors.request.use((config) => {
  const token = window.__securevault_token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 globally – redirect to login
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      window.__securevault_token = null;
      // Dispatch a custom event so AuthContext can react
      window.dispatchEvent(new CustomEvent('sv:unauthorized'));
    }
    return Promise.reject(err);
  }
);

// ---------------------------------------------------------------------------
// Auth API
// ---------------------------------------------------------------------------
export const authApi = {
  register: (email, password) =>
    apiClient.post('/auth/register', { email, password }).then((r) => r.data),
  login: (email, password) =>
    apiClient.post('/auth/login', { email, password }).then((r) => r.data),
};

// ---------------------------------------------------------------------------
// Notes API
// ---------------------------------------------------------------------------
export const notesApi = {
  list: () => apiClient.get('/notes').then((r) => r.data),
  create: (payload) => apiClient.post('/notes', payload).then((r) => r.data),
  remove: (id) => apiClient.delete(`/notes/${id}`).then((r) => r.data),
};
