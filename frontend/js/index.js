// index.js - the main page: login and create account.
// Needs auth.js and api.js loaded first.
 
// Already logged in? Go straight to the inventory.
redirectIfLoggedIn();
 
// ---------- Login ----------
 
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
 
// Logs in, stores the token and opens the inventory.
// Used by the login form and right after creating an account.
async function logInAndGo(username, password) {
  const data = await apiRequest("POST", "/auth/login", { username, password });
  saveToken(data.token);
  window.location.href = "inventory.html";
}
 
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser from reloading the page
  loginError.textContent = "";
 
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true; // prevents double clicks
  try {
    await logInAndGo(
      document.getElementById("username").value.trim(),
      document.getElementById("password").value
    );
  } catch (err) {
    loginError.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});
 
// ---------- Create account ----------
 
const registerPopup = document.getElementById("register-popup");
const registerForm = document.getElementById("register-form");
const registerError = document.getElementById("register-error");
 
document.getElementById("open-register").addEventListener("click", (event) => {
  event.preventDefault(); // the link is "#", so stop it from jumping to the top
  registerForm.reset();
  registerError.textContent = "";
  registerPopup.showModal();
});
 
document.getElementById("close-register").addEventListener("click", () => {
  registerPopup.close();
});
 
// The browser already checks "required", email format and the 8-character minimum
// before this runs. This adds the "passwords match" check, then creates the account.
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  registerError.textContent = "";
 
  const username = document.getElementById("new-username").value.trim();
  const email = document.getElementById("new-email").value.trim();
  const password = document.getElementById("new-password").value;
  const confirm = document.getElementById("confirm-password").value;
 
  if (password.length < 8) {
    registerError.textContent = "Password must be at least 8 characters.";
    return;
  }
  if (password !== confirm) {
    registerError.textContent = "The passwords do not match.";
    return;
  }
 
  const button = registerForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest("POST", "/auth/register", { username, email, password });
    await logInAndGo(username, password); // log in automatically
  } catch (err) {
    registerError.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});
