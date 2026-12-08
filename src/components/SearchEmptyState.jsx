import { tx } from '../i18nAuto.js'
import { letterListingLinks, searchPagesForFilters } from '../data/voucherSearches.js'
import { letterAmountState, programHasNoChart } from '../data/letterSearch.js'
import { LandlordPitch } from './LandlordPitch.jsx'

function money(value) {
  return `$${Number(value).toLocaleString('en-US')}`
}

function LetterLinks({ links }) {
  return (
    <>
      <h3>{tx("Search at the amount on your letter")}</h3>
      <p>
        {tx("You typed {amount} a month. This is not a payment standard from LeasePath. Your worker decides whether a unit fits. The links open Craigslist and StreetEasy with that max rent filled in. LeasePath does not receive the amount. Confirm the rent and that the landlord takes your voucher before you pay anything.", { amount: money(links.amount) })}
      </p>
      <p className="fine">{tx("StreetEasy's price can be a net rent after free months. Read the monthly rent on the listing.")}</p>
      <div className="button-row">
        <a className="button" href={links.craigslist} target="_blank" rel="noopener noreferrer">{tx("Craigslist · {borough}", { borough: links.boroughLabel })}</a>
        <a className="button button-quiet" href={links.streeteasy} target="_blank" rel="noopener noreferrer">{tx("StreetEasy · {borough}", { borough: links.boroughLabel })}</a>
      </div>
    </>
  )
}

/** Shown in place of listing results while LeasePath has no public units of its own. */
export function SearchEmptyState({ filters, plan, checks }) {
  const noChart = programHasNoChart(filters.program)
  const { amount, invalid } = letterAmountState(plan, checks)
  const links = amount
    ? letterListingLinks({ amount, boroughName: filters.borough, beds: filters.beds })
    : null
  const pages = noChart ? [] : searchPagesForFilters(filters)
  const exact = pages.length === 1 ? pages[0] : null
  const sameAsChart = exact && links && links.amount === exact.limit

  return (
    <section id="search-results" className="search-empty panel" aria-labelledby="search-empty-heading">
      <h2 id="search-empty-heading">{tx("Looking for an apartment?")}</h2>
      {!links && !noChart && (
        <p>{tx("LeasePath is just getting started, so our own listings are still filling in. You can search Craigslist and StreetEasy already set to a voucher rent limit, or check open Housing Connect lotteries.")}</p>
      )}
      {noChart && !links && (
        <p>{tx("LeasePath does not keep a dollar chart for every voucher. Type the monthly amount from your shopping letter, and Search will open Craigslist and StreetEasy at that amount. Your worker decides.")}</p>
      )}
      {invalid && (
        <p className="form-error" role="alert">{tx("Enter the monthly amount from your letter in whole dollars, from $100 to $20,000.")}</p>
      )}
      {noChart && !links && (
        <p><a className="button" href="#/plan">{tx("Add the amount on your letter")}</a></p>
      )}

      {links && !sameAsChart && <LetterLinks links={links} />}

      {exact ? (
        <>
          <h3>{tx("Search listings at this limit")}</h3>
          <p>{tx("These links open Craigslist or StreetEasy with the max rent and bedroom size already set. Listings change. Confirm rent, utilities, and voucher acceptance yourself.")}</p>
          <p className="search-empty-limit">
            <a href={exact.path}>{exact.chipLabel}</a>
            {' · '}
            {tx("Max rent {limit} / month, utilities included.", { limit: money(exact.limit) })}
          </p>
          <div className="button-row">
            <a className="button" href={exact.craigslist} target="_blank" rel="noopener noreferrer">{tx("Craigslist · {borough}", { borough: exact.borough.name })}</a>
            <a className="button button-quiet" href={exact.streeteasy} target="_blank" rel="noopener noreferrer">{tx("StreetEasy · {borough}", { borough: exact.borough.name })}</a>
          </div>
        </>
      ) : null}

      {!noChart && !exact ? (
        <>
          <h3>{tx("Popular voucher searches")}</h3>
          <p>{tx("These open a LeasePath page with the rent limit and prefilled Craigslist and StreetEasy links.")}</p>
          <div className="popular-search-chips">
            {pages.map((page) => (
              <a key={page.path} className="popular-search-chip" href={page.path}>{page.chipLabel}</a>
            ))}
          </div>
          <p className="popular-searches-more"><a href="/search">{tx("See all popular voucher searches")}</a></p>
        </>
      ) : null}

      <LandlordPitch compact headingId="search-empty-pitch-heading" />
    </section>
  )
}
