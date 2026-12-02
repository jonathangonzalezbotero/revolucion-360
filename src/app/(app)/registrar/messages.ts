import type { Messages } from "@/i18n";

export const M = {
  es: {
    title: "Registro rápido", close: "Cerrar sin guardar", type: "Tipo", out: "Gasto", in: "Ingreso", amount: "Monto", category: "Categoría",
    more: "Más ▾", less: "Menos ▴", catHint: "Opcional: si no eliges, queda sin categoría.", account: "Cuenta", noAccount: "Sin cuenta", date: "Fecha", today: "Hoy", desc: "Descripción (opcional)", descPhOut: "Ej. Café, McDonald's, Uber", descPhIn: "Ej. Sueldo, venta, reembolso",
    save: "Guardar", saving: "Guardando…", saved: "Guardado.", help: "Atajo: mantén presionado el ícono de la app → Registrar gasto",
    keypad: "Teclado numérico", del: "Borrar", dot: "Punto decimal", needAmount: "Escribe un monto.",
    dupTitle: "Se parece a uno que ya tienes", dupText: "{desc} · {date} · {amount}. ¿Es el mismo?", dupForce: "Guardar igual", dupCancel: "Cancelar",
    readOnly: "Tu cuenta está en solo lectura: puedes ver tus movimientos, no cambiarlos.",
    soon: { title: "El registro rápido llega pronto", text: "Estamos terminando esta sección. Mientras tanto, tu plan sigue en Inicio.", cta: "Ir a Inicio" },
  },
  en: {
    title: "Quick log", close: "Close without saving", type: "Type", out: "Expense", in: "Income", amount: "Amount", category: "Category",
    more: "More ▾", less: "Less ▴", catHint: "Optional: if you pick none, it stays uncategorized.", account: "Account", noAccount: "No account", date: "Date", today: "Today", desc: "Description (optional)", descPhOut: "E.g. Coffee, McDonald's, Uber", descPhIn: "E.g. Salary, sale, refund",
    save: "Save", saving: "Saving…", saved: "Saved.", help: "Shortcut: press and hold the app icon → Add expense",
    keypad: "Number pad", del: "Delete", dot: "Decimal point", needAmount: "Enter an amount.",
    dupTitle: "This looks like one you already have", dupText: "{desc} · {date} · {amount}. Is it the same one?", dupForce: "Save anyway", dupCancel: "Cancel",
    readOnly: "Your account is read-only: you can see your transactions, not change them.",
    soon: { title: "Quick log is coming soon", text: "We're finishing this section. Meanwhile, your plan is still on Home.", cta: "Go to Home" },
  },
} satisfies Messages<unknown>;
