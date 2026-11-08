// api.js - one place that talks to the server. Used by every page.
// Needs auth.js loaded first (getToken, clearToken).
 
// Error thrown when the server answers with a problem.
// Like a custom exception in Java: message + HTTP status + the server's full reply.
class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.status = status;
    this.data = data;
  }
}
 
// Sends a request to /api/... and returns the server's JSON reply.
// Example: await apiRequest("GET", "/inventory")
//          await apiRequest("POST", "/auth/login", { username, password })
async function apiRequest(method, path, body) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = "Bearer " + token;
  if (body !== undefined) headers["Content-Type"] = "application/json";
 
  let response;
  try {
    response = await fetch("/api" + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Please try again.", 0, {});
  }
 
  // Some replies may have no JSON body; treat that as an empty object
  let data = {};
  try {
    data = await response.json();
  } catch {
    // no JSON in the reply
  }
 
  // Logged in, but the server no longer accepts the token (expired): back to login
  if (response.status === 401 && token) {
    clearToken();
    window.location.replace("index.html");
  }
 
  if (!response.ok) {
    throw new ApiError(data.error || "Something went wrong. Please try again.", response.status, data);
  }
  return data;
}
