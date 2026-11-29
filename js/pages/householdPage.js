/**
 * Responsabilidad: vista "Hogar".
 * - Código compartido del hogar, datos del mes y cierre de sesión
 */

import { store } from "../state/store.js";
import { el, button, card, notice, showToast } from "../ui/components.js";
import { mountShell, viewHead, statusArea, ensureData } from "../ui/shell.js";
import { formatARSWithPrefix } from "../utils/format.js";
import { getMonthLabel } from "../utils/date.js";

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}

  try {
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand("copy");
    helper.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function renderHouseholdPage(root, router) {
  const { view } = mountShell(root, router, "/household");
  const stateArea = statusArea();
  const contentArea = el("div", { class: "grid" });

  view.appendChild(viewHead({ title: "Hogar", subtitle: "Tu cuenta y el código compartido" }));
  view.appendChild(stateArea);
  view.appendChild(contentArea);

  function renderContent() {
    contentArea.innerHTML = "";

    const session = store.getSession() || {};
    const code = session.householdCode || "-";
    const totals = store.computeTotals();

    const copyBtn = button("Copiar código", {
      variant: "primary",
      iconName: "copy",
      onClick: async () => {
        const ok = await copyText(code);
        showToast(ok ? "Código copiado." : "No se pudo copiar. Copialo manualmente.");
      }
    });

    contentArea.appendChild(card([
      el("div", { class: "section-head" }, [el("h2", { text: "Código de hogar" })]),
      el("div", { class: "code-box" }, [
        el("span", { text: code }),
        copyBtn
      ]),
      el("p", { class: "hint-block", text: "Compartilo con tu pareja para que pueda unirse desde Crear usuario → Unirme a un hogar existente." })
    ]));

    contentArea.appendChild(card([
      el("div", { class: "section-head" }, [el("h2", { text: "Tu cuenta" })]),
      el("div", { class: "detail-row" }, [
        el("span", { text: "Nombre" }),
        el("strong", { text: session.userName || "Usuario" })
      ]),
      el("div", { class: "detail-row" }, [
        el("span", { text: "Mes activo" }),
        el("strong", { text: getMonthLabel(new Date()) })
      ]),
      el("div", { class: "detail-row" }, [
        el("span", { text: "Ajuste del diario" }),
        el("strong", { text: formatARSWithPrefix(totals.dailyAdjustment) })
      ]),
      el("div", { class: "center-actions" }, [
        button("Editar diario", { variant: "ghost", iconName: "sliders", onClick: () => router.navigate("/daily") })
      ])
    ]));

    contentArea.appendChild(notice("El pin es simple y se guarda tal cual en la base. Usalo solo en este entorno privado."));

    contentArea.appendChild(el("div", { class: "card danger-zone" }, [
      el("div", {}, [
        el("strong", { text: "Cerrar sesión" }),
        el("p", { class: "hint-block", text: "Podés volver a entrar con tu email y pin." })
      ]),
      button("Cerrar sesión", {
        variant: "danger",
        iconName: "logout",
        onClick: async () => {
          await store.logout();
          router.navigate("/login");
        }
      })
    ]));
  }

  const unsub = store.subscribe(() => {
    stateArea.render();
    renderContent();
    if (store.state.info) showToast(store.state.info);
  });

  await ensureData();
  stateArea.render();
  renderContent();

  root._cleanup = () => unsub();
}
