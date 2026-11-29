/**
 * Responsabilidad: estado y acciones de la vista Fondos.
 * Aislado del store principal para no modificar el comportamiento de las vistas existentes.
 * El catálogo vive en Vaults y el historial en Movements; los saldos se derivan.
 */

import { listRecords, createRecord, updateRecord, deleteRecord } from "../api/airtable.js";
import { getSession } from "../storage/localSession.js";
import { getMonthId } from "../utils/date.js";

function esc(s) {
  return String(s).replace(/'/g, "''");
}

function orderVaults(a, b) {
  return a.position - b.position || a.code.localeCompare(b.code, "es");
}

class ReservesStore {
  constructor() {
    this.listeners = new Set();
    this.state = {
      vaults: [],
      movements: [],
      loading: false,
      error: "",
      info: ""
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setState(patch) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn(this.state);
  }

  setLoading(v) { this.setState({ loading: !!v }); }
  setError(msg) { this.setState({ error: msg || "" }); }
  setInfo(msg) { this.setState({ info: msg || "" }); }

  scope() {
    const code = getSession()?.householdCode;
    return code ? `{householdCode}='${esc(code)}'` : "";
  }

  async load() {
    const session = getSession();
    if (!session) return;

    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      const f = this.scope();

      const vaultRecs = await listRecords("Vaults", f, { maxRecords: 200 });
      const vaults = vaultRecs.map(r => ({
        id: r.id,
        code: String(r.fields?.code || "").trim(),
        label: String(r.fields?.label || "").trim(),
        groupCode: String(r.fields?.groupCode || "").trim(),
        position: Math.trunc(Number(r.fields?.position || 0)),
        opening: Math.trunc(Number(r.fields?.opening || 0)),
        active: r.fields?.active !== false
      })).filter(v => v.code).sort(orderVaults);

      const moveRecs = await listRecords("Movements", f, { maxRecords: 200 });
      const movements = moveRecs.map(r => ({
        id: r.id,
        vaultCode: String(r.fields?.vaultCode || "").trim(),
        amount: Math.trunc(Number(r.fields?.amount || 0)),
        direction: String(r.fields?.direction || "in") === "out" ? "out" : "in",
        monthId: String(r.fields?.monthId || ""),
        note: String(r.fields?.note || ""),
        createdAt: String(r.fields?.createdAt || "")
      })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

      this.setState({ vaults, movements });
    } catch (e) {
      this.setError(e.message || "No se pudieron cargar los fondos.");
    } finally {
      this.setLoading(false);
    }
  }

  balances() {
    const out = {};
    for (const v of this.state.vaults) out[v.code] = v.opening;
    for (const m of this.state.movements) {
      if (!(m.vaultCode in out)) continue;
      out[m.vaultCode] += m.direction === "in" ? m.amount : -m.amount;
    }
    return out;
  }

  totals() {
    const balances = this.balances();
    const total = Object.values(balances).reduce((a, b) => a + b, 0);
    const monthId = getMonthId(new Date());
    const inMonth = this.state.movements
      .filter(m => m.monthId === monthId && m.direction === "in")
      .reduce((a, m) => a + m.amount, 0);
    const outMonth = this.state.movements
      .filter(m => m.monthId === monthId && m.direction === "out")
      .reduce((a, m) => a + m.amount, 0);

    return {
      balances,
      total,
      inMonth,
      outMonth,
      activeCount: this.state.vaults.filter(v => v.active).length
    };
  }

  async addVault({ code, label, groupCode, position, opening, active }) {
    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      const session = getSession();
      if (!session) return;

      const nm = String(code || "").trim();
      if (!nm) throw new Error("El código es obligatorio.");
      if (this.state.vaults.some(v => v.code.toLowerCase() === nm.toLowerCase())) {
        throw new Error("Ese código ya existe.");
      }

      const rec = await createRecord("Vaults", {
        householdCode: session.householdCode,
        code: nm,
        label: String(label || "").trim(),
        groupCode: String(groupCode || "").trim(),
        position: Math.trunc(Number(position || 0)),
        opening: Math.trunc(Number(opening || 0)),
        active: active !== false,
        updatedAt: new Date().toISOString()
      });

      const vault = {
        id: rec.id,
        code: nm,
        label: String(label || "").trim(),
        groupCode: String(groupCode || "").trim(),
        position: Math.trunc(Number(position || 0)),
        opening: Math.trunc(Number(opening || 0)),
        active: active !== false
      };

      this.setState({ vaults: [...this.state.vaults, vault].sort(orderVaults) });
      this.setInfo("Cajita creada.");
    } catch (e) {
      this.setError(e.message || "No se pudo agregar el destino.");
    } finally {
      this.setLoading(false);
    }
  }

  async updateVault(id, fields) {
    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      await updateRecord("Vaults", id, {
        ...fields,
        updatedAt: new Date().toISOString()
      });

      const vaults = this.state.vaults.map(v => {
        if (v.id !== id) return v;
        return {
          ...v,
          label: "label" in fields ? String(fields.label || "").trim() : v.label,
          groupCode: "groupCode" in fields ? String(fields.groupCode || "").trim() : v.groupCode,
          position: "position" in fields ? Math.trunc(Number(fields.position || 0)) : v.position,
          opening: "opening" in fields ? Math.trunc(Number(fields.opening || 0)) : v.opening,
          active: "active" in fields ? fields.active !== false : v.active
        };
      }).sort(orderVaults);

      this.setState({ vaults });
      this.setInfo("Cajita actualizada.");
    } catch (e) {
      this.setError(e.message || "No se pudo actualizar el destino.");
    } finally {
      this.setLoading(false);
    }
  }

  async removeVault(id) {
    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      const vault = this.state.vaults.find(v => v.id === id);
      if (!vault) return;
      if (this.state.movements.some(m => m.vaultCode === vault.code)) {
        throw new Error("La cajita tiene movimientos. Mejor marcala como oculta.");
      }

      await deleteRecord("Vaults", id);
      this.setState({ vaults: this.state.vaults.filter(v => v.id !== id) });
      this.setInfo("Cajita eliminada.");
    } catch (e) {
      this.setError(e.message || "No se pudo eliminar el destino.");
    } finally {
      this.setLoading(false);
    }
  }

  async addMovement({ vaultCode, amount, direction, note }) {
    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      const session = getSession();
      if (!session) return;

      const code = String(vaultCode || "").trim();
      if (!this.state.vaults.some(v => v.code === code)) throw new Error("Elegí una cajita válida.");

      const amt = Math.trunc(Number(amount));
      if (!Number.isFinite(amt) || amt <= 0) throw new Error("El monto debe ser mayor a 0.");

      const now = new Date();
      const dir = direction === "out" ? "out" : "in";
      const monthId = getMonthId(now);
      const cleanNote = String(note || "").trim();

      const rec = await createRecord("Movements", {
        householdCode: session.householdCode,
        vaultCode: code,
        amount: amt,
        direction: dir,
        monthId,
        note: cleanNote,
        createdAt: now.toISOString()
      });

      const movement = {
        id: rec.id,
        vaultCode: code,
        amount: amt,
        direction: dir,
        monthId,
        note: cleanNote,
        createdAt: now.toISOString()
      };

      this.setState({
        movements: [movement, ...this.state.movements]
          .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      });
      this.setInfo("Movimiento guardado.");
    } catch (e) {
      this.setError(e.message || "No se pudo registrar el movimiento.");
    } finally {
      this.setLoading(false);
    }
  }

  async removeMovement(id) {
    this.setError("");
    this.setInfo("");
    this.setLoading(true);

    try {
      await deleteRecord("Movements", id);
      this.setState({ movements: this.state.movements.filter(m => m.id !== id) });
      this.setInfo("Movimiento eliminado.");
    } catch (e) {
      this.setError(e.message || "No se pudo eliminar el movimiento.");
    } finally {
      this.setLoading(false);
    }
  }
}

export const reservesStore = new ReservesStore();
