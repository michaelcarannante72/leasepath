import { useCallback, useEffect, useRef, useState } from 'react'
import { tx } from '../i18nAuto.js'
import { openAccount } from '../landing.js'
import { RUBY_WELCOME, rubyFetch } from '../rubyProduct.js'
import { listingEmail, readLocalSearch, serverSearchPayload } from '../rubyIntake.js'
import {
  RUBY_SEARCH_FAILED,
  RUBY_SEARCHING_MESSAGE,
  callNotesSnapshot,
  compactVoiceSearch,
  listingsFromSearch,
  prefsFromTool,
  searchMessageFrom,
} from '../rubyLiveTools.js'
import { rubyCallHidesChrome, rubyCallUsesFullscreen } from '../rubyCallUi.js'
import { remainingMinutesLabel } from '../rubyMinutesUi.js'
import { ApproveQueue } from './ApproveQueue.jsx'
import { RubyCallNotes } from './RubyCallNotes.jsx'
import { RubyHub } from './RubyHub.jsx'
import { RubyIntake } from './RubyIntake.jsx'
import { RubyListingList } from './RubyListingList.jsx'
import { RubyTopupPacks } from './RubyTopupPacks.jsx'
import { RubyVideoCall } from './RubyVideoCall.jsx'

const TRIAL_CONSENT = 'I understand my 72-hour free trial automatically converts to $19/month unless I cancel before it ends'
const TRIAL_DISCLOSURE = 'After the 72-hour (3-day) free trial ends, you will be automatically charged $19/month unless you cancel before the trial ends. You can cancel online anytime in one click.'

