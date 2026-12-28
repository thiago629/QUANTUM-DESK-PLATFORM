import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import { Page } from './site'
const root = document.getElementById('root')!, path = location.pathname.replace(/(.)\/$/, '$1').replace(/\.html$/, ''), app = <StrictMode><Page path={path} /></StrictMode>
if (root.querySelector('main')) hydrateRoot(root, app); else createRoot(root).render(app)
