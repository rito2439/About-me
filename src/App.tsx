import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

const title = '東方自己紹介カード１'
const assets = `${import.meta.env.BASE_URL}assets/`
const themes = [
  ['白', 'e6119ea82e11eb3c.png', '#292929'], ['桜', 'f59ec36183ce202c.png', '#8d2525'],
  ['紅', 'a10b2e261aa13c81.png', '#8d2525'], ['淡黄', 'e97af173c2cc040e.png', '#77500c'],
  ['黄', 'fd6318d09d2dcd65.png', '#77500c'], ['淡青', 'e9ce37bc10bcd541.png', '#274670'],
  ['青', '517c51d64643b1db.png', '#274670'], ['淡橙', 'fd0a3bef197ee365.png', '#824025'],
  ['橙', '8fefc804ba37a5be.png', '#824025'], ['淡水色', 'c6e18ea2830333b1.png', '#195661'],
  ['水色', '52ea8b0035544781.png', '#195661'],
]
const themeSwatches = ['#f1eee7', '#d7a0ae', '#ae3f4c', '#e8d99d', '#d3b54f', '#b4d0df', '#557eae', '#ebbd98', '#cf7847', '#a8d5d7', '#55aeb7']
const groups = [
  ['comprehensive', '総合', '9e151bc22f8e7769.svg', '東方', 'ブルアカ', 'ホロライブ', 'にじさんじ'],
  ['game', 'ゲーム', 'f476c6cf4b725c05.svg', '東方', 'ブルアカ', 'VRChat'],
  ['Vtuber', 'Vtuber', 'a7888448fde08034.svg', 'ホロライブ', 'にじさんじ'],
]
const chipColors: Record<string, string> = { 東方: '#c87e9c', ブルアカ: '#7eb0c8', ホロライブ: '#c67ec8', にじさんじ: '#837ec8', VRChat: '#71bdb8' }
const cardSurface = 'rounded-[10px] bg-[#f6f6f6] shadow-[1px_2px_4px_#0004]'
const content = 'mx-auto w-[89%] max-w-[760px]'
const thumb = 'aspect-[2693/3811] w-full rounded-[4px] border border-[#cacaca] object-cover shadow-[1px_2px_2px_#0002]'
const stepNames = ['名前', 'Twitter ID', '年齢・性別', '推しキャラ', '推し曲', 'ひとこと']
const examples = { name: '八雲紫（21）', id: 'yakumo_yukari_21', age: '15歳', gender: '男', note: '最大36文字...' }
const listExamples = { characters: ['古明地こいし', '霧雨魔理沙'], songs: ['U.N.オーエンは彼女なのか？', '亡き王女の為のセプテット'] }
const genderOptions = ['男', '女', '男性', '女性', '秘密', '不明']
type Page = 'home' | 'cards' | 'results' | 'palette' | 'wizard' | 'form' | 'preview'
type EditorOrigin = 'palette' | 'listing'
type Draft = typeof examples & { characters: string[]; songs: string[] }
type ListKey = 'characters' | 'songs'
type ActiveDialog = 'notice' | 'save' | null
type HistorySnapshot = {
  page: Page
  catalog: Page
  editorOrigin: EditorOrigin
  query: string
  result: string
  compact: boolean
  menu: boolean
  step: number
  tone: number
  draft: Draft
  previewImage: string
  limitWarnings: Record<string, boolean>
  formCollapsed: boolean
  notice: string
  noticeMessage: string
  activeDialog: ActiveDialog
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPage(value: unknown): value is Page {
  return typeof value === 'string' && ['home', 'cards', 'results', 'palette', 'wizard', 'form', 'preview'].includes(value)
}

function isDraft(value: unknown): value is Draft {
  if (!isRecord(value)) return false
  return ['name', 'id', 'age', 'gender', 'note'].every(key => typeof value[key] === 'string')
    && Array.isArray(value.characters) && value.characters.every(item => typeof item === 'string')
    && Array.isArray(value.songs) && value.songs.every(item => typeof item === 'string')
}

function isHistorySnapshot(value: unknown): value is HistorySnapshot {
  if (!isRecord(value)) return false
  return isPage(value.page)
    && isPage(value.catalog)
    && (value.editorOrigin === 'palette' || value.editorOrigin === 'listing')
    && typeof value.query === 'string'
    && typeof value.result === 'string'
    && typeof value.compact === 'boolean'
    && typeof value.menu === 'boolean'
    && typeof value.step === 'number'
    && Number.isInteger(value.step)
    && value.step >= 0 && value.step < stepNames.length
    && typeof value.tone === 'number'
    && Number.isInteger(value.tone)
    && value.tone >= 0 && value.tone < themes.length
    && isDraft(value.draft)
    && typeof value.previewImage === 'string'
    && isRecord(value.limitWarnings)
    && Object.values(value.limitWarnings).every(item => typeof item === 'boolean')
    && typeof value.formCollapsed === 'boolean'
    && typeof value.notice === 'string'
    && typeof value.noticeMessage === 'string'
    && (value.activeDialog === null || value.activeDialog === 'notice' || value.activeDialog === 'save')
}

function defaultHistorySnapshot(): HistorySnapshot {
  return {
    page: 'home',
    catalog: 'cards',
    editorOrigin: 'palette',
    query: '',
    result: '',
    compact: false,
    menu: false,
    step: 0,
    tone: 2,
    draft: { name: '', id: '', age: '', gender: '', note: '', characters: [''], songs: [''] },
    previewImage: '',
    limitWarnings: {},
    formCollapsed: false,
    notice: '',
    noticeMessage: 'このプロトタイプにはリンク先が設定されていません。',
    activeDialog: null,
  }
}

function historySnapshotFromUrl(): HistorySnapshot {
  const params = new URLSearchParams(window.location.search)
  const snapshot = defaultHistorySnapshot()
  const page = params.get('view')
  if (isPage(page)) snapshot.page = page
  const query = params.get('q') ?? ''
  snapshot.query = query
  if (snapshot.page === 'results') snapshot.result = query
  const step = Number(params.get('step'))
  if (Number.isInteger(step) && step >= 0 && step < stepNames.length) snapshot.step = step
  const tone = Number(params.get('theme'))
  if (Number.isInteger(tone) && tone >= 0 && tone < themes.length) snapshot.tone = tone
  const catalog = params.get('catalog')
  if (isPage(catalog)) snapshot.catalog = catalog
  snapshot.editorOrigin = params.get('from') === 'listing' ? 'listing' : 'palette'
  snapshot.compact = params.get('nav') === 'collapsed'
  snapshot.menu = params.get('menu') === '1'
  snapshot.formCollapsed = params.get('form') === 'collapsed'
  if (snapshot.page === 'preview') snapshot.page = 'form'
  return snapshot
}

function readInitialHistorySnapshot(): HistorySnapshot {
  const state = window.history.state
  if (isRecord(state) && isHistorySnapshot(state.aboutMeApp)) return state.aboutMeApp
  return historySnapshotFromUrl()
}

function historyUrl(snapshot: HistorySnapshot) {
  const url = new URL(window.location.href)
  const setOrDelete = (key: string, value: string | null) => {
    if (value === null) url.searchParams.delete(key)
    else url.searchParams.set(key, value)
  }
  setOrDelete('view', snapshot.page === 'home' ? null : snapshot.page)
  setOrDelete('q', snapshot.page === 'results' ? snapshot.result : snapshot.page === 'cards' ? snapshot.query || null : null)
  setOrDelete('step', snapshot.page === 'wizard' ? String(snapshot.step) : null)
  setOrDelete('theme', ['palette', 'wizard', 'form', 'preview'].includes(snapshot.page) ? String(snapshot.tone) : null)
  const editorPage = ['wizard', 'form', 'preview'].includes(snapshot.page)
  setOrDelete('catalog', snapshot.page === 'palette' || (editorPage && snapshot.editorOrigin === 'listing') ? snapshot.catalog : null)
  setOrDelete('from', editorPage && snapshot.editorOrigin === 'listing' ? 'listing' : null)
  setOrDelete('nav', snapshot.compact ? 'collapsed' : null)
  setOrDelete('menu', snapshot.menu ? '1' : null)
  setOrDelete('form', snapshot.page === 'wizard' && snapshot.formCollapsed ? 'collapsed' : null)
  setOrDelete('dialog', snapshot.activeDialog)
  return `${url.pathname}${url.search}${url.hash}`
}

function writeHistorySnapshot(snapshot: HistorySnapshot, replace: boolean, dismissible?: boolean) {
  const currentState = isRecord(window.history.state) ? window.history.state : {}
  const nextState = {
    ...currentState,
    aboutMeApp: snapshot,
    aboutMeAppDismissible: dismissible ?? currentState.aboutMeAppDismissible === true,
  }
  if (replace) window.history.replaceState(nextState, '', historyUrl(snapshot))
  else window.history.pushState(nextState, '', historyUrl(snapshot))
}

function weightedCharacterCount(text: string) {
  let count = 0
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0
    count += code <= 0x007f || (code >= 0xff61 && code <= 0xffdc) ? 0.5 : 1
  }
  return count
}

