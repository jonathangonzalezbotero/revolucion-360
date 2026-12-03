// Textos y lógica pura de la hoja "Detalle del concepto" (ConceptSheet). Sin React ni servidor: se prueba en tests/plan-sheet.test.ts.
import { fill } from "@/i18n";
import { daysInMonth, formatDate, iso, monthName, monthShort, parts, weekdayName, type Cents, type Frequency, type ISODate } from "@/lib/engine";
import { monthAmounts } from "@/lib/engine";

type Locale = "es" | "en";

export const SM = {
  es: {
    monthOf: "{month} {year}",
    editAmount: "Editar monto de {month}", saveAmount: "Listo, guardar monto", amountAria: "Monto de {month}",
    markPaid: "Marcar pagado", markReceived: "Marcar recibido", paid: "Pagado", received: "Recibido", undo: "Deshacer",
    markAll: "Marcar todo", paysIn: "{done} de {total} recibidos", paysOut: "{done} de {total} pagados", paysTitle: "Pagos de {month}",
    payItemOn: "{date}: quitar la marca", payItemOff: "{date}: marcar", payItemPaid: "{date}, pagado", payItemReceived: "{date}, recibido",
    paidDone: "Pagado · Deshacer", receivedDone: "Recibido · Deshacer",
    pending: "Pendiente de pago", pendingIncome: "Pendiente de recibir", paidIn: "Pagado en {month}", receivedIn: "Recibido en {month}",
    partialShort: "Pago parcial", closedWith: "Cerrado con {amount}", over: "+{amount} sobre lo planeado",
    paidByTx: "Pagado con un movimiento. Para cambiarlo, edita el movimiento.",
    addAbono: "Registrar abono", abonoAmount: "¿Cuánto abonaste?", abonoSave: "Guardar abono", abonoAdded: "Abono de {amount} a {line}.", abonoFuture: "Aún no puedes registrar un abono en un mes que no ha llegado.",
    payQuestion: "¿Qué día se paga?", payRequired: "Pon el día de pago: los gastos fijos lo necesitan para aparecer en Hoy.", payOptionalHint: "Opcional. Con un día, te lo mostramos en Hoy.", payFixedHint: "Obligatorio en gastos fijos: así aparece en Hoy.",
    payDate: "Fecha de pago", payDay: "Día de pago", payDayEdit: "Cambiar día de pago", payDayDate: "Fecha de pago", payDaySave: "Guardar",
    payDayNone: "Sin día de pago", payDayHint: "Ponle día de pago para que aparezca en Hoy.", payDaySaved: "Día de pago guardado.",
    payDayInvalid: "Escribe un día entre 1 y 31.", payDateInvalid: "Escribe una fecha.", payDayCustom: "Cada mes tiene su propio monto: no hay un día fijo.",
    everyMonth: "Se paga el día {day} · cada mes",
    everyFortnight: "Se paga cada 2 semanas · {weekday}, desde el {date}",
    everyWeek: "Se paga cada semana · {weekday}, desde el {date}",
    everyYear: "Se paga una vez al año · el {date}",
    onlyOnce: "Se paga una sola vez · el {date}",
    noDayMonthly: "Se paga cada mes · sin día fijo",
    noDay: "Sin fecha de pago",
    customFreq: "Monto distinto cada mes",
    open12: "Ver los 12 meses", close12: "Ocultar los 12 meses",
    sameNote: "Es el mismo monto todos los meses. Si cambias uno, cambian los 12.",
    customNote: "Cada mes tiene su propio monto. Cambia solo los que necesites.",
    customBtn: "Repartir distinto en el año", sameBtn: "Volver a igual todos los meses",
    monthAria: "Monto de {month}", monthSaved: "{month} guardado.",
    edit: "Editar concepto", back: "Volver al detalle", editTitle: "Editar concepto",
    remove: "Quitar del plan", removeAsk: "Se quita {line} de todos los meses del plan. Lo ya registrado no se borra.",
    removeConfirm: "Sí, quitar", removeCancel: "Cancelar", removed: "{line} se quitó del plan.",
    saving: "Guardando…", close: "Cerrar", cancel: "Cancelar",
    errName: "Ponle un nombre.", errAmount: "Escribe un monto válido.", errDate: "Elige la fecha del primer pago.",
    errGeneric: "No se pudo guardar. Intenta de nuevo.",
  },
  en: {
    monthOf: "{month} {year}",
    editAmount: "Edit {month} amount", saveAmount: "Done, save amount", amountAria: "{month} amount",
    markPaid: "Mark as paid", markReceived: "Mark as received", paid: "Paid", received: "Received", undo: "Undo",
    markAll: "Mark all", paysIn: "{done} of {total} received", paysOut: "{done} of {total} paid", paysTitle: "{month} payments",
    payItemOn: "{date}: remove the mark", payItemOff: "{date}: mark", payItemPaid: "{date}, paid", payItemReceived: "{date}, received",
    paidDone: "Paid · Undo", receivedDone: "Received · Undo",
    pending: "Waiting to be paid", pendingIncome: "Waiting to arrive", paidIn: "Paid in {month}", receivedIn: "Received in {month}",
    partialShort: "Partly paid", closedWith: "Closed at {amount}", over: "+{amount} over plan",
    paidByTx: "Paid with a transaction. To change it, edit the transaction.",
    addAbono: "Record a payment", abonoAmount: "How much did you pay?", abonoSave: "Save payment", abonoAdded: "{amount} payment to {line}.", abonoFuture: "You can't record a payment in a month that hasn't started yet.",
    payQuestion: "Which day is it paid?", payRequired: "Set the pay day: fixed expenses need it to show up in Today.", payOptionalHint: "Optional. With a day, we show it in Today.", payFixedHint: "Required for fixed expenses: that is how it shows up in Today.",
    payDate: "Pay date", payDay: "Pay day", payDayEdit: "Change pay day", payDayDate: "Pay date", payDaySave: "Save",
    payDayNone: "No pay day", payDayHint: "Give it a pay day so it shows up in Today.", payDaySaved: "Pay day saved.",
    payDayInvalid: "Enter a day from 1 to 31.", payDateInvalid: "Enter a date.", payDayCustom: "Each month has its own amount: there is no fixed day.",
    everyMonth: "Paid on day {day} · every month",
    everyFortnight: "Paid every 2 weeks · {weekday}, starting {date}",
    everyWeek: "Paid every week · {weekday}, starting {date}",
    everyYear: "Paid once a year · on {date}",
    onlyOnce: "Paid just once · on {date}",
    noDayMonthly: "Paid every month · no fixed day",
    noDay: "No pay date",
    customFreq: "A different amount each month",
    open12: "See all 12 months", close12: "Hide the 12 months",
    sameNote: "It's the same amount every month. Change one and all 12 change.",
    customNote: "Each month has its own amount. Change only the ones you need.",
    customBtn: "Split differently across the year", sameBtn: "Back to the same every month",
    monthAria: "{month} amount", monthSaved: "{month} saved.",
    edit: "Edit item", back: "Back to details", editTitle: "Edit item",
    remove: "Remove from plan", removeAsk: "{line} is removed from every month of the plan. Anything already recorded stays.",
    removeConfirm: "Yes, remove", removeCancel: "Cancel", removed: "{line} was removed from the plan.",
    saving: "Saving…", close: "Close", cancel: "Cancel",
    errName: "Give it a name.", errAmount: "Enter a valid amount.", errDate: "Pick the first payment date.",
    errGeneric: "Couldn't save. Try again.",
  },
} as const;
export type SheetText = (typeof SM)["es"];

