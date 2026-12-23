import { spawn } from "node:child_process";

const commands = [
  { name: "server", cmd: "npm run dev:server" },
  { name: "client", cmd: "npm run dev:client" },
];

const children = [];
let shuttingDown = false;

/**
 * Terminates all spawned child processes cleanly on exit or signal.
 */
function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  for (const child of children) {
    if (!child.killed && child.exitCode === null) {
      if (process.platform === "win32" && child.pid) {
        const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
          stdio: "ignore",
        });
        killer.on("error", () => {
          try {
            child.kill("SIGTERM");
          } catch {
            // Child process may have already exited.
          }
        });
      } else {
        child.kill("SIGTERM");
      }
    }
  }

  process.exitCode = exitCode;
}

for (const { name, cmd } of commands) {
  const child = spawn(cmd, {
    shell: true,
    stdio: "inherit",
  });

  child.on("error", (err) => {
    console.error(`[dev:${name}] failed to start:`, err);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      if (signal) {
        console.error(`[dev:${name}] exited via signal ${signal}`);
        shutdown(1);
      } else {
        shutdown(code ?? 0);
      }
    }
  });

  children.push(child);
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    shutdown(0);
  });
}
