import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App";
import { trackViewport } from "@/lib/viewport";
import { registerServiceWorker, reloadWhenOutdated } from "@/lib/appUpdate";

registerServiceWorker();
reloadWhenOutdated();
trackViewport();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
