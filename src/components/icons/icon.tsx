// Фабрика компонента иконки из SVG Material Symbols Rounded (google/material-design-icons, Apache 2.0).
export type IconProps = {
  size?: number
  className?: string
  fill?: string
  'aria-label'?: string
}

function svgContent(source: string) {
  const start = source.indexOf('>', source.indexOf('<svg')) + 1
  return {
    content: source.slice(start, source.lastIndexOf('</svg>')),
    viewBox: source.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 24 24',
  }
}

export function icon(source: string, filledSource?: string) {
  const { content, viewBox } = svgContent(source)
  const filledContent = filledSource ? svgContent(filledSource).content : ''
  return function Icon({ size = 24, className = '', fill = 'none', 'aria-label': ariaLabel }: IconProps) {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox={viewBox}
        fill="currentColor"
        className={className}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        focusable="false"
        dangerouslySetInnerHTML={{ __html: fill !== 'none' && filledContent ? filledContent : content }}
      />
    )
  }
}
