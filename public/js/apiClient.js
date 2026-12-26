async function request(url, options = {}) {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const api = {
  health: () => request("/api/health"),
  me: () => request("/api/auth/me"),
  login: (body) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  signup: (body) => request("/api/auth/signup", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  listProjects: () => request("/api/projects"),
  createProject: (body) => request("/api/projects", { method: "POST", body: JSON.stringify(body) }),
  getProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`),
  updateProject: (id, body) => request(`/api/projects/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify(body) }),
  deleteProject: (id) => request(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createVersion: (id, body) => request(`/api/projects/${encodeURIComponent(id)}/versions`, { method: "POST", body: JSON.stringify(body) })
};
