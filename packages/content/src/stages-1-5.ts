import type { Stage } from '@qd/engines'
import { L, U } from './dsl'

export const stages1to5: Stage[] = [
  { id: 'principiante', n: 1, name: 'Principiante', info: 'Qué es el trading, mercados y activos', units: [
    U('que-es', 'Qué es el trading',
      L('trading-vs-inversion', 'Trading e inversión', 'mercados', [
        ['Dos horizontes distintos', 'Invertir busca participar del crecimiento de un activo durante años. Hacer trading busca aprovechar movimientos de precio en plazos cortos: minutos, días o semanas.'],
        ['Lo que nadie debería ocultarte', 'La mayoría de quienes operan a corto plazo pierde dinero. Comisiones, apalancamiento y decisiones impulsivas pesan más que acertar la dirección. Por eso aquí practicas sin dinero real.'],
      ], [
        ['¿Qué diferencia mejor al trading de la inversión a largo plazo?', 'El horizonte temporal y la forma de gestionar el riesgo', 'Que el trading siempre gana más', 'Que solo se hace con criptomonedas', 'Ambos compran activos; cambia el plazo, la frecuencia y cómo se controla la pérdida.'],
        ['Un anuncio promete un 10 % mensual garantizado. ¿Qué deberías pensar?', 'Es una señal de fraude: ningún rendimiento de mercado está garantizado', 'Es normal si el sistema es automático', 'Es fiable si muestra capturas de ganancias', 'Nadie controla el precio futuro. Garantizar rentabilidad es una de las señales más claras de estafa.'],
      ], 'porcentaje pnl'),
      L('oferta-demanda', 'Por qué se mueve el precio', 'mercados', [
        ['Una subasta continua', 'El precio es el último acuerdo entre un comprador y un vendedor. Si hay más urgencia por comprar, los compradores aceptan pagar más y el precio sube.'],
        ['Bid, ask y spread', 'El bid es lo máximo que alguien ofrece por comprar; el ask, lo mínimo que alguien pide por vender. La diferencia, el spread, es un coste que pagas al entrar.'],
      ], [
        ['El bid está en 99,90 y el ask en 100,10. ¿Cuál es el spread?', '0,20', '100,00', '0,10', '100,10 − 99,90 = 0,20.'],
        ['Si envías una orden de compra a mercado, ¿a qué precio se ejecuta normalmente?', 'Al ask', 'Al bid', 'Al cierre anterior', 'Una compra a mercado toma la mejor oferta de venta disponible: el ask.'],
      ], 'porcentaje')),
    U('activos', 'Mercados y activos',
      L('tipos-mercado', 'Los grandes mercados', 'mercados', [
        ['Cinco familias', 'Acciones: partes de una empresa. Índices: cestas de acciones. Forex: pares de divisas. Materias primas: oro, petróleo o cereales. Criptoactivos: redes digitales que cotizan todo el día.'],
        ['Cada uno tiene su ritmo', 'Las bolsas abren y cierran, así que pueden amanecer con huecos de precio. Forex opera 24 horas de lunes a viernes. Las criptomonedas no cierran nunca.'],
      ], [
        ['En EUR/USD = 1,10, ¿qué significa el precio?', 'Un euro cuesta 1,10 dólares', 'Un dólar cuesta 1,10 euros', 'El euro sube un 1,10 %', 'La primera divisa es la base: el precio dice cuántos dólares cuesta un euro.'],
        ['¿Por qué las acciones suelen abrir con huecos?', 'Porque llegan noticias mientras la bolsa está cerrada', 'Porque el gráfico tiene errores', 'Porque el volumen es cero todo el día', 'La información acumulada fuera de horario se refleja de golpe en la apertura.'],
      ], 'pips'),
      L('ordenes', 'Tipos de órdenes', 'mercados', [
        ['Mercado, límite y stop', 'Una orden a mercado se ejecuta ya, al precio disponible. Una orden límite espera un precio igual o mejor. Una orden stop se activa cuando el precio alcanza un nivel.'],
        ['Stop loss y take profit', 'El stop loss cierra la operación si te equivocas. El take profit la cierra en tu objetivo. En movimientos bruscos el stop puede ejecutarse a peor precio: se llama deslizamiento.'],
      ], [
        ['Quieres comprar solo si el precio baja a 95. Ahora está en 100. ¿Qué orden usas?', 'Límite de compra en 95', 'Orden a mercado', 'Stop de compra en 95', 'Una orden límite de compra espera por debajo del precio actual.'],
        ['¿Garantiza un stop loss el precio exacto de salida?', 'No: con huecos o poca liquidez puede haber deslizamiento', 'Sí, siempre', 'Solo si la posición es grande', 'Al activarse suele convertirse en una orden a mercado y se ejecuta al precio disponible.'],
      ], 'pnl rr')),
    U('primer-riesgo', 'Tu primera regla: el riesgo',
      L('uno-por-ciento', 'Arriesgar poco en cada operación', 'riesgo', [
        ['La regla del 1 %', 'Muchos operadores limitan la pérdida máxima de cada operación a un 1 % de la cuenta. Con esa regla, diez fallos seguidos cuestan cerca de un 10 %, no la cuenta entera.'],
        ['Riesgo no es inversión', 'Comprar 2.000 $ de un activo no significa arriesgar 2.000 $. Tu riesgo es la distancia entre la entrada y el stop, multiplicada por la cantidad.'],
      ], [
        ['Compras 10 unidades a 50 $ con stop en 48 $. ¿Cuánto arriesgas?', '20 $', '500 $', '480 $', '(50 − 48) × 10 = 20 $, sin contar comisiones ni deslizamiento.'],
      ], 'riesgo tamano'),
      L('largo-corto', 'Posiciones largas y cortas', 'riesgo', [
        ['Ganar si sube, ganar si baja', 'En una posición larga compras primero y ganas si el precio sube. En una corta vendes algo prestado y ganas si baja, porque lo recompras más barato.'],
        ['El riesgo no es simétrico', 'Un activo solo puede caer hasta cero, pero puede subir sin límite. Una posición corta sin stop tiene una pérdida potencial ilimitada.'],
      ], [
        ['Abres un corto en 200 $ y cierras en 180 $. ¿Qué ha pasado?', 'Has ganado 20 $ por unidad', 'Has perdido 20 $ por unidad', 'No hay resultado hasta que suba', 'En corto ganas cuando el precio baja: 200 − 180 = 20 $.'],
      ], 'pnl posicion')),
  ] },
  { id: 'fundamentos', n: 2, name: 'Fundamentos', info: 'Velas japonesas, temporalidades y tendencias', units: [
    U('velas', 'Velas japonesas',
      L('anatomia', 'Anatomía de una vela', 'velas', [
        ['Cuatro precios', 'Cada vela resume un periodo con apertura, máximo, mínimo y cierre. El cuerpo une apertura y cierre; las mechas llegan al máximo y al mínimo.', 'velas-color'],
        ['El color dice quién ganó', 'Verde: cerró por encima de la apertura. Roja: cerró por debajo. Una mecha larga indica que el precio llegó hasta allí y fue rechazado.'],
      ], [
        ['Apertura 100, máximo 108, mínimo 97 y cierre 99. ¿Cómo es la vela?', 'Bajista, con mecha superior larga', 'Alcista, con mecha inferior larga', 'Un doji perfecto', 'Cierra por debajo de la apertura (99 < 100) y la mecha superior mide 8.'],
      ], 'velas-color velas-rango'),
      L('velas-senal', 'Velas que dan información', 'patrones', [
        ['Martillo y estrella fugaz', 'El martillo aparece tras una caída y tiene una mecha inferior larga: los vendedores empujaron, pero el precio se recuperó. La estrella fugaz es lo contrario tras una subida.', 'patron'],
        ['El contexto manda', 'La misma forma en medio de un rango no dice casi nada. Una vela gana valor en una zona relevante y si la siguiente la confirma.'],
      ], [
        ['¿Dónde tiene más sentido prestar atención a un martillo?', 'Sobre un soporte, después de una caída', 'En mitad de un rango lateral', 'En cualquier punto del gráfico', 'La forma sola no basta: importa dónde aparece y qué la precede.'],
      ], 'patron velas-rango')),
    U('temporalidades', 'Temporalidades',
      L('marcos', 'El mismo mercado, varios relojes', 'tendencia', [
        ['Una vela de 4 horas contiene cuatro de 1 hora', 'Cambiar de temporalidad no cambia el mercado, cambia el detalle. Los marcos altos filtran ruido; los bajos muestran más movimientos y más señales falsas.'],
        ['De mayor a menor', 'Un método habitual: dirección en el marco alto, zona en el intermedio y entrada en el bajo.'],
      ], [
        ['El gráfico diario es alcista y el de 5 minutos, bajista. ¿Qué es lo más razonable?', 'Puede ser un retroceso dentro de la subida mayor', 'Uno de los dos gráficos está mal', 'La tendencia diaria ha terminado', 'Los marcos pequeños se mueven contra el grande con frecuencia sin cambiarlo.'],
        ['¿Cuántas velas de 15 minutos caben en una de 4 horas?', '16', '4', '60', '4 horas son 240 minutos: 240 / 15 = 16.'],
      ], 'tendencia'),
      L('escala', 'Escalas y porcentajes', 'matematicas', [
        ['Un dólar no siempre pesa lo mismo', 'Subir de 10 a 11 es un 10 %; de 100 a 101, un 1 %. Compara movimientos en porcentaje, no en dinero.'],
        ['Las pérdidas no se compensan igual', 'Tras caer un 50 % necesitas subir un 100 % para volver al inicio, porque partes de una base menor.'],
      ], [
        ['Un activo cae un 20 % y luego sube un 20 %. ¿Dónde termina?', 'Un 4 % por debajo del inicio', 'En el mismo punto', 'Un 4 % por encima', '100 → 80 → 96.'],
      ], 'porcentaje recuperacion')),
    U('tendencias', 'Tendencias',
      L('maximos-minimos', 'Máximos y mínimos', 'tendencia', [
        ['La definición más útil', 'Tendencia alcista: máximos y mínimos crecientes. Bajista: máximos y mínimos decrecientes. Lateral: el precio oscila entre dos niveles.', 'tendencia'],
        ['Cuándo se pone en duda', 'Una tendencia alcista se debilita cuando el precio pierde su último mínimo relevante. Hasta entonces, las caídas son retrocesos.'],
      ], [
        ['El precio marca 100, 110, 105, 118 y 111. ¿Qué estructura es?', 'Alcista: máximos 110 y 118, mínimos 105 y 111', 'Bajista: ha caído de 118 a 111', 'Lateral', 'Cada máximo y cada mínimo supera al anterior.'],
      ], 'tendencia directriz'),
      L('directrices', 'Trazar líneas de tendencia', 'tendencia', [
        ['Dos puntos la dibujan, el tercero la confirma', 'En una subida, une mínimos crecientes. En una bajada, une máximos decrecientes. Con dos toques es una hipótesis; con tres o más gana fiabilidad.', 'directriz'],
        ['No fuerces la línea', 'Si tienes que cortar varias velas para que encaje, probablemente no está ahí.'],
      ], [
        ['¿Qué puntos unes para una directriz bajista?', 'Los máximos decrecientes', 'Los mínimos crecientes', 'Los cierres de cada vela', 'La directriz bajista actúa como techo del movimiento.'],
      ], 'directriz tendencia')),
  ] },
  { id: 'tecnico', n: 3, name: 'Técnico', info: 'Soportes, resistencias y líneas de tendencia', units: [
    U('niveles', 'Soportes y resistencias',
      L('soporte', 'El soporte', 'soportes', [
        ['Donde la caída se frena', 'Un soporte es una zona en la que el precio dejó de caer varias veces porque apareció demanda. Es una zona, no una línea exacta.', 'soporte'],
        ['Cómo valorarlo', 'Pesa más si tiene varios toques separados en el tiempo, rebotes rápidos y se ve también en temporalidades mayores.'],
      ], [
        ['¿Qué hace más relevante a un soporte?', 'Varios rebotes claros separados en el tiempo', 'Que coincida con tu precio de compra', 'Que lo haya tocado una sola mecha', 'La repetición muestra que el mercado reacciona ahí; tu precio de compra no le importa.'],
      ], 'soporte velas-rango'),
      L('resistencia', 'La resistencia', 'soportes', [
        ['Donde la subida se agota', 'Una resistencia es la zona en la que aparece oferta suficiente para frenar el avance.', 'resistencia'],
        ['Cambio de papel', 'Cuando una resistencia se rompe con claridad, a menudo pasa a actuar como soporte. No es una ley: es una hipótesis que se comprueba cuando el precio vuelve.'],
      ], [
        ['El precio rompe 50, sube a 54 y vuelve a 50, donde rebota. ¿Qué ha hecho el nivel 50?', 'Ha pasado de resistencia a soporte', 'Ha dejado de existir', 'Sigue siendo resistencia', 'Es el cambio de polaridad: el antiguo techo sirve de suelo.'],
      ], 'resistencia soporte')),
    U('canales', 'Canales y rangos',
      L('rangos', 'Mercados laterales', 'price-action', [
        ['Encerrado entre dos niveles', 'En un rango, compradores y vendedores están equilibrados. El precio va del suelo al techo hasta que uno de los dos cede.', 'rango'],
        ['El centro es mal sitio', 'Operar en mitad del rango deja el stop lejos y el objetivo cerca. Los extremos ofrecen mejor relación riesgo/beneficio.'],
      ], [
        ['En un rango de 100 a 110, ¿dónde es peor la relación riesgo/beneficio de una compra?', 'En 107', 'En 101', 'En 100,5', 'En 107 quedan 3 hasta el techo y 7 hasta el suelo.'],
      ], 'rango soporte'),
      L('canales', 'Canales inclinados', 'tendencia', [
        ['Dos paralelas', 'Un canal se forma con una directriz y su paralela en el lado contrario. Ayuda a ver si el precio está estirado respecto a su tendencia.', 'directriz'],
        ['Salir del canal no es girar', 'Perder la base de un canal alcista indica pérdida de ritmo. Puede venir un giro, un lateral o un canal con menos pendiente.'],
      ], [
        ['El precio pierde la base de un canal alcista. ¿Qué sabes con seguridad?', 'Que el ritmo de subida ha cambiado', 'Que empieza una tendencia bajista', 'Que hay que vender', 'La ruptura informa de un cambio de ritmo; el resto son hipótesis.'],
      ], 'directriz resistencia')),
    U('rupturas', 'Rupturas',
      L('ruptura', 'Ruptura o falsa ruptura', 'liquidez', [
        ['El cierre importa', 'Que una mecha supere un nivel no basta. Un cierre al otro lado, con continuidad, muestra aceptación del nuevo precio.', 'estructura'],
        ['Esperar tiene coste', 'Si esperas confirmación entras más tarde y con peor precio. Si no esperas, te expones a más rupturas falsas. No hay opción gratis.'],
      ], [
        ['¿Qué indica mejor una ruptura con aceptación?', 'Cierres al otro lado del nivel y continuidad', 'Una mecha larga que lo atraviesa', 'Que el precio esté cerca del nivel', 'La mecha enseña un intento; los cierres, aceptación.'],
      ], 'estructura rango'),
      L('retest', 'El retest', 'soportes', [
        ['Volver a comprobar', 'Tras una ruptura, el precio vuelve a veces al nivel roto. Ese retorno permite definir un stop cercano: al otro lado del nivel.', 'posicion'],
        ['A veces no vuelve', 'En rupturas fuertes no hay retest. Perseguir el precio amplía el stop y empeora la relación riesgo/beneficio.'],
      ], [
        ['¿Qué ventaja ofrece entrar en el retest?', 'Un punto de invalidación claro y cercano', 'La seguridad de que subirá', 'No necesitar stop', 'El nivel roto define dónde la idea deja de tener sentido.'],
      ], 'posicion soporte')),
  ] },
  { id: 'intermedio', n: 4, name: 'Intermedio', info: 'Patrones, estructuras y volumen', units: [
    U('figuras', 'Figuras chartistas',
      L('giro', 'Figuras de giro', 'patrones', [
        ['Doble techo y doble suelo', 'El precio falla dos veces en la misma zona. La figura no está completa hasta que rompe el punto intermedio.', 'figura'],
        ['Hombro-cabeza-hombro', 'Tres máximos con el central más alto. La ruptura de la línea clavicular la completa. Su objetivo teórico es orientativo.'],
      ], [
        ['¿Cuándo se completa un doble techo?', 'Al romper el mínimo entre los dos techos', 'Al tocar el segundo techo', 'Al superar el primer techo', 'Antes de la ruptura puede ser solo un rango.'],
      ], 'figura patron'),
      L('continuacion', 'Figuras de continuación', 'patrones', [
        ['Banderas y triángulos', 'Tras un impulso, el precio descansa: una bandera es un canal corto en contra; un triángulo, una compresión. Después puede continuar en la dirección previa.', 'figura'],
        ['También fallan', 'Los estudios serios encuentran tasas de acierto lejos del 100 % y muy variables. Una figura ordena la idea; el riesgo te protege cuando falla.'],
      ], [
        ['¿Qué caracteriza a una bandera alcista?', 'Un impulso fuerte y un canal corto ligeramente bajista', 'Dos máximos a la misma altura', 'Tres mínimos decrecientes', 'Es una pausa ordenada después de un impulso.'],
      ], 'figura tendencia')),
    U('volumen', 'Volumen',
      L('leer-volumen', 'Leer el volumen', 'volumen', [
        ['Participación', 'El volumen cuenta cuánto se ha negociado. Un movimiento con volumen alto refleja más participación que otro con volumen escaso.'],
        ['No indica dirección', 'Por cada compra hay una venta. El volumen dice cuánta actividad hubo, no quién ganará. En forex, además, suele ser parcial: el de un solo intermediario.'],
      ], [
        ['Una ruptura ocurre con volumen muy bajo. ¿Qué te sugiere?', 'Poca participación: conviene desconfiar', 'Que es más fiable', 'Que el activo no se puede vender', 'Sin participación, es más fácil que el precio regrese.'],
        ['¿Significa un volumen alto que hay más compradores que vendedores?', 'No: cada operación tiene un comprador y un vendedor', 'Sí, siempre', 'Solo en acciones', 'Lo que cambia es la urgencia de cada lado, no el número de unidades.'],
      ], 'estructura'),
      L('vwap', 'VWAP', 'volumen', [
        ['El precio medio real', 'El VWAP pondera cada precio por su volumen. Indica a qué precio medio se ha negociado en la sesión.'],
        ['Uso como referencia', 'Por encima del VWAP, el comprador medio del día gana; por debajo, pierde. Se usa como referencia de ejecución, no como señal automática.'],
      ], [
        ['Se negocian 100 unidades a 10 $ y 300 a 12 $. ¿Cuál es el VWAP?', '11,50 $', '11,00 $', '12,00 $', '(100 × 10 + 300 × 12) / 400 = 11,50.'],
      ], 'media')),
    U('estructura', 'Estructura de mercado',
      L('impulsos', 'Impulsos y retrocesos', 'price-action', [
        ['El mercado respira', 'Las tendencias avanzan con impulsos y descansan con retrocesos. Un impulso es rápido y amplio; un retroceso, lento y solapado.', 'fibo'],
        ['Qué cambia la estructura', 'En una tendencia alcista, superar el último máximo la confirma. Perder el último mínimo relevante es el primer aviso de cambio.'],
      ], [
        ['En una tendencia alcista, ¿qué pone en duda la estructura?', 'Perder el último mínimo relevante', 'Una vela roja', 'Un retroceso del 38 %', 'Los retrocesos son normales; romper el mínimo previo ya no lo es.'],
      ], 'tendencia fibo'),
      L('plan', 'Montar una operación', 'riesgo', [
        ['Tres precios antes de entrar', 'Antes de abrir nada debes conocer la entrada, el stop y el objetivo. Si no puedes decir dónde te equivocas, no tienes un plan.', 'posicion'],
        ['El orden correcto', 'Primero sitúa el stop donde la idea queda invalidada. Después calcula el tamaño. Nunca acerques el stop para poder comprar más.'],
      ], [
        ['¿Qué se decide primero?', 'Dónde queda invalidada la idea (el stop)', 'Cuántas unidades comprar', 'Cuánto quieres ganar', 'El tamaño se deduce de la distancia al stop, no al revés.'],
      ], 'posicion tamano rr')),
  ] },
  { id: 'avanzado', n: 5, name: 'Avanzado', info: 'Fibonacci, indicadores y volatilidad', units: [
    U('fibonacci', 'Fibonacci',
      L('retrocesos', 'Retrocesos', 'fibonacci', [
        ['Medir la corrección', 'Se traza desde el origen del impulso hasta su final. Los niveles de 38,2 %, 50 % y 61,8 % señalan cuánto se ha corregido.', 'fibo'],
        ['¿Magia o costumbre?', 'No hay evidencia sólida de que el precio respete estos números por sí mismos. Son útiles como referencia común, sobre todo si coinciden con un soporte o una resistencia.'],
      ], [
        ['¿Dónde empieza el trazo en un impulso alcista?', 'En el mínimo donde nace el impulso', 'En el máximo', 'En el centro del movimiento', 'De mínimo a máximo: el 0 % queda en el final del impulso.'],
      ], 'fibo fibo-calculo'),
      L('extensiones', 'Extensiones y confluencia', 'fibonacci', [
        ['Proyectar objetivos', 'La extensión aplica la longitud del impulso desde el final del retroceso. Los niveles 100 %, 127,2 % y 161,8 % se usan como posibles objetivos.'],
        ['Confluencia', 'Un 61,8 % que coincide con un soporte antiguo merece más atención que un nivel aislado.'],
      ], [
        ['Impulso de 100 a 120 y retroceso a 110. ¿Dónde cae la extensión del 100 %?', '130', '120', '142,36', '110 + (120 − 100) × 1 = 130.'],
      ], 'fibo-calculo fibo')),
    U('indicadores', 'Indicadores',
      L('medias', 'Medias móviles', 'indicadores', [
        ['Suavizar para ver', 'La SMA promedia los últimos N cierres. La EMA da más peso a los recientes y reacciona antes. Ambas van con retraso: resumen el pasado.'],
        ['El coste del retraso', 'Una media corta reacciona pronto y da más señales falsas. Una larga filtra mejor y llega tarde.'],
      ], [
        ['¿Qué media reacciona antes a un cambio brusco?', 'EMA de 10', 'SMA de 50', 'SMA de 200', 'Es la más corta y pondera más lo reciente.'],
      ], 'media'),
      L('osciladores', 'RSI y MACD', 'indicadores', [
        ['RSI', 'Compara la fuerza de las subidas y de las bajadas entre 0 y 100. Sobre 70 se habla de sobrecompra y bajo 30 de sobreventa, pero en tendencias fuertes puede quedarse ahí mucho tiempo.', 'rsi-lectura'],
        ['MACD', 'Es la diferencia entre dos EMA, normalmente 12 y 26, con una línea de señal de 9. Mide impulso, no precio objetivo.'],
      ], [
        ['El RSI marca 78 en una tendencia alcista fuerte. ¿Qué implica?', 'Impulso intenso: por sí solo no es motivo para vender', 'El precio caerá en la próxima vela', 'El indicador está roto', 'La sobrecompra puede persistir. Necesitas algo más que un número.'],
      ], 'rsi-lectura media')),
    U('volatilidad', 'Volatilidad',
      L('atr', 'ATR y stops', 'volatilidad', [
        ['Cuánto se mueve normalmente', 'El ATR promedia el rango verdadero, que incluye los huecos con el cierre anterior. Mide amplitud, no dirección.'],
        ['Stops con sentido', 'Un stop más cercano que el movimiento normal salta por ruido. Muchos sistemas lo sitúan a 1,5 o 2 veces el ATR.'],
      ], [
        ['El ATR es 4 y pones el stop a 1 de distancia. ¿Qué problema hay?', 'El ruido normal lo activará con facilidad', 'Arriesgas demasiado', 'El ATR bajará', 'El precio se mueve 4 de media por vela: 1 queda dentro del ruido.'],
      ], 'rango-real posicion'),
      L('bollinger', 'Bandas de Bollinger', 'volatilidad', [
        ['Una regla elástica', 'Son una media y dos bandas a varias desviaciones típicas. Se ensanchan cuando sube la volatilidad y se estrechan cuando baja.'],
        ['Compresión', 'Unas bandas muy estrechas avisan de volatilidad baja, que suele venir seguida de expansión. No dicen hacia dónde.'],
      ], [
        ['¿Qué indica un estrechamiento de las bandas?', 'Volatilidad baja, sin indicar dirección', 'Una subida inminente', 'Una bajada inminente', 'Las bandas miden dispersión, no dirección.'],
      ], 'desviacion volatilidad-anual')),
  ] },
]
