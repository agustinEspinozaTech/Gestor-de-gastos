/**
 * Responsabilidad: vista "Diario".
 * - Explica el cálculo del diario compartido
 * - Permite editar dailyAdjustment (entero, puede ser negativo)
 */

import { store } from "../state/store.js";
import { el, button, card, field, input, notice, showToast } from "../ui/components.js";
import { mountShell, viewHead, statusArea, ensureData } from "../ui/shell.js";
import { formatARSWithPrefix, parseARS } from "../utils/format.js";
import { DAILY_TARGET_ARS } from "../config.js";

export async function renderDailyPage(root, router) {
  const { view } = mountShell(root, router, "/daily");

  const stateArea = statusArea();
  const contentArea = el("div", { class: "grid" });

  view.appendChild(viewHead({
    title: "Diario",
    subtitle: "Ajuste del diario compartido del hogar"
  }));
  view.appendChild(stateArea);
  view.appendChild(contentArea);

  function renderContent() {
    contentArea.innerHTML = "";

    const household = store.state.household;
    if (!household) {
      contentArea.appendChild(card([el("p", { text: "No hay hogar cargado. Usá el botón Actualizar del encabezado." })]));
      return;
    }

    const { dailyBase, dailyAdjustment, dailyRemaining, daysLeft } = store.computeTotals();

    const adjInput = input({
      value: String(dailyAdjustment),
      inputMode: "numeric",
      placeholder: "Ej: -5000"
    });

    const form = el("form", { class: "form" }, [
      notice(`Base = ${formatARSWithPrefix(DAILY_TARGET_ARS)} × ${daysLeft} días restantes incluyendo hoy. Luego se suma el ajuste.`),
      el("div", { class: "formula-box" }, [
        el("div", { class: "formula-row" }, [
          el("span", { text: "Diario base" }),
          el("strong", { text: formatARSWithPrefix(dailyBase) })
        ]),
        el("div", { class: "formula-row" }, [
          el("span", { text: "Ajuste" }),
          el("strong", { text: formatARSWithPrefix(dailyAdjustment) })
        ]),
        el("div", { class: "formula-row result" }, [
          el("span", { text: "Resultado" }),
          el("strong", { text: formatARSWithPrefix(dailyRemaining) })
        ])
      ]),
      field("Ajuste (puede ser negativo)", adjInput, "Ejemplo: -50000 si ya gastaron de más, o 20000 si quieren aflojar menos."),
      el("div", { class: "modal-actions" }, [
        button("Guardar", { variant: "primary", iconName: "check", type: "submit" })
      ])
    ]);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      await store.updateDailyAdjustment(parseARS(adjInput.value));
      renderContent();
      if (!store.state.error) {
        showToast("Diario guardado.");
        router.navigate("/home");
      }
    });

    contentArea.appendChild(card([form]));
  }

  const unsub = store.subscribe(() => {
    stateArea.render();
    renderContent();
  });

  await ensureData();
  stateArea.render();
  renderContent();

  root._cleanup = () => unsub();
}
