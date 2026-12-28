import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

// Attach token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 (token expired/invalid) and 403 (account deactivated) globally
api.interceptors.response.use(
  res => res,
  err => {
    const status = err.response?.status;
    const msg    = err.response?.data?.error || '';

    // 401 → token gone/expired
    // 403 with deactivation message → admin blocked this account
    const isDeactivated = status === 403 && msg.toLowerCase().includes('deactivated');

    if (status === 401 || isDeactivated) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (isDeactivated) {
        // Store the reason so Login page can display it
        sessionStorage.setItem('logoutReason', msg);
      }
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;
