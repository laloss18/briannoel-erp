const os = require("os");
const net = require("net");
const { spawn } = require("child_process");

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    if (/wi-?fi|wlan|ethernet/i.test(name)) {
      for (const net of nets[name] || []) {
        if (net.family === "IPv4" && !net.internal) {
          return net.address;
        }
      }
    }
  }
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

function findAvailablePort(startPort, callback) {
  const server = net.createServer();
  server.listen(startPort, "0.0.0.0", () => {
    server.once("close", () => callback(startPort));
    server.close();
  });
  server.on("error", () => {
    findAvailablePort(startPort + 1, callback);
  });
}

const basePort = parseInt(process.env.PORT || "3000", 10);
const lanIp = getLanIp();

findAvailablePort(basePort, (port) => {
  console.log("\x1b[36m%s\x1b[0m", "\n  ▲ Briannoel ERP — Servidor de Producción (Optimizado)");
  console.log("  - Local:       \x1b[32mhttp://localhost:" + port + "\x1b[0m");
  console.log("  - Red Wi-Fi:   \x1b[32m\x1b[1mhttp://" + lanIp + ":" + port + "\x1b[0m  (Abre este enlace en tu teléfono)\n");

  const isWin = process.platform === "win32";
  const binary = isWin ? "cmd.exe" : "pnpm";
  const args = isWin
    ? ["/c", "pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", String(port)]
    : ["exec", "next", "start", "-H", "0.0.0.0", "-p", String(port)];

  const child = spawn(binary, args, {
    stdio: "inherit",
  });

  child.on("close", (code) => {
    process.exit(code || 0);
  });
});

