import { Fragment } from 'react'

const token = /\\([*^[\]])|\{\{\s*(increase|decrease)\s*\}\}|\{\{\s*color\s*\|\s*(#[\da-f]{3,8})\s*\|\s*([^}]+)}}|\^\{([^}]+)}|('{5}|'{3}|'{2})([^\n]+?)\6|\[\[([^[\]\n]+)\]\]|\*([^*\n]+)\*|--|<(b|i|a|strong|em)(?:\s+href=["'](https?:\/\/[^"'<>]+)["'])?>([\s\S]*?)<\/\10>/gi

function renderRuns(text, depth = 0) {
  if (depth > 6) return text
  const runs = []
  let offset = 0
  for (const match of text.matchAll(token)) {
    const [
      value,
      escaped,
      trend,
      color,
      coloredText,
      superscript,
      quotes,
      emphasized,
      wikiLink,
      link,
      htmlTag,
      href,
      inner,
    ] = match
    runs.push(text.slice(offset, match.index))
    offset = match.index + value.length
    const renderInner = (content) => renderRuns(content, depth + 1)
    let element = value
    if (escaped) element = escaped
    else if (trend) {
      const up = trend.toLowerCase() === 'increase'
      element = <span className={up ? 'rich-increase' : 'rich-decrease'}>{up ? '▲' : '▼'}</span>
    } else if (color) element = <span style={{ color }}>{renderInner(coloredText.trim())}</span>
    else if (superscript) element = <sup>{renderInner(superscript)}</sup>
    else if (quotes) {
      if (quotes.length === 5) element = <strong><em>{renderInner(emphasized)}</em></strong>
      else if (quotes.length === 3) element = <strong>{renderInner(emphasized)}</strong>
      else element = <em>{renderInner(emphasized)}</em>
    } else if (wikiLink) element = <span className="rich-link">{renderInner(wikiLink)}</span>
    else if (link) element = <span className="rich-link">{renderInner(link)}</span>
    else if (htmlTag) {
      const tag = htmlTag.toLowerCase()
      if (tag === 'a') {
        element = href ? <a href={href} target="_blank" rel="noreferrer">{renderInner(inner)}</a>
          : <span className="rich-link">{renderInner(inner)}</span>
      } else {
        const Element = tag === 'b' || tag === 'strong' ? 'strong' : 'em'
        element = <Element>{renderInner(inner)}</Element>
      }
    } else if (value === '--') element = '—'
    runs.push(<Fragment key={match.index}>{element}</Fragment>)
  }
  runs.push(text.slice(offset))
  return runs
}

export function formattedText(text) {
  return renderRuns(String(text ?? ''))
}

export default function RichText({ value }) {
  return formattedText(value)
}
