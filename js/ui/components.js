/**
 * Responsabilidad: helpers de UI y componentes reutilizables.
 * - Creación de elementos
 * - Botones, iconos, barras de progreso y estados vacíos
 * - Modal (bottom-sheet en móvil / diálogo en desktop)
 * - Toast
 */

import { icon } from "./icons.js";

export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);

  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") node.className = v;
    else if (k === "text") node.textContent = v;
    else if (k === "html") node.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === false || v === null || v === undefined) continue;
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, String(v));
  }

  const kids = Array.isArray(children) ? children : [children];
  for (const c of kids) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  }

  return node;
}

export function button(label, { variant = "", onClick, type = "button", className = "", iconName = "", disabled = false } = {}) {
  const cls = ["btn", variant, className].filter(Boolean).join(" ");
  return el("button", { class: cls, type, onClick, disabled }, [
    iconName ? icon(iconName) : null,
    document.createTextNode(label)
  ]);
}

export function iconButton({ name, label, onClick, active = false, variant = "" } = {}) {
  return el("button", {
    class: ["icon-btn", variant, active ? "active" : ""].filter(Boolean).join(" "),
    type: "button",
    title: label,
    "aria-label": label,
    "aria-pressed": active ? "true" : "false",
    onClick
  }, [icon(name)]);
}

export function input({ value = "", placeholder = "", type = "text", inputMode = "", autocomplete = "off", onInput, onChange } = {}) {
  const props = { class: "input", value, placeholder, type, autocomplete };
  if (inputMode) props.inputmode = inputMode;
  if (onInput) props.onInput = onInput;
  if (onChange) props.onChange = onChange;
  return el("input", props);
}

export function field(label, control, helpText = "") {
  return el("div", { class: "field" }, [
    el("label", { text: label }),
    control,
    helpText ? el("div", { class: "help", text: helpText }) : null
  ]);
}

export function card(children = []) {
  return el("div", { class: "card" }, children);
}

export function notice(text) {
  return el("div", { class: "notice" }, [icon("info"), el("span", { text })]);
}

export function errorBox(text) {
  return el("div", { class: "error", role: "alert", text });
}

export function successBox(text) {
  return el("div", { class: "success", text });
}

export function skeletonLines(count = 4) {
  const lines = [];
  for (let i = 0; i < count; i++) lines.push(el("div", { class: "skel" }));
  return el("div", { class: "grid" }, lines);
}

export function progressBar(current, total) {
  const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((current / total) * 100))) : 0;
  return el("div", {
    class: "progress",
    role: "progressbar",
    "aria-valuenow": String(pct),
    "aria-valuemin": "0",
    "aria-valuemax": "100"
  }, [el("div", { class: "progress-fill", style: `width:${pct}%` })]);
}

export function emptyState({ name = "inbox", title, text, action = null }) {
  return el("div", { class: "empty-state" }, [
    el("div", { class: "empty-icon" }, [icon(name)]),
    el("strong", { text: title }),
    text ? el("p", { text }) : null,
    action
  ]);
}

export function sectionHead(title, meta = "") {
  return el("div", { class: "section-head" }, [
    el("h2", { text: title }),
    meta ? el("span", { class: "section-meta", text: meta }) : null
  ]);
}

export function createModal({ title = "Modal", content, onClose }) {
  let escHandler = null;

  const box = el("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": title }, [
    el("div", { class: "modal-handle" }),
    el("header", {}, [
      el("h3", { text: title }),
      el("button", { class: "modal-close", type: "button", "aria-label": "Cerrar", title: "Cerrar", onClick: () => close() }, [icon("plus")])
    ]),
    content
  ]);

  const backdrop = el("div", { class: "modal-backdrop" }, [box]);
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) close();
  });

  function close() {
    if (!backdrop.isConnected) return;
    backdrop.remove();
    if (escHandler) document.removeEventListener("keydown", escHandler);
    escHandler = null;
    onClose?.();
  }

  function open() {
    document.body.appendChild(backdrop);
    escHandler = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", escHandler);
  }

  return { open, close };
}

let toastEl = null;
let toastTimer = null;

function dismissToast() {
  if (!toastEl) return;
  toastEl.classList.remove("show");
  const node = toastEl;
  toastEl = null;
  setTimeout(() => node.remove(), 180);
}

export function showToast(message, { timeout = 2800 } = {}) {
  if (toastTimer) clearTimeout(toastTimer);
  if (toastEl) toastEl.remove();

  toastEl = el("div", { class: "toast" }, [
    icon("check"),
    el("div", { class: "msg", text: message }),
    el("button", { class: "close", type: "button", "aria-label": "Cerrar aviso", text: "×", onClick: dismissToast })
  ]);

  document.body.appendChild(toastEl);
  requestAnimationFrame(() => toastEl?.classList.add("show"));

  toastTimer = setTimeout(dismissToast, timeout);
}

export function tabs({ active, items, onChange, className = "tabs" }) {
  return el("div", { class: className, role: "tablist" },
    items.map(it =>
      el("button", {
        class: `tab ${active === it.key ? "active" : ""}`,
        type: "button",
        role: "tab",
        "aria-selected": active === it.key ? "true" : "false",
        onClick: () => onChange?.(it.key),
        text: it.label
      })
    )
  );
}

export function segmented({ active, items, onChange }) {
  return tabs({ active, items, onChange, className: "segmented" });
}
