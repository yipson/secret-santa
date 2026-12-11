// Uso: node scripts/setup-admin.mjs <usuario>
// Pide la contraseña (oculta) y escribe ADMIN_USER, ADMIN_PASSWORD_HASH y
// SESSION_SECRET en .env. Si SESSION_SECRET ya existe, lo conserva.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";

const user = process.argv[2];
if (!user) {
  console.error("Uso: node scripts/setup-admin.mjs <usuario>");
  process.exit(1);
}

function ask(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    let value = "";
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch) => {
      for (const c of ch) {
        if (c === "\r" || c === "\n" || c === "\u0004") {
          if (stdin.isTTY) stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") process.exit(130);
        if (c === "\u007f") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

if (!process.stdin.isTTY) {
  console.error("Ejecuta este script en una terminal interactiva (no con el prefijo '!').");
  process.exit(1);
}

const p1 = await ask("Contraseña del admin: ");
const p2 = await ask("Repítela: ");
if (p1 !== p2) {
  console.error("Las contraseñas no coinciden.");
  process.exit(1);
}
if (p1.length < 8) {
  console.error("Usa al menos 8 caracteres.");
  process.exit(1);
}

const hash = bcrypt.hashSync(p1, 12);

let env = existsSync(".env") ? readFileSync(".env", "utf8") : "";
function setVar(key, value) {
  // Next.js expande "$VAR" incluso entre comillas; hay que escapar cada "$" con "\".
  const line = `${key}='${value.replace(/\$/g, "\\$")}'`;
  const re = new RegExp(`^${key}=.*$`, "m");
  env = re.test(env) ? env.replace(re, line) : env.replace(/\n*$/, "\n") + line + "\n";
}
const existingSecret = env.match(/^SESSION_SECRET='?([^'\n]+)'?$/m)?.[1];

setVar("ADMIN_USER", user);
setVar("ADMIN_PASSWORD_HASH", hash);
setVar("SESSION_SECRET", existingSecret ?? randomBytes(32).toString("hex"));
writeFileSync(".env", env);
console.log(`Listo: .env actualizado para el usuario "${user}".`);
