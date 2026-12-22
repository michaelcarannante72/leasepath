import { tx } from '../i18nAuto.js'
import { LISTING_DISCLAIMER } from '../listingCard.js'
import { RubyListingCard } from './RubyListingCard.jsx'

export function RubyListingList({
  listings = [],
  draftingId = '',
  onDraft,
  mentionVoucher = false,
  draftNotes = {},
  onDraftNote,
  showDraftNote = false,
}) {
  if (!listings.length) return null
  return (
    <div className="lp-ruby-listing-stack">
      <p className="lp-fine lp-ruby-listing-disclaimer">{tx(LISTING_DISCLAIMER)}</p>
      <ul className="lp-ruby-listing-list">
        {listings.map((listing) => {
          const key = listing.id || listing.url || listing.title
          return (
            <RubyListingCard
              key={key}
              listing={listing}
              drafting={draftingId === key}
              onDraft={onDraft}
              mentionVoucher={mentionVoucher}
              showDraftNote={showDraftNote}
              draftNote={draftNotes[key] || ''}
              onDraftNote={onDraftNote}
            />
          )
        })}
      </ul>
    </div>
  )
}
