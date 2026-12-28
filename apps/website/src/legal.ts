import { RISK_NOTICE } from '@qd/shared'
const env = import.meta.env as Record<string, string | undefined>
/** Datos del titular. Mientras no se configuren, los textos lo dicen en vez de inventarlos. */
const OWNER = env.VITE_LEGAL_OWNER || 'el titular del proyecto Quantum Desk (identificación completa pendiente de publicar)', CONTACT = env.VITE_CONTACT_EMAIL || 'el apartado Issues del repositorio público del proyecto en GitHub (sin incluir datos personales)'
export const LEGAL_DATE = '28 de diciembre de 2026'
export const LEGAL: Record<string, { title: string; description: string; body: [string, string[]][] }> = {
  privacidad: { title: 'Política de privacidad', description: 'Qué datos guarda Quantum Desk, para qué, durante cuánto tiempo y cómo borrarlos.', body: [
    ['Responsable', [`El responsable del tratamiento es ${OWNER}. Puedes escribir a ${CONTACT}.`]],
    ['Usar la app sin cuenta', ['Tu progreso, gráficos y operaciones simuladas se guardan en tu navegador. No se envían a nuestro servidor.', 'Al abrir un gráfico de criptomonedas, tu navegador pide los precios directamente a la API pública de Binance, que recibe tu dirección IP como cualquier sitio web.']],
    ['Usar la app con cuenta', ['Guardamos tu correo, el nombre que indiques, tu zona horaria, tu progreso, tus gráficos, tus conversaciones con Intelligence, tu actividad en el simulador y la hora de tu última actividad.', 'Lo usamos para prestarte el servicio que has pedido (ejecución del contrato), y para mantener la seguridad, evitar trampas en el ranking y corregir errores (interés legítimo).']],
    ['Intelligence', ['Cuando la IA está activa, tu pregunta, los mensajes recientes de esa conversación y las imágenes que adjuntes se envían a Anthropic para generar la respuesta. Anthropic puede conservarlos hasta 30 días por seguridad. No incluyas datos personales ni capturas de cuentas reales.']],
    ['Ranking', ['Participar es opcional y está apagado al empezar. Si participas, los demás ven tu alias, tu avatar y tu XP, y solo si lo permites tu racha, tus insignias y tu progreso. Nunca mostramos tu correo ni tu nombre.']],
    ['Quién trata los datos', ['Supabase aloja la base de datos y las cuentas. Vercel aloja las páginas y las funciones del servidor. Anthropic procesa las consultas de IA. No vendemos datos ni usamos publicidad.', 'Algunos proveedores pueden tratar datos fuera del Espacio Económico Europeo, con las garantías previstas en sus contratos.']],
    ['Conservación', ['Los datos de la cuenta se conservan mientras exista. Al eliminarla se borran de la base de datos; las copias de seguridad caducan según el plazo descrito en la política de copias del proyecto.']],
    ['Tus derechos', ['Desde Ajustes puedes descargar todos tus datos en un archivo y eliminar tu cuenta. También puedes pedir acceso, rectificación, oposición o limitación, y reclamar ante la autoridad de protección de datos de tu país; en España, la Agencia Española de Protección de Datos.']],
    ['Menores', ['La plataforma está pensada para mayores de 16 años.']],
  ] },
  cookies: { title: 'Cookies y almacenamiento', description: 'Quantum Desk no usa cookies de publicidad ni de seguimiento.', body: [
    ['Esta web', ['No instala cookies ni carga servicios de análisis o publicidad. Por eso no verás un aviso para aceptarlas.']],
    ['La aplicación', ['Usa el almacenamiento de tu navegador, que es necesario para funcionar: guarda tu progreso, tus gráficos, tus preferencias, una copia de la app para usarla sin conexión y, si entras en tu cuenta, la sesión.']],
    ['Cómo borrarlo', ['En la app, abre Ajustes y elige «Borrar datos de este dispositivo». También puedes borrar los datos del sitio desde tu navegador.']],
    ['Si esto cambia', ['Antes de añadir cualquier herramienta de medición que no sea imprescindible, te pediremos permiso.']],
  ] },
  terminos: { title: 'Términos de uso', description: 'Las reglas para usar Quantum Desk.', body: [
    ['Qué es Quantum Desk', [`Una plataforma educativa y de simulación gestionada por ${OWNER}. No es un bróker, no recibe dinero para invertir y no ejecuta órdenes reales.`]],
    ['Tu cuenta', ['Eres responsable de proteger tu contraseña. Usa una cuenta por persona y un alias que no suplante a nadie ni resulte ofensivo.']],
    ['Uso permitido', ['Puedes usar la plataforma para aprender y practicar. No está permitido intentar acceder a datos de otras personas, automatizar respuestas para ganar XP, saturar el servicio ni usarlo para vender señales.']],
    ['Suspensiones', ['Podemos suspender cuentas que incumplan estas reglas o excluir del ranking puntuaciones irregulares. Dejamos constancia del motivo y puedes pedir una revisión.']],
    ['Disponibilidad', ['Trabajamos para que el servicio funcione de forma continua, pero puede haber interrupciones, cambios o errores. Los precios de mercado pueden llegar con retraso o no estar disponibles.']],
    ['Planes', ['El acceso actual es gratuito y los pagos están desactivados. Si en el futuro hay planes de pago, verás el precio y las condiciones antes de contratar.']],
    ['Responsabilidad', ['Las decisiones que tomes con dinero real son tuyas. Nada de lo dispuesto aquí limita los derechos que la ley reconoce a los consumidores.']],
  ] },
  riesgos: { title: 'Aviso de riesgos', description: 'Lo que debes saber antes de operar con dinero real.', body: [
    ['Resumen', [RISK_NOTICE]],
    ['Operar puede hacerte perder dinero', ['La mayoría de las personas que hacen trading a corto plazo pierde dinero. Con productos apalancados puedes perder muy rápido y, según el producto, más de lo que depositaste.']],
    ['La simulación no es el mercado', ['El simulador no reproduce la liquidez, el deslizamiento, los huecos de precio ni la presión de arriesgar dinero propio. Un buen resultado simulado no predice uno real.']],
    ['El pasado no garantiza el futuro', ['Un backtest rentable puede deberse al azar o a haber ajustado las reglas a los datos.']],
    ['No damos señales ni consejos', ['Las lecciones, los gráficos y las respuestas de Intelligence son educativos y no tienen en cuenta tu situación. Si necesitas asesoramiento, acude a un profesional autorizado y comprueba en el registro del supervisor que lo está.']],
  ] },
  ia: { title: 'Uso de la inteligencia artificial', description: 'Qué hace la IA en Quantum Desk, qué no hace y cómo se tratan tus consultas.', body: [
    ['Para qué se usa', ['Quantum Intelligence explica conceptos, revisa cálculos, comenta gráficos y propone ejercicios. Usa modelos Claude, de Anthropic.']],
    ['Qué no hace', ['No predice precios, no da señales de compra o venta y no decide por ti. Separa los hechos de las hipótesis y dice cuándo no sabe algo.']],
    ['Puede equivocarse', ['Contrasta lo importante. Los cálculos de las calculadoras y la corrección de los ejercicios no dependen de la IA: los hace código con pruebas.']],
    ['Cuando no está disponible', ['Si la IA está apagada, no hay conexión o has llegado al límite diario, responde un tutor local que busca en la biblioteca. La app te indica siempre cuál de los dos contesta.']],
    ['Tus consultas', ['Se envían a Anthropic para generar la respuesta y pueden conservarse hasta 30 días por seguridad. No escribas datos personales, contraseñas ni números de cuenta.']],
  ] },
}
