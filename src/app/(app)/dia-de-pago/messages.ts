import type { Messages } from "@/i18n";

export const M = {
  es: {
    title: "Día de pago", back: "Volver a Inicio",
    arrived: "Te llegaron", explain: "Págate primero a ti: aparta lo de tus metas apenas llega la plata.",
    propose: "Te proponemos este reparto", basedOn: "Según tu plan hasta el {date}",
    expenseSub: "Gasto del plan · vence el {date}", goalSub: "Aporte a tu meta", savingSub: "Ahorro e inversión del mes",
    day: "Día a día", daySub: "Comida, salidas y antojos",
    split: "Repartido", of: "de", unsplit: "Sin repartir {amount}", allSplit: "Todo repartido", over: "Te pasas {amount}", overFix: "Baja algún monto para poder confirmar.",
    short: "Te faltan {amount}", shortSub: "Tu plan para estos días pide más de lo que llegó. Te propusimos primero los gastos y luego tus aportes.",
    note: "Al confirmar, lo que dejes igual o mayor a lo planeado queda pagado en tu Plan anual. Lo que bajes queda sin marcar.",
    confirm: "Confirmar reparto", confirming: "Guardando…", notNow: "Ahora no",
    done: "Listo: marcamos {n} como pagado en tu Plan anual.", doneNone: "Reparto listo. No marcamos nada como pagado.",
    emptyTitle: "No encontramos ese ingreso", emptyText: "Abre el día de pago desde Inicio, cuando te llegue un ingreso de tu plan.", emptyCta: "Ir a Inicio",
    amountOf: "Monto de {name}",
  },
  en: {
    title: "Payday", back: "Back to Home",
    arrived: "You received", explain: "Pay yourself first: set aside your goals' share as soon as the money arrives.",
    propose: "Here is our suggested split", basedOn: "Based on your plan through {date}",
    expenseSub: "Plan expense · due {date}", goalSub: "Contribution to your goal", savingSub: "Savings and investing this month",
    day: "Day to day", daySub: "Food, outings and treats",
    split: "Split", of: "of", unsplit: "Unsplit {amount}", allSplit: "All split", over: "You are over by {amount}", overFix: "Lower an amount to confirm.",
    short: "You are short {amount}", shortSub: "Your plan for these days asks for more than arrived. We put expenses first, then your contributions.",
    note: "When you confirm, anything you leave equal to or above plan is marked paid in your yearly plan. Anything you lower stays unmarked.",
    confirm: "Confirm split", confirming: "Saving…", notNow: "Not now",
    done: "Done: marked {n} as paid in your yearly plan.", doneNone: "Split ready. Nothing was marked as paid.",
    emptyTitle: "We couldn't find that income", emptyText: "Open payday from Home when an income from your plan arrives.", emptyCta: "Go to Home",
    amountOf: "Amount for {name}",
  },
} satisfies Messages<unknown>;
