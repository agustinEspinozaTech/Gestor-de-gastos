/**
 * Responsabilidad: router hash simple.
 * - Rutas por vista: /login, /home, /expenses, /shopping, /daily, /household
 * - Guard de autenticación y scroll al inicio en cada cambio de vista
 */

import { getSession } from "../storage/localSession.js";

const PROTECTED = ["/home", "/expenses", "/shopping", "/daily", "/household", "/reserves"];

export class Router {
  constructor({ root, routes }) {
    this.root = root;
    this.routes = routes;
    this.onRouteChange = this.onRouteChange.bind(this);
  }

  start() {
    window.addEventListener("hashchange", this.onRouteChange);
    this.onRouteChange();
  }

  stop() {
    window.removeEventListener("hashchange", this.onRouteChange);
  }

  navigate(path) {
    if (this.getPath() === path) return;
    window.location.hash = `#${path}`;
  }

  getPath() {
    const raw = window.location.hash || "#/login";
    const path = raw.startsWith("#") ? raw.slice(1) : raw;
    return path || "/login";
  }

  async onRouteChange() {
    const path = this.getPath();
    const isAuth = !!getSession();

    if (!isAuth && PROTECTED.includes(path)) {
      this.navigate("/login");
      return;
    }
    if (isAuth && path === "/login") {
      this.navigate("/home");
      return;
    }

    const fallback = isAuth ? "/home" : "/login";
    const handler = this.routes[path] || this.routes[fallback];

    window.scrollTo({ top: 0, behavior: "auto" });
    this.root.innerHTML = "";
    await handler(this.root, this);
  }
}