export function RubyWorkspace({ hub = false }) {
  const videoRef = useRef(null)
  const audioRef = useRef(null)
  const selfViewRef = useRef(null)
  const conversationRef = useRef(null)
  const startedAt = useRef(0)
  const callSessionId = useRef('')
  const endingCall = useRef(false)
  const [status, setStatus] = useState(null)
  const [phase, setPhase] = useState('idle')
  const [transcript, setTranscript] = useState([])
  const [error, setError] = useState('')
  const [micOn, setMicOn] = useState(true)
  const [hasVideo, setHasVideo] = useState(false)
  const [dollarLimit, setDollarLimit] = useState('')
  const [bedrooms, setBedrooms] = useState('1')
  const [boroughs, setBoroughs] = useState(() => readLocalSearch().boroughs)
  const [neighborhoods, setNeighborhoods] = useState(() => readLocalSearch().neighborhoods)
  const [pastedText, setPastedText] = useState('')
  const [trialConsent, setTrialConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchMessage, setSearchMessage] = useState('')
  const [listings, setListings] = useState([])
  const [draftNotes, setDraftNotes] = useState({})
  const [mentionVoucher, setMentionVoucher] = useState(false)
  const [draftingId, setDraftingId] = useState('')
  const [callNotes, setCallNotes] = useState(null)
  const [selfViewOn, setSelfViewOn] = useState(true)
  const [desktopFullscreen, setDesktopFullscreen] = useState(false)
  const [listingsOpen, setListingsOpen] = useState(false)
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window === 'undefined' ? 390 : window.innerWidth))
  const callRef = useRef({
    dollarLimit: '',
    bedrooms: '1',
    boroughs: readLocalSearch().boroughs,
    neighborhoods: readLocalSearch().neighborhoods,
    listings: [],
    searched: false,
    message: '',
  })

  const rememberCall = useCallback((patch) => {
    callRef.current = { ...callRef.current, ...patch }
  }, [])

  const applyPrefs = (args, data = {}) => {
    const patch = prefsFromTool(args, data)
    if (patch.dollarLimit) {
      setDollarLimit(patch.dollarLimit)
      rememberCall({ dollarLimit: patch.dollarLimit })
    }
    if (patch.bedrooms) {
      setBedrooms(patch.bedrooms)
      rememberCall({ bedrooms: patch.bedrooms })
    }
    if (Array.isArray(patch.boroughs)) {
      setBoroughs(patch.boroughs)
      rememberCall({ boroughs: patch.boroughs })
    }
    if (patch.neighborhoods != null) {
      setNeighborhoods(patch.neighborhoods)
      rememberCall({ neighborhoods: patch.neighborhoods })
    }
  }

  const refresh = async () => {
    const { data } = await rubyFetch('/api/ruby/status')
    setStatus(data)
    if (data.dollarLimit) {
      setDollarLimit(data.dollarLimit)
      rememberCall({ dollarLimit: data.dollarLimit })
    }
    if (data.bedrooms) {
      setBedrooms(data.bedrooms)
      rememberCall({ bedrooms: data.bedrooms })
    }
    if (Array.isArray(data.boroughs) && data.boroughs.length) {
      setBoroughs(data.boroughs)
      rememberCall({ boroughs: data.boroughs })
    }
    if (data.neighborhoods) {
      setNeighborhoods(data.neighborhoods)
      rememberCall({ neighborhoods: data.neighborhoods })
    }
    if (Array.isArray(data.lastListings) && data.lastListings.length && !listings.length) {
      setListings(data.lastListings)
      rememberCall({ listings: data.lastListings, searched: true, message: data.memorySummary || '' })
    }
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
        if (data.dollarLimit) {
          setDollarLimit(data.dollarLimit)
          rememberCall({ dollarLimit: data.dollarLimit })
        }
        if (data.bedrooms) {
          setBedrooms(data.bedrooms)
          rememberCall({ bedrooms: data.bedrooms })
        }
        if (Array.isArray(data.boroughs) && data.boroughs.length) {
          setBoroughs(data.boroughs)
          rememberCall({ boroughs: data.boroughs })
        }
        if (data.neighborhoods) {
          setNeighborhoods(data.neighborhoods)
          rememberCall({ neighborhoods: data.neighborhoods })
        }
        if (Array.isArray(data.lastListings) && data.lastListings.length) {
          setListings((current) => (current.length ? current : data.lastListings))
          rememberCall({ listings: data.lastListings, searched: true, message: data.memorySummary || '' })
        }
      } catch {
        /* status is optional on first paint */
      }
    })()
    return () => {
      cancelled = true
      conversationRef.current?.disconnect?.()
    }
  }, [rememberCall])

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const addLine = (role, text) => {
    if (!text) return
    setTranscript((rows) => [...rows, { role, text }])
  }

  const runTool = async (name, args) => {
    if (name === 'save_search_prefs') {
      applyPrefs(args)
      const { data } = await rubyFetch('/api/ruby/prefs', { method: 'POST', body: JSON.stringify(args) })
      if (data?.ok) applyPrefs(args, data)
      return data
    }
    if (name === 'search_apartments') {
      applyPrefs(args)
      setSearching(true)
      setSearchMessage(tx(RUBY_SEARCHING_MESSAGE))
      rememberCall({ searched: true, message: tx(RUBY_SEARCHING_MESSAGE) })
      try {
        const { response, data } = await rubyFetch('/api/ruby/search', { method: 'POST', body: JSON.stringify(args) })
        const next = listingsFromSearch(data)
        const message = searchMessageFrom(data, { ok: response.ok })
        setListings(next)
        setSearchMessage(message)
        rememberCall({ listings: next, searched: true, message })
        applyPrefs(args, data)
        if (next.length) setListingsOpen(false)
        rubyFetch('/api/ruby/sessions', {
          method: 'POST',
          body: JSON.stringify({
            ...callNotesSnapshot(callRef.current),
            midCall: true,
          }),
        }).catch(() => {})
        return compactVoiceSearch({ ...data, message })
      } catch {
        const message = tx(RUBY_SEARCH_FAILED)
        setListings([])
        setSearchMessage(message)
        rememberCall({ listings: [], searched: true, message })
        return compactVoiceSearch({ ok: false, message, listings: [] })
      } finally {
        setSearching(false)
      }
    }
    if (name === 'queue_inquiry') {
      const { data } = await rubyFetch('/api/ruby/inquiries', { method: 'POST', body: JSON.stringify(args) })
      if (data?.ok || data?.inquiry) window.dispatchEvent(new Event('leasepath:inquiries'))
      return data
    }
    if (name === 'queue_landlord_call') {
      const { data } = await rubyFetch('/api/ruby/calls', { method: 'POST', body: JSON.stringify(args) })
      if (data?.ok || data?.call) window.dispatchEvent(new Event('leasepath:calls'))
      return data
    }
    return { error: { message: `Unknown tool ${name}` } }
  }

  const hangUp = async () => {
    if (endingCall.current) return
    endingCall.current = true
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
    setDesktopFullscreen(false)
    setListingsOpen(false)
    setSelfViewOn(true)
    setCallNotes(callNotesSnapshot(callRef.current))
    const notes = callNotesSnapshot(callRef.current)
    try {
      const { data } = await rubyFetch('/api/ruby/sessions', {
        method: 'POST',
        body: JSON.stringify({
          ...notes,
          sessionId: callSessionId.current,
          transcript: transcript.map((row) => ({ role: row.role, text: row.text })),
          startedAt: seconds ? new Date(Date.now() - seconds * 1000).toISOString() : new Date().toISOString(),
        }),
      })
      if (data?.session) {
        setCallNotes((current) => ({
          ...(current || notes),
          summaryEmailStatus: data.session.summaryEmailStatus || '',
          summaryEmailTo: data.session.summaryEmailTo || '',
        }))
      }
      window.dispatchEvent(new Event('leasepath:sessions'))
    } catch {
      /* notes still show locally if the save fails */
    }
    refresh().catch(() => {})
  }

  const startPreview = async () => {
    setPhase('connecting')
    setError('')
    endingCall.current = false
    callSessionId.current = ''
    const { response, data } = await rubyFetch('/api/ruby/session-token', { method: 'POST', body: '{}' })
    if (!response.ok) {
      setPhase('idle')
      setError(data.message || tx('Ruby could not start.'))
      return
    }
    if (data.callSessionId) callSessionId.current = data.callSessionId
    startedAt.current = Date.now()
    setPhase('preview')
    setTranscript([{ role: 'ruby', text: RUBY_WELCOME }])
  }

  const startLive = async () => {
    setPhase('connecting')
    setError('')
    setTranscript([])
    setHasVideo(false)
    setCallNotes(null)
    setListingsOpen(false)
    setSelfViewOn(true)
    endingCall.current = false
    callSessionId.current = ''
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
          if (data.callSessionId) callSessionId.current = data.callSessionId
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
              instructions: latest.data.openingInstructions || `Open with this welcome, word for word, then wait for the renter:\n\n${RUBY_WELCOME}`,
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
    setSearchMessage(tx(RUBY_SEARCHING_MESSAGE))
    rememberCall({ searched: true, message: tx(RUBY_SEARCHING_MESSAGE) })
    setError('')
    try {
      const local = { ...readLocalSearch(), boroughs, neighborhoods }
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
        rememberCall({ listings: [], searched: true, message })
        return message
      }
      const next = listingsFromSearch(data)
      const message = data.message || (response.ok ? tx('Search finished.') : tx(RUBY_SEARCH_FAILED))
      setListings(next)
      setSearchMessage(message)
      rememberCall({ listings: next, searched: true, message })
      if (callNotes) setCallNotes((current) => current ? { ...current, listings: next, searched: true, message } : current)
      return message
    } catch {
      const message = tx(RUBY_SEARCH_FAILED)
      setListings([])
      setSearchMessage(message)
      rememberCall({ listings: [], searched: true, message })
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
  const fullscreenCall = rubyCallUsesFullscreen({ phase, viewportWidth, desktopFullscreen })
  const hideChrome = rubyCallHidesChrome({ phase, viewportWidth, desktopFullscreen })
  const canTalk = Boolean(status?.subscribed || status?.preview)
  const desktopCanExpand = viewportWidth > 1023

  useEffect(() => {
    attachTracks(conversationRef.current)
  }, [fullscreenCall, phase, selfViewOn])

  useEffect(() => {
    const app = document.querySelector('.app')
    app?.classList.toggle('is-ruby-call-fullscreen', hideChrome)
    document.body.classList.toggle('is-ruby-call-fullscreen', hideChrome)
    return () => {
      app?.classList.remove('is-ruby-call-fullscreen')
      document.body.classList.remove('is-ruby-call-fullscreen')
    }
  }, [hideChrome])

  const toggleMic = () => {
    const conversation = conversationRef.current
    if (!conversation?.user) return
    if (micOn) conversation.user.muteAudio?.()
    else conversation.user.unmuteAudio?.()
    setMicOn(!micOn)
  }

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

  const afterCall = phase === 'ended' && callNotes
  const showHub = hub && !live && !fullscreenCall

  return (
    <article className={`lp-ruby lp-ruby-calm${fullscreenCall ? ' is-call-fullscreen' : ''}${afterCall ? ' is-after-call' : ''}`}>
      {fullscreenCall || live ? null : (
        <nav className="lp-ruby-tabs" aria-label={tx('Ruby workspace')}>
          <a className={`lp-ruby-tab${hub ? '' : ' is-current'}`} href="#/ruby">{tx('Live video')}</a>
          <a className={`lp-ruby-tab${hub ? ' is-current' : ''}`} href="#/ruby-hub">{tx('Ruby Hub')}</a>
        </nav>
      )}
      {showHub ? (
        <RubyHub
          canTalk={canTalk}
          draftingId={draftingId}
          onDraft={draftListing}
          onCallRuby={start}
          status={status}
        />
      ) : null}
      {showHub ? null : afterCall ? (
        <RubyCallNotes
          notes={callNotes}
          searching={searching}
          draftingId={draftingId}
          onFind={() => findApartments()}
          onDraft={draftListing}
        />
      ) : null}
      {fullscreenCall || afterCall || showHub ? null : (
        <header className="lp-ruby-head">
          <div>
            <h1>{tx('Meet Ruby, your AI apartment hunter')}</h1>
            <p className="lp-lede">{tx('Tell Ruby your rent budget and neighborhoods on a live video call. She searches NYC apartments and drafts landlord messages for you to approve before anything sends.')}</p>
          </div>
        </header>
      )}

      {showHub ? null : (
      <div className="lp-ruby-meet">
        <section className="lp-call" aria-labelledby="ruby-call-title">
          <h2 id="ruby-call-title" className="lp-visually-hidden">{tx('Live video with Ruby')}</h2>
          {afterCall ? null : (
            <div className="lp-ruby-stage">
              <RubyVideoCall
                videoRef={videoRef}
                selfViewRef={selfViewRef}
                audioRef={audioRef}
                phase={phase}
                hasVideo={hasVideo}
                fullscreen={fullscreenCall}
                spacious={desktopCanExpand}
                micOn={micOn}
                selfViewOn={selfViewOn}
                listings={listings}
                searching={searching}
                searchMessage={searchMessage}
                listingsOpen={listingsOpen}
                draftingId={draftingId}
                desktopCanExpand={desktopCanExpand}
                onToggleMic={toggleMic}
                onToggleSelfView={() => setSelfViewOn((on) => !on)}
                onToggleFullscreen={() => setDesktopFullscreen((on) => !on)}
                onOpenListings={() => setListingsOpen(true)}
                onCloseListings={() => setListingsOpen(false)}
                onDraft={draftListing}
                onHangUp={hangUp}
              />
              <div className="lp-ruby-controls">
                {phase === 'preview' ? (
                  <button type="button" className="lp-btn lp-btn-ruby" onClick={hangUp}>{tx('End Call')}</button>
                ) : live ? null : canTalk ? (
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
          )}
          {afterCall && canTalk ? (
            <div className="lp-hero-actions">
              <button type="button" className="lp-btn lp-btn-ruby" onClick={start}>{tx('Call Ruby Back')}</button>
              <a className="lp-btn" href="#/ruby-hub">{tx('Open Ruby Hub')}</a>
            </div>
          ) : null}
          {fullscreenCall ? null : <p className="lp-fine">{tx('Ruby is an AI video agent, not a human broker.')}</p>}
          {status?.subscribed && !fullscreenCall ? (
            <p className="lp-ruby-cancel">
              <span className="lp-fine">{remainingMinutesLabel(status)}</span>
              {' '}
              <button type="button" className="lp-text-btn" onClick={openPortal}>{tx('Cancel anytime')}</button>
            </p>
          ) : null}
          {status?.subscribed && !fullscreenCall && (Number(status.remainingSeconds) || 0) <= 300 ? (
            <RubyTopupPacks status={status} compact />
          ) : null}
        </section>

        {fullscreenCall || live || afterCall ? null : (
        <RubyIntake
          dollarLimit={dollarLimit}
          bedrooms={bedrooms}
          boroughs={boroughs}
          neighborhoods={neighborhoods}
          onBudget={(value) => {
            setDollarLimit(value)
            rememberCall({ dollarLimit: value })
          }}
          onBedrooms={(value) => {
            setBedrooms(value)
            rememberCall({ bedrooms: value })
          }}
          onSaveServer={savePrefs}
          onPlaces={async (places) => {
            if (places?.boroughs) {
              setBoroughs(places.boroughs)
              rememberCall({ boroughs: places.boroughs })
            }
            if (places?.neighborhoods != null) {
              setNeighborhoods(places.neighborhoods)
              rememberCall({ neighborhoods: places.neighborhoods })
            }
            return savePrefs(places)
          }}
        />
        )}
      </div>
      )}

      {fullscreenCall || live || afterCall || showHub ? null : (
      <section className="lp-ruby-results" aria-labelledby="ruby-results-title">
        <h2 id="ruby-results-title">{tx('NYC apartments')}</h2>
        <p className="lp-fine">{tx('Ruby is an AI apartment hunter. She looks up current public listings that fit your budget, bedrooms, and neighborhoods.')}</p>
        <div className="lp-hero-actions">
          <button type="button" className="lp-btn lp-btn-ruby" onClick={() => findApartments()} disabled={searching}>
            {searching ? tx('Ruby is looking up NYC apartments…') : tx('Find NYC apartments now')}
          </button>
        </div>
        {searchMessage ? <p className="lp-ruby-search-status" role="status">{searchMessage}</p> : null}
        {listings.length ? (
          <RubyListingList
            listings={listings}
            draftingId={draftingId}
            onDraft={draftListing}
            mentionVoucher={mentionVoucher}
            showDraftNote
            draftNotes={draftNotes}
            onDraftNote={(key, value) => setDraftNotes((rows) => ({ ...rows, [key]: value }))}
          />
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
      )}

      {phase === 'preview' && !showHub ? (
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
      {error && /minutes are used up/i.test(error) ? <RubyTopupPacks status={status} /> : null}

      {transcript.length && !fullscreenCall && !afterCall && !showHub ? (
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

      {showHub || (phase === 'ended' && callNotes) ? null : (
        <ApproveQueue compact hideWhenEmpty heading={tx('Messages waiting for your OK — nothing sends until you tap Approve')} />
      )}
    </article>
  )
}
