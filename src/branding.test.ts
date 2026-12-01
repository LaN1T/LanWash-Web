import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { brandingDesigns, brandingFormats, brandingTemplate } from './branding'

const templates = brandingDesigns.flatMap((design) => brandingFormats.map((format) => brandingTemplate(design.id, format.id)))

const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')

describe('branding downloads', () => {
  it('serves real PDF files outside the SPA fallback', () => {
    expect(config).toContain("navigateFallbackDenylist: [/^\\/v1\\//, /^\\/pay\\//, /^\\/branding\\//]")
    for (const template of templates) {
      const file = new URL(`../public${template.pdf}`, import.meta.url)
      expect(existsSync(file), template.pdf).toBe(true)
      expect(readFileSync(file).subarray(0, 5).toString()).toBe('%PDF-')
    }
  })

  it('provides a preview and a download filename for every template', () => {
    for (const template of templates) {
      expect(template.preview).toMatch(/^\/branding\/.+\.png$/)
      expect(template.downloadName).toMatch(/\.pdf$/)
    }
  })
})
