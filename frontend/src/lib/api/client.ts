import axios from 'axios';

const configuredBaseURL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';
const browserHost = typeof window === 'undefined' ? null : window.location.hostname;
const isLocalBrowser =
  browserHost !== null &&
  ['localhost', '127.0.0.1', '[::1]'].includes(browserHost);
const baseURL = isLocalBrowser
  ? `http://${browserHost}:8000/api/v1`
  : configuredBaseURL;
let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
export const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});
export function setAccessToken(token: string | null) {
  accessToken = token;
}
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status !== 401 ||
      original?._retry ||
      original?.url?.includes('/auth/')
    )
      throw error;
    original._retry = true;
    refreshPromise ??= api
      .post('/auth/refresh')
      .then(({ data }) => {
        setAccessToken(data.access_token);
        return data.access_token;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
    const token = await refreshPromise;
    if (!token) throw error;
    original.headers.Authorization = `Bearer ${token}`;
    return api(original);
  },
);
export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response)
      return 'Cannot reach the Smart Budget API. Make sure the backend is running on port 8000.';
    return (
      error.response?.data?.error?.message ??
      error.response?.data?.detail?.[0]?.msg ??
      'Something went wrong. Please try again.'
    );
  }
  return 'Something went wrong. Please try again.';
}