// ───────── Fecha de pago (bill planner) ─────────

/** Una línea con fecha de pago "obligatoria": gasto fijo. Los variables (del día a día) la dejan opcional. */
export const payDateRequired = (kind: "income" | "expense", fixed: boolean | null | undefined): boolean => kind === "expense" && fixed === true;

/** ¿Falta el día de pago de un gasto fijo? (Hoy no la puede mostrar sin fecha.) "custom" no tiene un día fijo. */
export function missingPayDate(line: { kind: "income" | "expense"; fixed?: boolean | null; frequency: Frequency; firstPayDate: ISODate | null }): boolean {
  return payDateRequired(line.kind, line.fixed) && line.frequency !== "custom" && !line.firstPayDate;
}

/** Día del mes del primer pago (1 a 31), o null si no hay fecha. */
export const payDayOf = (firstPayDate: ISODate | null): number | null => (firstPayDate ? parts(firstPayDate).d : null);

/** Día del mes (1 a 31) → fecha guardada de una línea mensual: ese día en enero del año (payDatesInMonth lo ajusta a cada mes). null si no es un día válido. */
export function dayToDate(day: number, year: number): ISODate | null {
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;
  return iso(year, 1, Math.min(day, daysInMonth(year, 1)));
}

/** Texto de "cuándo se paga": frecuencia y día en una frase. */
export function payText(line: { frequency: Frequency; firstPayDate: ISODate | null }, locale: Locale): string {
  const s = SM[locale], d = line.firstPayDate;
  const date = d ? formatDate(d, locale, "day") : "";
  switch (line.frequency) {
    case "custom": return s.customFreq;
    case "monthly": return d ? fill(s.everyMonth, { day: payDayOf(d)! }) : s.noDayMonthly;
    case "weekly": return d ? fill(s.everyWeek, { weekday: weekdayName(d, locale).toLowerCase(), date }) : s.noDay;
    case "fortnightly": return d ? fill(s.everyFortnight, { weekday: weekdayName(d, locale).toLowerCase(), date }) : s.noDay;
    case "yearly": return d ? fill(s.everyYear, { date }) : s.noDay;
    case "once": return d ? fill(s.onlyOnce, { date }) : s.noDay;
  }
}

