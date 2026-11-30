import type { Locale } from "./types";

type Messages = Record<Locale, string>;

const EXACT: Record<string, Messages> = {
  "Authentication required": {
    tr: "Kimlik doğrulama gerekli",
    en: "Authentication required",
    de: "Authentifizierung erforderlich",
    es: "Se requiere autenticación",
  },
  "Admin access required": {
    tr: "Yönetici erişimi gerekli",
    en: "Admin access required",
    de: "Admin-Zugriff erforderlich",
    es: "Se requiere acceso de administrador",
  },
  "Invalid email or password": {
    tr: "Geçersiz e-posta veya şifre",
    en: "Invalid email or password",
    de: "Ungültige E-Mail oder falsches Passwort",
    es: "Correo o contraseña no válidos",
  },
  "This account has been suspended": {
    tr: "Bu hesap askıya alınmış",
    en: "This account has been suspended",
    de: "Dieses Konto wurde gesperrt",
    es: "Esta cuenta ha sido suspendida",
  },
  "An account with this email already exists": {
    tr: "Bu e-posta ile bir hesap zaten var",
    en: "An account with this email already exists",
    de: "Ein Konto mit dieser E-Mail existiert bereits",
    es: "Ya existe una cuenta con este correo",
  },
  "Too many registration attempts. Try again later.": {
    tr: "Çok fazla kayıt denemesi. Daha sonra tekrar deneyin.",
    en: "Too many registration attempts. Try again later.",
    de: "Zu viele Registrierungsversuche. Versuchen Sie es später erneut.",
    es: "Demasiados intentos de registro. Inténtalo más tarde.",
  },
  "Too many login attempts. Try again later.": {
    tr: "Çok fazla oturum açma denemesi. Daha sonra tekrar deneyin.",
    en: "Too many login attempts. Try again later.",
    de: "Zu viele Anmeldeversuche. Versuchen Sie es später erneut.",
    es: "Demasiados intentos de inicio de sesión. Inténtalo más tarde.",
  },
  "Too many failed attempts. Try again later.": {
    tr: "Çok fazla başarısız deneme. Daha sonra tekrar deneyin.",
    en: "Too many failed attempts. Try again later.",
    de: "Zu viele fehlgeschlagene Versuche. Versuchen Sie es später erneut.",
    es: "Demasiados intentos fallidos. Inténtalo más tarde.",
  },
  "Too many top-up attempts. Try again later.": {
    tr: "Çok fazla yükleme denemesi. Daha sonra tekrar deneyin.",
    en: "Too many top-up attempts. Try again later.",
    de: "Zu viele Aufladeversuche. Versuchen Sie es später erneut.",
    es: "Demasiados intentos de recarga. Inténtalo más tarde.",
  },
  "Key rotation limit reached. Try again later.": {
    tr: "Anahtar yenileme sınırına ulaşıldı. Daha sonra tekrar deneyin.",
    en: "Key rotation limit reached. Try again later.",
    de: "Limit für Schlüsselrotation erreicht. Versuchen Sie es später erneut.",
    es: "Límite de rotación de clave alcanzado. Inténtalo más tarde.",
  },
  "Payments are disabled in this environment": {
    tr: "Bu ortamda ödemeler devre dışı",
    en: "Payments are disabled in this environment",
    de: "Zahlungen sind in dieser Umgebung deaktiviert",
    es: "Los pagos están deshabilitados en este entorno",
  },
  "Deployment rate limit reached. Slow down.": {
    tr: "Dağıtım hız sınırına ulaşıldı. Biraz yavaşlayın.",
    en: "Deployment rate limit reached. Slow down.",
    de: "Rate-Limit für Deployments erreicht. Verlangsamen Sie das Tempo.",
    es: "Límite de despliegues alcanzado. Reduce el ritmo.",
  },
  "Invalid input": {
    tr: "Geçersiz giriş",
    en: "Invalid input",
    de: "Ungültige Eingabe",
    es: "Entrada no válida",
  },
  "Internal server error": {
    tr: "İç sunucu hatası",
    en: "Internal server error",
    de: "Interner Serverfehler",
    es: "Error interno del servidor",
  },
  "Malformed response": {
    tr: "Hatalı biçimlendirilmiş yanıt",
    en: "Malformed response",
    de: "Fehlerhafte Antwort",
    es: "Respuesta malformada",
  },
  "Network error. Please retry.": {
    tr: "Ağ hatası. Lütfen tekrar deneyin.",
    en: "Network error. Please retry.",
    de: "Netzwerkfehler. Bitte erneut versuchen.",
    es: "Error de red. Inténtalo de nuevo.",
  },
  "Name must be at least 2 characters": {
    tr: "Ad en az 2 karakter olmalı",
    en: "Name must be at least 2 characters",
    de: "Der Name muss mindestens 2 Zeichen lang sein",
    es: "El nombre debe tener al menos 2 caracteres",
  },
  "Invalid email address": {
    tr: "Geçersiz e-posta adresi",
    en: "Invalid email address",
    de: "Ungültige E-Mail-Adresse",
    es: "Dirección de correo no válida",
  },
  "Password must be at least 8 characters": {
    tr: "Şifre en az 8 karakter olmalı",
    en: "Password must be at least 8 characters",
    de: "Das Passwort muss mindestens 8 Zeichen lang sein",
    es: "La contraseña debe tener al menos 8 caracteres",
  },
  "Password must contain a lowercase letter": {
    tr: "Şifre bir küçük harf içermeli",
    en: "Password must contain a lowercase letter",
    de: "Das Passwort muss einen Kleinbuchstaben enthalten",
    es: "La contraseña debe contener una minúscula",
  },
  "Password must contain an uppercase letter": {
    tr: "Şifre bir büyük harf içermeli",
    en: "Password must contain an uppercase letter",
    de: "Das Passwort muss einen Großbuchstaben enthalten",
    es: "La contraseña debe contener una mayúscula",
  },
  "Password must contain a digit": {
    tr: "Şifre bir rakam içermeli",
    en: "Password must contain a digit",
    de: "Das Passwort muss eine Ziffer enthalten",
    es: "La contraseña debe contener un número",
  },
  "Pod name is required": {
    tr: "Pod adı gerekli",
    en: "Pod name is required",
    de: "Pod-Name ist erforderlich",
    es: "El nombre del pod es obligatorio",
  },
  "Pod name contains invalid characters": {
    tr: "Pod adı geçersiz karakterler içeriyor",
    en: "Pod name contains invalid characters",
    de: "Pod-Name enthält ungültige Zeichen",
    es: "El nombre del pod contiene caracteres no válidos",
  },
  "Invalid container image reference": {
    tr: "Geçersiz konteyner imaj referansı",
    en: "Invalid container image reference",
    de: "Ungültige Container-Image-Referenz",
    es: "Referencia de imagen de contenedor no válida",
  },
  "Minimum top-up is $5": {
    tr: "En düşük yükleme tutarı $5",
    en: "Minimum top-up is $5",
    de: "Mindestaufladung beträgt $5",
    es: "La recarga mínima es de $5",
  },
  "Maximum top-up is $10,000": {
    tr: "En yüksek yükleme tutarı $10.000",
    en: "Maximum top-up is $10,000",
    de: "Höchstaufladung beträgt $10.000",
    es: "La recarga máxima es de $10.000",
  },
  "Pod not found": {
    tr: "Pod bulunamadı",
    en: "Pod not found",
    de: "Pod nicht gefunden",
    es: "Pod no encontrado",
  },
  "Pod is already running": {
    tr: "Pod zaten çalışıyor",
    en: "Pod is already running",
    de: "Pod läuft bereits",
    es: "El pod ya está en ejecución",
  },
  "Pod is not running": {
    tr: "Pod çalışmıyor",
    en: "Pod is not running",
    de: "Pod läuft nicht",
    es: "El pod no está en ejecución",
  },
  "Insufficient balance to start the pod": {
    tr: "Pod'u başlatmak için bakiye yetersiz",
    en: "Insufficient balance to start the pod",
    de: "Unzureichendes Guthaben, um den Pod zu starten",
    es: "Saldo insuficiente para iniciar el pod",
  },
  "This GPU offer is no longer available": {
    tr: "Bu GPU teklifi artık mevcut değil",
    en: "This GPU offer is no longer available",
    de: "Dieses GPU-Angebot ist nicht mehr verfügbar",
    es: "Esta oferta de GPU ya no está disponible",
  },
  "No capacity left for this GPU right now": {
    tr: "Bu GPU için şu anda kapasite kalmadı",
    en: "No capacity left for this GPU right now",
    de: "Derzeit keine Kapazität für diese GPU verfügbar",
    es: "No queda capacidad para esta GPU en este momento",
  },
  "You already have a pod with this name": {
    tr: "Bu ada sahip bir pod'unuz zaten var",
    en: "You already have a pod with this name",
    de: "Sie haben bereits einen Pod mit diesem Namen",
    es: "Ya tienes un pod con este nombre",
  },
  "User not found": {
    tr: "Kullanıcı bulunamadı",
    en: "User not found",
    de: "Benutzer nicht gefunden",
    es: "Usuario no encontrado",
  },
  "You cannot demote your own admin account": {
    tr: "Kendi yönetici hesabınızın yetkisini düşüremezsiniz",
    en: "You cannot demote your own admin account",
    de: "Sie können Ihr eigenes Admin-Konto nicht herabstufen",
    es: "No puedes degradar tu propia cuenta de administrador",
  },
  "You cannot suspend your own account": {
    tr: "Kendi hesabınızı askıya alamazsınız",
    en: "You cannot suspend your own account",
    de: "Sie können Ihr eigenes Konto nicht sperren",
    es: "No puedes suspender tu propia cuenta",
  },
  "GPU offer not found": {
    tr: "GPU teklifi bulunamadı",
    en: "GPU offer not found",
    de: "GPU-Angebot nicht gefunden",
    es: "Oferta de GPU no encontrada",
  },
  "Cannot retire an offer with running pods": {
    tr: "Çalışan pod'ları olan bir teklif hizmet dışı bırakılamaz",
    en: "Cannot retire an offer with running pods",
    de: "Ein Angebot mit laufenden Pods kann nicht eingestellt werden",
    es: "No se puede retirar una oferta con pods en ejecución",
  },
  "This serverless endpoint is no longer available": {
    tr: "Bu sunucusuz uç nokta artık mevcut değil",
    en: "This serverless endpoint is no longer available",
    de: "Dieser Serverless-Endpunkt ist nicht mehr verfügbar",
    es: "Este endpoint serverless ya no está disponible",
  },
  "Too many pending requests on this endpoint": {
    tr: "Bu uç noktada çok fazla bekleyen istek var",
    en: "Too many pending requests on this endpoint",
    de: "Zu viele ausstehende Anfragen auf diesem Endpunkt",
    es: "Demasiadas solicitudes pendientes en este endpoint",
  },
  "You already have an endpoint with this name": {
    tr: "Bu ada sahip bir uç noktanız zaten var",
    en: "You already have an endpoint with this name",
    de: "Sie haben bereits einen Endpunkt mit diesem Namen",
    es: "Ya tienes un endpoint con este nombre",
  },
  "Serverless endpoint not found": {
    tr: "Sunucusuz uç nokta bulunamadı",
    en: "Serverless endpoint not found",
    de: "Serverless-Endpunkt nicht gefunden",
    es: "Endpoint serverless no encontrado",
  },
  "Too many serverless requests. Try again later.": {
    tr: "Çok fazla sunucusuz istek. Daha sonra tekrar deneyin.",
    en: "Too many serverless requests. Try again later.",
    de: "Zu viele Serverless-Anfragen. Versuchen Sie es später erneut.",
    es: "Demasiadas solicitudes serverless. Inténtalo más tarde.",
  },
  "Endpoint name is required": {
    tr: "Uç nokta adı gerekli",
    en: "Endpoint name is required",
    de: "Endpunkt-Name ist erforderlich",
    es: "El nombre del endpoint es obligatorio",
  },
  "Endpoint name must be at most 48 characters": {
    tr: "Uç nokta adı en fazla 48 karakter olabilir",
    en: "Endpoint name must be at most 48 characters",
    de: "Der Endpunkt-Name darf höchstens 48 Zeichen lang sein",
    es: "El nombre del endpoint puede tener 48 caracteres como máximo",
  },
  "workersMax must be at least workersMin": {
    tr: "workersMax, workersMin değerinden küçük olamaz",
    en: "workersMax must be at least workersMin",
    de: "workersMax darf nicht kleiner als workersMin sein",
    es: "workersMax no puede ser menor que workersMin",
  },
  "Input must be at most 8000 characters": {
    tr: "Girdi en fazla 8000 karakter olabilir",
    en: "Input must be at most 8000 characters",
    de: "Die Eingabe darf höchstens 8000 Zeichen lang sein",
    es: "La entrada puede tener 8000 caracteres como máximo",
  },
};

