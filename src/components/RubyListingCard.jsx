import { useState } from 'react'
import { tx } from '../i18nAuto.js'
import { listingHeadline, listingMeta } from '../listingCard.js'
import { AskRubyCall } from './AskRubyCall.jsx'

export function RubyListingCard({
  listing,
  drafting = false,
  onDraft,
  mentionVoucher = false,
  draftNote,
  onDraftNote,
  showDraftNote = false,
}) {
  const key = listing.id || listing.url || listing.title
  const headline = listingHeadline(listing) || listing.title || tx('Apartment')
  const meta = listingMeta(listing)
  const [noteOpen, setNoteOpen] = useState(Boolean(draftNote))

  return (
    <li className="lp-ruby-listing-card">
      <strong className="lp-ruby-listing-title">{headline}</strong>
      {meta ? <p className="lp-ruby-listing-meta">{meta}</p> : null}
      {listing.summary ? <p className="lp-ruby-listing-summary">{listing.summary}</p> : null}
      {listing.source ? <p className="lp-fine">{tx('Source')}: {listing.source}</p> : null}
      {listing.contact ? <p className="lp-fine">{tx('Public contact')}: {listing.contact}</p> : null}
      {showDraftNote ? (
        noteOpen ? (
          <label>
            {tx('Optional note for the landlord draft')}
            <textarea
              rows={2}
              value={draftNote || ''}
              onChange={(event) => onDraftNote?.(key, event.target.value.slice(0, 400))}
            />
          </label>
        ) : (
          <button type="button" className="lp-text-btn" onClick={() => setNoteOpen(true)}>{tx('Add a note')}</button>
        )
      ) : null}
      <div className="lp-ruby-listing-actions">
        {listing.url ? (
          <a className="lp-btn" href={listing.url} target="_blank" rel="noopener noreferrer">{tx('View listing')}</a>
        ) : (
          <button type="button" className="lp-btn" disabled>{tx('View listing')}</button>
        )}
        <button
          type="button"
          className="lp-btn lp-btn-ruby"
          disabled={drafting || !listing.url}
          onClick={() => onDraft?.(listing)}
        >
          {tx('Draft inquiry')}
        </button>
        <AskRubyCall listing={listing} mentionVoucher={mentionVoucher} compact />
      </div>
    </li>
  )
}
