// Textos del aviso para instalar la app y activar notificaciones.
import type { Messages } from "@/i18n";

export type PwaTexts = {
  label: string; installTitle: string; installText: string; install: string;
  notifyTitle: string; notifyText: string; notify: string; later: string;
  notifyOn: string; notifyDenied: string; notifyError: string;
  iosText: string; helpTitle: string; helpInstalled: string; helpIos: string; helpAndroid: string; helpDesktop: string;
};

export const M = {
  es: {
    label: "Revolución 360 en tu teléfono",
    installTitle: "Instala la app",
    installText: "Ábrela desde tu pantalla de inicio, como cualquier app.",
    install: "Instalar la app",
    notifyTitle: "Recibe tus avisos",
    notifyText: "Te avisamos del cierre de mes y de tu racha. Nunca montos.",
    notify: "Activar notificaciones",
    later: "Ahora no",
    notifyOn: "Notificaciones activadas.",
    notifyDenied: "El navegador bloqueó las notificaciones. Puedes activarlas en sus ajustes.",
    notifyError: "No pudimos activar las notificaciones. Intenta de nuevo.",
    iosText: "En Safari, toca Compartir (el cuadro con la flecha) y luego \"Agregar a pantalla de inicio\". En iPhone, los avisos solo llegan con la app instalada.",
    helpTitle: "Instalar la app",
    helpInstalled: "Ya la tienes instalada. Ábrela desde tu pantalla de inicio.",
    helpIos: "iPhone: en Safari toca Compartir → \"Agregar a pantalla de inicio\". Los avisos solo llegan con la app instalada.",
    helpAndroid: "Android: en Chrome toca el menú ⋮ → \"Instalar app\".",
    helpDesktop: "Computador: en Chrome o Edge, toca el ícono de instalar en la barra de dirección.",
  },
  en: {
    label: "Revolución 360 on your phone",
    installTitle: "Install the app",
    installText: "Open it from your home screen, like any app.",
    install: "Install the app",
    notifyTitle: "Get your reminders",
    notifyText: "We remind you to close your month and about your streak. Never amounts.",
    notify: "Turn on notifications",
    later: "Not now",
    notifyOn: "Notifications on.",
    notifyDenied: "Your browser blocked notifications. You can turn them on in its settings.",
    notifyError: "We couldn't turn on notifications. Try again.",
    iosText: "In Safari, tap Share (the square with the arrow), then \"Add to Home Screen\". On iPhone, reminders only arrive with the app installed.",
    helpTitle: "Install the app",
    helpInstalled: "It's already installed. Open it from your home screen.",
    helpIos: "iPhone: in Safari tap Share → \"Add to Home Screen\". Reminders only arrive with the app installed.",
    helpAndroid: "Android: in Chrome tap the ⋮ menu → \"Install app\".",
    helpDesktop: "Computer: in Chrome or Edge, tap the install icon in the address bar.",
  },
} satisfies Messages<PwaTexts>;
