/**
 * Responsabilidad: vista "Fondos".
 * - Saldos: saldos derivados por cajita y participación
 * - Movimientos: historial de entradas y salidas con filtros por mes y destino
 */

import { reservesStore } from "../state/reservesStore.js";
import {
  el, button, iconButton, card, errorBox, emptyState,
  segmented, sectionHead, progressBar, skeletonLines, showToast
} from "../ui/components.js";
import { mountShell, viewHead } from "../ui/shell.js";
import { formModal } from "../ui/formModal.js";
import { formatARSWithPrefix, parseARS } from "../utils/format.js";
import { getMonthId } from "../utils/date.js";

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "2-digit" })
    .format(d).replace(".", "");
}

export async function renderReservesPage(root, router) {
  let tab = "positions";
  let movementMonth = "all";
  let movementVault = "all";
  let showInactive = false;

  const { view } = mountShell(root, router, "/reserves");

  const stateBox = el("div");
  const statsArea = el("div", { class: "stat-strip" });
  const tabsArea = el("div");
  const contentArea = el("div");

  const actions = el("div", { class: "header-actions" }, [
    button("Actualizar", {
      variant: "ghost", iconName: "refresh",
      onClick: async () => {
        await reservesStore.load();
        if (!reservesStore.state.error) showToast("Fondos actualizados.");
      }
    }),
    button("Crear cajita", { variant: "primary", iconName: "plus", onClick: () => openVaultModal() })
  ]);

  view.appendChild(viewHead({ title: "Fondos", subtitle: "Saldos y movimientos del hogar", action: actions }));
  view.appendChild(stateBox);
  view.appendChild(statsArea);
  view.appendChild(tabsArea);
  view.appendChild(contentArea);

  function renderState() {
    stateBox.innerHTML = "";
    const st = reservesStore.state;
    if (st.error) stateBox.appendChild(errorBox(st.error));
    else if (st.loading) stateBox.appendChild(card([skeletonLines(3)]));
  }

  function openVaultModal(v = null) {
    const common = [
      {
        name: "label", label: "Nombre de la cajita", value: v?.label || "", placeholder: "Ej: Disponible",
        help: "Así se va a ver en la lista. Podés cambiarlo cuando quieras."
      },
      {
        name: "groupCode", label: "Plataforma", value: v?.groupCode || "", placeholder: "Ej: P1",
        help: "Las cajitas con la misma plataforma se suman en un total."
      },
      { name: "position", label: "Orden en la lista", value: String(v?.position ?? 0), inputMode: "numeric" },
      {
        name: "opening", label: "Monto que ya tenés", value: String(v?.opening ?? 0), inputMode: "numeric",
        help: "Ej: 85000. No hace falta cargarlo como movimiento."
      },
      {
        name: "active", label: "Mostrar cajita", type: "select", value: v ? String(v.active) : "true",
        options: [{ value: "true", label: "Sí" }, { value: "false", label: "No" }]
      }
    ];

    const fields = v
      ? common
      : [{
        name: "code", label: "Clave corta", placeholder: "Ej: A1",
        help: "Identificador fijo. No se cambia y lo usan los movimientos."
      }, ...common];

    formModal({
      title: v ? "Editar cajita" : "Crear cajita",
      submitLabel: v ? "Guardar" : "Crear",
      fields,
      onSubmit: async (values) => {
        const patch = {
          label: values.label,
          groupCode: values.groupCode,
          position: parseARS(values.position),
          opening: parseARS(values.opening),
          active: values.active === "true"
        };

        if (v) await reservesStore.updateVault(v.id, patch);
        else await reservesStore.addVault({ code: values.code, ...patch });

        if (reservesStore.state.error) throw new Error(reservesStore.state.error);
        return true;
      }
    });
  }

  function openMovementModal(vaultCode = "") {
    const vaults = reservesStore.state.vaults.filter(v => v.active);
    if (!vaults.length) {
      showToast("Creá un destino antes de registrar movimientos.");
      return;
    }

    formModal({
      title: "Sumar o restar plata",
      submitLabel: "Guardar",
      fields: [
        {
          name: "vaultCode", label: "Cajita", type: "select",
          value: vaultCode || vaults[0].code,
          options: vaults.map(v => ({ value: v.code, label: `${v.code} · ${v.label || v.code}` }))
        },
        { name: "amount", label: "Monto", inputMode: "numeric", placeholder: "Ej: 20000" },
        {
          name: "direction", label: "Qué querés hacer", type: "select", value: "in",
          options: [{ value: "in", label: "Sumar plata" }, { value: "out", label: "Restar o ajustar" }]
        },
        { name: "note", label: "Detalle", placeholder: "Opcional" }
      ],
      onSubmit: async (values) => {
        await reservesStore.addMovement({
          vaultCode: values.vaultCode,
          amount: parseARS(values.amount),
          direction: values.direction,
          note: values.note
        });
        if (reservesStore.state.error) throw new Error(reservesStore.state.error);
        return true;
      }
    });
  }

  function renderStats() {
    const { total, inMonth, outMonth } = reservesStore.totals();
    statsArea.innerHTML = "";

    const stats = [
      { label: "Total de fondos", value: formatARSWithPrefix(total), tone: "" },
      { label: "Sumado este mes", value: formatARSWithPrefix(inMonth), tone: "good" },
      { label: "Restado este mes", value: formatARSWithPrefix(outMonth), tone: "warn" }
    ];

    for (const s of stats) {
      statsArea.appendChild(el("div", { class: "stat" }, [
        el("span", { class: "stat-label", text: s.label }),
        el("strong", { class: `stat-value ${s.tone}`, text: s.value })
      ]));
    }
  }

  function renderTabs() {
    tabsArea.innerHTML = "";
    tabsArea.appendChild(segmented({
      active: tab,
      items: [{ key: "positions", label: "Saldos" }, { key: "movements", label: "Movimientos" }],
      onChange: (key) => { tab = key; repaint(); }
    }));
  }

  function vaultRow(v, balance, total) {
    const share = total > 0 ? Math.max(0, Math.round((balance / total) * 100)) : 0;

    const edit = iconButton({
      name: "edit", label: `Editar cajita ${v.code}`,
      onClick: () => openVaultModal(v)
    });

    const del = iconButton({
      name: "trash", label: `Eliminar cajita ${v.code}`, variant: "danger",
      onClick: async () => {
        if (!confirm(`Eliminar el destino "${v.code}"?`)) return;
        await reservesStore.removeVault(v.id);
        if (reservesStore.state.error) showToast(reservesStore.state.error);
      }
    });

    return el("div", { class: `reserve-row ${v.active ? "" : "inactive"}` }, [
      el("div", { class: "reserve-info" }, [
        el("div", { class: "reserve-line" }, [
          el("span", { class: "reserve-code", text: v.code }),
          el("strong", { class: "reserve-label", text: v.label || v.code }),
          v.active ? null : el("span", { class: "badge pending", text: "Oculta" })
        ]),
        el("div", { class: "reserve-meta", text: `Orden ${v.position} · ${share}% del total` }),
        progressBar(balance, total)
      ]),
      el("div", { class: "reserve-side" }, [
        el("strong", { class: "reserve-balance", text: formatARSWithPrefix(balance) }),
        el("div", { class: "reserve-actions" }, [
          button("Sumar / restar", {
            variant: "good sm", iconName: "plus",
            onClick: () => openMovementModal(v.code)
          }),
          button("Ver movimientos", {
            variant: "ghost sm", iconName: "clock",
            onClick: () => {
              movementVault = v.code;
              movementMonth = "all";
              tab = "movements";
              repaint();
            }
          }),
          edit, del
        ])
      ])
    ]);
  }

  function renderPositions() {
    contentArea.innerHTML = "";

    const { vaults } = reservesStore.state;
    const { balances, total, activeCount } = reservesStore.totals();
    const inactive = vaults.filter(v => !v.active).length;
    const visible = vaults.filter(v => showInactive || v.active);

    contentArea.appendChild(sectionHead("Cajitas", `${activeCount} visibles`));

    if (inactive) {
      contentArea.appendChild(el("div", { class: "center-actions" }, [
        button(showInactive ? "Ocultar cajitas ocultas" : "Mostrar cajitas ocultas", {
          variant: "ghost sm",
          onClick: () => { showInactive = !showInactive; repaint(); }
        })
      ]));
    }

    if (!reservesStore.state.loading && visible.length === 0) {
      contentArea.appendChild(card([
        emptyState({
          name: "inbox",
          title: "Todavía no hay cajitas",
          text: "Creá una para separar tu dinero. Después podés sumarle o restarle plata.",
          action: button("Crear cajita", { variant: "primary", iconName: "plus", onClick: () => openVaultModal() })
        })
      ]));
      return;
    }

    const groups = new Map();
    for (const v of visible) {
      const key = v.groupCode || "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(v);
    }

    for (const [groupCode, items] of groups) {
      const groupTotal = items.reduce((a, v) => a + balances[v.code], 0);
      const box = el("div", { class: "reserve-group" }, [
        el("div", { class: "reserve-group-head" }, [
          el("strong", { text: groupCode ? `Plataforma: ${groupCode}` : "Sin plataforma" }),
          el("span", { text: `Total: ${formatARSWithPrefix(groupTotal)}` })
        ])
      ]);
      for (const v of items) box.appendChild(vaultRow(v, balances[v.code], total));
      contentArea.appendChild(box);
    }

    contentArea.appendChild(el("div", { class: "center-actions" }, [
      button("Crear cajita", { variant: "primary", iconName: "plus", onClick: () => openVaultModal() })
    ]));
  }

  function renderMovements() {
    contentArea.innerHTML = "";

    const { vaults, movements } = reservesStore.state;
    const months = new Set([getMonthId(new Date()), ...movements.map(m => m.monthId).filter(Boolean)]);

    const monthSelect = el("select", { class: "select" }, [
      el("option", { value: "all", text: "Todos los meses" }),
      ...[...months].sort().reverse().map(m => el("option", { value: m, text: m }))
    ]);
    monthSelect.value = movementMonth;
    monthSelect.addEventListener("change", () => { movementMonth = monthSelect.value; repaint(); });

    const vaultSelect = el("select", { class: "select" }, [
      el("option", { value: "all", text: "Todas las cajitas" }),
      ...vaults.map(v => el("option", { value: v.code, text: `${v.code} · ${v.label || v.code}` }))
    ]);
    vaultSelect.value = movementVault;
    vaultSelect.addEventListener("change", () => { movementVault = vaultSelect.value; repaint(); });

    contentArea.appendChild(el("div", { class: "filters-row" }, [monthSelect, vaultSelect]));

    const list = movements.filter(m => {
      if (movementMonth !== "all" && m.monthId !== movementMonth) return false;
      if (movementVault !== "all" && m.vaultCode !== movementVault) return false;
      return true;
    });

    contentArea.appendChild(sectionHead("Movimientos registrados", `${list.length} ${list.length === 1 ? "movimiento" : "movimientos"}`));

    if (!reservesStore.state.loading && list.length === 0) {
      contentArea.appendChild(card([
        emptyState({
          name: "inbox",
          title: "No hay movimientos",
          text: "Sumá o restá plata para empezar.",
          action: button("Sumar / restar", { variant: "primary", iconName: "plus", onClick: () => openMovementModal() })
        })
      ]));
      return;
    }

    const rows = el("div", { class: "list" });
    for (const m of list) {
      const del = iconButton({
        name: "trash", label: "Eliminar movimiento", variant: "danger",
        onClick: async () => {
          if (!confirm("Eliminar este movimiento?")) return;
          await reservesStore.removeMovement(m.id);
          if (reservesStore.state.error) showToast(reservesStore.state.error);
        }
      });

      rows.appendChild(el("div", { class: "movement-row" }, [
        el("div", { class: "left" }, [
          el("strong", { text: m.vaultCode }),
          el("div", {
            class: "meta",
            text: `${formatDate(m.createdAt)} · ${m.note || (m.direction === "in" ? "Suma" : "Resta")}`
          })
        ]),
        el("div", { class: "right" }, [
          el("strong", {
            class: `movement-amount ${m.direction}`,
            text: `${m.direction === "in" ? "+" : "−"} ${formatARSWithPrefix(m.amount)}`
          }),
          del
        ])
      ]));
    }

    contentArea.appendChild(card([rows]));
    contentArea.appendChild(el("div", { class: "center-actions" }, [
      button("Sumar / restar", { variant: "primary", iconName: "plus", onClick: () => openMovementModal() })
    ]));
  }

  function repaint() {
    renderState();
    renderStats();
    renderTabs();
    if (tab === "positions") renderPositions();
    else renderMovements();
  }

  const unsub = reservesStore.subscribe(() => {
    repaint();
    if (reservesStore.state.info) showToast(reservesStore.state.info);
  });

  await reservesStore.load();
  repaint();

  root._cleanup = () => unsub();
}
