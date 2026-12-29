import { Fragment } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

export function MathText({ value, block = false }: { value: string; block?: boolean }) {
  return (
    <span
      className={block ? 'formula' : undefined}
      dangerouslySetInnerHTML={{
        __html: katex.renderToString(value, { throwOnError: false, trust: false, displayMode: block }),
      }}
    />
  )
}
export function Text({ value }: { value: string }) {
  return (
    <>
      {value
        .split(/(\*\*.+?\*\*|\$[^$]+\$)/g)
        .map((s, i) =>
          s.startsWith('**') ? (
            <strong key={i}>{s.slice(2, -2)}</strong>
          ) : s.startsWith('$') ? (
            <MathText key={i} value={s.slice(1, -1)} />
          ) : (
            <Fragment key={i}>{s}</Fragment>
          ),
        )}
    </>
  )
}
