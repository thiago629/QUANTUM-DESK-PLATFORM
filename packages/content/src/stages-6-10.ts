import type { Stage } from '@qd/engines'
import { L, U } from './dsl'

export const stages6to10: Stage[] = [
  { id: 'profesional', n: 6, name: 'Profesional', info: 'Price action y análisis de mercado', units: [
    U('price-action', 'Price action',
      L('contexto', 'Leer el contexto', 'price-action', [
        ['Antes de la señal, el lugar', 'Pregunta en este orden: ¿hay tendencia o rango?, ¿dónde están los niveles?, ¿cómo llega el precio?, ¿qué hace al llegar?', 'rango'],
        ['Cómo llega el precio', 'Una llegada con velas amplias muestra decisión. Una llegada lenta y solapada, agotamiento.'],
      ], [['El precio llega a una resistencia con velas cada vez más pequeñas. ¿Qué lectura es más prudente?', 'El impulso pierde fuerza: esperar la reacción', 'La ruptura es segura', 'El nivel ya no importa', 'La compresión de velas indica menos empuje; la reacción decide.']], 'rango estructura'),
      L('confirmacion', 'Rechazo y confirmación', 'patrones', [
        ['Una vela es un indicio', 'Una envolvente en soporte indica reacción. La confirmación es que el precio continúe y no vuelva a perder la zona.', 'patron'],
        ['Decide antes', 'Define qué cuenta como confirmación antes de verla. Si lo decides después, tu cerebro encontrará una excusa.'],
      ], [['¿Por qué conviene definir la confirmación por adelantado?', 'Para no justificar la entrada a posteriori', 'Para entrar más veces', 'Para evitar usar stop', 'Fijar criterios previos reduce el sesgo de confirmación.']], 'patron soporte')),
    U('multitemporal', 'Análisis multitemporal',
      L('tres-pantallas', 'De lo grande a lo pequeño', 'tendencia', [
        ['Un marco, una pregunta', 'Diario: ¿hacia dónde? 4 horas: ¿en qué zona? 1 hora: ¿qué activa la entrada? Usa factores de 4 a 6 entre marcos.'],
        ['Conflictos', 'Si los marcos se contradicen, reducir tamaño o no operar también es una decisión.'],
      ], [['El diario baja y el de 1 hora da una señal de compra. ¿Qué es más prudente?', 'Tratarla como contratendencia: menos tamaño o descartarla', 'Doblar el tamaño', 'Ignorar el diario', 'Vas contra la dirección dominante, con menor margen.']], 'tendencia directriz'),
      L('correlacion', 'Correlación entre activos', 'cuantitativo', [
        ['Tres operaciones, un solo riesgo', 'Si tres activos se mueven juntos, comprar los tres se parece a triplicar una posición. El riesgo real se acumula.'],
        ['Cambia con el tiempo', 'La correlación no es fija. En momentos de pánico, muchos activos caen a la vez.'],
      ], [['Arriesgas un 1 % en tres criptomonedas muy correlacionadas. ¿Cuál es tu riesgo aproximado?', 'Cerca del 3 % en una misma idea', 'El 1 %', 'El 0,33 %', 'Si se mueven juntas, fallan juntas.']], 'riesgo desviacion')),
    U('plan-pro', 'El plan de trading',
      L('plan-escrito', 'Un plan por escrito', 'psicologia', [
        ['Lo que debe contener', 'Mercados y horario, condiciones de entrada, invalidación, riesgo por operación, límite de pérdida diaria y cómo revisas resultados.'],
        ['Que se pueda comprobar', '«Compro si está fuerte» no es una regla. «Compro si cierra sobre el máximo de 20 días» sí lo es.'],
      ], [['¿Cuál de estas reglas es verificable?', 'Entrar si el cierre supera la EMA de 50', 'Entrar cuando el mercado tenga buena pinta', 'Entrar si la vela parece potente', 'Dos personas distintas llegarían a la misma conclusión.']], 'posicion rr'),
      L('diario', 'El diario de operaciones', 'psicologia', [
        ['Medir lo que decides', 'Anota motivo, captura, riesgo en R, emoción y si seguiste el plan. En 30 operaciones verás patrones que la memoria no guarda.'],
        ['Proceso y resultado', 'Una operación bien ejecutada puede perder y una mala puede ganar. Evalúa primero si cumpliste el plan.'],
      ], [['Ganas saltándote el stop. ¿Cómo la calificas?', 'Mala ejecución con resultado afortunado', 'Buena operación: ha ganado', 'Una mejora del plan', 'Premiar la suerte refuerza un hábito que acabará costando caro.']], 'esperanza')),
  ] },
  { id: 'experto', n: 7, name: 'Experto', info: 'Liquidez, estructura y gestión del riesgo', units: [
    U('liquidez', 'Liquidez',
      L('donde-hay-liquidez', 'Dónde se acumulan las órdenes', 'liquidez', [
        ['Stops visibles', 'Muchos participantes colocan el stop justo detrás de máximos y mínimos evidentes. Ahí se acumulan órdenes que pueden ejecutarse en cadena.', 'estructura'],
        ['Barrido', 'Un barrido supera el nivel, activa esas órdenes y regresa. Puede ser intencionado o simple dinámica del mercado: no necesitas atribuirle una intención para reconocerlo.'],
      ], [['¿Cómo se distingue un barrido de una ruptura?', 'En el barrido el precio vuelve dentro del nivel', 'El barrido siempre tiene más volumen', 'No se distinguen nunca', 'La diferencia está en la aceptación posterior, así que solo se confirma después.']], 'estructura soporte'),
      L('deslizamiento', 'Spread, profundidad y deslizamiento', 'liquidez', [
        ['El libro de órdenes', 'Muestra compras y ventas pendientes por precio. Si hay poca profundidad, una orden grande mueve el precio.'],
        ['El coste invisible', 'Comisión, spread y deslizamiento se pagan en cada operación. Un sistema rentable sobre el papel puede perder al sumarlos.'],
      ], [['Un sistema gana 0,10 % de media por operación y los costes suman 0,12 %. ¿Qué resultado esperas?', 'Pierde 0,02 % por operación', 'Gana 0,22 %', 'Queda a cero', '0,10 − 0,12 = −0,02 %.']], 'pnl porcentaje')),
    U('riesgo-avanzado', 'Gestión avanzada del riesgo',
      L('rachas', 'Rachas perdedoras', 'riesgo', [
        ['Llegarán', 'Con un 50 % de acierto, en 100 operaciones es muy probable ver una racha de seis o más pérdidas seguidas. Tu tamaño debe soportarla.'],
        ['La asimetría de las pérdidas', 'Perder un 20 % exige ganar un 25 %. Perder un 50 %, un 100 %. Evitar caídas profundas es más importante que buscar grandes ganancias.'],
      ], [['¿Qué reduce más la probabilidad de arruinar la cuenta?', 'Arriesgar menos en cada operación', 'Operar más activos a la vez', 'Doblar tras cada pérdida', 'El tamaño del riesgo es la palanca más directa.']], 'recuperacion riesgo'),
      L('gestion-abierta', 'Gestionar la operación abierta', 'riesgo', [
        ['Mover el stop', 'Llevar el stop a la entrada elimina el riesgo teórico, pero demasiado pronto te saca de buenas operaciones. Alejarlo para no perder es el error más caro.'],
        ['Salidas parciales', 'Cerrar una parte reduce la presión y también la ganancia media. Mide si mejora tus resultados en vez de darlo por hecho.'],
      ], [['El precio se acerca a tu stop. ¿Qué acción rompe el plan?', 'Alejar el stop para darle espacio', 'Dejar que se ejecute', 'Cerrar antes si la idea queda invalidada', 'Aumentar el riesgo durante la operación invalida el cálculo inicial.']], 'posicion rr tamano')),
    U('estructura-avanzada', 'Estructura avanzada',
      L('cambio-estructura', 'Cambio de carácter', 'price-action', [
        ['El primer aviso', 'Tras una serie de máximos crecientes, perder el último mínimo relevante es un cambio de carácter: avisa, no confirma.', 'tendencia'],
        ['Después, la confirmación', 'Un máximo inferior al anterior y un nuevo mínimo completan la transición a una estructura bajista.'],
      ], [['¿Qué secuencia confirma mejor un giro bajista?', 'Pérdida del mínimo, máximo menor y nuevo mínimo', 'Una vela roja grande', 'RSI por encima de 70', 'La estructura se confirma con varios puntos, no con una sola vela.']], 'tendencia estructura'),
      L('confluencias', 'Confluencia sin autoengaño', 'price-action', [
        ['Sumar razones independientes', 'Un soporte, un 61,8 % y un volumen alto son datos distintos. RSI, estocástico y MACD miden casi lo mismo: no son tres confirmaciones.'],
        ['Busca el argumento contrario', 'Antes de entrar, escribe la mejor razón para no hacerlo. Si no se te ocurre ninguna, no has mirado bien.'],
      ], [['¿Qué par aporta información más independiente?', 'Nivel de soporte y volumen', 'RSI y estocástico', 'MACD y cruce de EMA', 'Los otros pares se calculan a partir del mismo precio y con lógica parecida.']], 'fibo soporte')),
  ] },
  { id: 'quant', n: 8, name: 'Quant', info: 'Estadística, matemáticas y estrategias cuantitativas', units: [
    U('estadistica', 'Estadística para mercados',
      L('esperanza', 'Esperanza matemática', 'estadistica', [
        ['El número que decide', 'Esperanza = acierto × ganancia media − fallo × pérdida media. Si es negativa, operar más solo acelera la pérdida.'],
        ['Acertar poco puede bastar', 'Con un 40 % de acierto y ganancias de 2 R, la esperanza es 0,4 × 2 − 0,6 × 1 = 0,2 R.'],
      ], [['Sistema A: 80 % de acierto, gana 0,2 R y pierde 1 R. ¿Es rentable?', 'No: su esperanza es −0,04 R', 'Sí: acierta el 80 %', 'Depende del activo', '0,8 × 0,2 − 0,2 × 1 = −0,04 R.']], 'esperanza equilibrio'),
      L('distribuciones', 'Media, desviación y colas', 'estadistica', [
        ['Medir dispersión', 'La desviación típica indica cuánto se alejan los datos de la media. En finanzas se usa como medida de volatilidad.'],
        ['Los mercados no son normales', 'Los movimientos extremos ocurren mucho más de lo que predice la campana de Gauss. Un modelo que lo ignore subestima el riesgo.'],
      ], [['¿Qué son las colas gruesas?', 'Movimientos extremos más frecuentes que en una distribución normal', 'Velas con mechas largas', 'Volumen alto al cierre', 'Por eso un suceso «imposible» acaba apareciendo cada pocos años.']], 'desviacion zscore')),
    U('metricas', 'Métricas de rendimiento',
      L('sharpe', 'Rentabilidad ajustada al riesgo', 'cuantitativo', [
        ['Ratio de Sharpe', 'Resta la tasa sin riesgo a la rentabilidad y divide entre la volatilidad. Permite comparar estrategias con riesgos distintos.'],
        ['Sus límites', 'Penaliza igual las subidas que las bajadas y puede ocultar pérdidas raras pero enormes.'],
      ], [['A rinde 20 % con 25 % de volatilidad; B, 12 % con 10 %. Sin tasa libre de riesgo, ¿cuál es mejor ajustada al riesgo?', 'B: 1,2 frente a 0,8', 'A: gana más', 'Son iguales', '12 / 10 = 1,2 y 20 / 25 = 0,8.']], 'sharpe volatilidad-anual'),
      L('drawdown', 'Drawdown y Kelly', 'cuantitativo', [
        ['La peor caída', 'El drawdown máximo es la mayor caída desde un pico. Dice qué habrías tenido que soportar, y el futuro puede superarlo.'],
        ['Kelly con prudencia', 'La fórmula de Kelly da la fracción que maximiza el crecimiento si conoces las probabilidades exactas. Como son estimaciones, se suele usar la mitad o menos.'],
      ], [['¿Por qué usar una fracción de Kelly?', 'Porque el acierto y la ganancia son estimaciones con error', 'Porque Kelly solo vale en casinos', 'Porque aumenta la rentabilidad', 'Sobrestimar la ventaja lleva a apostar de más y a caídas enormes.']], 'kelly recuperacion')),
    U('estrategias-quant', 'Estrategias cuantitativas',
      L('reversion', 'Reversión a la media', 'cuantitativo', [
        ['La idea', 'Algunos precios o diferenciales tienden a volver a su media. La puntuación Z indica a cuántas desviaciones se encuentran.'],
        ['Cuándo falla', 'Si la media cambia, el precio no vuelve: lo que parecía barato sigue cayendo. Un stop o un límite de tiempo es imprescindible.'],
      ], [['El precio está a −2,5 desviaciones y no hay noticias. ¿Qué afirma la reversión a la media?', 'Que es probable un acercamiento a la media, no seguro', 'Que subirá mañana', 'Que la media bajará', 'Es una tendencia estadística con excepciones costosas.']], 'zscore desviacion'),
      L('momentum', 'Momentum y seguimiento', 'cuantitativo', [
        ['La idea contraria', 'El seguimiento de tendencia compra fortaleza y vende debilidad. Suele acertar menos del 50 % y depende de unas pocas ganancias grandes.'],
        ['Psicológicamente duro', 'Muchas pérdidas pequeñas seguidas son normales. Quien abandona en la racha mala se pierde la operación que compensa el año.'],
      ], [['¿Qué perfil es típico del seguimiento de tendencia?', 'Acierto bajo y ganancias medias grandes', 'Acierto alto y pérdidas raras enormes', 'Sin rachas perdedoras', 'Corta pronto las pérdidas y deja correr las ganancias.']], 'esperanza equilibrio')),
  ] },
  { id: 'master', n: 9, name: 'Master', info: 'Backtesting, análisis de sistemas y psicología', units: [
    U('backtesting', 'Backtesting',
      L('hacer-backtest', 'Probar una idea', 'backtesting', [
        ['Reglas cerradas', 'Un backtest aplica reglas fijas a datos pasados. Incluye comisiones y deslizamiento, y ejecuta en la vela siguiente a la señal.'],
        ['Mirar al futuro', 'Usar el cierre de una vela para comprar en su apertura es hacer trampas sin querer. Se llama sesgo de anticipación.'],
      ], [['Tu señal usa el cierre de hoy. ¿A qué precio puedes simular la entrada?', 'A la apertura de la vela siguiente', 'A la apertura de hoy', 'Al mínimo de hoy', 'Hasta que la vela no cierra, la señal no existe.']], 'factor-beneficio pnl'),
      L('metricas-sistema', 'Interpretar resultados', 'backtesting', [
        ['Más allá del beneficio', 'Mira número de operaciones, factor de beneficio, drawdown, esperanza en R y si el resultado depende de dos o tres operaciones.'],
        ['Compara con no hacer nada', 'Un sistema que gana un 30 % cuando comprar y mantener dio un 80 % necesita justificar su complejidad con menos riesgo.'],
      ], [['Un backtest tiene 9 operaciones y factor de beneficio 4. ¿Qué concluyes?', 'Muestra insuficiente para sacar conclusiones', 'Es un sistema excelente', 'Hay que aumentar el tamaño', 'Con nueve operaciones, la suerte explica casi cualquier resultado.']], 'factor-beneficio esperanza')),
    U('robustez', 'Robustez',
      L('sobreajuste', 'Sobreajuste', 'backtesting', [
        ['Memorizar no es aprender', 'Si pruebas 500 combinaciones de parámetros, alguna ganará por azar. Funcionará en el pasado y fallará en el futuro.'],
        ['Señales de alarma', 'Muchos parámetros, resultados que se hunden al cambiar un valor de 14 a 15 y curvas demasiado perfectas.'],
      ], [['Un sistema gana con RSI de 14 y pierde con 13 y 15. ¿Qué indica?', 'Probable sobreajuste', 'Que 14 es el valor óptimo', 'Un error de datos', 'Una ventaja real sobrevive a pequeños cambios de parámetros.']], 'factor-beneficio desviacion'),
      L('fuera-de-muestra', 'Datos fuera de muestra', 'backtesting', [
        ['Reserva datos', 'Diseña con una parte y valida con otra que no hayas tocado. Si la miras varias veces, deja de ser independiente.'],
        ['Walk-forward', 'Optimiza en una ventana, prueba en la siguiente y avanza. Se parece más a operar de verdad.'],
      ], [['¿Para qué sirve el periodo fuera de muestra?', 'Para comprobar el sistema con datos que no influyeron en su diseño', 'Para tener más operaciones', 'Para ajustar mejor los parámetros', 'Si lo usas para ajustar, ya forma parte de la muestra.']], 'sharpe factor-beneficio')),
    U('psicologia', 'Psicología',
      L('sesgos', 'Sesgos que cuestan dinero', 'psicologia', [
        ['Aversión a la pérdida', 'Una pérdida duele más de lo que alegra una ganancia igual. Por eso se cierran pronto las ganadoras y se aguantan las perdedoras.'],
        ['Confirmación y recencia', 'Buscamos datos que nos den la razón y damos demasiado peso a las últimas operaciones.'],
      ], [
        ['Cierras con +0,5 R lo que planeabas a +2 R y dejas correr una pérdida. ¿Qué sesgo actúa?', 'Aversión a la pérdida', 'Sesgo de anticipación', 'Sobreajuste', 'Se asegura la ganancia pequeña y se evita aceptar la pérdida.'],
        ['Tras tres pérdidas doblas el tamaño para recuperar. ¿Qué es?', 'Operar por revancha', 'Gestión de Kelly', 'Diversificación', 'Subir el riesgo por emoción es una de las formas más rápidas de vaciar una cuenta.'],
      ], 'esperanza'),
      L('disciplina', 'Construir disciplina', 'psicologia', [
        ['Diseña el entorno', 'La fuerza de voluntad se agota. Funcionan mejor los límites previos: pérdida diaria máxima, número de operaciones y órdenes con stop desde el inicio.'],
        ['Cuándo parar', 'Si alcanzas tu límite diario, cierra la plataforma. Volver mañana es parte del sistema.'],
      ], [['¿Qué ayuda más a cumplir un límite diario?', 'Fijarlo antes de empezar y dejar de operar al alcanzarlo', 'Decidirlo según cómo vaya el día', 'Compensarlo con una operación mayor', 'Las reglas decididas en frío protegen de las decisiones en caliente.']], 'riesgo recuperacion')),
  ] },
  { id: 'elite', n: 10, name: 'Elite', info: 'Casos prácticos y evaluación integral', units: [
    U('casos', 'Casos prácticos',
      L('caso-tendencia', 'Caso: seguir una tendencia', 'price-action', [
        ['El escenario', 'Tendencia alcista, retroceso a una zona de confluencia y reacción. Tu trabajo: definir la idea, su invalidación y el tamaño.', 'fibo'],
        ['La lista de control', 'Dirección, zona, señal, stop, objetivo, relación mínima de 1:2 y riesgo del 1 %. Si falta uno, no hay operación.'],
      ], [['Todo encaja, pero la relación es 1:0,8. ¿Qué haces?', 'Descartar la operación o esperar mejor precio', 'Alejar el objetivo sin motivo', 'Acercar el stop dentro del ruido', 'Forzar los números no mejora la operación, solo la disfraza.']], 'fibo posicion tamano'),
      L('caso-rango', 'Caso: operar un rango', 'price-action', [
        ['El escenario', 'El precio lleva semanas lateral y toca el suelo por cuarta vez. ¿Rebote o ruptura? Prepárate para ambos.', 'rango'],
        ['Dos planes, un riesgo', 'Escribe qué harías en cada caso antes de que ocurra. Así reaccionas a hechos y no a sorpresas.'],
      ], [['El precio pierde el suelo con la mecha y cierra dentro. ¿Qué plan se activa?', 'El de rebote tras el barrido, con stop bajo la mecha', 'El de ruptura bajista', 'Ninguno: el gráfico ya no vale', 'El cierre dentro del rango indica rechazo de los precios inferiores.']], 'rango estructura posicion')),
    U('cartera', 'Pensar en conjunto',
      L('riesgo-total', 'Riesgo de cartera', 'riesgo', [
        ['Suma lo que se mueve junto', 'Limita el riesgo total abierto, por ejemplo al 5 %, y cuenta las posiciones correlacionadas como una sola idea.'],
        ['Escenario extremo', 'Pregunta qué pasaría si todos los stops se ejecutaran a la vez con deslizamiento. Si la respuesta asusta, reduce.'],
      ], [['Tienes cinco posiciones al 1 % muy correlacionadas. ¿Cuál es el escenario prudente?', 'Contar con perder cerca del 5 % a la vez', 'Contar con perder el 1 %', 'El riesgo se anula entre ellas', 'En un movimiento brusco, los activos correlacionados caen juntos.']], 'riesgo tamano recuperacion'),
      L('revision', 'Revisar y mejorar', 'estadistica', [
        ['Revisión mensual', 'Agrupa tus operaciones por tipo, horario y activo. Elimina lo que resta antes de buscar algo nuevo que sume.'],
        ['Cambia una cosa cada vez', 'Si modificas tres reglas a la vez, no sabrás cuál funcionó.'],
      ], [['Tras 60 operaciones, un tipo de entrada tiene −0,4 R de esperanza. ¿Qué haces primero?', 'Dejar de hacerla y estudiar por qué falla', 'Aumentar su tamaño para recuperar', 'Cambiar todas las reglas', 'Quitar lo que resta es la mejora más rápida y segura.']], 'esperanza factor-beneficio')),
    U('evaluacion', 'Evaluación integral',
      L('integral-tecnica', 'Dominio técnico', 'price-action', [
        ['Todo lo que has aprendido', 'Vas a dibujar, medir y decidir sin pistas. Tómate tu tiempo: aquí no hay penalización por fallar.'],
      ], [['¿Qué combinación describe mejor un análisis completo?', 'Contexto, nivel, invalidación y tamaño', 'Un patrón y un RSI', 'Una noticia y una corazonada', 'Un análisis completo dice qué esperas y también cuándo admitirías el error.']], 'directriz resistencia fibo estructura'),
      L('integral-numerica', 'Dominio numérico', 'matematicas', [
        ['Los números que sostienen el plan', 'Tamaño, relación, esperanza y volatilidad. Son las cuentas que harías antes de cualquier operación.'],
      ], [['¿Qué dato no puedes conocer antes de operar?', 'El resultado de la próxima operación', 'Tu riesgo en dinero', 'La relación riesgo/beneficio prevista', 'Controlas el riesgo y el proceso; el resultado individual, no.']], 'tamano rr esperanza sharpe')),
  ] },
]
