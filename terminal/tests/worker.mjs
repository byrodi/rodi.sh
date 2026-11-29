import worker from "../_worker.js";

export const origin = "https://portfolio.test";
export const credentials = { Authorization: "Basic " + btoa("admin:test-password") };

export function request(path, env, options = {}) {
  return worker.fetch(new Request(new URL(path, origin), options), env, {});
}
