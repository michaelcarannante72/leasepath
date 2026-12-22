import { tx } from '../i18nAuto.js'
import { bedroomLabel } from '../rubyIntake.js'
import { searchPlacesLabel } from '../rubyLiveTools.js'
import { ApproveQueue } from './ApproveQueue.jsx'
import { RubyListingList } from './RubyListingList.jsx'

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
      <p className="lp-fine">{tx('Ruby is an AI apartment hunter. Nothing is sent until you tap Approve.')}</p>
      {notes.summaryEmailStatus === 'sent' && notes.summaryEmailTo ? (
        <p className="lp-fine" role="status">{tx('Summary emailed to {email}', { email: notes.summaryEmailTo })}</p>
      ) : null}
      {notes.summary ? <p>{notes.summary}</p> : null}

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('What Ruby searched')}</h3>
        <ul className="lp-intake-summary">
          <li><strong>{tx('Monthly rent budget')}</strong> {notes.dollarLimit ? `$${Number(notes.dollarLimit).toLocaleString('en-US')}/mo` : tx('Not set')}</li>
          <li><strong>{tx('Bedrooms needed')}</strong> {notes.bedrooms ? bedroomLabel(notes.bedrooms) : tx('Not set')}</li>
          <li><strong>{tx('Neighborhoods or boroughs')}</strong> {searchPlacesLabel(notes)}</li>
        </ul>
      </div>

      <div className="lp-ruby-call-notes-block">
        <h3>{tx('Apartments Ruby found')}</h3>
        {notes.message && notes.searched ? <p className="lp-ruby-search-status" role="status">{notes.message}</p> : null}
        {listings.length ? (
          <RubyListingList listings={listings} draftingId={draftingId} onDraft={onDraft} />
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
