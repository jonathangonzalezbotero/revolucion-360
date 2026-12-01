import type { Messages } from "@/i18n";

export const M = {
  es: {
    title: "Tu cuenta", groupAccount: "Tu cuenta", groupNumbers: "Tus números", viewProfile: "Ver tu perfil",
    perfil: "Perfil", diagnostico: "Diagnóstico", asistente: "Volver a hacer el asistente",
    sub: {
      perfil: "Tus datos, país, moneda y seguridad", notifUnread: "{n} sin leer", notifOne: "1 sin leer", notifNone: "Estás al día",
      ayuda: "Preguntas frecuentes y soporte", diagnostico: "5 indicadores y en qué enfocarte", asistente: "Tu patrimonio y tu flujo de caja, paso a paso",
      admin: "Solo lo ves porque eres administrador", salir: "Cierra tu sesión en este dispositivo",
    },
  },
  en: {
    title: "Your account", groupAccount: "Your account", groupNumbers: "Your numbers", viewProfile: "View your profile",
    perfil: "Profile", diagnostico: "Check-up", asistente: "Redo the assistant",
    sub: {
      perfil: "Your details, country, currency and security", notifUnread: "{n} unread", notifOne: "1 unread", notifNone: "You're up to date",
      ayuda: "Frequently asked questions and support", diagnostico: "5 indicators and what to focus on", asistente: "Your net worth and your cash flow, step by step",
      admin: "You only see this because you're an admin", salir: "Sign out on this device",
    },
  },
} satisfies Messages<unknown>;
