import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [site, checkout, mode] = process.argv.slice(2);
const html = await readFile(join(site, "index.html"), "utf8");
const integrity = {};
const assets = new Map();
for (const match of html.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))(?:\?[^"]*)?"/g)) {
  const name = match[1];
  assert(!name.startsWith("_"), "Only browser assets may be mirrored");
  const bytes = await readFile(join(site, name));
  integrity[name] = "sha384-" + createHash("sha384").update(bytes).digest("base64");
  assets.set(name, bytes);
}
assert(assets.has("terminal.js") && assets.has("terminal.css"));
const version = createHash("sha256").update(JSON.stringify(integrity)).digest("hex").slice(0, 24);
const base = "https://byrodi.github.io/rodi-sh-assets/" + version;
if (mode === "prepare") {
  const directory = join(checkout, version);
  await mkdir(directory, { recursive: true });
  await writeFile(join(checkout, ".nojekyll"), "");
  for (const [name, bytes] of assets) await writeFile(join(directory, name), bytes);
} else {
  assert.equal(mode, "verify");
  await Promise.all([...assets].map(async ([name, bytes]) => {
    const response = await fetch(base + "/" + name, { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200, name);
    assert.equal(response.headers.get("access-control-allow-origin"), "*", name);
    assert(bytes.equals(Buffer.from(await response.arrayBuffer())), name);
  }));
  const worker = join(site, "_worker.js");
  const source = await readFile(worker, "utf8");
  const marker = "null /* RODI_PUBLIC_ASSETS */";
  assert(source.includes(marker));
  await writeFile(worker, source.replace(marker, JSON.stringify({ base, integrity })));
}
