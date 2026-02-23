'use client'

import { useState, useEffect, useCallback } from 'react'
import styles from './FlashcardApp.module.css'

interface Card {
  front: string
  back: string
}

type Level = 'A1' | 'A2' | 'B1' | 'B2'

const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2']

const LEVEL_FILES: Record<Level, string | null> = {
  A1: null,
  A2: '/data/a2.json',
  B1: '/data/b1.json',
  B2: null,
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function storageKey(level: Level) {
  return `worter_unknown_${level}`
}

function loadUnknown(level: Level): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey(level))
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch { return new Set() }
}

function saveUnknown(level: Level, set: Set<string>) {
  localStorage.setItem(storageKey(level), JSON.stringify(Array.from(set)))
}

export default function FlashcardApp() {
  const [level, setLevel] = useState<Level>('B1')
  const [cards, setCards] = useState<Card[]>([])
  const [deck, setDeck] = useState<Card[]>([])
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null)
  const [visible, setVisible] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [unknownWords, setUnknownWords] = useState<Set<string>>(new Set())
  const [studyUnknown, setStudyUnknown] = useState(false)
  const [feedback, setFeedback] = useState<'known' | 'unknown' | null>(null)

  useEffect(() => {
    const file = LEVEL_FILES[level]
    setStudyUnknown(false)
    setUnknownWords(loadUnknown(level))
    if (!file) {
      setCards([])
      setDeck([])
      setIndex(0)
      setFlipped(false)
      setLoaded(true)
      return
    }
    setLoaded(false)
    fetch(file)
      .then(r => r.json())
      .then((data: Card[]) => {
        setCards(data)
        setDeck(data)
        setIndex(0)
        setFlipped(false)
        setLoaded(true)
      })
  }, [level])

  // Normal mode: sync deck with cards (on level change)
  useEffect(() => {
    if (!loaded || studyUnknown) return
    setDeck(cards)
    setIndex(0)
    setFlipped(false)
  }, [cards, loaded, studyUnknown])

  // Study mode: filter deck when unknownWords changes
  useEffect(() => {
    if (!loaded || !studyUnknown) return
    const filtered = cards.filter(c => unknownWords.has(c.front))
    setDeck(filtered.length > 0 ? filtered : [])
    setIndex(0)
    setFlipped(false)
  }, [studyUnknown, unknownWords, cards, loaded])

  const go = useCallback((dir: 'next' | 'prev') => {
    if (isAnimating) return
    setIsAnimating(true)
    setDirection(dir)
    setVisible(false)

    setTimeout(() => {
      setFlipped(false)
      setIndex(i => {
        if (dir === 'next') return (i + 1) % deck.length
        return (i - 1 + deck.length) % deck.length
      })
      setDirection(null)
      setVisible(true)
      setTimeout(() => setIsAnimating(false), 300)
    }, 250)
  }, [isAnimating, deck.length])

  const card = deck[index]

  const handleShuffle = () => {
    setDeck(d => shuffle(d))
    setIndex(0)
    setFlipped(false)
  }

  const showFeedback = (type: 'known' | 'unknown') => {
    setFeedback(type)
    setTimeout(() => setFeedback(null), 600)
  }

  const markUnknown = useCallback(() => {
    if (!card || isAnimating) return
    const next = new Set(unknownWords)
    next.add(card.front)
    setUnknownWords(next)
    saveUnknown(level, next)
    showFeedback('unknown')
    go('next')
  }, [card, isAnimating, unknownWords, level, go])

  const markKnown = useCallback(() => {
    if (!card || isAnimating) return
    const next = new Set(unknownWords)
    next.delete(card.front)
    setUnknownWords(next)
    saveUnknown(level, next)
    showFeedback('known')
    go('next')
  }, [card, isAnimating, unknownWords, level, go])

  const handleFlip = () => {
    if (isAnimating) return
    setFlipped(f => !f)
  }

  const handleLevelChange = (l: Level) => {
    if (l === level) return
    setLevel(l)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLButtonElement) return
      if (e.key === 'ArrowRight' || e.key === 'l') go('next')
      if (e.key === 'ArrowLeft' || e.key === 'h') go('prev')
      if (e.key === 's' || e.key === 'S') handleShuffle()
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); handleFlip() }
      if (e.key === 'a' || e.key === 'A') markUnknown()
      if (e.key === 'd' || e.key === 'D') markKnown()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, handleFlip, markUnknown, markKnown])

  const hasData = LEVEL_FILES[level] !== null && deck.length > 0
  const progress = deck.length > 0 ? ((index + 1) / deck.length) * 100 : 0
  const unknownCount = unknownWords.size
  const isCurrentUnknown = card ? unknownWords.has(card.front) : false

  return (
    <div className={styles.root}>
      {/* Header */}
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoW}>W</span>örter
        </div>

        {/* Level Tabs */}
        <nav className={styles.levelTabs}>
          {LEVELS.map(l => (
            <button
              key={l}
              className={`${styles.levelTab} ${l === level ? styles.levelTabActive : ''} ${LEVEL_FILES[l] === null ? styles.levelTabDisabled : ''}`}
              onClick={() => handleLevelChange(l)}
            >
              {l}
              {LEVEL_FILES[l] === null && <span className={styles.soon}> yakında</span>}
            </button>
          ))}
        </nav>

        <div className={styles.headerRight}>
          <div className={styles.count}>
            {loaded && hasData ? `${deck.length} kelime` : ''}
          </div>
          {loaded && LEVEL_FILES[level] !== null && (
            <button
              className={`${styles.unknownFilterBtn} ${studyUnknown ? styles.unknownFilterBtnActive : ''}`}
              onClick={() => setStudyUnknown(v => !v)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Bilinmeyenler
              {unknownCount > 0 && (
                <span className={styles.unknownBadge}>{unknownCount}</span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Progress bar */}
      <div className={styles.progressTrack}>
        <div className={styles.progressFill} style={{ width: `${progress}%` }} />
      </div>

      {/* Main */}
      <main className={styles.main}>
        {!loaded ? (
          <div className={styles.loading}>
            <span className={styles.loadingDot} />
            <span className={styles.loadingDot} />
            <span className={styles.loadingDot} />
          </div>
        ) : !hasData ? (
          <div className={styles.empty}>
            <div className={styles.emptyLevel}>{level}</div>
            <p className={styles.emptyText}>Bu seviye henüz hazır değil.</p>
            <p className={styles.emptySubtext}>Yakında eklenecek.</p>
          </div>
        ) : (
          <>
            <div className={styles.counter}>
              <span className={styles.counterCurrent}>{String(index + 1).padStart(2, '0')}</span>
              <span className={styles.counterSep}>/</span>
              <span className={styles.counterTotal}>{deck.length}</span>
            </div>

            {/* Card */}
            <div className={styles.cardWrapper}>
              {feedback && (
                <div className={`${styles.feedbackBadge} ${feedback === 'known' ? styles.feedbackKnown : styles.feedbackUnknown}`}>
                  {feedback === 'known' ? '✓ biliyorum' : '✗ bilmiyorum'}
                </div>
              )}
              <div
                className={`${styles.cardScene} ${visible ? styles.cardVisible : styles.cardHidden} ${direction === 'next' ? styles.slideOutLeft : direction === 'prev' ? styles.slideOutRight : ''}`}
                onClick={handleFlip}
              >
                <div className={`${styles.card} ${flipped ? styles.cardFlipped : ''}`}>
                  <div className={styles.cardFront}>
                    <div className={styles.cardLabel}>kelime</div>
                    <div className={styles.cardWord}>{card.front}</div>
                    {isCurrentUnknown && (
                      <div className={styles.unknownTag}>★ tekrar çalış</div>
                    )}
                    <div className={styles.cardHint}>
                      <span className={styles.hintIcon}>↩</span> çeviriyi görmek için tıkla
                    </div>
                  </div>
                  <div className={styles.cardBack}>
                    <div className={styles.cardLabel}>türkçe</div>
                    <div className={styles.cardTranslation}>{card.back}</div>
                  </div>
                </div>
              </div>
            </div>{/* /cardWrapper */}

            {/* Controls */}
            <div className={styles.controls}>
              <button className={styles.navBtn} onClick={() => go('prev')} aria-label="Önceki">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M12 4L6 10L12 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>önceki</span>
              </button>

              <button className={styles.shuffleBtn} onClick={handleShuffle} aria-label="Karıştır">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path d="M16 3h5v5M4 20L21 3M16 21h5v-5M4 4l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                karıştır
              </button>

              <button className={styles.navBtn} onClick={() => go('next')} aria-label="Sonraki">
                <span>sonraki</span>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M8 4L14 10L8 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            {/* Mark buttons */}
            <div className={styles.markControls}>
              <button className={styles.markUnknownBtn} onClick={markUnknown}>
                <kbd className={styles.kbdKey}>A</kbd>
                bilmiyorum
              </button>
              <button className={styles.markKnownBtn} onClick={markKnown}>
                <kbd className={styles.kbdKey}>D</kbd>
                biliyorum
              </button>
            </div>

            {/* Keyboard legend */}
            <div className={styles.keyLegend}>
              <span className={styles.keyItem}><kbd className={styles.kbd}>←</kbd><kbd className={styles.kbd}>→</kbd> gezin</span>
              <span className={styles.keyDivider}>·</span>
              <span className={styles.keyItem}><kbd className={styles.kbd}>boşluk</kbd> çevir</span>
              <span className={styles.keyDivider}>·</span>
              <span className={styles.keyItem}><kbd className={styles.kbd}>A</kbd> bilmiyorum</span>
              <span className={styles.keyDivider}>·</span>
              <span className={styles.keyItem}><kbd className={styles.kbd}>D</kbd> biliyorum</span>
            </div>
          </>
        )}
      </main>
    </div>
  )
}