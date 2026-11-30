import CeremonialWindowDecorations from '../../components/CeremonialWindowDecorations'
import { getPlayerAvatar } from '../../models/playerAvatars'
import type { RoomStateResponse } from '../../models/roomState'
import './TvRoundScoreboard.css'

interface TvRoundScoreboardProps {
  room: RoomStateResponse
}

function TvRoundScoreboard({ room }: TvRoundScoreboardProps) {
  const rows = room.scoreboard.map((score, index) => ({
    score,
    player: room.players.find((player) => player.playerId === score.playerId),
    points: room.roundScores.find((round) => round.playerId === score.playerId)?.pointsAwarded,
    joinOrder: score.joinOrder ?? index,
  })).sort((a, b) => b.score.totalPoints - a.score.totalPoints || a.joinOrder - b.joinOrder)

  return (
    <section className="tv-round-scoreboard tv-lobby-panel" aria-labelledby="tv-round-scoreboard-title">
      <CeremonialWindowDecorations />
      <div className="tv-round-scoreboard__content">
        <h2 id="tv-round-scoreboard-title">Marcador</h2>
        <table>
          <thead><tr><th scope="col">Jugador</th><th scope="col">Ronda</th><th scope="col">Total</th></tr></thead>
          <tbody>
            {rows.map(({ score, player, points }) => {
              const avatar = player ? getPlayerAvatar(player.avatarId) : null
              return (
                <tr key={score.playerId}>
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
                  <td className="tv-round-scoreboard__points">{points === undefined ? '—' : `+${points}`}</td>
                  <td>{score.totalPoints}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default TvRoundScoreboard
