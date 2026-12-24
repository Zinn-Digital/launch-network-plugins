// Copies the node and credential icons next to the compiled files (n8n loads "file:<name>.svg" from there).
import { copyFileSync, mkdirSync } from "node:fs";

for (const dir of ["nodes/LaunchDirectory", "credentials"]) {
  mkdirSync(`dist/${dir}`, { recursive: true });
  copyFileSync(`${dir}/launchdirectory.svg`, `dist/${dir}/launchdirectory.svg`);
}
