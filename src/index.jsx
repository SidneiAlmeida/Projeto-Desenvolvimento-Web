import { render } from "solid-js/web";
import App from "./App.jsx";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Elemento raiz do aplicativo não encontrado.");
}

render(() => <App />, root);