// ───────── 12 meses ─────────

/** Los 12 montos de la cuadrícula: los guardados de la línea si llegan (`row`), o los que salen de su frecuencia. */
export function twelveMonths(line: { frequency: Frequency; amountCents: Cents; firstPayDate: ISODate | null; year: number }, row?: { a: Cents[] }): Cents[] {
  if (row && row.a.length === 12) return [...row.a];
  return monthAmounts({ frequency: line.frequency, amountCents: line.amountCents, firstPayDate: line.firstPayDate, year: line.year });
}

/** ¿Todos los meses valen lo mismo? (La cuadrícula lo explica distinto si no.) */
export const allSame = (months: Cents[]): boolean => months.every((v) => v === months[0]);

/**
 * Fecha del abono: hoy si el mes de la celda es el actual, o el día 1 de un mes pasado (el servidor exige que sea del mismo mes).
 * Un mes futuro devuelve null: no se registra un movimiento real en el futuro. `today` es la fecha ISO en la zona del usuario
 * (si no llega, se usa el reloj del dispositivo).
 */
export function abonoDay(year: number, month: number, today?: ISODate | Date): ISODate | null {
  const t = typeof today === "string" ? parts(today) : { y: (today ?? new Date()).getFullYear(), m: (today ?? new Date()).getMonth() + 1, d: (today ?? new Date()).getDate() };
  if (year * 12 + month > t.y * 12 + t.m) return null;
  return iso(year, month, year === t.y && month === t.m ? t.d : 1);
}

export const monthLabel = (month: number, locale: Locale): string => monthShort(month, locale);
export const monthTitle = (month: number, year: number, locale: Locale): string => fill(SM[locale].monthOf, { month: monthName(month, locale), year });
