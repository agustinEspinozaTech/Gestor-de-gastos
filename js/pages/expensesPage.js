/**
 * Responsabilidad: vista "Gastos".
 * - Alta, edición, borrado y cambio de estado de pago (pagado <-> pendiente) de los ítems del mes
 * - Filtro por estado sin salir de la vista
 */

import { store } from "../state/store.js";
import { el, button, card, iconButton, emptyState, segmented, sectionHead, showToast } from "../ui/components.js";
import { mountShell, viewHead, statusArea, ensureData } from "../ui/shell.js";
import { formModal } from "../ui/formModal.js";
import { formatARSWithPrefix, parseARS } from "../utils/format.js";

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Pendientes" },
  { key: "paid", label: "Pagados" }
];

export async function renderExpensesPage(root, router) {
  let filter = "all";
  const { view } = mountShell(root, router, "/expenses");

  const stateArea = statusArea();
  const statsArea = el("div", { class: "stat-strip" });
  const filterArea = el("div");
  const listArea = el("div");

  view.appendChild(viewHead({
    title: "Gastos",
    subtitle: "Ítems fijos del mes",
    action: button("Agregar gasto", { variant: "primary", iconName: "plus", onClick: openAddModal })
  }));
  view.appendChild(stateArea);
  view.appendChild(statsArea);
  view.appendChild(filterArea);
  view.appendChild(listArea);

  function openAddModal() {
    formModal({
      title: "Agregar gasto",
      submitLabel: "Guardar gasto",
      fields: [
        { name: "name", label: "Nombre", placeholder: "Ej: Internet" },
        {
          name: "amount", label: "Monto (ARS)", inputMode: "numeric", placeholder: "Ej: 25000",
          help: "Sin decimales. Podés escribir separadores y se normaliza."
        }
      ],
      onSubmit: async ({ name, amount }) => {
        await store.addItem({ name, amount: parseARS(amount) });
        return !store.state.error;
      }
    });
  }

  function openEditModal(item) {
    formModal({
      title: "Editar gasto",
      fields: [
        { name: "name", label: "Nombre", value: item.name },
        { name: "amount", label: "Monto (ARS)", value: String(item.amount), inputMode: "numeric" }
      ],
      onSubmit: async ({ name, amount }) => {
        await store.updateItem(item.id, { name, amount: parseARS(amount) });
        return !store.state.error;
      }
    });
  }

  function renderStats() {
    const { total, pending } = store.computeTotals();
    const paid = total - pending;

    statsArea.innerHTML = "";
    const stats = [
      { label: "Total", value: formatARSWithPrefix(total), tone: "" },
      { label: "Pagado", value: formatARSWithPrefix(paid), tone: "good" },
      { label: "Pendiente", value: formatARSWithPrefix(pending), tone: "warn" }
    ];
    for (const s of stats) {
      statsArea.appendChild(el("div", { class: "stat" }, [
        el("span", { class: "stat-label", text: s.label }),
        el("strong", { class: `stat-value ${s.tone}`, text: s.value })
      ]));
    }
  }

  function renderFilter() {
    filterArea.innerHTML = "";
    filterArea.appendChild(segmented({
      active: filter,
      items: FILTERS,
      onChange: (key) => { filter = key; repaint(); }
    }));
  }

  function renderList() {
    listArea.innerHTML = "";
    const items = (store.state.items || []).filter((it) => {
      if (filter === "pending") return !it.isPaid;
      if (filter === "paid") return it.isPaid;
      return true;
    });

    listArea.appendChild(sectionHead("Ítems del mes", `${items.length} ${items.length === 1 ? "ítem" : "ítems"}`));

    if (!store.state.loading && items.length === 0) {
      listArea.appendChild(card([
        emptyState({
          name: "inbox",
          title: filter === "all" ? "Todavía no hay gastos" : "Nada en este filtro",
          text: filter === "all"
            ? "Agregá el primer ítem para empezar a ordenar el mes."
            : "Probá con otro filtro o agregá un gasto nuevo.",
          action: button("Agregar gasto", { variant: "primary", iconName: "plus", onClick: openAddModal })
        })
      ]));
      return;
    }

    const list = el("div", { class: "list" });
    for (const it of items) {
      const payToggle = button(it.isPaid ? "Volver a pendiente" : "Marcar pagado", {
        variant: it.isPaid ? "ghost" : "good",
        className: "sm pay-toggle",
        iconName: it.isPaid ? "undo" : "check",
        onClick: async () => {
          const next = await store.toggleItemPayment(it.id);
          if (next === null) return;
          showToast(next ? "Gasto marcado como pagado." : "Gasto volvió a pendiente.");
        }
      });

      const edit = iconButton({
        name: "edit", label: `Editar ${it.name}`,
        onClick: () => openEditModal(it)
      });

      const del = iconButton({
        name: "trash", label: `Eliminar ${it.name}`, variant: "danger",
        onClick: async () => {
          if (!confirm(`Eliminar "${it.name}"?`)) return;
          await store.removeItem(it.id);
        }
      });

      list.appendChild(el("div", { class: "row" }, [
        el("div", { class: "left" }, [
          el("div", { class: "name", text: it.name }),
          el("div", { class: "meta", text: formatARSWithPrefix(it.amount) })
        ]),
        el("div", { class: "right" }, [
          el("span", { class: `badge ${it.isPaid ? "paid" : "pending"}`, text: it.isPaid ? "Pagado" : "Pendiente" }),
          payToggle, edit, del
        ])
      ]));
    }
    listArea.appendChild(card([list]));
  }

  function repaint() {
    stateArea.render();
    renderStats();
    renderFilter();
    renderList();
  }

  const unsub = store.subscribe(() => {
    repaint();
    if (store.state.info) showToast(store.state.info);
  });

  await ensureData();
  repaint();

  root._cleanup = () => unsub();
}
