// Copies the node and credential icons next to the compiled files (n8n loads "file:<name>.svg" from there).
import { copyFileSync, mkdirSync } from "node:fs";

for (const dir of ["nodes/LaunchDirectory", "credentials"]) {
  mkdirSync(`dist/${dir}`, { recursive: true });
  for (const icon of ["launchdirectory.svg", "launchdirectory.dark.svg"]) {
    copyFileSync(`${dir}/${icon}`, `dist/${dir}/${icon}`);
  }
}