function truncateWeightedText(text: string, maxCount: number) {
  let count = 0
  let result = ''
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0
    const weight = code <= 0x007f || (code >= 0xff61 && code <= 0xffdc) ? 0.5 : 1
    if (count + weight > maxCount) break
    result += character
    count += weight
  }
  return result
}

function normalizeNote(text: string) {
  return Array.from(text.replace(/\r\n?/g, '\n')).slice(0, 36).join('').split('\n').slice(0, 2).join('\n')
}

function Art({ file, alt = '', className = '' }: { file: string; alt?: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  return failed
    ? <span className={`inline-grid min-h-4 min-w-4 place-items-center bg-[#e7e7e7] text-center text-[12px] text-[#414141] ${className}`}>{alt || '◇'}</span>
    : <img src={`${assets}${file}`} alt={alt} className={className} onError={() => setFailed(true)} draggable={false} />
}

function Brand({ hero = false }: { hero?: boolean }) {
  return <span className={`inline-flex items-center justify-center gap-[0.16em] whitespace-nowrap font-brand leading-none tracking-[-.045em] ${hero ? 'text-[clamp(44px,11.6vw,88.405px)] text-white' : 'text-[clamp(25px,5.2vw,39.864px)] text-black'}`}>
    <Art file={hero ? '83ccea21d13edaa9.png' : 'e8192a5db43feac0.png'} className={`size-[.62em] object-contain ${hero ? 'brightness-0 invert' : ''}`} />
    <span>A<span className="tracking-[-.03em]">b</span><span className="tracking-[-.05em]">o</span>ut m<span>e</span><span className="tracking-[-.06em]">!</span>! <span className="relative -top-[.04em] ml-[-.025em] text-[.78em]">β</span></span>
  </span>
}

function WindowBar({ children, dots, bare = false, floating = false }: { children?: React.ReactNode; dots?: string; bare?: boolean; floating?: boolean }) {
  return <div className={`${floating ? 'absolute inset-x-0 top-0 z-10 h-[clamp(42px,7.86vw,60px)]' : 'relative min-h-[clamp(42px,7.86vw,60px)] px-[4%] pr-16'} flex items-center gap-2 text-[clamp(16px,3.65vw,28px)] ${bare ? '' : 'rounded-t-[inherit] border-b border-[#dedede] bg-[#fcfcfce8]'}`}>
    {children}{dots && <Art key={dots} file={dots} className="absolute right-[2%] top-[19%] h-auto w-[clamp(24px,5.5vw,43px)]" />}
  </div>
}

function Open({ onClick, label, compact, overlay = false }: { onClick: (source: HTMLElement) => void; label: string; compact: boolean; overlay?: boolean }) {
  return <button type="button" aria-label={`${label}を開く`} onClick={event => onClick(event.currentTarget)} className={`${overlay ? 'absolute bottom-[8%] left-1/2 -translate-x-1/2' : 'relative'} flex aspect-[4.6/1] w-[38%] max-w-[246px] items-center justify-center gap-[.22em] overflow-hidden rounded-md bg-[#ff5858] text-[clamp(14px,3.92vw,29.832px)] tracking-[.06em] text-white shadow-[0_4px_7px_#0003] hover:bg-[#d23b3b]`}>
    <Art key={String(compact)} file={compact ? '7d8f7576f0664e7f.svg' : '151493368c1351b8.svg'} className="pointer-events-none absolute inset-0 h-full w-full" />
    <span className="relative">開く</span><Art file={compact ? 'dbdb4a3f85d51eb5.svg' : 'ff16927914e34ba9.svg'} className="relative w-[.74em]" />
  </button>
}

function ScrollReveal({ children }: { children: React.ReactNode }) {
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const element = container.current
    const triggerElement = trigger.current
    if (!element || !triggerElement) return
    if (!('IntersectionObserver' in window)) {
      element.dataset.scrollRevealed = 'true'
      return
    }

    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        element.dataset.scrollRevealed = 'true'
        observer.unobserve(triggerElement)
      }
    }, { rootMargin: `0px 0px -${Math.round(window.innerHeight * 0.2)}px 0px`, threshold: 0 })
    observer.observe(triggerElement)
    return () => observer.disconnect()
  }, [])

  return <div
    ref={container}
    onFocusCapture={() => {
      if (container.current) container.current.dataset.scrollRevealed = 'true'
    }}
    className="scroll-reveal relative"
  >
    <span ref={trigger} aria-hidden="true" className="absolute left-0 top-0 h-px w-px" />
    {children}
  </div>
}

function Home({ open, compact }: { open: (source: HTMLElement) => void; compact: boolean }) {
  const prompt = [
    ['場所', 'にいる', 'a41eaa3a0aac0fa7.svg'], ['服装', 'を着た', 'd71e29e10e5eb000.svg'],
    ['物', 'を持った', '07c32f5c2477e0d4.svg'], ['表情', 'な', 'e9d4545ab3230c74.svg'],
    ['キャラ', 'を描け！', 'beab6cb5bb33d6da.svg'],
  ]

  return <>
    <section className={`flex flex-col items-center bg-[linear-gradient(180deg,#ff5858_0%,#ff6767_77.885%,#ff676700_100%)] ${compact ? 'h-[clamp(365px,106vw,805.861px)] pt-[clamp(127px,34vw,255px)]' : 'h-[clamp(336px,98.6vw,749px)] pt-[clamp(99px,26.5vw,198px)]'}`}>
      <h1><Brand hero /></h1>
      <p className="mt-[clamp(15px,3.3vw,27px)] font-tagline text-[clamp(15px,3.95vw,30px)] font-medium tracking-[-.05em] text-white">好きを全力で。</p>
    </section>
    <div className={`mx-auto grid w-[87%] max-w-[660px] gap-[clamp(15px,3.9vw,30px)] py-[clamp(27px,7.3vw,55px)]`}>
      <section>
        <div className="relative w-full">
          <ScrollReveal>
            <img src={`${assets}home-card-maker.png`} alt="" className="block h-auto w-full" draggable={false} />
            <Open onClick={open} label="カードメーカー" compact={compact} overlay />
          </ScrollReveal>
        </div>
      </section>
      <section id="illustration" className="scroll-mt-28">
        <div className="relative w-full">
          <ScrollReveal>
            <img src={`${assets}home-illustration.png`} alt="" className="block h-auto w-full" draggable={false} />
            <WindowBar bare floating />
            <Open onClick={open} label="イラスト" compact={compact} overlay />
          </ScrollReveal>
        </div>
      </section>
    </div>
  </>
}

