import type { Messages } from "@/i18n";

export const M = {
  es: {
    title: "Flujo de caja", eyebrow: "Lo que entra menos lo que sale",
    label: "Flujo de caja de {month} · lo que entra menos lo que sale",
    real: "Lo que ya entró menos lo que ya salió", plan: "Según tu plan: aún no hay movimientos", planAlso: "Tu plan para el mes: {amount}",
    perDay: "Puedes gastar {amount} por día", perDayOver: "Este mes ya te pasaste del día a día: hoy te quedan {amount} por día",
    parts: "Partes de tu flujo de caja",
    planCard: "Plan anual", planLineFrom: "Flujo desde {month} {amount}", planLineYear: "Flujo del año {amount}",
    movNone: "Aún sin movimientos este mes", movCount: "{n} este mes", movCountOne: "1 este mes", movReview: "{n} este mes · {r} por revisar", movReviewOne: "{n} este mes · 1 por revisar",
    proyCard: "Proyección", proyLine: "Mira cómo se mueve tu plata los próximos meses",
    anaCard: "Análisis", anaLine: "En qué se te va la plata",
    cierreCard: "Cierre de mes", cierreDue: "Cierra {month}", cierreLate: "Te falta cerrar {month}", cierreDone: "Al día",
    payCard: "Día de pago", payLine: "Hoy te llegó plata: repártela",
    note: "El flujo de caja sale de tus movimientos del mes; si aún no hay, de tu plan.",
    soonTitle: "Próximamente", soonText: "Esta sección todavía no está disponible. Te avisamos cuando abra.", goHome: "Ir a Inicio",
  },
  en: {
    title: "Cash flow", eyebrow: "What comes in minus what goes out",
    label: "Cash flow for {month} · what comes in minus what goes out",
    real: "What came in so far minus what went out", plan: "From your plan: no transactions yet", planAlso: "Your plan for the month: {amount}",
    perDay: "You can spend {amount} per day", perDayOver: "You're over your everyday spending this month: {amount} per day left",
    parts: "Parts of your cash flow",
    planCard: "Yearly plan", planLineFrom: "Cash flow since {month} {amount}", planLineYear: "Cash flow this year {amount}",
    movNone: "No transactions this month yet", movCount: "{n} this month", movCountOne: "1 this month", movReview: "{n} this month · {r} to review", movReviewOne: "{n} this month · 1 to review",
    proyCard: "Forecast", proyLine: "See how your money moves in the coming months",
    anaCard: "Insights", anaLine: "Where your money goes",
    cierreCard: "Month close", cierreDue: "Close {month}", cierreLate: "{month} still needs closing", cierreDone: "Up to date",
    payCard: "Payday", payLine: "Money came in today: split it",
    note: "Cash flow comes from your transactions this month; if there are none yet, from your plan.",
    soonTitle: "Coming soon", soonText: "This section isn't available yet. We'll let you know when it opens.", goHome: "Go to Home",
  },
} satisfies Messages<unknown>;
export type FlujoMessages = (typeof M)["es"];
