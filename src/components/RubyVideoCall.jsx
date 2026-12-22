import { useState } from 'react'
import { createPortal } from 'react-dom'
import { tx } from '../i18nAuto.js'
import {
  nextRubySheetSnap,
  rubyCallStatusLabel,
  rubyListingsPillLabel,
  rubySheetCollapsesVideo,
} from '../rubyCallUi.js'
import { Icon } from './Icon.jsx'
import { RubyListingList } from './RubyListingList.jsx'

export function RubyVideoCall({
  videoRef,
  selfViewRef,
  audioRef,
  phase,
  hasVideo,
  fullscreen,
  spacious = false,
  micOn,
  selfViewOn,
  listings = [],
  searching = false,
  searchMessage = '',
  listingsOpen = false,
  draftingId = '',
  desktopCanExpand = false,
  onToggleMic,
  onToggleSelfView,
  onToggleFullscreen,
  onOpenListings,
  onCloseListings,
  onDraft,
  onHangUp,
}) {
  const live = phase === 'live' || phase === 'connecting'
  const status = rubyCallStatusLabel(phase)
  const hasListingsPill = Boolean(rubyListingsPillLabel(listings.length))
  const [sheetSnap, setSheetSnap] = useState('half')
  const collapseVideo = listingsOpen && rubySheetCollapsesVideo(sheetSnap)

  const openListings = () => {
    setSheetSnap('half')
    onOpenListings?.()
  }

  const stage = (
    <div
      className={[
        'lp-ruby-call-shell',
        fullscreen ? 'lp-ruby-call-overlay fixed inset-0 z-50 h-[100dvh] w-screen bg-[#0B0D12] overflow-hidden' : '',
        spacious && !fullscreen ? 'is-spacious' : '',
        live ? 'is-live' : '',
        listingsOpen ? 'is-listings-open' : '',
        collapseVideo ? 'is-video-pip' : '',
      ].filter(Boolean).join(' ')}
      role={fullscreen ? 'dialog' : undefined}
      aria-modal={fullscreen ? 'true' : undefined}
      aria-label={fullscreen ? tx('Live video with Ruby') : undefined}
    >
      <div className="lp-ruby-video lp-ruby-call-video">
        <video ref={videoRef} className="lp-ruby-remote" autoPlay playsInline muted />
        <div className="lp-ruby-scrim lp-ruby-scrim-top" aria-hidden="true" />
        <div className="lp-ruby-scrim lp-ruby-scrim-bottom" aria-hidden="true" />
        <video
          ref={selfViewRef}
          className={`lp-ruby-self${live && selfViewOn ? '' : ' is-hidden'}`}
          autoPlay
          playsInline
          muted
        />
        {live && !selfViewOn ? (
          <button type="button" className="lp-ruby-self-pill" onClick={onToggleSelfView}>
            {tx('Show self-view')}
          </button>
        ) : null}
        {live && selfViewOn ? (
          <button
            type="button"
            className="lp-ruby-self-hide"
            onClick={onToggleSelfView}
            aria-label={tx('Hide self-view')}
          >
            {tx('Hide')}
          </button>
        ) : null}
        <audio ref={audioRef} autoPlay />
        {!hasVideo && phase !== 'connecting' ? (
          <p className="lp-ruby-video-idle">{tx('Ruby will appear here on the live video call.')}</p>
        ) : null}
        {phase === 'connecting' ? <p className="lp-connecting">{tx('Connecting… Ruby can take up to about 30 seconds to appear.')}</p> : null}

        {live ? (
          <div className="lp-ruby-call-badge">
            <span className={`lp-live-dot${phase === 'live' ? '' : ' is-waiting'}`} />
            <span>{tx('Ruby · AI Apartment Hunter')}</span>
            <span className="lp-ruby-call-badge-status">{tx(status)}</span>
          </div>
        ) : null}

        {live && desktopCanExpand && !fullscreen ? (
          <button type="button" className="lp-ruby-expand" onClick={onToggleFullscreen}>
            {tx('Full screen')}
          </button>
        ) : null}
        {live && fullscreen && desktopCanExpand ? (
          <button type="button" className="lp-ruby-expand" onClick={onToggleFullscreen}>
            {tx('Exit full screen')}
          </button>
        ) : null}

        {live && (hasListingsPill || searching) ? (
          <button type="button" className="lp-ruby-listings-pill" onClick={openListings}>
            {searching
              ? tx('Ruby is looking up NYC apartments…')
              : tx(listings.length === 1 ? '1 apartment found · View' : '{count} apartments found · View', { count: listings.length })}
          </button>
        ) : null}

        {live ? (
          <div className="lp-ruby-call-bar">
            <button
              type="button"
              className={`lp-ruby-call-btn${micOn ? '' : ' is-off'}`}
              onClick={onToggleMic}
              aria-pressed={!micOn}
              aria-label={micOn ? tx('Mute') : tx('Unmute mic')}
            >
              <Icon name="mic" size={22} />
              <span>{micOn ? tx('Mute') : tx('Unmute mic')}</span>
            </button>
            <button
              type="button"
              className={`lp-ruby-call-btn${selfViewOn ? '' : ' is-off'}`}
              onClick={onToggleSelfView}
              aria-pressed={!selfViewOn}
              aria-label={selfViewOn ? tx('Hide self-view') : tx('Show self-view')}
            >
              <span className="lp-ruby-call-self-icon" aria-hidden="true" />
              <span>{selfViewOn ? tx('Hide self-view') : tx('Show self-view')}</span>
            </button>
            <button
              type="button"
              className="lp-ruby-call-btn lp-ruby-call-end"
              onClick={onHangUp}
              aria-label={tx('End Call')}
            >
              <Icon name="phone" size={22} />
              <span>{tx('End Call')}</span>
            </button>
          </div>
        ) : null}
      </div>

      {live && listingsOpen ? (
        <div className={`lp-ruby-sheet-layer is-${sheetSnap}`}>
          <button type="button" className="lp-ruby-sheet-backdrop" aria-label={tx('Close listings')} onClick={onCloseListings} />
          <section
            className={`lp-ruby-sheet is-${sheetSnap}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ruby-call-listings-title"
          >
            <button
              type="button"
              className="lp-ruby-sheet-handle"
              aria-label={tx('Resize listings')}
              onClick={() => setSheetSnap((current) => nextRubySheetSnap(current, current === 'expanded' ? -1 : 1))}
            />
            <div className="lp-ruby-sheet-head">
              <h2 id="ruby-call-listings-title">{tx('Apartments Ruby found')}</h2>
              <div className="lp-ruby-sheet-snaps">
                <button type="button" className="lp-text-btn" onClick={() => setSheetSnap('peek')}>{tx('Peek')}</button>
                <button type="button" className="lp-text-btn" onClick={() => setSheetSnap('half')}>{tx('Half')}</button>
                <button type="button" className="lp-text-btn" onClick={() => setSheetSnap('expanded')}>{tx('Expand')}</button>
                <button type="button" className="lp-text-btn" onClick={onCloseListings}>{tx('Close')}</button>
              </div>
            </div>
            <p className="lp-fine">{tx('Ruby is an AI apartment hunter. Nothing is sent until you tap Approve.')}</p>
            {searchMessage ? <p className="lp-ruby-search-status" role="status">{searchMessage}</p> : null}
            {listings.length ? (
              <RubyListingList listings={listings} draftingId={draftingId} onDraft={onDraft} />
            ) : (
              <p className="lp-fine">{searching ? tx('Ruby is looking up NYC apartments…') : tx('Ruby did not return apartments on this call. You can search again from the listings below.')}</p>
            )}
          </section>
        </div>
      ) : null}
    </div>
  )

  if (fullscreen && typeof document !== 'undefined') {
    return createPortal(stage, document.body)
  }
  return stage
}
