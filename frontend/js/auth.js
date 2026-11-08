// auth.js - remembers who is logged in. Used by every page.
// The login token is kept in the browser's localStorage (survives closing the tab).
 
const TOKEN_KEY = "brickbox_token";
 
function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}
 
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}
 
function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}
 
// Reads the data inside the token: { id, username, exp }.
// A JWT has three parts separated by dots; the middle one is the data, base64-encoded.
function getTokenData() {
  const token = getToken();
  if (!token) return null;
  try {
    const middle = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(middle));
  } catch {
    return null; // damaged token
  }
}
 
// Logged in = there is a token and it has not expired yet.
// (exp is in seconds, Date.now() in milliseconds)
function isLoggedIn() {
  const data = getTokenData();
  if (!data || !data.exp || data.exp * 1000 <= Date.now()) {
    clearToken();
    return false;
  }
  return true;
}
 
function getUsername() {
  const data = getTokenData();
  return data ? data.username : "";
}
 
// Removes the token and returns to the main page.
// Note for docs: the token itself stays valid on the server until it expires.
function logout() {
  clearToken();
  window.location.href = "index.html";
}
 
// For protected pages: send logged-out users to the main page.
function requireLogin() {
  if (!isLoggedIn()) {
    window.location.replace("index.html");
  }
}
 
// For the main page: send logged-in users to their inventory.
function redirectIfLoggedIn() {
  if (isLoggedIn()) {
    window.location.replace("inventory.html");
  }
}
