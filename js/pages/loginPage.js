/**
 * Responsabilidad: pantalla de login/registro.
 * - Dos tabs: Iniciar sesión / Crear usuario
 * - Layout centrado, separado del shell de las vistas autenticadas
 */

import { store } from "../state/store.js";
import { el, button, input, field, card, tabs, errorBox, notice, showToast } from "../ui/components.js";
import { icon } from "../ui/icons.js";

const TABS = [
  { key: "login", label: "Iniciar sesión" },
  { key: "register", label: "Crear usuario" }
];

export async function renderLoginPage(root, router) {
  let activeTab = "login";
  let regMode = "new";

  root.innerHTML = "";

  const stateBox = el("div");
  const panel = el("div");

  function renderState() {
    stateBox.innerHTML = "";
    if (store.state.error) stateBox.appendChild(errorBox(store.state.error));
  }

  const tabsEl = tabs({
    active: activeTab,
    items: TABS,
    onChange: (key) => { activeTab = key; redraw(); }
  });

  function loginForm() {
    const email = input({ placeholder: "tu@email.com", type: "email", autocomplete: "email" });
    const pin = input({ placeholder: "1234", type: "password", inputMode: "numeric", autocomplete: "one-time-code" });

    const form = el("form", { class: "form" }, [
      field("Email", email),
      field("Pin (4 a 6 dígitos)", pin),
      button("Ingresar", { variant: "primary wide", iconName: "arrow", type: "submit" })
    ]);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.login(email.value, pin.value);
      renderState();
      if (!store.state.error && store.getSession()) {
        showToast("Listo. Entraste.");
        router.navigate("/home");
      }
    });

    return card([
      el("div", { class: "section-head" }, [
        el("h2", { text: "Ingresar" }),
        el("span", { class: "section-meta", text: "Email + pin" })
      ]),
      form
    ]);
  }

  function registerForm() {
    const name = input({ placeholder: "Nombre", autocomplete: "name" });
    const email = input({ placeholder: "tu@email.com", type: "email", autocomplete: "email" });
    const pin = input({ placeholder: "1234", type: "password", inputMode: "numeric", autocomplete: "new-password" });
    const joinCode = input({ placeholder: "Código de hogar", autocomplete: "off" });

    const modeSelect = el("select", { class: "select" }, [
      el("option", { value: "new", text: "Crear hogar nuevo" }),
      el("option", { value: "join", text: "Unirme a un hogar existente" })
    ]);
    modeSelect.value = regMode;

    const joinField = field("Código de hogar", joinCode, "Pedile el código a tu pareja.");
    joinField.hidden = regMode !== "join";

    modeSelect.addEventListener("change", () => {
      regMode = modeSelect.value;
      joinField.hidden = regMode !== "join";
    });

    const form = el("form", { class: "form" }, [
      field("Nombre", name),
      field("Email", email),
      field("Pin (4 a 6 dígitos)", pin, "Se guarda tal cual (simple, sin seguridad avanzada)."),
      field("Hogar", modeSelect),
      joinField,
      button("Crear usuario", { variant: "good wide", iconName: "check", type: "submit" })
    ]);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.register({
        name: name.value,
        email: email.value,
        pin: pin.value,
        mode: regMode,
        householdCodeInput: joinCode.value
      });
      renderState();
      if (!store.state.error && store.getSession()) {
        showToast("Usuario creado. Entraste.");
        router.navigate("/home");
      }
    });

    return card([
      el("div", { class: "section-head" }, [
        el("h2", { text: "Crear usuario" }),
        el("span", { class: "section-meta", text: "Alta rápida" })
      ]),
      form
    ]);
  }

  function redraw() {
    panel.innerHTML = "";
    panel.appendChild(activeTab === "login" ? loginForm() : registerForm());
    for (const btn of tabsEl.querySelectorAll(".tab")) {
      const isActive = btn.textContent === TABS.find(t => t.key === activeTab).label;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    }
  }

  const brand = el("div", { class: "auth-brand" }, [
    el("div", { class: "logo-mark big" }, [icon("wallet")]),
    el("h1", { text: "Gastos en pareja" }),
    el("p", { text: "Control mensual compartido, simple y rápido" })
  ]);

  const authCard = el("div", { class: "auth-card" }, [
    brand,
    tabsEl,
    stateBox,
    panel
  ]);

  root.appendChild(el("div", { class: "auth-shell" }, [
    authCard,
    el("p", { class: "auth-foot", text: "Organizen los gastos del mes, juntos." })
  ]));

  redraw();
  renderState();

  const unsub = store.subscribe(renderState);
  root._cleanup = () => unsub();
}
