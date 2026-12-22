import { tx } from '../i18nAuto.js'
import { bedroomLabel } from '../rubyIntake.js'
import { searchPlacesLabel } from '../rubyLiveTools.js'
import { ApproveQueue } from './ApproveQueue.jsx'
import { AskRubyCall } from './AskRubyCall.jsx'

export function RubyCallNotes({
  notes,
  searching = false,
  draftingId = '',
  onFind,
  onDraft,
}) {
  if (!notes) return null
  const listings = Array.isArray(notes.listings) ? notes.listings : []
  const showFind = !notes.searched && listings.length === 0

  return (
    <section className="lp-ruby-call-notes" aria-labelledby="ruby-call-notes-title">
      <p className="lp-ruby-card-label">{tx('After the call')}</p>
      <h2 id="ruby-call-notes-title">{tx("Ruby's Call Notes")}</h2>
      <p className="lp-fine">{tx('Ruby is an AI apartment hunter. Open each listing and confirm it yourself. Nothing is sent until you tap Approve.')}</p>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('What Ruby searched')}</h3>
        <ul className="lp-intake-summary">
          <li><strong>{tx('Monthly rent budget')}</strong> {notes.dollarLimit ? `$${notes.dollarLimit}/mo` : tx('Not set')}</li>
          <li><strong>{tx('Bedrooms needed')}</strong> {notes.bedrooms ? bedroomLabel(notes.bedrooms) : tx('Not set')}</li>
          <li><strong>{tx('Neighborhoods or boroughs')}</strong> {searchPlacesLabel(notes)}</li>
        </ul>
      </div>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Apartments Ruby found')}</h3>
        {notes.message && notes.searched ? <p className="lp-ruby-search-status" role="status">{notes.message}</p> : null}
        {listings.length ? (
          <ul className="lp-ruby-listing-list">
            {listings.map((listing) => {
              const key = listing.id || listing.url || listing.title
              return (
                <li key={key} className="lp-ruby-listing-card">
                  <p className="lp-ruby-card-label">{listing.live ? tx('Live web search result') : (listing.label || tx('Listing'))}</p>
                  <strong>{listing.title}</strong>
                  <p>
                    {[listing.neighborhood, listing.borough].filter(Boolean).join(' · ')}
                    {listing.rent ? ` · $${listing.rent}/mo` : ''}
                    {listing.bedrooms ? ` · ${listing.bedrooms === 'studio' ? tx('Studio') : `${listing.bedrooms}BR`}` : ''}
                  </p>
                  {listing.source ? <p className="lp-fine">{tx('Source')}: {listing.source}</p> : null}
                  {listing.url ? (
                    <p>
                      <a href={listing.url} target="_blank" rel="noopener noreferrer">{tx('Open listing / Apply')}</a>
                    </p>
                  ) : null}
                  <button
                    type="button"
                    className="lp-btn lp-btn-ruby"
                    disabled={draftingId === key || !listing.url}
                    onClick={() => onDraft?.(listing)}
                  >
                    {tx('Have Ruby draft inquiry')}
                  </button>
                  <AskRubyCall listing={listing} />
                </li>
              )
            })}
          </ul>
        ) : showFind ? (
          <div className="lp-hero-actions">
            <button type="button" className="lp-btn lp-btn-ruby" onClick={onFind} disabled={searching}>
              {searching ? tx('Ruby is looking up NYC apartments…') : tx('Find NYC apartments now')}
            </button>
          </div>
        ) : (
          <p className="lp-fine">{tx('Ruby did not return apartments on this call. You can search again from the listings below.')}</p>
        )}
      </div>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Drafts waiting in Approve')}</h3>
        <ApproveQueue compact heading={tx('Review each draft here. Nothing sends until you tap Approve.')} />
      </div>
    </section>
  )
}
