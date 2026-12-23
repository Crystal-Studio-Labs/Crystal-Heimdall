import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("Failed to find root element with id 'root'");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Register Service Worker outside index.html to satisfy CSP script-src 'self'
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(
      (reg) => {
        console.log("[PWA] ServiceWorker registered with scope:", reg.scope);
        reg.update();
      },
      (err) => console.warn("[PWA] ServiceWorker registration failed:", err)
    );
  });
}
