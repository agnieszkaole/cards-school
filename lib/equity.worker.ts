import { simulateEquity, type EquityMessage, type EquityRequest } from "./equity";

const send = (message: EquityMessage) => postMessage(message);

addEventListener("message", (event: MessageEvent<EquityRequest>) => {
  const total = event.data.iterations;
  try {
    const result = simulateEquity(event.data, (done) => send({ type: "progress", done, total }));
    send({ type: "result", result });
  } catch (error) {
    send({ type: "error", message: error instanceof Error ? error.message : "Błąd obliczeń." });
  }
});