function Footer({ info, compact, inert = false }: { info: (label: string) => void; compact: boolean; inert?: boolean }) {
  const arrow = compact ? '4979761ab19305f7.svg' : 'ce2f900a8a8f8344.svg'
  return <footer inert={inert} aria-hidden={inert} className="border-t border-[#e7e5e4] bg-[#fafafa] px-[10%] pb-4 pt-5 text-[clamp(11px,1.85vw,14px)] tracking-[.07em]">
    <div className="mx-auto max-w-[595.652px]">
      <div className="flex items-end justify-between gap-2 leading-tight">
        <button onClick={() => info('バグ報告フォーム')} className="flex min-h-11 items-end gap-1 pb-1">バグ報告フォーム<Art file={arrow} className="mb-[.25em] w-[.7em]" /></button>
        <div className="grid justify-items-end">
          <button onClick={() => info('製作者のTwitter')} className="flex min-h-8 items-center gap-1">製作者のTwitter<Art file={arrow} className="w-[.7em]" /></button>
        </div>
      </div>
      <div role="separator" aria-orientation="horizontal" className="h-px w-full bg-[#b5b5b5]" />
      <p className="mt-2 text-center tracking-[.11em]">@About me!! β 2026</p>
    </div>
  </footer>
}

function Back({ onClick, small = false, label = 'Back' }: { onClick: () => void; small?: boolean; label?: string }) {
  return <button onClick={onClick} type="button" className={`inline-flex min-h-11 items-center gap-1 font-brand ${small ? 'text-[16px]' : 'text-[20px]'}`}><Art file={small ? 'fb595a1863613dd0.svg' : 'baa84b9e6afe1c1d.svg'} className="w-[.76em] rotate-180" />{label}</button>
}

function CardListing({ onSelectColor, compact }: { onSelectColor: (index: number, source: HTMLElement) => void; compact: boolean }) {
  const [selectedTone, setSelectedTone] = useState(0)

  return <article className={`${cardSurface} overflow-hidden`}>
    <div className="group grid w-full grid-cols-[1.06fr_1fr] items-start gap-[5.3%] p-[5.5%] text-left">
      <span className="overflow-hidden rounded-[4px]">
        <Art file={themes[selectedTone][1]} alt={title} className={thumb} />
      </span>
      <span className="min-w-0 flex flex-col self-stretch [container-type:inline-size]">
        <span className="flex flex-wrap gap-1 text-[clamp(9px,1.36vw,10.31px)]">
          {['#東方project', '#東方'].map(tag => <span key={tag} className="rounded-full bg-[#fcfcfc] px-[.45em] shadow-[1px_1px_2px_#0003]">{tag}</span>)}
        </span>
        <span className="mt-[7%] block whitespace-nowrap text-[min(clamp(15px,3.29vw,25px),9.8cqi)] leading-tight">{title}</span>
        <span className="mt-[5.6px] text-[clamp(12.6px,1.792vw,14px)] text-[#636363]" aria-label="公開日 X年X月X日">公開日 X年X月X日</span>
        <button
          type="button"
          onClick={event => onSelectColor(selectedTone, event.currentTarget)}
          className="group relative mt-auto flex aspect-[4.6/1] w-full max-w-[246px] shrink-0 items-center justify-center gap-[.22em] overflow-hidden rounded-md bg-[#ff5858] text-[clamp(14px,3.92vw,29.832px)] tracking-[.06em] text-white shadow-[0_4px_7px_#0003] hover:bg-[#d23b3b]"
        >
          <Art file={compact ? '7d8f7576f0664e7f.svg' : '151493368c1351b8.svg'} className="pointer-events-none absolute inset-0 h-full w-full" />
          <span className="relative">選択</span>
        </button>
      </span>
    </div>
    <div id="template-color-variants" className="border-t border-[#e5e5e5] px-[5.5%] py-3">
      <div className="color-variant-scroll flex gap-3 overflow-x-auto pb-2" aria-label="色のバリエーション">
        {themes.map(([label, file], index) => <button
          key={file}
          type="button"
          onClick={() => setSelectedTone(index)}
          aria-pressed={selectedTone === index}
          aria-label={`${label}の色を確認`}
          className="group w-[clamp(74px,22vw,112px)] shrink-0 overflow-hidden rounded-[4px] text-center"
        >
          <Art file={file} alt="" className={`${thumb} ${selectedTone === index ? 'border-[#666]' : ''}`} />
        </button>)}
      </div>
    </div>
  </article>
}

function ProfileCard({ tone, draft, innerRef, fullscreen = false, fitScreen = false, navCollapsed = false }: { tone: number; draft: Draft; innerRef: React.Ref<HTMLDivElement>; fullscreen?: boolean; fitScreen?: boolean; navCollapsed?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [background, setBackground] = useState<{ image: HTMLImageElement; tone: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    const image = new Image()
    image.onload = () => {
      if (!cancelled) setBackground({ image, tone })
    }
    image.onerror = () => console.error(`カード背景画像を読み込めませんでした: ${themes[tone][1]}`)
    image.src = `${assets}${themes[tone][1]}`
    return () => {
      cancelled = true
    }
  }, [tone])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !background || background.tone !== tone) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(background.image, 0, 0, width, height)
    ctx.textBaseline = 'middle'

    const fields: Record<string, { x: number; y: number; fontSize: number; maxWidth: number; textAlign: CanvasTextAlign; direction?: 'up' }> = {
      name: { x: 384, y: 342.09, fontSize: 30.72, maxWidth: 460.8, textAlign: 'center' },
      xid: { x: 384, y: 437.658, fontSize: 21.504, maxWidth: 460.8, textAlign: 'center' },
      age: { x: 261.12, y: 521.28, fontSize: 21.504, maxWidth: 199.68, textAlign: 'center' },
      gender: { x: 506.88, y: 521.28, fontSize: 21.504, maxWidth: 199.68, textAlign: 'center' },
      characters: { x: 384, y: 608.16, fontSize: 20.736, maxWidth: 445.44, textAlign: 'center' },
      songs: { x: 384, y: 695.04, fontSize: 19.2, maxWidth: 445.44, textAlign: 'center' },
      note: { x: 384, y: 830.79, fontSize: 19.2, maxWidth: 445.44, textAlign: 'center', direction: 'up' },
    }

    const values: Record<string, string> = {
      name: draft.name,
      xid: draft.id ? `@${draft.id.replace(/^@+/, '')}` : '',
      age: draft.age,
      gender: draft.gender,
      characters: draft.characters.filter(Boolean).join(' / '),
      songs: draft.songs.filter(Boolean).join(' / '),
      note: draft.note,
    }

    const wrapText = (text: string, maxWidth: number) => {
      const lines: string[] = []
      for (const raw of text.split(/\r?\n/)) {
        let current = ''
        for (const char of raw) {
          const test = current + char
          if (ctx.measureText(test).width > maxWidth && current) {
            lines.push(current)
            current = char
          } else {
            current = test
          }
        }
        if (current) lines.push(current)
      }
      return lines
    }

    for (const [key, cfg] of Object.entries(fields)) {
      const value = (values[key] || '').trim()
      if (!value) continue
      ctx.font = `600 ${cfg.fontSize}px "Shippori Mincho", "Zen Old Mincho", serif`
      ctx.textAlign = cfg.textAlign
      ctx.fillStyle = themes[tone][2]
      const lineHeight = cfg.fontSize * 1.38
      let lines = wrapText(value, cfg.maxWidth)
      if (key === 'note') lines = lines.slice(0, 2)
      const totalHeight = (lines.length - 1) * lineHeight
      const startY = cfg.direction === 'up' ? cfg.y - totalHeight : cfg.y - totalHeight / 2
      lines.forEach((line, index) => ctx.fillText(line, cfg.x, startY + index * lineHeight))
    }
  }, [background, tone, draft])

  return <div
    ref={innerRef}
    className="wizard-profile-card relative isolate mx-auto aspect-[2693/3811] w-full origin-top-left"
    style={fullscreen ? {
      position: 'absolute',
      top: navCollapsed ? 'clamp(45px, 8.8vw, 67px)' : 'calc(clamp(45px, 8.8vw, 67px) + clamp(44px, 7.5vw, 57px))',
      left: 0,
      right: 0,
      width: fitScreen ? `min(100vw, calc((100dvh - clamp(45px, 8.8vw, 67px) - ${navCollapsed ? '0px' : 'clamp(44px, 7.5vw, 57px)'} - clamp(42px, 7.86vw, 60px)) * 0.707))` : '100%',
      marginInline: 'auto',
    } : undefined}
  >
    <canvas ref={canvasRef} width={768} height={1086} aria-label={`${title}（${themes[tone][0]}）`} className="block size-full rounded-[inherit]" />
  </div>
}

