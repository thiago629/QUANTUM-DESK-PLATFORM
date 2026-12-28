import { Chart as Base, type ChartProps } from '@qd/ui/chart'
import { app } from '../core/app'
export { Demo } from '@qd/ui/chart'
/** El gráfico de la app usa la zona horaria elegida en Ajustes. */
export const Chart = (p: ChartProps) => <Base {...p} tz={app.get().tz} />
