import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import CeremonialWindowDecorations from '../../components/CeremonialWindowDecorations'
import { RoomPhase, type RoomStateResponse } from '../../models/roomState'
import { TvVotingCardContent, TvVotingGrid } from './TvVotingScreen'
import './TvCardRevealScreen.css'

interface TvCardRevealScreenProps {
  room: RoomStateResponse
  animateLive: boolean
}

function TvCardRevealScreen({ room, animateLive }: TvCardRevealScreenProps) {
  const name = room.currentStoryteller?.name ?? 'el narrador'

  return (
    <section className="tv-card-reveal" aria-label="Revelación de la carta">
      <header className="tv-card-reveal__clue tv-lobby-panel">
        <CeremonialWindowDecorations />
        <div className="tv-card-reveal__clue-content">
          <h2>LA PISTA</h2>
          <div className="tv-voting__clue" role="region" tabIndex={0} aria-label="Pista pública">
            {room.clue || 'Pista no disponible'}
          </div>
        </div>
      </header>
      {room.phase === RoomPhase.VoteReveal && room.revealAtUtc ? (
        <Countdown name={name} deadline={room.revealAtUtc} />
      ) : room.phase === RoomPhase.Reveal ? (
        <RevealPresentation
          key={animateLive ? 'live' : 'recovered'}
          room={room}
          name={name}
          animateLive={animateLive}
        />
      ) : null}
    </section>
  )
}

function Countdown({ name, deadline }: { name: string; deadline: string }) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 100)
    return () => window.clearInterval(interval)
  }, [deadline])

  const seconds = Math.ceil((Date.parse(deadline) - now) / 1000)
  const number = seconds >= 1 && seconds <= 3 ? seconds : null

  return (
    <div className="tv-card-reveal__countdown" role="status" aria-live="polite">
      <div className="tv-card-reveal__announcement tv-lobby-panel">
        <CeremonialWindowDecorations />
        <p>La carta de {name} es…</p>
      </div>
      {number !== null && <p className="tv-card-reveal__count">{number}</p>}
    </div>
  )
}

function RevealPresentation({
  room,
  name,
  animateLive,
}: TvCardRevealScreenProps & { name: string }) {
  const reducedMotion = useReducedMotion() === true
  const [stage, setStage] = useState<'featured' | 'travel' | 'grid'>(() =>
    animateLive && !reducedMotion ? 'featured' : 'grid',
  )
  const correct = room.votingCards.find(
    (card) => card.votingCardId === room.storytellerVotingCardId,
  )
  const visibleStage = reducedMotion ? 'grid' : stage

  useEffect(() => {
    if (!animateLive || reducedMotion) return

    const travel = window.setTimeout(() => setStage('travel'), 2000)
    const finish = window.setTimeout(() => setStage('grid'), 2600)
    return () => {
      window.clearTimeout(travel)
      window.clearTimeout(finish)
    }
  }, [animateLive, reducedMotion])

  if (!correct) {
    return <p className="tv-card-reveal__unavailable" role="status">La carta revelada no está disponible.</p>
  }

  return (
    <>
      <p className="tv-card-reveal__result tv-lobby-panel">
        La carta de {name} es la {correct.displayNumber}
      </p>
      <div className="tv-card-reveal__stage">
        <div className={visibleStage === 'featured' ? 'tv-card-reveal__grid-placeholder' : ''}>
          <TvVotingGrid
            cards={room.votingCards}
            correctId={correct.votingCardId}
            showCorrect={visibleStage !== 'featured'}
            showOthers={visibleStage === 'grid'}
            sharedLayout={animateLive && !reducedMotion}
          />
        </div>
        {visibleStage === 'featured' && (
          <motion.div
            className="tv-card-reveal__featured tv-voting__card tv-voting__card--correct"
            layoutId="storyteller-card"
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            <TvVotingCardContent card={correct} />
          </motion.div>
        )}
      </div>
    </>
  )
}

export default TvCardRevealScreen
