/**
 * Responsabilidad: vista "Resumen".
 * - Diario restante como tarjeta principal
 * - KPIs del mes, accesos rápidos y pendientes recientes
 */

import { store } from "../state/store.js";
import { el, button, card, emptyState, sectionHead, showToast } from "../ui/components.js";
import { icon } from "../ui/icons.js";
import { mountShell, viewHead, statusArea, ensureData } from "../ui/shell.js";
import { formatARSWithPrefix } from "../utils/format.js";
import { getMonthLabel } from "../utils/date.js";

export async function renderHomePage(root, router) {
  const { view } = mountShell(root, router, "/home");
  const monthLabel = getMonthLabel(new Date());

  const stateArea = statusArea();
  const heroArea = el("div");
  const payableArea = el("div");
  const kpiArea = el("div", { class: "kpi-grid" });
  const quickArea = el("div", { class: "grid cols-2" });
  const pendingArea = el("div");

  view.appendChild(viewHead({
    title: "Resumen",
    subtitle: `Todo lo de ${monthLabel} de un vistazo.`
  }));
  view.appendChild(stateArea);
  view.appendChild(heroArea);
  view.appendChild(payableArea);
  view.appendChild(el("div", { class: "section-head" }, [el("h2", { text: "Números del mes" })]));
  view.appendChild(kpiArea);
  view.appendChild(el("div", { class: "section-head" }, [el("h2", { text: "Accesos rápidos" })]));
  view.appendChild(quickArea);
  view.appendChild(pendingArea);

  function kpiCard({ name, label, value, hint, tone }) {
    return card([
      el("div", { class: "kpi-card" }, [
        el("div", { class: `kpi-icon ${tone}` }, [icon(name)]),
        el("div", { class: "kpi-label", text: label }),
        el("div", { class: "kpi-value", text: value }),
        el("div", { class: "kpi-hint", text: hint })
      ])
    ]);
  }

  function quickCard({ name, title, meta, path, tone }) {
    return el("button", {
      class: `quick-card ${tone}`,
      type: "button",
      onClick: () => router.navigate(path)
    }, [
      el("div", { class: "quick-icon" }, [icon(name)]),
      el("div", { class: "quick-copy" }, [
        el("strong", { text: title }),
        el("span", { text: meta })
      ]),
      el("div", { class: "quick-arrow" }, [icon("arrow")])
    ]);
  }

  function repaint() {
    stateArea.render();

    const totals = store.computeTotals();
    const { total, pending, daysLeft, dailyBase, dailyAdjustment, dailyRemaining } = totals;
    const shopping = store.state.shoppingItems || [];
    const shoppingPending = shopping.filter(it => it.purchasedQty < it.targetQty).length;
    const pct = dailyBase > 0 ? Math.min(100, Math.max(0, Math.round((dailyRemaining / dailyBase) * 100))) : 0;

    heroArea.innerHTML = "";
    heroArea.appendChild(el("div", { class: `hero-card ${pct < 25 ? "low" : ""}` }, [
      el("div", { class: "hero-ring", style: `--p:${pct}` }, [
        el("div", { class: "hero-ring-inner" }, [
          el("strong", { text: String(daysLeft) }),
          el("span", { text: "días" })
        ])
      ]),
      el("div", { class: "hero-copy" }, [
        el("div", { class: "eyebrow" }, [icon("spark"), el("span", { text: "Diario restante" })]),
        el("div", { class: "hero-value", text: formatARSWithPrefix(dailyRemaining) }),
        el("div", { class: "hero-hint", text: `Base ${formatARSWithPrefix(dailyBase)} · Ajuste ${formatARSWithPrefix(dailyAdjustment)}` }),
        button("Ajustar diario", {
          variant: "light",
          iconName: "sliders",
          onClick: () => router.navigate("/daily")
        })
      ])
    ]));

    payableArea.innerHTML = "";
    payableArea.appendChild(el("div", { class: "card payable-card" }, [
      el("div", { class: "payable-top" }, [
        el("div", { class: "payable-icon" }, [icon("wallet")]),
        el("div", { class: "payable-label", text: "Pendiente total por pagar" })
      ]),
      el("div", { class: "payable-value", text: formatARSWithPrefix(pending + dailyRemaining) }),
      el("div", { class: "payable-breakdown" }, [
        el("span", { text: `Gastos pendientes: ${formatARSWithPrefix(pending)}` }),
        el("span", { text: `Diario restante: ${formatARSWithPrefix(dailyRemaining)}` })
      ])
    ]));

    kpiArea.innerHTML = "";
    kpiArea.appendChild(kpiCard({
      name: "wallet", label: "Total del mes", value: formatARSWithPrefix(total),
      hint: "Pagados + pendientes", tone: "blue"
    }));
    kpiArea.appendChild(kpiCard({
      name: "clock", label: "Gastos pendientes", value: formatARSWithPrefix(pending),
      hint: "Falta pagar", tone: "amber"
    }));
    kpiArea.appendChild(kpiCard({
      name: "cart", label: "Compras pendientes", value: String(shoppingPending),
      hint: `${shopping.length} productos en la lista`, tone: "mint"
    }));

    quickArea.innerHTML = "";
    quickArea.appendChild(quickCard({
      name: "receipt", title: "Gastos", meta: `${store.state.items.length} ítems del mes`,
      path: "/expenses", tone: "blue"
    }));
    quickArea.appendChild(quickCard({
      name: "cart", title: "Lista de compras", meta: `${shoppingPending} por comprar`,
      path: "/shopping", tone: "mint"
    }));

    pendingArea.innerHTML = "";
    const pendingItems = (store.state.items || []).filter(it => !it.isPaid).slice(0, 3);

    pendingArea.appendChild(sectionHead("Pendientes del mes", pendingItems.length ? "Primeros 3" : ""));
    if (!pendingItems.length) {
      pendingArea.appendChild(card([
        emptyState({
          name: "check",
          title: "Todo al día",
          text: "No hay gastos pendientes de pago."
        })
      ]));
      return;
    }

    const list = el("div", { class: "list compact" });
    for (const it of pendingItems) {
      list.appendChild(el("div", { class: "row" }, [
        el("div", { class: "left" }, [
          el("div", { class: "name", text: it.name }),
          el("div", { class: "meta", text: "Pendiente" })
        ]),
        el("div", { class: "right" }, [
          el("strong", { class: "amount", text: formatARSWithPrefix(it.amount) })
        ])
      ]));
    }
    pendingArea.appendChild(card([list]));
    pendingArea.appendChild(el("div", { class: "center-actions" }, [
      button("Ver todos los gastos", {
        variant: "ghost",
        iconName: "arrow",
        onClick: () => router.navigate("/expenses")
      })
    ]));
  }

  const unsub = store.subscribe(() => {
    repaint();
    if (store.state.info) showToast(store.state.info);
  });

  await ensureData();
  repaint();

  root._cleanup = () => unsub();
}
