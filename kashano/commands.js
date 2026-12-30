import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

export function useLocalCompose() {
  if (process.env.NODE_ENV === "production") return false;
  for (const file of [".env", ".env.private", "../.env"]) {
    dotenv.config({ path: fileURLToPath(new URL(file, import.meta.url)), quiet: true });
  }
  return process.env.KASHANO_OWJ_COMPOSE === "true";
}

export function localCompose(command, timeout) {
  // Do not let exported application secrets or database settings override
  // the sibling development stack's .env.
  const { PATH, HOME, DOCKER_CONFIG } = process.env;
  const result = spawnSync("docker", ["compose", "-p", "owj-sprint2-integration", "--env-file", ".env",
    "-f", "integration/compose.yaml", "-f", "integration/dev.compose.yaml", ...command], {
    cwd: fileURLToPath(new URL("../../owjamlak/", import.meta.url)),
    stdio: "inherit", env: { PATH, HOME, DOCKER_CONFIG }, timeout,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
