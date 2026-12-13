import { afterEach, beforeEach, expect, it } from "vitest";
import { copyFile, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "dotenv";
import { prepareLocalSettings } from "../scripts/setup.mjs";

let root;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "studio-first-run-"));
  await copyFile(".env.example", join(root, ".env.example"));
});
afterEach(async () => { await rm(root, { recursive: true }); });

it("makes a private login on first use and preserves it on rerun", async () => {
  const file = join(root, ".env.local");
  expect(await prepareLocalSettings(root, {})).toBe("created");
  const original = await readFile(file, "utf8");
  const settings = parse(original);
  expect(settings.ADMIN_PASSWORD).toHaveLength(20);
  expect(settings.AUTH_SECRET).toHaveLength(64);
  expect(settings.OPENAI_API_KEY).toBe("");
  expect(await prepareLocalSettings(root, {})).toBe("existing");
  expect(await readFile(file, "utf8")).toBe(original);
});

it("does not overwrite placeholders or hide a pre-existing login", async () => {
  const file = join(root, ".env");
  await copyFile(join(root, ".env.example"), file);
  await expect(prepareLocalSettings(root, {})).rejects.toThrow("ADMIN_PASSWORD");
  expect(await readFile(file, "utf8")).toBe(await readFile(join(root, ".env.example"), "utf8"));
  await writeFile(file, "ADMIN_PASSWORD=fixture");
  await expect(prepareLocalSettings(root, {})).rejects.toThrow("AUTH_SECRET");
  expect(await prepareLocalSettings(root, { AUTH_SECRET: "test-fixture" })).toBe("existing");
  await expect(readFile(join(root, ".env.local"))).rejects.toMatchObject({ code: "ENOENT" });
});
