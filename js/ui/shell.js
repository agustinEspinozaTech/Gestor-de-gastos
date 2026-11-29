/**
 * Responsabilidad: estructura común de las vistas autenticadas.
 * - Header con marca, mes, usuario y actualizar
 * - <main> donde cada vista renderiza su contenido
 * - Navegación persistente: bottom tabs en móvil, sidebar en desktop
 */

import { store } from "../state/store.js";
import { el, button, showToast } from "./components.js";
import { icon } from "./icons.js";
import { getMonthLabel } from "../utils/date.js";

export const NAV_ITEMS = [
  { path: "/home", label: "Resumen", iconName: "home" },
  { path: "/expenses", label: "Gastos", iconName: "receipt" },
  { path: "/shopping", label: "Compras", iconName: "cart" },
  { path: "/daily", label: "Diario", iconName: "sliders" },
  { path: "/household", label: "Hogar", iconName: "users" },
  { path: "/reserves", label: "Fondos", iconName: "wallet" }
];

export function mountShell(root, router, activePath) {
  root.innerHTML = "";

  const session = store.getSession() || {};
  const initial = String(session.userName || "U").charAt(0).toUpperCase();

  const brand = el("div", { class: "brand" }, [
    el("div", { class: "logo-mark" }, [icon("wallet")]),
    el("div", { class: "brand-copy" }, [
      el("div", { class: "brand-name", text: "Gastos en pareja" }),
      el("div", { class: "brand-month", text: getMonthLabel(new Date()) })
    ])
  ]);

  const chip = el("div", { class: "user-chip" }, [
    el("div", { class: "avatar", text: initial }),
    el("div", { class: "chip-copy" }, [
      el("span", { class: "chip-name", text: session.userName || "Usuario" }),
      el("span", { class: "chip-code", text: `Hogar ${session.householdCode || "-"}` })
    ])
  ]);

  const refresh = button("", {
    variant: "icon",
    className: "header-refresh",
    iconName: "refresh",
    onClick: async () => {
      await store.loadHouseholdAndItems({ forceResetCheck: true });
      if (!store.state.error) showToast("Datos actualizados.");
    }
  });
  refresh.setAttribute("aria-label", "Actualizar datos");
  refresh.setAttribute("title", "Actualizar datos");

  const header = el("header", { class: "app-header" }, [
    brand,
    el("div", { class: "header-right" }, [chip, refresh])
  ]);

  const view = el("main", { class: "view", id: "view" });

  const nav = el("nav", { class: "nav", "aria-label": "Navegación principal" },
    NAV_ITEMS.map((item) => {
      const active = item.path === activePath;
      const btn = el("button", {
        class: `nav-item ${active ? "active" : ""}`,
        type: "button",
        "aria-current": active ? "page" : "false",
        onClick: () => {
          if (router.getPath() !== item.path) router.navigate(item.path);
        }
      }, [
        el("span", { class: "nav-icon" }, [icon(item.iconName)]),
        el("span", { class: "nav-label", text: item.label })
      ]);
      return btn;
    })
  );

  root.appendChild(el("div", { class: "app-shell" }, [header, view, nav]));

  return { view, header, nav };
}

export function viewHead({ title, subtitle, action = null }) {
  return el("div", { class: "view-head" }, [
    el("div", {}, [
      el("h1", { text: title }),
      el("p", { text: subtitle })
    ]),
    action
  ]);
}

export function statusArea() {
  const node = el("div");

  node.render = () => {
    node.innerHTML = "";
    const st = store.state;
    if (st.error) node.appendChild(el("div", { class: "error", role: "alert", text: st.error }));
    else if (st.loading) node.appendChild(el("div", { class: "card loading-card" }, [
      el("div", { class: "skel", style: "width:60%" }),
      el("div", { class: "skel" }),
      el("div", { class: "skel", style: "width:80%" })
    ]));
  };

  node.render();
  return node;
}

export async function ensureData() {
  if (!store.state.household && store.state.session) {
    await store.loadHouseholdAndItems({ forceResetCheck: true });
  }
}
