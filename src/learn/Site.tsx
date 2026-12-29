import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  FlaskConical,
  Moon,
  Sun,
  Search,
  X,
  Menu,
  ArrowLeft,
  ArrowUpRight,
  ChevronRight,
  Waves,
  ChartNoAxesColumn,
  Axis3d,
  ChartScatter,
  Radio,
  CornerDownLeft,
} from 'lucide-react'
import { lessons, labs, pad, settings, link, paths } from './course'
import { Contents, Reader } from './Reader'
import { Bench } from './Measure'
import type { Lesson } from './types'
import '@fontsource-variable/inter'
import '@fontsource-variable/newsreader'
import './learn.css'

const Instrument = lazy(() => import('../Instrument'))
const home = '#/learn/'
function get(key: string) {
  try {
    return localStorage.getItem('sl.' + key) ?? ''
  } catch {
    return ''
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem('sl.' + key, value)
  } catch {
    /* Storage may be disabled. */
  }
}
function findLesson(slug: string | null) {
  return lessons.find((l) => l.slug === slug)
}
function Catalog() {
  const icons = [Waves, ChartNoAxesColumn, Axis3d, ChartScatter, Radio]
  return (
    <main className="catalog">
      <h1>Simulation labs</h1>
      {labs.map((lab, i) => {
        const Icon = icons[i],
          url = '#/labs/' + lab.id
        const related = lessons.filter((l) => l.lab === lab.id)
        return (
          <section key={lab.id}>
            <div className="lab-glyph">
              <Icon size={25} />
            </div>
            <div className="grow">
              <a className="catalog-title" href={url}>
                {lab.title}
                <ArrowUpRight size={19} />
              </a>
              <p>{lab.description}</p>
              <div className="demo-links">
                {lab.presets.map((p, i) => (
                  <a className="patch" key={i} href={link(url, settings(lab, p.values))}>
                    {p.label}
                  </a>
                ))}
              </div>
              <details>
                <summary>
                  <BookOpen size={15} />
                  {related.length} lessons
                  <ChevronRight size={15} />
                </summary>
                {related.map((l) => (
                  <a key={l.slug} href={home + l.slug}>
                    {l.title}
                  </a>
                ))}
              </details>
            </div>
            <a className="open-bench" href={url}>
              Open lab
              <ArrowUpRight size={16} />
            </a>
          </section>
        )
      })}
    </main>
  )
}
function Finder({ close }: { close: () => void }) {
  const [value, set] = useState(''),
    [index, point] = useState(0)
  const ref = useRef<HTMLDialogElement>(null)
  const items = [
    ...labs.map((l) => ({ title: l.title, tag: 'Lab', url: '#/labs/' + l.id, terms: l.description })),
    ...lessons.map((l) => ({
      title: l.title,
      tag: 'Path ' + pad(paths.findIndex((p) => p.lessons.includes(l)) + 1),
      url: home + l.slug,
      terms: [l.lead, l.demo.task, ...l.sections.flatMap((s) => [s.title, ...s.paragraphs])].join(' '),
    })),
  ]
  const q = value.toLowerCase().trim()
  const matches = items
    .filter((item) => (item.title + ' ' + item.terms).toLowerCase().includes(q))
    .sort((a, b) => Number(b.title.toLowerCase().includes(q)) - Number(a.title.toLowerCase().includes(q)))
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  useEffect(() => {
    ref.current?.querySelector('[data-choice="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index, value])
  return (
    <dialog
      ref={ref}
      className="finder"
      aria-label="Search lessons and labs"
      onClose={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="find-field">
        <Search size={19} />
        <input
          autoFocus
          aria-label="Search"
          placeholder="Search lessons and labs"
          value={value}
          onChange={(e) => {
            point(0)
            set(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              point((i) => Math.max(0, Math.min(matches.length - 1, i + (e.key === 'ArrowUp' ? -1 : 1))))
            }
            if (e.key === 'Enter' && matches[index]) {
              location.hash = matches[index].url
              close()
            }
          }}
        />
        <button onClick={close} aria-label="Close search">
          <X size={18} />
        </button>
      </div>
      <div className="results">
        {matches.map((item, i) => (
          <a key={item.url} data-choice={index === i} href={item.url} onClick={close}>
            <span>{item.tag}</span>
            {item.title}
            {index === i && <CornerDownLeft size={15} />}
          </a>
        ))}
        {!matches.length && <p>No matches for “{value}”</p>}
      </div>
    </dialog>
  )
}
export function Site() {
  const [route, go] = useState(location.hash),
    [mobile, toggle] = useState(false),
    [search, find] = useState(false)
  const [dark, theme] = useState(() => get('theme') === 'dark')
  const [done, record] = useState(() =>
    lessons.filter((l) => get('progress').split(',').includes(l.slug)).map((l) => l.slug),
  )
  const [page, params] = route.slice(2).split('?'),
    [area, id] = page.split('/')
  const query = new URLSearchParams(params)
  const lab = area === 'labs' ? labs.find((x) => x.id === id) : undefined
  const last = findLesson(get('last')) ?? lessons[0]
  const from = findLesson(query.get('from'))
  const lesson = area === 'labs' ? undefined : (findLesson(id) ?? last)
  const returnTo = from ? link(home + from.slug, lab ? settings(lab, {}, query) : {}) : '#/labs'
  function mark(slug: string, state: boolean) {
    const result = done.filter((s) => s !== slug)
    if (state) result.push(slug)
    record(result)
    save('progress', result.join(','))
  }
  useEffect(() => {
    function navigate() {
      go(location.hash)
      toggle(false)
      find(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    document.title = (lesson?.title || lab?.title || 'Simulation labs') + ' · Signal Lab'
    if (lesson) save('last', lesson.slug)
    function shortcuts(e: KeyboardEvent) {
      if (e.key === 'Escape') toggle(false)
      if (lab?.id !== 'interference' && e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        find(true)
      }
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  }, [route])
  if (lab?.id === 'interference')
    return (
      <Suspense fallback={<div className="trace-load">Loading instrument…</div>}>
        <Instrument
          key={route}
          initialConfig={params ? lab.toConfig!(settings(lab, {}, query)) : undefined}
          returnTo={returnTo}
          fromLesson={!!from}
        />
      </Suspense>
    )
  return (
    <div className={'academy' + (dark || lab ? ' dark' : '') + (lab ? ' lab-mode' : '')}>
      <header className="mast">
        {lesson && (
          <button
            className="menu-toggle"
            aria-expanded={mobile}
            aria-label="Learning paths"
            onClick={() => toggle(!mobile)}
          >
            {mobile ? <X size={21} /> : <Menu size={21} />}
          </button>
        )}
        <a href={home + last.slug} className="wordmark">
          <svg
            width="34"
            height="32"
            viewBox="0 0 34 32"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.65}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M2 17h5L12 5l6 22 5-17 4 7h5" />
          </svg>
          Signal Lab
        </a>
        <nav>
          <a href={home + last.slug} aria-current={lesson ? 'page' : undefined}>
            <BookOpen size={17} />
            Learn
          </a>
          <a href="#/labs" aria-current={!lesson ? 'page' : undefined}>
            <FlaskConical size={17} />
            Labs
          </a>
        </nav>
        <span className="grow" />
        {lab && from && (
          <a href={returnTo} className="backlink">
            <ArrowLeft size={15} />
            Back to lesson
          </a>
        )}
        <button className="find-btn" aria-label="Search lessons and labs" onClick={() => find(true)}>
          <Search size={16} />
          <span>Search</span>
          <kbd>⌘ K</kbd>
        </button>
        {!lab && (
          <button
            className="theme-btn"
            title={dark ? 'Light mode' : 'Dark mode'}
            aria-label={dark ? 'Light mode' : 'Dark mode'}
            onClick={() => {
              theme(!dark)
              save('theme', dark ? 'light' : 'dark')
            }}
          >
            {dark ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        )}
      </header>
      {lesson ? (
        <div className={'book' + (mobile ? ' mobile-open' : '')}>
          {mobile && (
            <button aria-label="Close learning paths" className="map-scrim" onClick={() => toggle(false)} />
          )}
          <aside
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('a')) toggle(false)
            }}
          >
            <Contents current={lesson} done={done} />
          </aside>
          <Reader key={route} lesson={lesson} query={query} done={done} mark={mark} />
        </div>
      ) : lab ? (
        <Bench key={route} lab={lab} query={query} from={from} />
      ) : (
        <Catalog />
      )}
      {search && <Finder close={() => find(false)} />}
    </div>
  )
}
