// Señal del paso en curso. El executor la fija y los adaptadores (pedir, execFile) la recogen
// sin cambiar la firma de las 150 herramientas.
import { AsyncLocalStorage } from "node:async_hooks";

export const senalActiva = new AsyncLocalStorage();
