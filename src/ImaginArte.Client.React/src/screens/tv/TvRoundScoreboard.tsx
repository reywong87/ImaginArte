import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import CeremonialWindowDecorations from '../../components/CeremonialWindowDecorations'
import { getPlayerAvatar } from '../../models/playerAvatars'
import type { RoomStateResponse } from '../../models/roomState'
import './TvRoundScoreboard.css'

interface TvRoundScoreboardProps {
  room: RoomStateResponse
  animateLive: boolean
}

type Presentation = {
  order: string[]
  turns: string[]
  index: number
  stage: 'points' | 'total' | 'reorder' | 'done'
  pointsVisible: string[]
  totalsUpdated: string[]
}

function TvRoundScoreboard({ room, animateLive }: TvRoundScoreboardProps) {
  const reducedMotion = useReducedMotion() === true
  const rows = room.scoreboard.map((score, index) => ({
    score,
    player: room.players.find((player) => player.playerId === score.playerId),
    points: room.roundScores.find((round) => round.playerId === score.playerId)?.pointsAwarded,
    joinOrder: score.joinOrder ?? index,
  }))
  const rowsRef = useRef(rows)
  useEffect(() => {
    rowsRef.current = rows
  })
  const [presentation, setPresentation] = useState<Presentation>(() => {
    const initial = [...rows].sort((a, b) =>
      (b.score.previousTotalPoints ?? b.score.totalPoints) - (a.score.previousTotalPoints ?? a.score.totalPoints)
      || a.joinOrder - b.joinOrder).map((row) => row.score.playerId)
    return {
      order: initial,
      turns: initial,
      index: 0,
      stage: animateLive && initial.length > 0 ? 'points' : 'done',
      pointsVisible: animateLive ? initial.slice(0, 1) : initial,
      totalsUpdated: animateLive ? [] : initial,
    }
  })

  useEffect(() => {
    if (presentation.stage === 'done') return
    const delay = presentation.stage === 'points' ? 1000 : presentation.stage === 'total' ? 500 : 400
    const timer = window.setTimeout(() => {
      setPresentation((current) => {
        const playerId = current.turns[current.index]
        if (!playerId) return { ...current, stage: 'done' }
        if (current.stage === 'points') {
          return { ...current, totalsUpdated: [...current.totalsUpdated, playerId], stage: 'total' }
        }
        if (current.stage === 'total') {
          const sorted = [...rowsRef.current].sort((a, b) => {
            const totalA = current.totalsUpdated.includes(a.score.playerId)
              ? a.score.totalPoints : a.score.previousTotalPoints ?? a.score.totalPoints
            const totalB = current.totalsUpdated.includes(b.score.playerId)
              ? b.score.totalPoints : b.score.previousTotalPoints ?? b.score.totalPoints
            return totalB - totalA || a.joinOrder - b.joinOrder
          }).map((row) => row.score.playerId)
          if (sorted.some((id, index) => id !== current.order[index])) {
            return { ...current, order: sorted, stage: 'reorder' }
          }
        }
        const index = current.index + 1
        const next = current.turns[index]
        return next
          ? { ...current, index, stage: 'points', pointsVisible: [...current.pointsVisible, next] }
          : { ...current, stage: 'done' }
      })
    }, delay)
    return () => window.clearTimeout(timer)
  }, [presentation])

  const orderedRows = presentation.stage === 'done' && !animateLive
    ? [...rows].sort((a, b) => b.score.totalPoints - a.score.totalPoints || a.joinOrder - b.joinOrder)
    : presentation.order.flatMap((id) => rows.filter((row) => row.score.playerId === id))

  return (
    <section className="tv-round-scoreboard tv-lobby-panel" aria-labelledby="tv-round-scoreboard-title">
      <CeremonialWindowDecorations />
      <div className="tv-round-scoreboard__content">
        <h2 id="tv-round-scoreboard-title">Marcador</h2>
        <table>
          <thead><tr><th scope="col">Jugador</th><th scope="col">Ronda</th><th scope="col">Total</th></tr></thead>
          <tbody>
            {orderedRows.map(({ score, player, points }) => {
              const avatar = player ? getPlayerAvatar(player.avatarId) : null
              const pointsVisible = presentation.pointsVisible.includes(score.playerId)
              const total = presentation.totalsUpdated.includes(score.playerId)
                ? score.totalPoints : score.previousTotalPoints ?? score.totalPoints
              return (
                <motion.tr
                  key={score.playerId}
                  layout={animateLive && !reducedMotion ? 'position' : false}
                  transition={{ duration: 0.4 }}
                >
                  <th scope="row">
                    {avatar && (
                      <span
                        className="tv-round-scoreboard__avatar"
                        style={{ backgroundPosition: `${avatar.atlasCrop.column * 100 / 3 - 1.3}% ${avatar.atlasCrop.row * 100 / 3 + 2}%` }}
                        aria-hidden="true"
                      />
                    )}
                    <span>{score.playerName}</span>
                  </th>
                  <td className="tv-round-scoreboard__points">{pointsVisible && points !== undefined ? `+${points}` : ''}</td>
                  <td>{total}</td>
                </motion.tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default TvRoundScoreboard
