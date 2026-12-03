import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // App autenticada y por usuario: todo se renderiza por petición.
  images: { formats: ["image/avif", "image/webp"] },
  // Volver a una pantalla vista hace menos de 30 s la muestra al instante (Jonathan, 3 dic 2026). Lo que se guarda con una
  // acción que llama `revalidatePath` (todas las que pasan por `run` con `revalidate`) vacía esta caché del navegador. Lo que
  // se escribe al pintar (recurrentes, aportes a metas, patrimonio del mes) puede tardar hasta 30 s en verse en otra pantalla.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        // Páginas con un token en la URL (preferencias de correo por token, confirmación de una conexión): el token nunca
        // sale en el Referer hacia otra página. Va después de la regla general: la última gana.
        source: "/correo/preferencias",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Frame-Options", value: "DENY" }],
      },
      {
        source: "/api/crm/confirmar",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Frame-Options", value: "DENY" }],
      },
    ];
  },
};

export default nextConfig;
