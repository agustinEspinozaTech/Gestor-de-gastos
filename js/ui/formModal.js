/**
 * Responsabilidad: modal de formulario reutilizable.
 * Construye campos, maneja el submit y cierra el modal cuando la acción termina bien.
 */

import { el, button, field, errorBox, createModal } from "./components.js";
import { store } from "../state/store.js";

export function formModal({ title, fields = [], submitLabel = "Guardar", onSubmit }) {
  const controls = {};

  const rows = fields.map((f) => {
    let control;
    if (f.type === "select") {
      control = el("select", { class: "select" },
        (f.options || []).map(o => el("option", { value: o.value, text: o.label }))
      );
      control.value = f.value ?? "";
    } else {
      control = el("input", {
        class: "input",
        type: f.type || "text",
        value: f.value ?? "",
        placeholder: f.placeholder || "",
        inputmode: f.inputMode || undefined,
        autocomplete: f.autocomplete || "off"
      });
    }
    controls[f.name] = control;
    return field(f.label, control, f.help || "");
  });

  const errorSlot = el("div");
  const submitBtn = button(submitLabel, { variant: "primary", type: "submit" });

  const form = el("form", { class: "form" }, [
    ...rows,
    errorSlot,
    el("div", { class: "modal-actions" }, [
      button("Cancelar", { variant: "ghost", onClick: () => modal.close() }),
      submitBtn
    ])
  ]);

  const modal = createModal({ title, content: form });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorSlot.innerHTML = "";
    submitBtn.disabled = true;

    const values = {};
    for (const [key, control] of Object.entries(controls)) values[key] = control.value;

    try {
      const ok = await onSubmit(values);
      if (ok !== false) modal.close();
      else if (store.state.error) errorSlot.appendChild(errorBox(store.state.error));
    } catch (err) {
      errorSlot.appendChild(errorBox(err?.message || "No se pudo guardar."));
    } finally {
      submitBtn.disabled = false;
    }
  });

  modal.open();

  const first = Object.values(controls)[0];
  if (first && typeof first.focus === "function") requestAnimationFrame(() => first.focus());

  return modal;
}
