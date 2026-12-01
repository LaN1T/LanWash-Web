import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import GuestFrame from './GuestFrame'

describe('business guest frame', () => {
  it('does not show the authentication theme toggle inside the application', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/business/apply"><GuestFrame>Анкета</GuestFrame></StaticRouter>)
    expect(html).toContain('Анкета')
    expect(html).not.toContain('app-theme-toggle')
  })
})
