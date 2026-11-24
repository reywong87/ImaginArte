import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import CeremonialWindowDecorations from '../../components/CeremonialWindowDecorations'
import type { RoomStateResponse, VotingCardStateResponse } from '../../models/roomState'
import { resolveCardAsset, type CardAssetResolution } from '../../services/cardAssets'
import './TvVotingScreen.css'

interface TvVotingScreenProps {
  room: Pick<RoomStateResponse, 'clue' | 'voteCount' | 'expectedVoteCount' | 'votingCards'>
}

function TvVotingScreen({ room }: TvVotingScreenProps) {
  const { clue, voteCount, expectedVoteCount, votingCards } = room
  const orderedCards = [...votingCards].sort(
    (first, second) => first.displayNumber - second.displayNumber,
  )

  return (
    <section className="tv-voting" aria-labelledby="tv-voting-title">
      <header className="tv-voting__header tv-lobby-panel">
        <CeremonialWindowDecorations />
        <div className="tv-voting__header-content">
          <h2 className="tv-voting__heading" id="tv-voting-title">VOTACIÓN · LA PISTA</h2>
          <div className="tv-voting__clue" role="region" tabIndex={0} aria-label="Pista pública">
            {clue || 'Pista no disponible'}
          </div>
        </div>
      </header>

      <p className="tv-voting__instruction tv-lobby-panel">
        Elige en tu teléfono la carta del narrador
      </p>

      <TvVotingGrid cards={orderedCards} />

      <div className="tv-voting__progress tv-lobby-panel" role="status" aria-live="polite">
        <CeremonialWindowDecorations />
        <div className="tv-voting__progress-content">
          <p className="tv-voting__count">{voteCount}/{expectedVoteCount} votos recibidos</p>
          <div className="tv-voting__circles" aria-hidden="true">
            {Array.from({ length: expectedVoteCount }, (_, index) => (
              <span
                className={`tv-voting__circle${index < voteCount ? ' tv-voting__circle--received' : ''}`}
                key={index}
              >
                {index < voteCount ? '✓' : null}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

export function TvVotingGrid({
  cards,
  correctId,
  showOthers = true,
  showCorrect = true,
  sharedLayout = false,
  renderResult,
}: {
  cards: VotingCardStateResponse[]
  correctId?: string
  showOthers?: boolean
  showCorrect?: boolean
  sharedLayout?: boolean
  renderResult?: (card: VotingCardStateResponse) => ReactNode
}) {
  const orderedCards = [...cards].sort((a, b) => a.displayNumber - b.displayNumber)
  return (
    <ol className={`tv-voting__cards${orderedCards.length <= 4 ? ' tv-voting__cards--single-row' : ''}`} aria-label="Cartas de votación">
      {orderedCards.map((card) => {
        const correct = card.votingCardId === correctId
        const visible = correct ? showCorrect : showOthers
        return (
          <motion.li
            className={`tv-voting__card${correct ? ' tv-voting__card--correct' : ''}`}
            key={card.votingCardId}
            layoutId={correct && visible && sharedLayout ? 'storyteller-card' : undefined}
            transition={{ duration: correct && sharedLayout ? 0.6 : 0.2, ease: 'easeInOut' }}
            style={{ visibility: visible ? 'visible' : 'hidden' }}
            initial={false}
            animate={{ opacity: visible ? 1 : 0 }}
          >
            <TvVotingCardContent card={card} result={renderResult?.(card)} />
          </motion.li>
        )
      })}
    </ol>
  )
}

export function TvVotingCardContent({ card, result }: {
  card: Pick<VotingCardStateResponse, 'cardId' | 'displayNumber'>
  result?: ReactNode
}) {
  const [asset, setAsset] = useState<CardAssetResolution | null>(null)

  useEffect(() => {
    let active = true

    void resolveCardAsset(card.cardId).then((resolvedAsset) => {
      if (active) {
        setAsset(resolvedAsset)
      }
    })

    return () => {
      active = false
    }
  }, [card.cardId])

  const currentAsset = asset?.cardId === card.cardId ? asset : null

  return (
    <>
      <div className="tv-voting__art">
        {currentAsset?.isAvailable && currentAsset.imageUrl ? (
          <img
            className="tv-voting__image"
            src={currentAsset.imageUrl}
            alt={currentAsset.alt}
            onError={() => setAsset({ ...currentAsset, isAvailable: false, imageUrl: null })}
          />
        ) : currentAsset ? 'Imagen no disponible' : 'Cargando imagen…'}
      </div>
      {result ? (
        <>
          <span className="tv-card-reveal__sr-only">Carta {card.displayNumber}</span>
          {result}
        </>
      ) : <span className="tv-voting__number">{card.displayNumber}</span>}
    </>
  )
}

export default TvVotingScreen
