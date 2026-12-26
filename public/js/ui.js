export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function toast(message, type = "info") {
  const stack = document.getElementById("toastStack");
  if (!stack) return;
  const el = document.createElement("div");
  el.className = "sf-toast";
  if (type === "error") el.style.borderColor = "var(--danger)";
  if (type === "success") el.style.borderColor = "var(--accent-2)";
  el.textContent = message;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3400);
}
