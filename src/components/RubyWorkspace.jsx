import { useEffect, useRef, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { openAccount } from '../landing.js'
import { RUBY_WELCOME, rubyFetch } from '../rubyProduct.js'
import { listingEmail, readLocalSearch, serverSearchPayload } from '../rubyIntake.js'
import { ApproveQueue } from './ApproveQueue.jsx'
import { RubyIntake } from './RubyIntake.jsx'

const TRIAL_CONSENT = 'I understand my 72-hour free trial automatically converts to $19/month unless I cancel before it ends'
const TRIAL_DISCLOSURE = 'After the 72-hour (3-day) free trial ends, you will be automatically charged $19/month unless you cancel before the trial ends. You can cancel online anytime in one click.'

export function RubyWorkspace() {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const selfViewRef = useRef(null)
  const conversationRef = useRef(null)
  const startedAt = useRef(0)
  const [status, setStatus] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [transcript, setTranscript] = useState([])
  const [error, setError] = useState('')
  const [micOn, setMicOn] = useState(true)
  const [hasVideo, setHasVideo] = useState(false)
  const [dollarLimit, setDollarLimit] = useState('')
  const [bedrooms, setBedrooms] = useState('1')
  const [pastedText, setPastedText] = useState('')
  const [trialConsent, setTrialConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchMessage, setSearchMessage] = useState('')
  const [listings, setListings] = useState([])
  const [draftNotes, setDraftNotes] = useState({})
  const [mentionVoucher, setMentionVoucher] = useState(false)
  const [draftingId, setDraftingId] = useState('')

  const refresh = async () => {
    const { data } = await rubyFetch('/api/ruby/status')
    setStatus(data)
    if (data.dollarLimit) setDollarLimit(data.dollarLimit)
    if (data.bedrooms) setBedrooms(data.bedrooms)
  }

  const attachTracks = (conversation) => {
    if (!conversation) return
    try {
      conversation.avatar?.videoTrack?.attach(videoRef.current)
      conversation.avatar?.audioTrack?.attach(audioRef.current)
      conversation.user?.videoTrack?.attach(selfViewRef.current)
      if (conversation.avatar?.videoTrack) setHasVideo(true)
    } catch {
      /* tracks attach once the conversation is connected */
    }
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
    setHasVideo(false)
    setPhase('ended')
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
    setHasVideo(false)
    try {
      const latest = await rubyFetch('/api/ruby/status')
      const remaining = latest.data.remainingSeconds ?? (latest.data.minutesPerMonth || 30) * 60
      const { createNuanceConversation } = await import('@nuancelabs/js-sdk')
      const conversation = createNuanceConversation({
        token: async () => {
          const { response, data } = await rubyFetch('/api/ruby/session-token', { method: 'POST', body: '{}' })
          if (!response.ok || !data.token) {
            throw new Error(data.message || tx('Ruby could not start.'))
          }
          return data.token
        },
        maxSessionSeconds: Math.max(30, remaining || 1800),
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
        if (event.type === 'tracks-changed' || event.type === 'avatar-ready' || event.type === 'avatar-presented') {
          attachTracks(conversation)
        }
        if (event.type === 'avatar-preparing' || event.type === 'join-slow') setPhase('connecting')
        if (event.type === 'avatar-presented' || (event.type === 'state-changed' && conversation.state === 'connected')) {
          attachTracks(conversation)
          setPhase('live')
        }
        if (event.type === 'session-ended') {
          if (event.message) setError(event.message)
          hangUp()
        }
        if (event.type === 'media-failed' && event.error?.message) {
          setError(event.error.message)
        }
      })
      startedAt.current = Date.now()
      await conversation.connect()
      attachTracks(conversation)
      if (conversation.state === 'connected') setPhase('live')
    } catch (err) {
      conversationRef.current = null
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

  const savePrefs = async (places) => {
    const local = places || readLocalSearch()
    const { data } = await rubyFetch('/api/ruby/prefs', {
      method: 'POST',
      body: JSON.stringify(serverSearchPayload({ dollarLimit, bedrooms, local })),
    })
    if (data.ok) {
      refresh()
      return true
    }
    setError(data.message || tx('Could not save those two facts.'))
    return false
  }

  const findApartments = async (extra = {}) => {
    if (!String(dollarLimit || '').replace(/[^\d]/g, '') || !bedrooms) {
      const message = tx('Save a monthly rent budget and bedroom size first.')
      setSearchMessage(message)
      return message
    }
    setSearching(true)
    setSearchMessage('')
    setError('')
    try {
      const local = readLocalSearch()
      const { response, data } = await rubyFetch('/api/ruby/search', {
        method: 'POST',
        body: JSON.stringify({
          ...serverSearchPayload({ dollarLimit, bedrooms, local }),
          ...extra,
        }),
      })
      if (response.status === 401) {
        const message = data.message || tx('Sign in to search with Ruby.')
        setListings([])
        setSearchMessage(message)
        return message
      }
      const next = Array.isArray(data.results) ? data.results.filter((row) => !row.live || row.url) : []
      const message = data.message || (response.ok ? tx('Search finished.') : tx('Ruby could not finish that apartment search. Try again in a moment.'))
      setListings(next)
      setSearchMessage(message)
      return message
    } catch {
      const message = tx('Ruby could not finish that apartment search. Try again in a moment.')
      setListings([])
      setSearchMessage(message)
      return message
    } finally {
      setSearching(false)
    }
  }

  const draftListing = async (listing) => {
    if (!listing?.url) return
    setDraftingId(listing.id || listing.url)
    setError('')
    try {
      const { data } = await rubyFetch('/api/ruby/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          listingTitle: listing.title,
          listingUrl: listing.url,
          bedrooms: listing.bedrooms || bedrooms,
          askingRent: listing.rent || '',
          dollarLimit,
          landlordEmail: listingEmail(listing.contact),
          note: draftNotes[listing.id || listing.url] || '',
          mentionVoucher: mentionVoucher === true,
        }),
      })
      if (data.ok) {
        setSearchMessage(data.message || tx('Draft queued. Nothing is sent until you tap Approve.'))
        window.dispatchEvent(new Event('leasepath:inquiries'))
      } else {
        setError(data.message || tx('That draft could not be written.'))
      }
    } catch {
      setError(tx('That draft could not be written.'))
    } finally {
      setDraftingId('')
    }
  }

  const previewSearch = async () => {
    const message = await findApartments(pastedText ? { pastedText } : {})
    addLine('ruby', message || tx('Search finished.'))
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
  const canTalk = Boolean(status?.subscribed || status?.preview)

  const openPortal = async () => {
    const { data } = await rubyFetch('/api/billing/portal', { method: 'POST', body: '{}' })
    if (data.url) window.location.href = data.url
    else setError(data.message || tx('The billing portal could not open.'))
  }

  const startTrial = async () => {
    if (!status?.signedIn) {
      openAccount()
      return
    }
    if (!trialConsent) {
      setError(tx('Tick the trial consent box before starting checkout.'))
      return
    }
    setBusy(true)
    setError('')
    try {
      const { response, data } = await rubyFetch('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ trialConsent: true }),
      })
      if (data.url) {
        window.location.href = data.url
        return
      }
      setError(data.message || (response.status === 503 ? tx('Ruby checkout is not open on this server yet.') : tx('Checkout could not start.')))
    } catch {
      setError(tx('Checkout could not start.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="lp-ruby lp-ruby-calm">
      <header className="lp-ruby-head">
        <div>
          <h1>{tx('Meet Ruby, your AI apartment hunter')}</h1>
          <p className="lp-lede">{tx('Tell Ruby your rent budget and neighborhoods on a live video call. She searches NYC apartments and drafts landlord messages for you to approve before anything sends.')}</p>
        </div>
      </header>

      <div className="lp-ruby-meet">
        <section className="lp-call" aria-labelledby="ruby-call-title">
          <h2 id="ruby-call-title" className="lp-visually-hidden">{tx('Live video with Ruby')}</h2>
          <div className="lp-ruby-stage">
            <div className="lp-ruby-video">
              <video ref={videoRef} autoPlay playsInline muted />
              <video ref={selfViewRef} className={`lp-ruby-self${phase === 'live' || phase === 'connecting' ? '' : ' is-hidden'}`} autoPlay playsInline muted />
              <audio ref={audioRef} autoPlay />
              {!hasVideo && phase !== 'connecting' ? (
                <p className="lp-ruby-video-idle">{tx('Ruby will appear here on the live video call.')}</p>
              ) : null}
              {phase === 'connecting' ? <p className="lp-connecting">{tx('Connecting… Ruby can take up to about 30 seconds to appear.')}</p> : null}
            </div>
            <div className="lp-ruby-controls">
              {live ? (
                <>
                  <button type="button" className="lp-btn" onClick={() => {
                    const conversation = conversationRef.current
                    if (!conversation?.user) return
                    if (micOn) conversation.user.muteAudio?.()
                    else conversation.user.unmuteAudio?.()
                    setMicOn(!micOn)
                  }}>{micOn ? tx('Mute') : tx('Unmute mic')}</button>
                  <button type="button" className="lp-btn lp-btn-ruby" onClick={hangUp}>{tx('End Call')}</button>
                </>
              ) : canTalk ? (
                <button type="button" className="lp-btn lp-btn-ruby" onClick={start}>{tx('Start live video with Ruby')}</button>
              ) : (
                <div className="lp-trial-box">
                  <p className="lp-trial-disclosure">{tx(TRIAL_DISCLOSURE)}</p>
                  {status?.signedIn ? (
                    <label className="lp-trial-consent">
                      <input
                        type="checkbox"
                        checked={trialConsent}
                        onChange={(event) => setTrialConsent(event.target.checked)}
                      />
                      {tx(TRIAL_CONSENT)}
                    </label>
                  ) : null}
                  <button
                    type="button"
                    className="lp-btn lp-btn-ruby"
                    onClick={startTrial}
                    disabled={busy || (status?.signedIn && !trialConsent)}
                  >
                    {tx('Start 72-hour free trial')}
                  </button>
                </div>
              )}
            </div>
          </div>
          <p className="lp-fine">{tx('Ruby is an AI video agent, not a human broker.')}</p>
          {status?.subscribed ? (
            <p className="lp-ruby-cancel">
              <button type="button" className="lp-text-btn" onClick={openPortal}>{tx('Cancel anytime')}</button>
            </p>
          ) : null}
        </section>

        <RubyIntake
          dollarLimit={dollarLimit}
          bedrooms={bedrooms}
          onBudget={setDollarLimit}
          onBedrooms={setBedrooms}
          onSaveServer={savePrefs}
          onPlaces={savePrefs}
        />
      </div>

      <section className="lp-ruby-results" aria-labelledby="ruby-results-title">
        <h2 id="ruby-results-title">{tx('NYC apartments')}</h2>
        <p className="lp-fine">{tx('Ruby is an AI apartment hunter. She looks up current public listings that fit your budget, bedrooms, and neighborhoods. Open each link and confirm the apartment yourself.')}</p>
        <div className="lp-hero-actions">
          <button type="button" className="lp-btn lp-btn-ruby" onClick={() => findApartments()} disabled={searching}>
            {searching ? tx('Searching current NYC listings…') : tx('Find NYC apartments now')}
          </button>
        </div>
        {searchMessage ? <p className="lp-ruby-search-status" role="status">{searchMessage}</p> : null}
        {listings.length ? (
          <ul className="lp-ruby-listing-list">
            {listings.map((listing) => {
              const key = listing.id || listing.url
              return (
                <li key={key} className="lp-ruby-listing-card">
                  <p className="lp-ruby-card-label">{listing.live ? tx('Live web search result') : (listing.label || tx('Listing'))}</p>
                  <strong>{listing.title}</strong>
                  <p>
                    {[listing.neighborhood, listing.borough, listing.address].filter(Boolean).join(' · ')}
                    {listing.rent ? ` · $${listing.rent}/mo` : ''}
                    {listing.bedrooms ? ` · ${listing.bedrooms === 'studio' ? tx('Studio') : `${listing.bedrooms}BR`}` : ''}
                  </p>
                  {listing.summary ? <p>{listing.summary}</p> : null}
                  {listing.source ? <p className="lp-fine">{tx('Source')}: {listing.source}</p> : null}
                  {listing.contact ? <p className="lp-fine">{tx('Public contact')}: {listing.contact}</p> : null}
                  {listing.url ? (
                    <p>
                      <a href={listing.url} target="_blank" rel="noopener noreferrer">{tx('Open listing')}</a>
                    </p>
                  ) : null}
                  <label>
                    {tx('Optional note for the landlord draft')}
                    <textarea
                      rows={2}
                      value={draftNotes[key] || ''}
                      onChange={(event) => setDraftNotes((rows) => ({ ...rows, [key]: event.target.value.slice(0, 400) }))}
                    />
                  </label>
                  <button
                    type="button"
                    className="lp-btn"
                    disabled={draftingId === key}
                    onClick={() => draftListing(listing)}
                  >
                    {tx('Draft landlord message')}
                  </button>
                </li>
              )
            })}
          </ul>
        ) : null}
        {listings.length ? (
          <label className="lp-intake-check">
            <input
              type="checkbox"
              checked={mentionVoucher}
              onChange={(event) => setMentionVoucher(event.target.checked)}
            />
            {tx('Mention in the draft that I have a housing voucher. This stays optional and is not stored as a program name.')}
          </label>
        ) : null}
      </section>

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

      {transcript.length ? (
        <section className="lp-transcript" aria-labelledby="transcript-title">
          <h2 id="transcript-title">{tx('What Ruby said')}</h2>
          <ol>
            {transcript.map((line, index) => (
              <li key={`${line.role}-${index}`} className={line.role === 'ruby' ? 'is-ruby' : 'is-you'}>
                <strong>{line.role === 'ruby' ? tx('Ruby (AI)') : tx('You')}</strong>
                <p>{line.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <ApproveQueue compact hideWhenEmpty heading={tx('Messages waiting for your OK — nothing sends until you tap Approve')} />
    </article>
  )
}
