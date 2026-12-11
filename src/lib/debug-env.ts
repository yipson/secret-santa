// TEMPORAL: diagnóstico de DATABASE_URL en producción. Borrar cuando ya no haga falta.
// Nunca imprime la contraseña: solo host, base, usuario y rasgos de la URL.

export function describeDatabaseUrl(name = "DATABASE_URL") {
  const raw = process.env[name];
  if (!raw) return { variable: name, definida: false };

  const comillas = /^["']|["']$/.test(raw);
  try {
    const u = new URL(raw);
    return {
      variable: name,
      definida: true,
      host: u.hostname,
      puerto: u.port || "(por defecto)",
      base: u.pathname.slice(1),
      usuario: u.username,
      pooler: u.hostname.includes("-pooler"),
      parametros: [...u.searchParams.keys()],
      comillasEnElValor: comillas,
      longitud: raw.length,
    };
  } catch {
    return {
      variable: name,
      definida: true,
      urlValida: false,
      comillasEnElValor: comillas,
      longitud: raw.length,
      empiezaPor: raw.slice(0, 11), // solo el esquema; nunca llega a la contraseña
    };
  }
}
