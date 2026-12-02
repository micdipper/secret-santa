import { execFileSync } from "node:child_process";

export default function avvia() {
  execFileSync("bash", ["tests/db/avvia-db.sh"], { stdio: "inherit" });
}
