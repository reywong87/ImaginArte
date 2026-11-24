import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import CeremonialWindowDecorations from '../../components/CeremonialWindowDecorations'
import { getPlayerAvatar } from '../../models/playerAvatars'
import { RoomPhase, type PlayerStateResponse, type RevealCardStateResponse, type RoomStateResponse } from '../../models/roomState'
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
  const [visibleLabels, setVisibleLabels] = useState(1)
  const orderedCards = [...room.votingCards].sort((a, b) => a.displayNumber - b.displayNumber)
  const correct = room.votingCards.find(
    (card) => card.votingCardId === room.storytellerVotingCardId,
  )
  const visibleStage = reducedMotion ? 'grid' : stage

  useEffect(() => {
    if (!animateLive || reducedMotion) return

    const travel = window.setTimeout(() => setStage('travel'), 3300)
    const finish = window.setTimeout(() => setStage('grid'), 3900)
    return () => {
      window.clearTimeout(travel)
      window.clearTimeout(finish)
    }
  }, [animateLive, reducedMotion])

  useEffect(() => {
    if (!animateLive || visibleStage !== 'grid' || visibleLabels >= room.votingCards.length) return

    const timer = window.setTimeout(() => setVisibleLabels((count) => count + 1), 2000)
    return () => window.clearTimeout(timer)
  }, [animateLive, visibleStage, visibleLabels, room.votingCards.length])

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
            renderResult={visibleStage === 'grid' ? (card) => {
              const index = orderedCards.findIndex((item) => item.votingCardId === card.votingCardId)
              if (animateLive && index >= visibleLabels) return null
              const result = room.revealedCards.find((item) => item.votingCardId === card.votingCardId)
              return result ? <CardResult result={result} players={room.players} /> : null
            } : undefined}
          />
        </div>
        {visibleStage === 'featured' && (
          <motion.div
            className="tv-card-reveal__featured tv-voting__card tv-voting__card--correct"
            layoutId="storyteller-card"
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            <motion.div
              className="tv-card-reveal__flip-scene"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
            >
              <motion.div
                className="tv-card-reveal__flip"
                initial={{ rotateY: 0 }}
                animate={{ rotateY: 180 }}
                transition={{ delay: 0.5, duration: 0.8, ease: 'easeInOut' }}
              >
                <div className="tv-card-reveal__back" aria-hidden="true">
                  <CeremonialWindowDecorations />
                </div>
                <div className="tv-card-reveal__front">
                  <TvVotingCardContent card={correct} />
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </div>
    </>
  )
}

function CardResult({ result, players }: {
  result: RevealCardStateResponse
  players: PlayerStateResponse[]
}) {
  const owner = players.find((player) => player.playerId === result.ownerPlayerId)
  return (
    <div className="tv-card-reveal__card-result">
      {owner && <div className="tv-card-reveal__owner-avatar"><PlayerAvatar player={owner} /></div>}
      <span className={`tv-card-reveal__owner${result.isStorytellerCard ? ' tv-card-reveal__owner--storyteller' : ''}`}>{result.ownerName}</span>
      {result.votes.length === 0 ? (
        <span className="tv-card-reveal__no-votes">Sin votos</span>
      ) : (
        <div className="tv-card-reveal__voters" aria-label="Votantes">
          {result.votes.map((vote) => {
            const voter = players.find((player) => player.playerId === vote.voterPlayerId)
            return voter ? (
              <PlayerAvatar key={vote.voterPlayerId} player={voter} label={`Voto de ${vote.voterName}`} />
            ) : (
              <span key={vote.voterPlayerId} className="tv-card-reveal__voter-fallback" role="img" aria-label={`Voto de ${vote.voterName}`}>?</span>
            )
          })}
        </div>
      )}
    </div>
  )
}

function PlayerAvatar({ player, label }: { player: PlayerStateResponse; label?: string }) {
  const { atlasCrop } = getPlayerAvatar(player.avatarId)
  return (
    <span
      className="tv-card-reveal__avatar"
      style={{ backgroundPosition: `${atlasCrop.column * 100 / 3 - 1.3}% ${atlasCrop.row * 100 / 3 + 2}%` }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  )
}

export default TvCardRevealScreen