export default function App() {
  const [showIntro, setShowIntro] = useState(true)
  const [initialSnapshot] = useState(readInitialHistorySnapshot)
  const [page, setPage] = useState<Page>(initialSnapshot.page)
  const [desktopWizard, setDesktopWizard] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [containerTransitionPage, setContainerTransitionPage] = useState<Page | null>(null)
  const [catalog, setCatalog] = useState<Page>(initialSnapshot.catalog)
  const [editorOrigin, setEditorOrigin] = useState<EditorOrigin>(initialSnapshot.editorOrigin)
  const [query, setQuery] = useState(initialSnapshot.query)
  const [result, setResult] = useState(initialSnapshot.result)
  const [compact, setCompact] = useState(initialSnapshot.compact)
  const [menu, setMenu] = useState(initialSnapshot.menu)
  const [step, setStep] = useState(initialSnapshot.step)
  const [formCollapsed, setFormCollapsed] = useState(initialSnapshot.formCollapsed)
  const [tone, setTone] = useState(initialSnapshot.tone)
  const [draft, setDraft] = useState<Draft>(initialSnapshot.draft)
  const [previewImage, setPreviewImage] = useState(initialSnapshot.previewImage)
  const [limitWarnings, setLimitWarnings] = useState<Record<string, boolean>>(initialSnapshot.limitWarnings)
  const [notice, setNotice] = useState(initialSnapshot.notice)
  const [noticeMessage, setNoticeMessage] = useState(initialSnapshot.noticeMessage)
  const [activeDialog, setActiveDialog] = useState<ActiveDialog>(initialSnapshot.activeDialog)
  const historySnapshot = useRef(initialSnapshot)
  const previousPage = useRef(initialSnapshot.page)
  const dialog = useRef<HTMLDialogElement>(null)
  const saveDialog = useRef<HTMLDialogElement>(null)
  const main = useRef<HTMLElement>(null)
  const pageContent = useRef<HTMLDivElement>(null)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const menuPanel = useRef<HTMLElement>(null)
  const menuWasOpen = useRef(false)
  const preview = useRef<HTMLDivElement>(null)
  const dragY = useRef<number | null>(null)
  const didDrag = useRef(false)
  const isEditor = page === 'wizard' || page === 'form'
  const currentSnapshot = (): HistorySnapshot => ({
    page,
    catalog,
    editorOrigin,
    query,
    result,
    compact,
    menu,
    step,
    tone,
    draft,
    previewImage,
    limitWarnings,
    formCollapsed,
    notice,
    noticeMessage,
    activeDialog,
  })

  useEffect(() => {
    if (!showIntro) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShowIntro(false)
      return
    }

    const timeoutId = window.setTimeout(() => setShowIntro(false), 2350)
    return () => window.clearTimeout(timeoutId)
  }, [showIntro])

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)')
    const updateDesktopWizard = () => setDesktopWizard(media.matches)
    media.addEventListener('change', updateDesktopWizard)
    return () => media.removeEventListener('change', updateDesktopWizard)
  }, [])

  useLayoutEffect(() => {
    if (!showIntro && !menu) return
    const previousHtmlOverflow = document.documentElement.style.overflow
    const previousBodyOverflow = document.body.style.overflow
    document.documentElement.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = previousHtmlOverflow
      document.body.style.overflow = previousBodyOverflow
    }
  }, [showIntro, menu])

  useEffect(() => {
    if (page === 'home' && previousPage.current !== 'home') setShowIntro(true)
    previousPage.current = page
  }, [page])

  useEffect(() => {
    const snapshot = currentSnapshot()
    historySnapshot.current = snapshot
    writeHistorySnapshot(snapshot, true)
  }, [page, catalog, editorOrigin, query, result, compact, menu, step, tone, draft, previewImage, limitWarnings, formCollapsed, notice, noticeMessage, activeDialog])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = isRecord(event.state) && isHistorySnapshot(event.state.aboutMeApp)
        ? event.state.aboutMeApp
        : historySnapshotFromUrl()
      const wasMenuOpen = historySnapshot.current.menu
      historySnapshot.current = next
      setPage(next.page)
      setContainerTransitionPage(null)
      setCatalog(next.catalog)
      setEditorOrigin(next.editorOrigin)
      setQuery(next.query)
      setResult(next.result)
      setCompact(next.compact)
      setMenu(next.menu)
      setStep(next.step)
      setTone(next.tone)
      setDraft(next.draft)
      setPreviewImage(next.previewImage)
      setLimitWarnings(next.limitWarnings)
      setFormCollapsed(next.formCollapsed)
      setNotice(next.notice)
      setNoticeMessage(next.noticeMessage)
      setActiveDialog(next.activeDialog)
      if (!wasMenuOpen && !next.menu) requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useLayoutEffect(() => {
    if (initialSnapshot.page === 'home') window.scrollTo({ top: 0, behavior: 'instant' })
  }, [initialSnapshot.page])

  useEffect(() => {
    if (!menu) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        toggleSiteMenu()
        return
      }
      if (event.key !== 'Tab') return
      const buttons = menuPanel.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menu])

  useLayoutEffect(() => {
    if (menu) {
      menuWasOpen.current = true
      const focusDelay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 300
      const timeout = window.setTimeout(() => menuPanel.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }), focusDelay)
      return () => window.clearTimeout(timeout)
    }
    if (menuWasOpen.current) menuToggle.current?.focus({ preventScroll: true })
    menuWasOpen.current = false
  }, [menu])

  useEffect(() => {
    const noticeOpen = activeDialog === 'notice'
    const saveOpen = activeDialog === 'save'
    if (noticeOpen && dialog.current && !dialog.current.open) dialog.current.showModal()
    else if (!noticeOpen && dialog.current?.open) dialog.current.close()
    if (saveOpen && saveDialog.current && !saveDialog.current.open) saveDialog.current.showModal()
    else if (!saveOpen && saveDialog.current?.open) saveDialog.current.close()
  }, [activeDialog])

  function pushSnapshot(snapshot: HistorySnapshot) {
    historySnapshot.current = snapshot
    writeHistorySnapshot(snapshot, false, snapshot.menu || snapshot.activeDialog !== null)
  }

  function replaceSnapshot(snapshot: HistorySnapshot) {
    historySnapshot.current = snapshot
    writeHistorySnapshot(snapshot, true, snapshot.menu || snapshot.activeDialog !== null)
  }

  function dismissDialog() {
    if (!activeDialog) return
    const currentState = window.history.state
    if (isRecord(currentState) && currentState.aboutMeAppDismissible === true) window.history.back()
    else {
      const next = { ...historySnapshot.current, activeDialog: null }
      replaceSnapshot(next)
      setActiveDialog(null)
    }
  }

  function toggleSiteMenu() {
    if (menu) {
      const currentState = window.history.state
      if (isRecord(currentState) && currentState.aboutMeAppDismissible === true) window.history.back()
      else {
        const next = { ...historySnapshot.current, menu: false }
        replaceSnapshot(next)
        setMenu(false)
      }
      return
    }
    pushSnapshot({ ...historySnapshot.current, menu: true })
    setMenu(true)
  }

  function toggleFormCollapsed() {
    const next = !formCollapsed
    pushSnapshot({ ...historySnapshot.current, formCollapsed: next })
    setFormCollapsed(next)
  }

  const showInfo = (text: string, message = 'このプロトタイプにはリンク先が設定されていません。') => {
    const next = { ...historySnapshot.current, menu: false, notice: text, noticeMessage: message, activeDialog: 'notice' as const }
    if (historySnapshot.current.menu) replaceSnapshot(next)
    else pushSnapshot(next)
    setNotice(text)
    setNoticeMessage(message)
    setMenu(false)
    setActiveDialog('notice')
  }
  function validateForm(): boolean {
    const requiredFields: { label: string; value: string }[] = [
      { label: '名前', value: draft.name },
      { label: 'Twitter ID', value: draft.id },
      { label: '年齢', value: draft.age },
      { label: '性別', value: draft.gender },
      ...draft.characters.map((value, index) => ({ label: `推しキャラ${index > 0 ? ` ${index + 1}` : ''}`, value })),
      ...draft.songs.map((value, index) => ({ label: `推し曲${index > 0 ? ` ${index + 1}` : ''}`, value })),
      { label: 'ひとこと', value: draft.note },
    ]
    const missingField = requiredFields.find(field => field.value.trim().length === 0)
    if (!missingField) return true
    showInfo('入力内容を確認してください', `"${missingField.label}"が入力されていません。`)
    return false
  }
  const openPreview = () => {
    const canvas = preview.current?.querySelector('canvas')
    if (!canvas) {
      showInfo('プレビューを開けません', 'カード画像を準備できませんでした。もう一度お試しください。')
      return
    }
    try {
      const image = canvas.toDataURL('image/png')
      setPreviewImage(image)
      go('preview', false, { previewImage: image })
    } catch (error) {
      console.error('カード画像の生成に失敗しました。', error)
      showInfo('プレビューを開けません', 'カード画像の生成に失敗しました。もう一度お試しください。')
    }
  }
  const postToX = () => {
    const text = ['【東方自己紹介カード】', '', '#東方好きと繋がりたい', '', '#東方自己紹介カード #東方自己紹介カードメーカー'].join('\n')
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }
  const savePreviewPng = () => {
    if (!previewImage) {
      showInfo('画像を保存できません', 'プレビュー画像を準備できませんでした。')
      return
    }
    const link = document.createElement('a')
    link.download = `touhou-intro-card-${themes[tone][0]}.png`
    link.href = previewImage
    document.body.appendChild(link)
    link.click()
    link.remove()
  }
  const openSaveDialog = () => {
    pushSnapshot({ ...historySnapshot.current, activeDialog: 'save' })
    setActiveDialog('save')
  }
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'instant' })

  function go(next: Page, collapse = false, patch: Partial<HistorySnapshot> = {}, transitionSource?: HTMLElement) {
    const sourceRect = transitionSource?.getBoundingClientRect()
    if (historySnapshot.current.menu) {
      replaceSnapshot({ ...historySnapshot.current, menu: false })
    }
    const nextSnapshot = {
      ...historySnapshot.current,
      ...patch,
      page: next,
      compact: collapse,
      menu: false,
      formCollapsed: false,
      activeDialog: null,
    }
    pushSnapshot(nextSnapshot)
    const updatePage = () => {
      setMenu(false); setPage(next); setCompact(collapse); setFormCollapsed(false); setActiveDialog(null)
      setContainerTransitionPage(transitionSource ? next : null)
    }
    if (transitionSource) flushSync(updatePage)
    else updatePage()
    scrollTop()
    const target = pageContent.current
    if (sourceRect && target && sourceRect.width > 0 && sourceRect.height > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const targetRect = target.getBoundingClientRect()
      if (targetRect.width > 0 && targetRect.height > 0) {
        target.animate([
          { transform: `translate(${sourceRect.left - targetRect.left}px,${sourceRect.top - targetRect.top}px) scale(${sourceRect.width / targetRect.width},${sourceRect.height / targetRect.height})`, transformOrigin: 'top left' },
          { transform: 'none', transformOrigin: 'top left' },
        ], { duration: 450, easing: 'cubic-bezier(.2,.75,.25,1)' })
      }
    }
    requestAnimationFrame(() => main.current?.focus({ preventScroll: true }))
  }

  function toggleHeader() {
    const next = !compact
    pushSnapshot({ ...historySnapshot.current, compact: next, menu: false })
    setCompact(next); setMenu(false)
  }

  function startCard(index: number, source: HTMLElement, origin: EditorOrigin = 'palette', listingPage: Page = catalog) {
    const from = source.getBoundingClientRect()
    pushSnapshot({ ...historySnapshot.current, page: 'wizard', catalog: listingPage, editorOrigin: origin, tone: index, step: 0, menu: false, formCollapsed: false, activeDialog: null, previewImage: '' })
    flushSync(() => { setCatalog(listingPage); setEditorOrigin(origin); setTone(index); setStep(0); setPage('wizard'); setMenu(false); setFormCollapsed(false) })
    setActiveDialog(null); setPreviewImage('')
    scrollTop()
    const target = preview.current
    if (target && origin !== 'listing' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const to = target.getBoundingClientRect()
      target.animate([{ transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})` }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
    }
    main.current?.focus({ preventScroll: true })
  }

  function search(value: string) {
    const trimmed = value.trim()
    if (trimmed) { setResult(trimmed); go('results', false, { result: trimmed }) }
  }

  function moveStep(next: number) {
    pushSnapshot({ ...historySnapshot.current, page: 'wizard', step: next })
    setStep(next)
    requestAnimationFrame(() => document.getElementById('active-step')?.focus({ preventScroll: true }))
  }

  const matches = ['東方', '東方project', title, 'とうほう', 'touhou'].some(keyword => keyword.toLowerCase().includes(result.replace(/^#/, '').toLowerCase()))
  const editorBackPage = editorOrigin === 'listing' ? catalog : 'palette'
  const field = (key: keyof typeof examples, label: string, short = false) => {
    const updateValue = (value: string) => {
      if (key === 'name') {
        const overLimit = weightedCharacterCount(value) > 10
        setDraft({ ...draft, name: truncateWeightedText(value, 10) })
        setLimitWarnings(current => ({ ...current, name: overLimit }))
      } else if (key === 'id') {
        setDraft({ ...draft, id: value.replace(/[^A-Za-z0-9_]/g, '').slice(0, 20) })
      } else if (key === 'note') {
        const normalized = normalizeNote(value)
        setDraft({ ...draft, note: normalized })
        setLimitWarnings(current => ({ ...current, note: Array.from(normalized).length >= 36 }))
      } else {
        setDraft({ ...draft, [key]: value })
      }
    }

    return <label className={`block min-w-0 ${short ? 'max-w-[195px]' : ''}`}>
      <span className={`mb-1 block ${key === 'id' ? 'font-brand' : ''}`}>{label}</span>
      <span className="flex min-w-0 items-center overflow-hidden rounded-[8px] bg-[#dcdcdc] shadow-[inset_0_1px_4px_#0003] focus-within:outline-2 focus-within:outline-offset-2">
        {key === 'id' && <span aria-hidden className="pl-[6%] font-brand">@</span>}
        {key === 'gender' && page === 'wizard'
          ? <select value={draft.gender} onChange={e => updateValue(e.target.value)} className="min-h-11 w-full min-w-0 px-[6%] font-input text-[.89em] font-[350] outline-none">
            <option value="" disabled>未選択</option>
            {genderOptions.map(option => <option key={option} value={option}>{option}</option>)}
          </select>
          : key === 'note'
          ? <textarea rows={2} value={draft.note} placeholder={examples.note} className="w-full resize-none px-[6%] py-2.5 font-input text-[.89em] font-[350] outline-none placeholder:text-[#777]" onChange={e => updateValue(e.target.value)} />
          : <input value={draft[key]} maxLength={short ? 10 : undefined} placeholder={examples[key]} className={`min-h-11 w-full min-w-0 px-[6%] font-input text-[.89em] font-[350] outline-none placeholder:text-[#777] ${short ? 'text-center' : ''}`} onChange={e => updateValue(e.target.value)} />}
      </span>
      {limitWarnings[key] && <span role="status" aria-live="polite" className="mt-1 block text-xs font-bold text-red-600">文字数が多すぎます</span>}
    </label>
  }

  const list = (key: ListKey, label: string) => <fieldset className="min-w-0">
    <legend className="mb-1">{label}</legend>
    <div className="grid gap-2">
      {draft[key].map((value, index) => {
        const warningKey = `${key}-${index}`
        return <div key={warningKey} className="grid gap-1">
          <div className="flex items-center gap-2">
            <input aria-label={`${label} ${index + 1}`} value={value} placeholder={listExamples[key][index]} onChange={e => {
              const overLimit = weightedCharacterCount(e.target.value) > 15
              const nextValue = truncateWeightedText(e.target.value, 15)
              setDraft({ ...draft, [key]: draft[key].map((item, i) => i === index ? nextValue : item) })
              setLimitWarnings(current => ({ ...current, [warningKey]: overLimit }))
            }} className="min-h-11 min-w-0 flex-1 rounded-[8px] bg-[#dcdcdc] px-[6%] font-input text-[.89em] font-[350] shadow-[inset_0_1px_4px_#0003] placeholder:text-[#777]" />
            {draft[key].length > 1 && <button type="button" aria-label={`${label} ${index + 1}を削除`} onClick={() => {
              setDraft(current => ({ ...current, [key]: current[key].filter((_, itemIndex) => itemIndex !== index) }))
              setLimitWarnings(current => Object.fromEntries(Object.entries(current).filter(([warningKey]) => !warningKey.startsWith(`${key}-`))))
            }} className="grid size-11 shrink-0 place-items-center rounded-[8px] border border-[#aaa] bg-[#e5e5e5] text-[20px] leading-none hover:bg-[#d5d5d5]">×</button>}
          </div>
          {limitWarnings[warningKey] && <span role="status" aria-live="polite" className="text-xs font-bold text-red-600">文字数が多すぎます</span>}
        </div>
      })}
    </div>
    <div className="flex min-h-11 items-center gap-2 text-[14px]">
      <button type="button" disabled={draft[key].length >= 3} aria-label={`${label}を追加`} onClick={() => {
        setDraft({ ...draft, [key]: [...draft[key], ''] })
        setLimitWarnings(current => Object.fromEntries(Object.entries(current).filter(([warningKey]) => !warningKey.startsWith(`${key}-`))))
      }} className="min-h-11 px-1 disabled:opacity-50"><span className="rounded-full border border-[#aaa] bg-[#e5e5e5] px-5">追加</span></button>
      <span className="text-[#676767]" aria-live="polite">{draft[key].length}/3</span>
    </div>
  </fieldset>
  const ageFields = <div className="grid w-full max-w-[414px] grid-cols-2 gap-4">{field('age', '年齢', true)}{field('gender', '性別', true)}</div>
  const stepFields = [field('name', '名前'), field('id', 'Twitter ID'), ageFields, list('characters', '推しキャラ'), list('songs', '推し曲'), field('note', 'ひとこと')]

  return <div lang="ja" className="flex min-h-dvh flex-col bg-[#f0f0f0] text-[#2a2a2a]">
    {showIntro && <div className="intro-splash" aria-hidden="true">
      <div className="intro-splash__logo"><Brand hero /></div>
    </div>}
    <header className="sticky inset-x-0 top-0 z-20 bg-[#fafafa] shadow-[0_1px_3px_#0002]">
      <div className="relative flex h-[clamp(45px,8.8vw,67px)] items-center justify-between px-[1.3%]">
        <div className="flex items-center gap-2">
          <button ref={menuToggle} type="button" aria-label={menu ? 'メニューを閉じる' : 'メニュー'} aria-expanded={menu} aria-controls="site-menu" onClick={toggleSiteMenu} className="grid size-11 place-items-center">
            <span aria-hidden="true" className="relative block h-[14px] w-6">
              <span className="absolute left-0 top-0 h-[2px] w-full origin-center rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(.4,0,.2,1)]" style={{ transform: menu ? 'translateY(6px) rotate(45deg)' : 'translateY(0) rotate(0)' }} />
              <span className={`absolute left-0 top-1/2 h-[2px] w-full rounded-full bg-current transition-opacity duration-200 ${menu ? 'opacity-0' : 'opacity-100'}`} style={{ transform: 'translateY(-50%)' }} />
              <span className="absolute bottom-0 left-0 h-[2px] w-full origin-center rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(.4,0,.2,1)]" style={{ transform: menu ? 'translateY(-6px) rotate(-45deg)' : 'translateY(0) rotate(0)' }} />
            </span>
          </button>
          <button type="button" aria-label="ホーム" inert={menu} onClick={() => go('home')} className="grid size-11 place-items-center"><Art file="b085d17737b3d067.svg" className="w-[clamp(17px,3.9vw,29.7193px)] -translate-x-2" /></button>
        </div>
        <button type="button" aria-label="About me!! ホーム" inert={menu} className="absolute left-1/2 grid min-h-11 -translate-x-1/2 touch-pan-x place-items-center" onPointerDown={e => { dragY.current = e.clientY; didDrag.current = false }} onPointerCancel={() => { dragY.current = null }} onPointerUp={e => { if (dragY.current !== null && Math.abs(e.clientY - dragY.current) > 22) { didDrag.current = true; toggleHeader() } dragY.current = null }} onClick={() => { if (!didDrag.current) go('home'); didDrag.current = false }}><Brand /></button>
        <button type="button" aria-label={compact ? 'ナビゲーションを表示' : 'ナビゲーションを折りたたむ'} aria-expanded={!compact} aria-controls="primary-nav" onClick={toggleHeader} className="grid size-11 place-items-center">
          <span aria-hidden="true" className={`size-[9px] border-b-2 border-r-2 border-[#2a2a2a] ${compact ? 'translate-y-[-1px] rotate-45' : 'translate-y-[1px] -rotate-[135deg]'}`} />
        </button>
      </div>
      <div inert={compact || menu} aria-hidden={compact || menu} id="primary-nav" className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${compact ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
        <nav aria-label="メイン" className="grid min-h-0 grid-cols-3 overflow-hidden">
          {[['カードメーカー', () => go('cards')], ['イラスト', () => showInfo('イラスト', 'β版ではこの機能はまだ使えません！')], ['お題箱', () => showInfo('お題箱', 'β版ではこの機能はまだ使えません！')]].map(([label, run], index) => <button key={String(label)} onClick={run as () => void} aria-current={page !== 'home' && index === 0 ? 'page' : undefined} className={`min-h-[clamp(44px,7.5vw,57px)] border border-[#e3e3e3] border-b-[3px] px-1 text-[clamp(14px,3.2vw,24.453px)] tracking-[-.1em] hover:bg-[#f0f0f0] ${page !== 'home' && index === 0 ? 'border-b-[#ff5858]' : 'border-b-[#dfdfdf]'}`}>{String(label)}</button>)}
        </nav>
      </div>
    </header>
    <div
      role="dialog"
      aria-label="サイトメニュー"
      aria-modal={menu}
      aria-hidden={!menu}
      inert={!menu}
      className={`fixed inset-x-0 bottom-0 top-[clamp(45px,8.8vw,67px)] z-30 transition-[visibility] duration-300 ${menu ? 'visible pointer-events-auto' : 'invisible pointer-events-none delay-300'}`}
    >
      <button type="button" aria-label="メニューを閉じる" tabIndex={-1} onClick={toggleSiteMenu} className={`absolute inset-0 bg-black/35 backdrop-blur-[8px] transition-opacity duration-300 ease-out ${menu ? 'opacity-100' : 'opacity-0'}`} />
      <nav ref={menuPanel} id="site-menu" aria-label="サイトメニュー" data-open={menu} className="site-menu-panel absolute inset-y-0 left-0 z-10 flex w-[min(82vw,320px)] flex-col gap-1 overflow-y-auto bg-[#fafafa] px-4 py-5 shadow-[2px_0_12px_#0003]">
        <button type="button" aria-current={page === 'home' ? 'page' : undefined} onClick={() => go('home')} className="min-h-12 rounded-lg px-4 text-left text-[18px] hover:bg-[#f0f0f0]">ホーム</button>
        <button type="button" aria-current={page === 'cards' ? 'page' : undefined} onClick={() => go('cards')} className="min-h-12 rounded-lg px-4 text-left text-[18px] hover:bg-[#f0f0f0]">カードメーカー</button>
        <button type="button" onClick={() => showInfo('イラスト', 'β版ではこの機能はまだ使えません！')} className="min-h-12 rounded-lg px-4 text-left text-[18px] hover:bg-[#f0f0f0]">イラスト</button>
        <button type="button" onClick={() => showInfo('お題箱', 'β版ではこの機能はまだ使えません！')} className="min-h-12 rounded-lg px-4 text-left text-[18px] hover:bg-[#f0f0f0]">お題箱</button>
        <div className="mt-auto grid gap-1 border-t border-[#e5e5e5] pt-3">
          <button type="button" onClick={() => showInfo('このサイトについて', '東方Projectの自己紹介カードを作成・保存できるサイトです。')} className="min-h-10 rounded-lg px-4 text-left text-[13px] text-[#858585] hover:bg-[#f0f0f0]">このサイトについて</button>
          <button type="button" onClick={() => showInfo('バグ報告フォーム')} className="min-h-10 rounded-lg px-4 text-left text-[13px] text-[#858585] hover:bg-[#f0f0f0]">バグ報告フォーム</button>
        </div>
      </nav>
    </div>

    <main ref={main} tabIndex={-1} inert={menu} aria-hidden={menu} className="flex-1 outline-none">
      <div ref={pageContent} key={page} className={page === 'home' ? 'animate-reveal' : page === 'wizard' || containerTransitionPage === page ? '' : 'page-wipe'}>
      {page === 'home' && <Home compact={compact} open={source => go('cards', false, {}, source)} />}
      {!isEditor && page !== 'home' && page !== 'preview' && <div className={`${content} pb-[clamp(44px,10vw,80px)] pt-[clamp(18px,3.5vw,27px)]`}>
        <div className="mb-3 flex flex-wrap items-center gap-0.5 font-input text-[clamp(11px,1.84vw,14px)] font-[350] tracking-[.1em]">
          <button onClick={() => go('home')}>ホーム</button>/<button onClick={() => go('cards')} className={page === 'palette' ? '' : 'text-[#a70101]'}>カードメーカー</button>{page === 'palette' && <>/<span className="text-[#a70101]">{title}</span></>}
        </div>
        {page === 'cards' && <section className={`${cardSurface} mb-[clamp(22px,4vw,32px)] px-[8%] pb-[7%] pt-[5%]`} aria-label="テンプレート検索">
          <form onSubmit={e => { e.preventDefault(); search(query) }} className="flex min-h-[clamp(48px,9.8vw,75px)] items-center gap-3 rounded-full border border-[#d2d2d2] bg-[#fafafa] px-[4.5%] shadow-[1px_1px_4px_#0003] sm:gap-5">
            <button type="submit" aria-label="検索" className="grid size-11 shrink-0 place-items-center"><Art file="1a6688ed608fa94a.svg" className="w-[clamp(21px,4.75vw,36px)]" /></button>
            <input type="search" aria-label="テンプレートを検索" placeholder="テンプレートを検索" value={query} onChange={e => setQuery(e.target.value)} className="min-h-11 min-w-0 flex-1 font-search text-[clamp(15px,3.21vw,24.405px)] tracking-[-.04em] placeholder:text-[#5c5c5c]" />
          </form>
          <div className="mt-[5%] space-y-[3%] px-[3%]">
            {groups.map(([english, label, line, ...tags]) => <div key={english}>
              <p className="font-caption text-[clamp(10px,1.31vw,12px)] text-[#656565]" style={{ fontVariationSettings: '"wdth" 100' }}>{english}</p>
              <h2 className="flex items-center gap-3 text-[clamp(16px,2.63vw,20px)] leading-tight">{label}<Art file={line} className="h-px min-w-0 flex-1" /></h2>
              <div className="mt-1 flex flex-wrap gap-x-2">{tags.map(tag => <button key={tag} className="min-h-11 py-1.5" onClick={() => search(tag)}><span style={{ backgroundColor: chipColors[tag] }} className="inline-block rounded-[5px] px-[clamp(10px,2.5vw,21px)] py-[.33em] font-mediumish text-[clamp(12px,2.36vw,18px)] font-medium text-white">{tag}</span></button>)}</div>
            </div>)}
          </div>
        </section>}
        {page === 'results' && <h1 className="mb-[5%] text-[clamp(17px,4.08vw,31.017px)]">“{result}” <span className="text-[.78em]">の検索結果</span></h1>}
        {(page === 'cards' || page === 'results') && (page === 'cards' || matches ? <CardListing compact={compact} onSelectColor={(index, source) => startCard(index, source, 'listing', page)} /> : <div className={`${cardSurface} p-6`}><p>該当するテンプレートはありません。</p><button className="mt-2 min-h-11 underline" onClick={() => go('cards')}>検索に戻る</button></div>)}
        {page === 'palette' && <>
          <div className={`${cardSurface} grid grid-cols-2 gap-[clamp(10px,2.8vw,22px)] p-[4%]`}>
            {themes.map(([label, file], index) => <button key={file} aria-label={`${label}のカードを編集`} onClick={e => startCard(index, e.currentTarget)} className={`group block overflow-hidden rounded-[4px] hover:brightness-95 ${index === 0 ? 'col-start-1' : index === 1 ? 'col-start-1' : ''}`}><Art file={file} alt={`${label}のカード`} className={thumb} /></button>)}
          </div>
          <Back onClick={() => go(catalog)} />
        </>}
      </div>}

      {isEditor && <div
        className={`${page === 'wizard' ? `${editorOrigin === 'listing' ? 'animate-reveal' : 'page-wipe'} fixed inset-0 z-10 w-full wizard-desktop-layout` : page === 'form' ? '' : 'mx-auto max-w-[min(760px,calc((100dvh-350px)*.707))]'}`}
        data-nav-collapsed={compact}
      >
        {page === 'form' && <div className={`${content} pt-5`}>
          <div className="mb-3 font-input text-[clamp(11px,1.84vw,14px)] font-[350] tracking-[.1em]"><button onClick={() => go('home')}>ホーム</button>/<button onClick={() => go('cards')}>カードメーカー</button>/<span className="text-[#a70101]">{title}</span></div>
          <div className="rounded-md border border-[#cacaca] shadow-[1px_2px_2px_#0002]"><ProfileCard tone={tone} draft={draft} innerRef={preview} /></div>
        </div>}
        {page === 'wizard' && <div className="wizard-card-pane"><ProfileCard tone={tone} draft={draft} innerRef={preview} fullscreen fitScreen={formCollapsed} navCollapsed={compact} /></div>}
        <section
          aria-label="入力フォーム"
          className={`${page === 'wizard' ? 'wizard-form-panel absolute inset-x-0 bottom-0 z-10 animate-reveal rounded-t-[10px] bg-[#f6f6f6f2] transition-transform duration-300' : 'relative mt-5'} bg-[#f6f6f6] text-[clamp(17px,3.68vw,28px)]`}
          style={page === 'wizard' && formCollapsed ? { transform: 'translateY(calc(100% - clamp(42px, 7.86vw, 60px)))' } : undefined}
        >
          <WindowBar dots={page === 'form' ? undefined : '10938cf76b6780ec.svg'}>
            <span className="h-[1.12em] w-[.23em] rounded-[1px] bg-[#ff5858]" />
            {page === 'wizard' ? <button aria-label={formCollapsed ? '入力フォームを開く' : '入力フォームを折りたたむ'} aria-expanded={!formCollapsed} onClick={toggleFormCollapsed} className="flex min-h-11 items-center gap-[1em] tracking-[-.05em]">入力フォーム<Art file="507a75bb616a3f1e.svg" className={`w-[.84em] transition-transform duration-300 ${formCollapsed ? 'rotate-180' : ''}`} /></button> : <h1 className="tracking-[-.05em]">入力フォーム</h1>}
          </WindowBar>
          {page === 'wizard' ? desktopWizard ? <form id="active-step" tabIndex={-1} aria-label="カード情報一覧" onSubmit={e => { e.preventDefault(); if (validateForm()) openPreview() }} className="wizard-full-form grid flex-none gap-[clamp(16px,2vw,24px)] px-[7%] py-5">
            <div className="grid gap-[clamp(16px,2vw,24px)]">
              {stepFields.map((field, index) => <div key={stepNames[index]} className="min-w-0">{field}</div>)}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Back small onClick={() => go(editorBackPage)} />
              <button type="submit" className="min-h-11 rounded-md bg-[#b93636] px-4 text-[16px] text-white">次に進む</button>
            </div>
          </form> : <>
            <form key={step} id="active-step" tabIndex={-1} aria-label={stepNames[step]} onSubmit={e => { e.preventDefault(); if (step < 5) moveStep(step + 1); else go('form') }} className="relative flex items-end px-[9.8%] pb-7">
              <div className={`min-w-0 mt-4 pb-[22px] ${step === 2 ? 'w-[70%]' : 'w-full'} pr-[clamp(44px,7vw,54px)]`}>{stepFields[step]}</div>
              <button type="submit" aria-label={step === 5 ? '全項目を表示' : '次へ'} className="absolute bottom-0 right-2 grid size-[clamp(44px,7vw,54px)] place-items-center"><img src={`${assets}wizard-next.png`} alt="" className="pointer-events-none size-full object-contain" /></button>
              <div className="absolute bottom-0 left-2">
                <Back small onClick={() => step === 0 ? go(editorBackPage) : moveStep(step - 1)} />
              </div>
            </form>
            <div className="wizard-progress bg-cover bg-center px-[2.5%] pb-3 pt-1" style={{ backgroundImage: `url(${assets}6ecc4dcf9491ee4b.png)` }}>
              <ol className="grid grid-cols-6 gap-[1%]" aria-label="入力の進み具合">{stepNames.map((name, index) => <li key={name} aria-current={step === index ? 'step' : undefined} className={`h-[clamp(4px,1vw,8px)] shadow-[0_1px_2px_#0003] ${index <= step ? 'bg-[#ff5858]' : 'bg-[#fcfcfc]'}`}><span className="sr-only">{name}</span></li>)}</ol>
            </div>
          </> : <div className="mx-auto grid w-[81%] max-w-[565px] gap-[clamp(15px,3vw,26px)] pb-10 pt-4">
            {stepFields}
            <div className="flex flex-wrap items-center justify-between gap-2"><Back onClick={() => { setStep(5); go('wizard', false, { step: 5 }) }} /><button type="button" onClick={() => { if (validateForm()) openPreview() }} className="min-h-11 rounded-md bg-[#b93636] px-4 text-[16px] text-white">次に進む</button></div>
          </div>}
        </section>
      </div>}
      {page === 'preview' && <section className={`${content} pb-[clamp(44px,10vw,80px)] pt-[clamp(18px,3.5vw,27px)]`}>
        <div className="mb-3 flex flex-wrap items-center gap-0.5 font-input text-[clamp(11px,1.84vw,14px)] font-[350] tracking-[.1em]">
          <button onClick={() => go('home')}>ホーム</button>/<button onClick={() => go('cards')}>カードメーカー</button>/<span>{title}</span>/<span className="text-[#a70101]">プレビュー</span>
        </div>
        <h1 className="mb-4 text-[clamp(18px,3.6vw,28px)]">プレビュー</h1>
        {previewImage && <img src={previewImage} alt={`${title}のプレビュー`} className="mx-auto block max-h-[58dvh] w-auto max-w-full rounded-md border border-[#cacaca] shadow-[1px_2px_4px_#0003]" />}
        <p className="mt-3 text-center text-[14px]">画像を長押しして保存できます。</p>
        <div className="mx-auto mt-4 grid w-full max-w-[420px] gap-2">
          <button type="button" onClick={postToX} className="min-h-11 rounded-md bg-[#222] px-4 text-[16px] text-white">Xに投稿</button>
          <button type="button" onClick={openSaveDialog} className="min-h-11 rounded-md border border-[#aaa] bg-[#fafafa] px-4 text-[16px]">長押しで保存</button>
          <button type="button" onClick={savePreviewPng} className="min-h-11 rounded-md bg-[#b93636] px-4 text-[16px] text-white">pngで保存</button>
        </div>
        <div className="mt-3"><Back onClick={() => go('form')} /></div>
      </section>}
      </div>
    </main>
    {!isEditor && <Footer info={showInfo} compact={compact} inert={menu} />}
    <dialog ref={saveDialog} onClose={dismissDialog} aria-labelledby="save-preview-title" className="focus-in m-auto max-h-[92dvh] w-[min(92%,520px)] overflow-y-auto rounded-[10px] bg-[#fafafa] p-5 text-[#222] shadow-xl backdrop:bg-black/35">
      <h2 id="save-preview-title" className="text-center text-lg">長押しで保存</h2>
      <p className="my-3 text-center text-[14px]">画像を長押しして保存してください。</p>
      {previewImage && <img src={previewImage} alt={`${title}の保存用画像`} className="mx-auto block max-h-[68dvh] w-auto max-w-full" />}
      <form method="dialog" className="focus-in-actions mt-4 text-right"><button className="min-h-11 rounded-md bg-[#b93636] px-4 text-white">閉じる</button></form>
    </dialog>
    <dialog ref={dialog} onClose={dismissDialog} aria-labelledby="notice-title" className="focus-in m-auto w-[min(88%,420px)] rounded-[10px] bg-[#fafafa] p-6 text-[#222] shadow-xl backdrop:bg-black/35">
      <h2 id="notice-title" className="text-xl">{notice}</h2>
      <p className="mt-3 text-[15px]">{noticeMessage}</p>
      <form method="dialog" className="focus-in-actions mt-4 text-right"><button autoFocus className="min-h-11 rounded-md bg-[#b93636] px-4 text-white">閉じる</button></form>
    </dialog>
  </div>
}
