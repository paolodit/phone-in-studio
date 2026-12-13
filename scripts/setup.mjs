// First-run helper for a local installation. Never seed, reset or read secrets aloud.
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { parse } from "dotenv";

async function readSettings(filename) {
  try { return parse(await readFile(filename, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
}

export async function prepareLocalSettings(root, env = process.env) {
  const filename = path.join(root, ".env.local");
  const example = await readFile(path.join(root, ".env.example"), "utf8");
  const base = await readSettings(path.join(root, ".env"));
  const local = await readSettings(filename);
  const keys = ["ADMIN_PASSWORD", "AUTH_SECRET"];
  if (base || local || keys.some(key => env[key] !== undefined)) {
    const settings = { ...base, ...local, ...env };
    const defaults = parse(example);
    if (keys.some(key => !settings[key]?.trim() || settings[key] === defaults[key])) {
      throw new Error("Choose your own ADMIN_PASSWORD and AUTH_SECRET in your existing settings, then run setup again. No files were changed.");
    }
    return "existing";
  }
  const source = example
    .replace(/^ADMIN_PASSWORD=.*$/m, () => "ADMIN_PASSWORD=" + randomBytes(15).toString("base64url"))
    .replace(/^AUTH_SECRET=.*$/m, () => "AUTH_SECRET=" + randomBytes(32).toString("hex"));
  await writeFile(filename, source, { flag: "wx", mode: 0o600 });
  return "created";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const step = (args) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", code => code === 0 ? resolve() : reject(new Error("Setup stopped. Fix the error above and rerun npm run setup.")));
  });
  try {
    const result = await prepareLocalSettings(root);
    console.log(result === "created" ? "Created .env.local. Your private sign-in password is the ADMIN_PASSWORD value in that file." : "Kept your existing settings.");
    await step(["node_modules/prisma/build/index.js", "generate"]);
    await step(["scripts/local-dev-database.mjs", "init"]);
    console.log("Studio is ready. Run npm run dev and visit http://localhost:3000. Try a sample call before adding any voice keys.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
