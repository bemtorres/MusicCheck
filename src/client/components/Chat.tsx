import { useState, useRef, useEffect } from 'react'
import { Send, MessageSquare, X } from 'lucide-react'
import type { ChatMessage } from '../types'

interface ChatProps {
  messages: ChatMessage[]
  currentSongId: number
  onSend: (text: string) => void
}

export function Chat({ messages, currentSongId, onSend }: ChatProps) {
  const [input, setInput] = useState('')
  const [show, setShow] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (input.trim()) {
      onSend(input.trim())
      setInput('')
    }
  }

  if (!show) {
    return (
      <button className="lan-chat-toggle" onClick={() => setShow(true)} aria-label="Open chat">
        <MessageSquare size={24} />
        <span className="lan-badge">{messages.filter((m) => m.songId === currentSongId).length}</span>
      </button>
    )
  }

  const songMessages = messages.filter((m) => m.songId === currentSongId)

  return (
    <div className="lan-chat">
      <div className="lan-chat-header">
        <span>Chat — {songMessages.length} messages</span>
        <button className="lan-chat-close" onClick={() => setShow(false)} aria-label="Close chat">
          <X size={20} />
        </button>
      </div>

      <div className="lan-chat-messages" role="log" aria-live="polite">
        <div ref={messagesEndRef} />
        {songMessages.length === 0 ? (
          <p className="lan-chat-empty">No messages yet. Start the conversation!</p>
        ) : (
          songMessages.map((msg) => (
            <div key={msg.id} className={`lan-chat-message ${msg.own ? 'own' : ''}`}>
              <div className="lan-chat-bubble">
                <div className="lan-chat-header-row">
                  <span className="lan-chat-user">{msg.user}</span>
                  <span className="lan-chat-time">
                    {new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="lan-chat-text">{msg.text}</div>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="lan-chat-input">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          maxLength={500}
          autoFocus
        />
        <button type="submit" disabled={!input.trim()} aria-label="Send">
          <Send size={20} />
        </button>
      </form>
    </div>
  )
}