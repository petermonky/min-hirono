type Action = { text: string; onPress?: () => void };
type Notice = { id: number; title: string; message: string; actions: Action[]; cancelable: boolean };
let nextId = 0;
const queue: Notice[] = [];
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

export function subscribeAlerts(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function currentAlert() {
  return queue[0];
}

export function showAlert(title: string, message: string, actions: Action[] = [{ text: "OK" }], cancelable = false) {
  queue.push({ id: ++nextId, title, message, actions, cancelable });
  notify();
}

export function dismissAlert(notice: Notice, action?: Action) {
  if (notice !== currentAlert()) return;
  queue.shift();
  notify();
  action?.onPress?.();
}

export function report(error: unknown) {
  showAlert("Your hirono", error instanceof Error ? error.message : "Please try again.");
}
