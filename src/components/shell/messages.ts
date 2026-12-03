import type { Messages } from "@/i18n";

/** Textos del recorrido general (la primera vez en la app). */
export const TOUR_M = {
  es: {
    label: "Recorrido por la app",
    count: "{n} de {total}",
    next: "Siguiente ›",
    done: "Listo",
    skip: "Saltar",
    stops: {
      inicio: "Aquí ves cuánto te sobra este mes y cuánto te queda para el día a día.",
      flujo: "Flujo de caja: tu plan del año, mes a mes. Aquí marcas lo pagado y cierras el mes.",
      registrar: "El botón + es para anotar un gasto o un ingreso en segundos. Úsalo cada vez que pagues algo.",
      hoy: "Hoy te muestra lo que te toca pagar o recibir. Lo marcas con un toque y listo.",
      patrimonio: "Patrimonio: lo que tienes, lo que debes y tus metas. Aquí ves cómo avanzas hacia tu libertad financiera.",
      cierre: "Una vez al mes, 5 minutos: cierras el mes, ajustas y sumas puntos.",
    },
  },
  en: {
    label: "App tour",
    count: "{n} of {total}",
    next: "Next ›",
    done: "Done",
    skip: "Skip",
    stops: {
      inicio: "Here you see how much you have left this month and what's left for day-to-day spending.",
      flujo: "Cash flow: your yearly plan, month by month. Here you tick what's paid and close the month.",
      registrar: "The + button logs an expense or income in seconds. Use it every time you pay for something.",
      hoy: "Today shows what you have to pay or receive. Tick it with one tap and you're done.",
      patrimonio: "Net worth: what you own, what you owe and your goals. Here you see how you're moving toward financial freedom.",
      cierre: "Once a month, 5 minutes: you close the month, adjust and earn points.",
    },
  },
} satisfies Messages<unknown>;
export type TourMessages = (typeof TOUR_M)["es"];

/** Textos del menú nuevo (barra inferior, menú lateral, sub-menú de Flujo de caja y "Tu cuenta"). Lo compartido sigue en i18n `nav`. */
export const NAV_M = {
  es: {
    flujo: "Flujo de caja", patrimonio: "Patrimonio", aprender: "Aprender", resumen: "Resumen", libertad: "Libertad financiera",
    registrar: "Registrar", registroTitle: "Registro rápido", registrarAria: "Registrar un gasto o ingreso", hoy: "Hoy", hoyAria: "Hoy: lo que te toca", tuCuenta: "Tu cuenta", flowLabel: "Secciones de Flujo de caja",
    patrimonioPending: "Patrimonio · falta marcar tu reto de hoy",
    back: "Volver a", curso: "Curso", close: "Cerrar", asistente: "Volver a hacer el asistente", install: "Instalar la app", viewProfile: "Ver tu perfil", bell: "Notificaciones",
  },
  en: {
    flujo: "Cash flow", patrimonio: "Net worth", aprender: "Learn", resumen: "Overview", libertad: "Financial freedom",
    registrar: "Log", registroTitle: "Quick log", registrarAria: "Log an expense or income", hoy: "Today", hoyAria: "Today: what's due", tuCuenta: "Your account", flowLabel: "Cash flow sections",
    patrimonioPending: "Net worth · today's challenge isn't marked yet",
    back: "Back to", curso: "Course", close: "Close", asistente: "Redo the assistant", install: "Install the app", viewProfile: "View your profile", bell: "Notifications",
  },
} satisfies Messages<unknown>;
