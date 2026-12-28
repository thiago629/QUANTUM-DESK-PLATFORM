import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { Page } from './site'
export { PAGES, SITE } from './site'
export const render = (path: string) => renderToString(<StrictMode><Page path={path} /></StrictMode>)
