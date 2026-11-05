// One place for all HTTP calls. It attaches the JWT and unwraps the
// { success, message, data } response format used by the backend.
const TOKEN_KEY = 'token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

// Set by AuthContext so a 401 anywhere logs the user out.
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({ success: false, message: 'Server error' }));

  // 401 while holding a token = token expired/invalid, so log the user out.
  // (A failed login also returns 401, but no token is stored at that point.)
  if (res.status === 401 && token) onUnauthorized();
  if (!json.success) throw new Error(json.message);
  return json.data;
}
