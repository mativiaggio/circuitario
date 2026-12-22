// RNF-06: el motor no importa React, React Flow ni el DOM.
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const carpeta = join(process.cwd(), "src/modulos/electricidad/motor");

describe("RNF-06 independencia del motor", () => {
  const archivos = readdirSync(carpeta, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts") && !f.includes(".test"));
  it.each(archivos)("%s no importa react ni el DOM", (archivo) => {
    const codigo = readFileSync(join(carpeta, archivo), "utf8");
    expect(codigo).not.toMatch(/from\s+["'](react|react-dom|@xyflow\/react)["']/);
    expect(codigo).not.toMatch(/\b(document|window|localStorage)\./);
  });
});
