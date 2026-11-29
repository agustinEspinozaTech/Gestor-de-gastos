/**
 * Responsabilidad: vista "Compras".
 * - Progreso del mes, alta/edición de productos y compras parciales
 * - Filtro por estado sin salir de la vista
 */

import { store } from "../state/store.js";
import { el, button, card, iconButton, emptyState, segmented, sectionHead, progressBar, showToast } from "../ui/components.js";
import { icon } from "../ui/icons.js";
import { mountShell, viewHead, statusArea, ensureData } from "../ui/shell.js";
import { formModal } from "../ui/formModal.js";

const FILTERS = [
  { key: "all", label: "Todas" },
  { key: "pending", label: "Pendientes" },
  { key: "done", label: "Completas" }
];

function isDone(it) {
  return it.targetQty > 0 && it.purchasedQty >= it.targetQty;
}

export async function renderShoppingPage(root, router) {
  let filter = "all";
  const { view } = mountShell(root, router, "/shopping");

  const stateArea = statusArea();
  const progressArea = el("div");
  const filterArea = el("div");
  const listArea = el("div");

  view.appendChild(viewHead({
    title: "Lista de compras",
    subtitle: "Productos y cantidades del mes",
    action: button("Agregar producto", { variant: "primary", iconName: "plus", onClick: openAddModal })
  }));
  view.appendChild(stateArea);
  view.appendChild(progressArea);
  view.appendChild(filterArea);
  view.appendChild(listArea);

  function openAddModal() {
    formModal({
      title: "Agregar producto",
      submitLabel: "Agregar",
      fields: [
        { name: "name", label: "Producto", placeholder: "Ej: Pasta" },
        {
          name: "targetQty", label: "Cantidad total del mes", inputMode: "numeric", placeholder: "Ej: 5",
          help: "Después vas marcando las compras parciales."
        }
      ],
      onSubmit: async ({ name, targetQty }) => {
        await store.addShoppingItem({ name, targetQty: Math.trunc(Number(targetQty)) });
        return !store.state.error;
      }
    });
  }

  function openEditModal(item) {
    formModal({
      title: "Editar producto",
      fields: [
        { name: "name", label: "Producto", value: item.name },
        {
          name: "targetQty", label: "Cantidad total del mes", value: String(item.targetQty), inputMode: "numeric",
          help: "Si bajás la cantidad por debajo de lo comprado, se ajusta automáticamente."
        }
      ],
      onSubmit: async ({ name, targetQty }) => {
        await store.updateShoppingItem(item.id, { name, targetQty: Math.trunc(Number(targetQty)) });
        return !store.state.error;
      }
    });
  }

  function openPurchaseModal(item) {
    const remaining = Math.max(0, item.targetQty - item.purchasedQty);
    formModal({
      title: "Registrar compra",
      submitLabel: "Registrar",
      fields: [{
        name: "qty", label: "Comprar ahora (cantidad)", inputMode: "numeric",
        placeholder: `Ej: 2 (faltan ${remaining})`,
        help: `Compradas: ${item.purchasedQty} de ${item.targetQty}. Faltan: ${remaining}.`
      }],
      onSubmit: async ({ qty }) => {
        await store.recordPurchase(item.id, Math.trunc(Number(qty)));
        return !store.state.error;
      }
    });
  }

  function renderProgress() {
    const items = store.state.shoppingItems || [];
    const purchased = items.reduce((acc, it) => acc + it.purchasedQty, 0);
    const target = items.reduce((acc, it) => acc + it.targetQty, 0);
    const pct = target > 0 ? Math.min(100, Math.round((purchased / target) * 100)) : 0;

    progressArea.innerHTML = "";
    progressArea.appendChild(card([
      el("div", { class: "progress-head" }, [
        el("div", { class: "progress-title" }, [icon("cart"), el("span", { text: "Progreso del mes" })]),
        el("strong", { text: `${purchased} / ${target}` })
      ]),
      progressBar(purchased, target),
      el("div", { class: "progress-hint", text: `${pct}% de la lista comprada` })
    ]));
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
    const items = (store.state.shoppingItems || []).filter((it) => {
      if (filter === "pending") return !isDone(it);
      if (filter === "done") return isDone(it);
      return true;
    });

    listArea.appendChild(sectionHead("Productos", `${items.length} ${items.length === 1 ? "producto" : "productos"}`));

    if (!store.state.loading && items.length === 0) {
      listArea.appendChild(card([
        emptyState({
          name: "inbox",
          title: filter === "all" ? "La lista está vacía" : "Nada en este filtro",
          text: filter === "all"
            ? "Agregá productos con su cantidad total y marcá las compras parciales."
            : "Probá con otro filtro o sumá un producto.",
          action: button("Agregar producto", { variant: "primary", iconName: "plus", onClick: openAddModal })
        })
      ]));
      return;
    }

    const list = el("div", { class: "list" });
    for (const it of items) {
      const remaining = Math.max(0, it.targetQty - it.purchasedQty);
      const done = isDone(it);

      const plus1 = iconButton({
        name: "plus", label: `Sumar 1 a ${it.name}`,
        onClick: async () => {
          await store.recordPurchase(it.id, 1);
          if (!store.state.error) showToast("Compra registrada.");
        }
      });

      const buyN = iconButton({
        name: "cart", label: `Registrar compra de ${it.name}`,
        onClick: () => openPurchaseModal(it)
      });

      const edit = iconButton({ name: "edit", label: `Editar ${it.name}`, onClick: () => openEditModal(it) });

      const del = iconButton({
        name: "trash", label: `Eliminar ${it.name}`, variant: "danger",
        onClick: async () => {
          if (!confirm(`Eliminar "${it.name}"?`)) return;
          await store.removeShoppingItem(it.id);
        }
      });

      list.appendChild(el("div", { class: "row" }, [
        el("div", { class: "left grow" }, [
          el("div", { class: "name", text: it.name }),
          el("div", { class: "meta", text: `${it.purchasedQty} de ${it.targetQty} · Faltan ${remaining}` }),
          el("div", { class: "row-progress" }, [progressBar(it.purchasedQty, it.targetQty)])
        ]),
        el("div", { class: "right" }, [
          el("span", { class: `badge ${done ? "paid" : "pending"}`, text: done ? "Completo" : "Pendiente" }),
          plus1, buyN, edit, del
        ])
      ]));
    }
    listArea.appendChild(card([list]));
  }

  function repaint() {
    stateArea.render();
    renderProgress();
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
