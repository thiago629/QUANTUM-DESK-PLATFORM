import type { Mission } from '@qd/engines'
const M = (id: string, name: string, info: string, items: string, period: Mission['period'] = 'daily'): Mission => ({ id, name, info, period, items: items.split(' ').map((i) => `g:${i}`) })
export const MISSIONS: Mission[] = [
  M('tres-soportes', 'Encuentra tres soportes', 'Dibuja el soporte en tres gráficos distintos', 'soporte soporte soporte'),
  M('techo-claro', 'Techos de cristal', 'Localiza tres resistencias', 'resistencia resistencia resistencia'),
  M('uno-por-ciento', 'Riesgo bajo control', 'Calcula riesgo, tamaño y relación de una operación', 'riesgo tamano rr'),
  M('cambio-tendencia', 'Lectura de tendencia', 'Identifica la tendencia y traza su directriz', 'tendencia tendencia directriz'),
  M('ojo-de-halcon', 'Ojo de halcón', 'Reconoce cuatro patrones de velas', 'patron patron patron patron'),
  M('fibonacci', 'Proporciones', 'Traza un Fibonacci y calcula dos niveles', 'fibo fibo-calculo fibo-calculo'),
  M('trampa', '¿Ruptura o trampa?', 'Distingue rupturas de barridos', 'estructura estructura estructura estructura'),
  M('plan-completo', 'Plan completo', 'Coloca una operación y calcula su resultado', 'posicion rr pnl'),
  M('numeros-frios', 'Números fríos', 'Esperanza, equilibrio y recuperación', 'esperanza equilibrio recuperacion'),
  M('zona-lateral', 'Zona lateral', 'Marca un rango y su soporte', 'rango soporte rango'),
  M('semana-tecnica', 'Semana técnica', 'Seis ejercicios de dibujo seguidos', 'soporte resistencia directriz fibo rango posicion', 'weekly'),
  M('semana-quant', 'Semana cuantitativa', 'Seis cálculos de análisis cuantitativo', 'esperanza sharpe zscore kelly factor-beneficio desviacion', 'weekly'),
  M('semana-completa', 'Semana completa', 'Un poco de todo', 'patron figura estructura tamano fibo posicion', 'weekly'),
]
