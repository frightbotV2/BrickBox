const registerPopup = document.getElementById("register-popup");
const openRegister = document.getElementById("open-register");
const closeRegister = document.getElementById("close-register");

// Open registration popup
openRegister.addEventListener("click", function(event) {
  event.preventDefault();
  registerPopup.showModal();
});

// Close registration popup
closeRegister.addEventListener("click", function() {
  registerPopup.close();
});

const forgotPasswordPopup = document.getElementById("forgot-password-popup");
const openForgotPassword = document.getElementById("open-forgot-password");
const closeForgotPassword = document.getElementById("close-forgot-password");

// Open forgot password popup
openForgotPassword.addEventListener("click", function(event) {
  event.preventDefault();
  forgotPasswordPopup.showModal();
});

// Close forgot password popup
closeForgotPassword.addEventListener("click", function() {
  forgotPasswordPopup.close();
});

// Login form
const loginForm = document.getElementById("login-form");

if (loginForm) {
  loginForm.addEventListener("submit", function(event) {
    event.preventDefault();
    window.location.href = "inventory.html";
  });
}
