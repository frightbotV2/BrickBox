// =====================================================================
// account-settings.js - the Account Settings pop-up (inventory page and add/edit page).
// Needs auth.js, api.js and common.js loaded first, and a banner button with id
// "account-settings-btn". The pop-up's HTML is built here, so it isn't copied into both pages.
//
// Sections (in order):
//   The pop-up            its HTML, opening and closing
//   Change username       PUT /api/auth/username (answers with a new login token)
//   Change password       PUT /api/auth/password
//   Export as CSV         downloads every box, one row per color
//   (Delete account is shown grayed out: coming soon)
//
// Everything is inside one function that runs right away, so its names
// (like private members of a Java class) can't clash with the page's own script.
// =====================================================================

(function () {
  // ---------- The pop-up ----------

  // Only fixed text here, no user data, so building it from a template is safe
  const popup = document.createElement("dialog");
  popup.id = "account-popup";
  popup.setAttribute("aria-labelledby", "account-title");
  popup.innerHTML = `
    <h2 id="account-title">Account Settings</h2>

    <section class="account-section">
      <h3>Change username</h3>
      <form id="username-form" class="account-form">
        <label for="account-new-username">New username (3 to 30 characters)</label>
        <input type="text" id="account-new-username" required minlength="3" maxlength="30"
               autocomplete="username">
        <label for="account-username-password">Current password</label>
        <input type="password" id="account-username-password" required
               autocomplete="current-password">
        <button type="submit">Save username</button>
        <p class="account-message" role="status"></p>
      </form>
    </section>

    <section class="account-section">
      <h3>Change password</h3>
      <form id="password-form" class="account-form">
        <label for="account-current-password">Current password</label>
        <input type="password" id="account-current-password" required
               autocomplete="current-password">
        <label for="account-new-password">New password (at least 8 characters)</label>
        <input type="password" id="account-new-password" required minlength="8" maxlength="72"
               autocomplete="new-password">
        <label for="account-confirm-password">Confirm new password</label>
        <input type="password" id="account-confirm-password" required minlength="8" maxlength="72"
               autocomplete="new-password">
        <button type="submit">Save password</button>
        <p class="account-message" role="status"></p>
      </form>
    </section>

    <div class="account-section">
      <button type="button" id="export-csv-btn" class="account-action">
        Download my inventory (CSV)
      </button>
      <p id="export-message" class="account-message" role="status"></p>
    </div>

    <div class="account-section">
      <button type="button" class="account-action" aria-disabled="true" title="Coming soon">
        Delete account (coming soon)
      </button>
    </div>

    <div class="popup-buttons">
      <button type="button" id="close-account">Close</button>
    </div>`;
  document.body.append(popup);

  const usernameForm = document.getElementById("username-form");
  const passwordForm = document.getElementById("password-form");
  const exportButton = document.getElementById("export-csv-btn");
  const exportMessage = document.getElementById("export-message");

  // Every visit to the pop-up starts clean: empty fields, no messages
  function openPopup() {
    usernameForm.reset();
    passwordForm.reset();
    for (const text of popup.querySelectorAll(".account-message")) text.textContent = "";
    popup.showModal();
  }

  document.getElementById("account-settings-btn").addEventListener("click", openPopup);
  document.getElementById("close-account").addEventListener("click", () => popup.close());

  // Runs a form's save: disables its button meanwhile (no double clicks)
  // and shows the result or the server's error under the form
  async function submitForm(form, save) {
    const button = form.querySelector('button[type="submit"]');
    const message = form.querySelector(".account-message");
    message.textContent = "";
    button.disabled = true;
    try {
      message.textContent = await save();
      form.reset();
    } catch (err) {
      message.textContent = err.message;
    } finally {
      button.disabled = false;
    }
  }

  // ---------- Change username ----------

  usernameForm.addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(usernameForm, async () => {
      const data = await apiRequest("PUT", "/auth/username", {
        new_username: document.getElementById("account-new-username").value.trim(),
        current_password: document.getElementById("account-username-password").value,
      });
      // The old token still holds the old name: keep the new one and update the banner
      saveToken(data.token);
      document.getElementById("greeting").textContent = "Hi, " + getUsername();
      return `Username changed to ${data.username}.`;
    });
  });

  // ---------- Change password ----------

  passwordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    submitForm(passwordForm, async () => {
      const newPassword = document.getElementById("account-new-password").value;
      if (newPassword !== document.getElementById("account-confirm-password").value) {
        throw new Error("The new passwords do not match.");
      }
      await apiRequest("PUT", "/auth/password", {
        current_password: document.getElementById("account-current-password").value,
        new_password: newPassword,
      });
      return "Password changed.";
    });
  });

  // ---------- Export as CSV ----------
  // One request for all boxes (no search, no filter), then the file is built in the browser.

  const CSV_HEADER = ["Design ID", "Name", "Category", "System", "Color", "Quantity", "Alias", "Comments"];

  // One CSV cell: always in quotes, quotes inside doubled ("" in CSV, like \" in Java).
  // Text starting with = + - or @ gets a ' in front, so Excel shows it instead of
  // running it as a formula.
  function csvCell(value) {
    let text = value === null || value === undefined ? "" : String(value);
    if (typeof value === "string" && /^[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  // Today as 2026-12-01, for the file name
  function todayText() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  // Makes the browser download text as a file
  function downloadFile(fileName, text) {
    const file = new Blob([text], { type: "text/csv;charset=utf-8" });
    const link = el("a");
    link.href = URL.createObjectURL(file);
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000); // free the memory afterwards
  }

  exportButton.addEventListener("click", async () => {
    exportMessage.textContent = "";
    exportButton.disabled = true;
    try {
      const items = await apiRequest("GET", "/inventory"); // already in name order
      if (items.length === 0) {
        exportMessage.textContent = "Your inventory is empty, there is nothing to export.";
        return;
      }

      const rows = [CSV_HEADER];
      for (const item of items) {
        for (const color of item.colors) {
          rows.push([item.part_num, item.name, item.category_name, item.part_system,
                     color.color_name, color.quantity, item.alias, item.comments]);
        }
      }
      // ﻿ at the start tells Excel the file is UTF-8 (so letters like "é" show correctly)
      const text = "﻿" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
      downloadFile(`brickbox-inventory-${todayText()}.csv`, text);
      exportMessage.textContent = `Downloaded ${formatNumber(rows.length - 1)} rows.`;
    } catch (err) {
      exportMessage.textContent = err.message;
    } finally {
      exportButton.disabled = false;
    }
  });
})();