const TEMPLATES: Array<{
  pattern: RegExp;
  messages: Record<Locale, (amount: string) => string>;
}> = [
  {
    pattern: /^Insufficient balance\. You need at least \$(\d+(?:\.\d+)?) to deploy this GPU\.$/,
    messages: {
      tr: (amount) => `Yetersiz bakiye. Bu GPU'yu dağıtmak için en az $${amount} gerekiyor.`,
      en: (amount) => `Insufficient balance. You need at least $${amount} to deploy this GPU.`,
      de: (amount) => `Unzureichendes Guthaben. Sie benötigen mindestens $${amount}, um diese GPU bereitzustellen.`,
      es: (amount) => `Saldo insuficiente. Necesitas al menos $${amount} para desplegar esta GPU.`,
    },
  },
  {
    pattern: /^Minimum top-up amount is \$(\d+(?:\.\d+)?)$/,
    messages: {
      tr: (amount) => `En düşük yükleme tutarı $${amount}`,
      en: (amount) => `Minimum top-up amount is $${amount}`,
      de: (amount) => `Mindestaufladebetrag beträgt $${amount}`,
      es: (amount) => `El importe mínimo de recarga es de $${amount}`,
    },
  },
];

export function translateError(message: string, locale: Locale): string {
  const exact = EXACT[message];
  if (exact) return exact[locale];
  for (const template of TEMPLATES) {
    const match = message.match(template.pattern);
    if (match) return template.messages[locale](match[1]);
  }
  return message;
}
