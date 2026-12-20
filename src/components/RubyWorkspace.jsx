import { useEffect, useRef, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { RUBY_WELCOME, rubyFetch } from '../rubyProduct.js'
import { ApproveQueue } from './ApproveQueue.jsx'

function formatMinutes(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export function RubyWorkspace() {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const conversationRef = useRef(null)
  const startedAt = useRef(0)
  const [status, setStatus] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [transcript, setTranscript] = useState([])
  const [error, setError] = useState('')
  const [micOn, setMicOn] = useState(true)
  const [camOn, setCamOn] = useState(true)
  const [dollarLimit, setDollarLimit] = useState('')
  const [bedrooms, setBedrooms] = useState('1')
  const [pastedText, setPastedText] = useState('')

  const refresh = async () => {
    const { data } = await rubyFetch('/api/ruby/status')
    setStatus(data)
    if (data.dollarLimit) setDollarLimit(data.dollarLimit)
    if (data.bedrooms) setBedrooms(data.bedrooms)
  }

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const { data } = await rubyFetch('/api/ruby/status')
        if (cancelled) return
        setStatus(data)
        if (data.dollarLimit) setDollarLimit(data.dollarLimit)
        if (data.bedrooms) setBedrooms(data.bedrooms)
      } catch {
        /* status is optional on first paint */
      }
    })()
    return () => {
      cancelled = true
      conversationRef.current?.disconnect?.()
    }
  }, [])

  const addLine = (role, text) => {
    if (!text) return
    setTranscript((rows) => [...rows, { role, text }])
  }

  const runTool = async (name, args) => {
    if (name === 'save_search_prefs') {
      const { data } = await rubyFetch('/api/ruby/prefs', { method: 'POST', body: JSON.stringify(args) })
      return data
    }
    if (name === 'search_apartments') {
      const { data } = await rubyFetch('/api/ruby/search', { method: 'POST', body: JSON.stringify(args) })
      return data
    }
    if (name === 'queue_inquiry') {
      const { data } = await rubyFetch('/api/ruby/inquiries', { method: 'POST', body: JSON.stringify(args) })
      return data
    }
    return { error: { message: `Unknown tool ${name}` } }
  }

  const hangUp = async () => {
    const conversation = conversationRef.current
    conversationRef.current = null
    try {
      await conversation?.disconnect?.()
    } catch {
      /* already closed */
    }
    const seconds = startedAt.current ? Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)) : 0
    if (seconds) {
      await rubyFetch('/api/ruby/usage', { method: 'POST', body: JSON.stringify({ seconds }) }).catch(() => {})
    }
    startedAt.current = 0
    setPhase('idle')
    refresh().catch(() => {})
  }

  const startPreview = async () => {
    setPhase('connecting')
    setError('')
    const { response, data } = await rubyFetch('/api/ruby/session-token', { method: 'POST', body: '{}' })
    if (!response.ok) {
      setPhase('idle')
      setError(data.message || tx('Ruby could not start.'))
      return
    }
    startedAt.current = Date.now()
    setPhase('preview')
    setTranscript([{ role: 'ruby', text: RUBY_WELCOME }])
  }

  const startLive = async () => {
    setPhase('connecting')
    setError('')
    setTranscript([])
    try {
      const { createNuanceConversation } = await import('@nuancelabs/js-sdk')
      const conversation = createNuanceConversation({
        token: async () => {
          const { response, data } = await rubyFetch('/api/ruby/session-token', { method: 'POST', body: '{}' })
          if (!response.ok || !data.token) throw new Error(data.message || tx('Ruby could not start.'))
          return data.token
        },
        mediaDevices: { cameraEnabled: true },
      })
      conversationRef.current = conversation
      conversation.onInterfaceEvent((event) => {
        if (event.type === 'session.started') {
          void conversation.sendInterfaceEvent({
            type: 'response.create',
            response: {
              instructions: `Open with this welcome, word for word, then wait for the renter:\n\n${RUBY_WELCOME}`,
            },
          })
        }
        if (event.type === 'session.output_transcript.delta' && event.delta) {
          setTranscript((rows) => {
            const next = [...rows]
            const last = next[next.length - 1]
            if (last?.role === 'ruby' && last.open) last.text += event.delta
            else next.push({ role: 'ruby', text: String(event.delta), open: true })
            return next
          })
        }
        if (event.type === 'session.input_transcript.delta' && event.delta) {
          setTranscript((rows) => {
            const next = [...rows]
            const last = next[next.length - 1]
            if (last?.role === 'you' && last.open) last.text += event.delta
            else next.push({ role: 'you', text: String(event.delta), open: true })
            return next
          })
        }
      })
      conversation.onToolCall(async (call) => {
        const result = await runTool(call.name, call.arguments || {})
        await conversation.sendToolResult(call.callId, result)
      })
      conversation.onChange((event) => {
        if (event.type === 'tracks-changed') {
          conversation.avatar?.videoTrack?.attach(videoRef.current)
          conversation.avatar?.audioTrack?.attach(audioRef.current)
        }
        if (event.type === 'avatar-preparing' || event.type === 'join-slow') setPhase('connecting')
        if (event.type === 'avatar-presented' || (event.type === 'state-changed' && conversation.state === 'connected')) setPhase('live')
        if (event.type === 'session-ended') hangUp()
      })
      startedAt.current = Date.now()
      await conversation.connect()
    } catch (err) {
      setPhase('idle')
      setError(err?.message || tx('Ruby could not connect.'))
    }
  }

  const start = async () => {
    await refresh()
    const latest = await rubyFetch('/api/ruby/status')
    if (latest.data.preview) startPreview()
    else startLive()
  }

  const savePrefs = async (event) => {
    event.preventDefault()
    const { data } = await rubyFetch('/api/ruby/prefs', {
      method: 'POST',
      body: JSON.stringify({ dollarLimit, bedrooms }),
    })
    if (data.ok) refresh()
    else setError(data.message || tx('Could not save those two facts.'))
  }

  const previewSearch = async () => {
    const result = await runTool('search_apartments', { dollarLimit, bedrooms, pastedText })
    addLine('ruby', result.message || tx('Search finished.'))
  }

  const previewQueue = async () => {
    const result = await runTool('queue_inquiry', {
      listingTitle: 'Preview apartment',
      bedrooms,
      dollarLimit,
      askingRent: dollarLimit,
    })
    addLine('ruby', result.message || tx('Draft queued.'))
    window.dispatchEvent(new Event('leasepath:inquiries'))
  }

  const live = phase === 'live' || phase === 'connecting' || phase === 'preview'
  const remaining = status?.remainingSeconds ?? (status?.minutesPerMonth || 30) * 60

  return (
    <article className="lp-ruby">
      <header className="lp-ruby-head">
        <div>
          <p className="lp-kicker">{tx('Paid · Ruby')}</p>
          <h1>{tx('Talk to Ruby')}</h1>
          <p className="lp-lede">{tx('Ruby is an AI apartment hunter, not a person. She searches by dollar limit and bedroom size, then waits for your Approve tap.')}</p>
        </div>
        <p className="lp-minutes" aria-live="polite">{formatMinutes(remaining)} {tx('left this month')}</p>
      </header>

      {status?.preview ? (
        <p className="lp-preview-banner" role="status">{tx('Preview / demo mode. Nuance Labs is not configured, so this session uses a labeled stand-in. Tools and the Approve queue still run.')}</p>
      ) : null}

      <form className="lp-prefs" onSubmit={savePrefs}>
        <label>{tx('Dollar limit')}
          <input inputMode="numeric" value={dollarLimit} onChange={(event) => setDollarLimit(event.target.value.replace(/[^\d]/g, '').slice(0, 6))} />
        </label>
        <label>{tx('Bedrooms')}
          <select value={bedrooms} onChange={(event) => setBedrooms(event.target.value)}>
            <option value="studio">{tx('Studio')}</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4">4</option>
          </select>
        </label>
        <button type="submit" className="lp-btn">{tx('Save search facts')}</button>
      </form>

      <div className="lp-ruby-stage">
        <div className="lp-ruby-video">
          {phase === 'preview' ? (
            <div className="lp-ruby-preview-face" aria-hidden="true">{tx('Ruby · AI preview')}</div>
          ) : (
            <video ref={videoRef} autoPlay playsInline muted={false} />
          )}
          <audio ref={audioRef} autoPlay />
          {phase === 'connecting' ? <p className="lp-connecting">{tx('Connecting… Ruby can take up to about 30 seconds to appear.')}</p> : null}
        </div>
        <div className="lp-ruby-controls">
          {!live ? (
            <button type="button" className="lp-btn lp-btn-ruby" onClick={start}>{tx('Talk to Ruby')}</button>
          ) : (
            <>
              <button type="button" className="lp-btn" onClick={() => {
                const conversation = conversationRef.current
                if (!conversation?.user) return
                if (micOn) conversation.user.muteAudio?.()
                else conversation.user.unmuteAudio?.()
                setMicOn(!micOn)
              }}>{micOn ? tx('Mute mic') : tx('Unmute mic')}</button>
              <button type="button" className="lp-btn" onClick={() => {
                const conversation = conversationRef.current
                if (!conversation?.user) return
                if (camOn) conversation.user.disableVideo?.()
                else conversation.user.enableVideo?.()
                setCamOn(!camOn)
              }}>{camOn ? tx('Camera off') : tx('Camera on')}</button>
              <button type="button" className="lp-btn lp-btn-ruby" onClick={hangUp}>{tx('Hang up')}</button>
            </>
          )}
        </div>
      </div>

      {phase === 'preview' ? (
        <div className="lp-preview-tools">
          <label>{tx('Paste a listing')}
            <textarea value={pastedText} onChange={(event) => setPastedText(event.target.value)} rows={3} />
          </label>
          <div className="lp-hero-actions">
            <button type="button" className="lp-btn" onClick={previewSearch}>{tx('Run apartment search')}</button>
            <button type="button" className="lp-btn" onClick={previewQueue}>{tx('Queue a draft inquiry')}</button>
          </div>
        </div>
      ) : null}

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <section className="lp-transcript" aria-labelledby="transcript-title">
        <h2 id="transcript-title">{tx('Live transcript')}</h2>
        <ol>
          {transcript.map((line, index) => (
            <li key={`${line.role}-${index}`} className={line.role === 'ruby' ? 'is-ruby' : 'is-you'}>
              <strong>{line.role === 'ruby' ? tx('Ruby (AI)') : tx('You')}</strong>
              <p>{line.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <ApproveQueue compact />
    </article>
  )
}
