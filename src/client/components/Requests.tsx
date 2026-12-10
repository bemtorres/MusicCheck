import type { LanRequest } from '../types'

interface RequestsProps {
  requests: LanRequest[]
  currentUser: string
  onVote: (requestId: string) => void
}

export function Requests({ requests, currentUser, onVote }: RequestsProps) {
  const sorted = [...requests].sort(
    (a, b) => b.voters.length - a.voters.length || a.createdAt - b.createdAt,
  )

  return (
    <section className="lan-requests" aria-label="Pedidos de la sala">
      <div className="lan-requests-header">
        <span className="lan-requests-title">Pedidos de la sala</span>
        <span className="lan-requests-count">{requests.length}</span>
      </div>

      {sorted.length === 0 ? (
        <p className="lan-requests-empty">
          Todavía no hay pedidos. Tocá un tema de la lista para pedirlo.
        </p>
      ) : (
        <ul className="lan-requests-list">
          {sorted.map((request, index) => {
            const voted = request.voters.includes(currentUser)
            return (
              <li key={request.id} className="lan-request-item">
                <span className="lan-request-position">{index + 1}</span>
                <div className="lan-request-info">
                  <span className="lan-request-song">{request.title}</span>
                  <span className="lan-request-meta">
                    {request.artist} · pedido por {request.requestedBy}
                  </span>
                </div>
                <button
                  type="button"
                  className={`lan-vote-btn ${voted ? 'voted' : ''}`}
                  onClick={() => onVote(request.id)}
                  disabled={voted}
                  aria-label={`Votar ${request.title}`}
                  title={voted ? 'Ya votaste este pedido' : 'Votar este pedido'}
                >
                  ▲ {request.voters.length}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
