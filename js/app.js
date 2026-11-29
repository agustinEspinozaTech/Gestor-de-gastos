/**
 * Responsabilidad: entrypoint.
 * - Crea router y registra una ruta por vista
 * - Maneja arranque con sesión y cleanup al cambiar de vista
 */

import { Router } from "./ui/router.js";
import { el } from "./ui/components.js";
import { icon } from "./ui/icons.js";
import { renderLoginPage } from "./pages/loginPage.js";
import { renderHomePage } from "./pages/homePage.js";
import { renderExpensesPage } from "./pages/expensesPage.js";
import { renderShoppingPage } from "./pages/shoppingPage.js";
import { renderDailyPage } from "./pages/dailyPage.js";
import { renderHouseholdPage } from "./pages/householdPage.js";
import { renderReservesPage } from "./pages/reservesPage.js";

const root = document.getElementById("app");

const router = new Router({
  root,
  routes: {
    "/login": renderLoginPage,
    "/home": renderHomePage,
    "/expenses": renderExpensesPage,
    "/shopping": renderShoppingPage,
    "/daily": renderDailyPage,
    "/household": renderHouseholdPage,
    "/reserves": renderReservesPage
  }
});

const originalOnRouteChange = router.onRouteChange.bind(router);
router.onRouteChange = async () => {
  try {
    if (typeof root._cleanup === "function") {
      try { root._cleanup(); } catch {}
      root._cleanup = null;
    }
    await originalOnRouteChange();
  } catch (e) {
    root.innerHTML = "";
    root.appendChild(el("div", { class: "auth-shell" }, [
      el("div", { class: "auth-card" }, [
        el("div", { class: "logo-mark big" }, [icon("info")]),
        el("h1", { text: "Algo salió mal" }),
        el("p", { text: "No se pudo cargar la vista. Probá recargar la página." })
      ])
    ]));
    console.error(e);
  }
};

router.start();
