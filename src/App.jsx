import { tx } from './i18nAuto.js'
import { CHAT_ACTION, getTurnstileToken } from './turnstile.js'
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './index.css'
import { AssistantSheet } from './components/AssistantSheet.jsx'
import { Dock } from './components/Dock.jsx'
import { useLanguage } from './components/languageContext.js'
import { looksLikeSpanish, readLang, t as i18nT } from './i18n.js'
import { Footer, InfoPage } from './components/Footer.jsx'
import { Header } from './components/Header.jsx'
import { OfflineBanner } from './components/OfflineBanner.jsx'
import { ConsentBar } from './components/ConsentBar.jsx'
import { consentSettled } from './consent.js'
import { readConsent, trackView } from './analytics.js'
import { Onboarding } from './components/Onboarding.jsx'
import { Paywall } from './components/Paywall.jsx'
import { MatchAlertBanner } from './components/MatchAlertsCard.jsx'
import { loadMatchPrefs, runMatchCheck } from './matchAlerts.js'
import { DeleteAccountDialog } from './components/DeleteAccountDialog.jsx'
import { clearDeviceData } from './deviceData.js'
import { RubyIntro } from './components/RubyIntro.jsx'
import { SearchPage } from './components/SearchPage.jsx'
import { VoucherReadyUnits } from './components/VoucherReadyUnits.jsx'
import { FREE_COACH_QUESTIONS } from './coachLimit.js'
import { POSTS } from './blog.js'
import { LISTINGS } from './data.js'
import { SITE_PAGES } from './sitePages.js'
import { PROGRAMS, VOUCHER_PROGRAMS, assessListing, filterListings } from './fit.js'
import { onInstallAvailable, promptInstall } from './install.js'
import { readAgeConfirmed } from './ageGate.js'
import { readItem, readJson, writeItem } from './storage.js'
import { dayNumber } from './dates.js'
import { SECTION8_AGENCIES } from './data/section8.js'
import { cityfhepsAllowance, normalizeHousehold } from './rentCheck.js'
import { incomePeriod, storedIncome } from './incomePrescreen.js'
import { LEASEBOT_ONLY } from './features.js'

// Route pages load on demand (code-split). The service worker caches each chunk the first time it is fetched
// and precaches them all after install, so these routes still open offline.
function lazyNamed(loader, name) {
  return lazy(() => loader().then((module) => ({ default: module[name] })))
}
const DetailPage = lazyNamed(() => import('./components/DetailPage.jsx'), 'DetailPage')
const BlogList = lazyNamed(() => import('./components/BlogPage.jsx'), 'BlogList')
const BlogPost = lazyNamed(() => import('./components/BlogPage.jsx'), 'BlogPost')
const IncomeCheckPage = lazyNamed(() => import('./components/PlanToolPages.jsx'), 'IncomeCheckPage')
const MatchAlertsPage = lazyNamed(() => import('./components/PlanToolPages.jsx'), 'MatchAlertsPage')
const PlanPage = lazyNamed(() => import('./components/PlanPage.jsx'), 'PlanPage')
const ResourcesPage = lazyNamed(() => import('./components/ResourcesPage.jsx'), 'ResourcesPage')
const LeasebotPage = lazyNamed(() => import('./components/LeasebotPage.jsx'), 'LeasebotPage')
const SponsorPage = lazyNamed(() => import('./components/SponsorPage.jsx'), 'SponsorPage')
const ListingCheckerPage = lazyNamed(() => import('./components/ListingCheckerPage.jsx'), 'ListingCheckerPage')
const BoroughGuidesIndex = lazyNamed(() => import('./components/BoroughGuidesPage.jsx'), 'BoroughGuidesIndex')
const BoroughGuidePage = lazyNamed(() => import('./components/BoroughGuidesPage.jsx'), 'BoroughGuidePage')
const PartnerDirectoryPage = lazyNamed(() => import('./components/PartnerDirectoryPage.jsx'), 'PartnerDirectoryPage')
const RentCalculatorPage = lazyNamed(() => import('./components/RentCalculatorPage.jsx'), 'RentCalculatorPage')
const ShelterRoadmapPage = lazyNamed(() => import('./components/ShelterRoadmapPage.jsx'), 'ShelterRoadmapPage')
const TenantRightsAfterMoveinPage = lazyNamed(() => import('./components/TenantRightsAfterMoveinPage.jsx'), 'TenantRightsAfterMoveinPage')
const UtilityHelpPage = lazyNamed(() => import('./components/UtilityHelpPage.jsx'), 'UtilityHelpPage')
const ViewingChecklistPage = lazyNamed(() => import('./components/ViewingChecklistPage.jsx'), 'ViewingChecklistPage')
const WaitlistTrackerPage = lazyNamed(() => import('./components/WaitlistTrackerPage.jsx'), 'WaitlistTrackerPage')
const YouthLgbtqResourcesPage = lazyNamed(() => import('./components/YouthLgbtqResourcesPage.jsx'), 'YouthLgbtqResourcesPage')
const InstallAndSharePage = lazyNamed(() => import('./components/InstallAndSharePage.jsx'), 'InstallAndSharePage')
const ListUnitPage = lazyNamed(() => import('./components/ListUnitPage.jsx'), 'ListUnitPage')
const ListingsAdminPage = lazyNamed(() => import('./components/ListingsAdminPage.jsx'), 'ListingsAdminPage')
const EditListingPage = lazyNamed(() => import('./components/EditListingPage.jsx'), 'EditListingPage')
const AfterYouFindPage = lazyNamed(() => import('./components/AfterYouFindPage.jsx'), 'AfterYouFindPage')
const CaseworkerPackPage = lazyNamed(() => import('./components/CaseworkerPackPage.jsx'), 'CaseworkerPackPage')
const InspectionPrepPage = lazyNamed(() => import('./components/InspectionPrepPage.jsx'), 'InspectionPrepPage')
const ScamAlertsPage = lazyNamed(() => import('./components/ScamAlertsPage.jsx'), 'ScamAlertsPage')
const MovingHelpPage = lazyNamed(() => import('./components/MovingHelpPage.jsx'), 'MovingHelpPage')
const KnowYourRightsPage = lazyNamed(() => import('./components/KnowYourRightsPage.jsx'), 'KnowYourRightsPage')
const LandlordWelcomePage = lazyNamed(() => import('./components/LandlordWelcomePage.jsx'), 'LandlordWelcomePage')
const StepsPage = lazyNamed(() => import('./components/StepsPage.jsx'), 'StepsPage')
const DocsDeadlinePage = lazyNamed(() => import('./components/DocsDeadlinePage.jsx'), 'DocsDeadlinePage')
const HomePage = lazyNamed(() => import('./components/HomePage.jsx'), 'HomePage')
const GuidesHubPage = lazyNamed(() => import('./components/GuidesHubPage.jsx'), 'GuidesHubPage')
const ToolsHubPage = lazyNamed(() => import('./components/ToolsHubPage.jsx'), 'ToolsHubPage')
const PricingPage = lazyNamed(() => import('./components/PricingPage.jsx'), 'PricingPage')
const RubyWorkspace = lazyNamed(() => import('./components/RubyWorkspace.jsx'), 'RubyWorkspace')
const ApproveQueue = lazyNamed(() => import('./components/ApproveQueue.jsx'), 'ApproveQueue')

const PLAN_KEY = 'leasepath.plan'
const SAVED_KEY = 'leasepath.saved'
const STEPS_KEY = 'leasepath.steps'
const ONBOARD_KEY = 'leasepath.onboarded'
const INTENT_KEY = 'leasepath.intent'
const NEIGHBORHOOD_KEY = 'leasepath.neighborhood'
// Device-only answers for the rent checks and the income pre-screen (letter issue date, voucher agency and size,
// utility amounts, household income).
// Never sent to /api/account or /api/guide.
const CHECKS_KEY = 'leasepath.checks'
const SHARE_KEY = 'leasepath.shareWithRuby'
const RUBY_INTRO_KEY = 'leasepath.rubyIntroSeen'

function welcomeMessage(lang = 'en') {
  return {
    role: 'assistant',
    local: true,
    content: i18nT(lang, 'ruby.welcome'),
  }
}

function loadJson(key, fallback) {
  return readJson(key, fallback)
}

function emptyPlan() {
  return { program: '', household: '', letterRent: '', utilities: '', situation: '', receiving: '' }
}

function loadPlan() {
  const stored = loadJson(PLAN_KEY, {})
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return emptyPlan()
  const receiving = ['has', 'none', 'unsure'].includes(stored.receiving) ? stored.receiving : ''
  return {
    program: VOUCHER_PROGRAMS.includes(stored.program) ? stored.program : '',
    household: normalizeHousehold(stored.household),
    letterRent: stored.letterRent ? String(stored.letterRent).replace(/[^\d]/g, '') : '',
    utilities: typeof stored.utilities === 'string' ? stored.utilities : '',
    situation: typeof stored.situation === 'string' ? stored.situation : '',
    receiving,
  }
}

function emptyChecks() {
  return { letterDate: '', section8Agency: '', voucherBedrooms: '', hasaDeduction: '', rentLimit: '', cityfhepsAllowance: '', incomeAmount: '', incomePeriod: 'month' }
}

function loadChecks() {
  const stored = loadJson(CHECKS_KEY, {})
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return emptyChecks()
  const empty = emptyChecks()
  return {
    letterDate: typeof stored.letterDate === 'string' && dayNumber(stored.letterDate) !== null ? stored.letterDate : empty.letterDate,
    section8Agency: SECTION8_AGENCIES.includes(stored.section8Agency) ? stored.section8Agency : empty.section8Agency,
    voucherBedrooms: ['0', '1', '2', '3', '4', '5', '6', '7', '8'].includes(String(stored.voucherBedrooms)) ? String(stored.voucherBedrooms) : empty.voucherBedrooms,
    hasaDeduction: stored.hasaDeduction ? String(stored.hasaDeduction).replace(/[^\d]/g, '').slice(0, 5) : empty.hasaDeduction,
    rentLimit: stored.rentLimit ? String(stored.rentLimit).replace(/[^\d]/g, '').slice(0, 5) : empty.rentLimit,
    cityfhepsAllowance: typeof stored.cityfhepsAllowance === 'string' && cityfhepsAllowance(stored.cityfhepsAllowance) ? stored.cityfhepsAllowance : empty.cityfhepsAllowance,
    incomeAmount: storedIncome(stored.incomeAmount),
    incomePeriod: incomePeriod(stored.incomePeriod),
  }
}

function parseHash() {
  const hash = window.location.hash.replace(/^#/, '') || '/'
  // Taken down (the pages made promises about who gets help): old links land on the home page.
  if (hash === '/quiz' || hash === '/start' || hash === '/housing-connect') {
    window.history.replaceState(null, '', '#/')
    return { name: 'home' }
  }
  const match = hash.match(/^\/listing\/([a-z0-9-]+)$/)
  if (match) return { name: 'detail', id: match[1] }
  const post = hash.match(/^\/blog\/([a-z0-9-]+)$/)
  if (post) return { name: 'post', id: post[1] }
  const info = hash.match(/^\/info\/([a-z0-9-]+)$/)
  if (info) return { name: 'info', id: info[1] }
  if (hash === '/listing-check') return { name: 'listing-check' }
  const guide = hash.match(/^\/guides\/([a-z0-9-]+)$/)
  if (guide) return { name: 'guide', id: guide[1] }
  if (hash === '/guides') return { name: 'guides' }
  if (hash === '/after-you-find' || hash === '/after-you-find#chap') return { name: 'after' }
  if (hash === '/caseworker-pack') return { name: 'pack' }
  if (hash === '/inspection-prep') return { name: 'prep' }
  if (hash === '/scam-alerts') return { name: 'scam' }
  if (hash === '/moving-help') return { name: 'moving' }
  if (hash === '/know-your-rights') return { name: 'rights' }
  if (hash === '/landlord-welcome') return { name: 'landlord' }
  if (hash === '/leasebot') return { name: 'leasebot' }
  if (hash === '/sponsor') return { name: 'sponsor' }
  if (hash === '/docs-tracker') return { name: 'docs' }
  // Private edit link: #/edit-listing?t=<token>. The token must never leak into analytics or a referrer.
  if (hash === '/edit-listing' || hash.startsWith('/edit-listing?')) return { name: 'edit-listing' }
  if (hash === '/list-unit') return { name: 'list-unit' }
  if (hash === '/listings-admin') return { name: 'listings-admin' }
  if (hash === '/voucher-ready') return { name: 'voucher-ready' }
  if (hash === '/partners') return { name: 'partners' }
  if (hash === '/match-alerts') return { name: 'match-alerts' }
  if (hash === '/income-check' || hash === '/income-prescreen') return { name: 'income-check' }
  if (hash === '/borough-guides') return { name: 'guides' }
  if (hash === '/search') return { name: 'search' }
  if (hash === '/handbook') return { name: 'handbook' }
  if (hash === '/tools') return { name: 'tools' }
  if (hash === '/pricing') return { name: 'pricing' }
  if (hash === '/ruby') return { name: 'ruby' }
  if (hash === '/approve') return { name: 'approve' }
  if (hash === '/rent-share' || hash === '/rent-calculator') return { name: 'rent' }
  if (hash === '/roadmap' || hash === '/shelter-roadmap') return { name: 'roadmap' }
  if (hash === '/after-movein' || hash === '/tenant-rights') return { name: 'rights-movein' }
  if (hash === '/utility-help' || hash === '/heap') return { name: 'utility' }
  if (hash === '/viewing-checklist' || hash === '/viewing') return { name: 'viewing' }
  if (hash === '/waitlist' || hash === '/waitlist-tracker') return { name: 'waitlist' }
  if (hash === '/youth' || hash === '/youth-lgbtq') return { name: 'youth' }
  if (hash === '/install' || hash === '/share' || hash === '/install-and-share') return { name: 'install' }
  if (hash === '/steps' || hash === '/resources' || hash === '/plan' || hash === '/blog') {
    return { name: hash.slice(1) }
  }
  if (hash === '/') return { name: 'home' }
  return { name: 'notfound' }
}

export default function App() {
  const { lang, t } = useLanguage()
  const [route, setRoute] = useState(parseHash)
  const [plan, setPlan] = useState(loadPlan)
  const [checks, setChecks] = useState(loadChecks)
  const [saved, setSaved] = useState(() => {
    const stored = loadJson(SAVED_KEY, [])
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []
  })
  const [checked, setChecked] = useState(() => {
    const stored = loadJson(STEPS_KEY, [])
    return Array.isArray(stored) ? stored.filter((index) => Number.isInteger(index)) : []
  })
  const [filters, setFilters] = useState(() => {
    const initial = loadPlan()
    return {
      q: readItem(NEIGHBORHOOD_KEY) || '',
      program: PROGRAMS.includes(initial.program) ? initial.program : 'All',
      borough: 'All',
      beds: 'Any',
      maxRent: '',
      savedOnly: false,
      sort: 'rent-asc',
    }
  })
  const [onboardingOpen, setOnboardingOpen] = useState(false)
  const [onboardingPreset, setOnboardingPreset] = useState(null)
  const [intent, setIntent] = useState(() => {
    const stored = readItem(INTENT_KEY)
    return stored === 'letter' || stored === 'apply' ? stored : ''
  })
  const [paywall, setPaywall] = useState(null)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [rubyIntroOpen, setRubyIntroOpen] = useState(false)
  // Consent first, as one bar; Ruby's intro only after it is settled.
  const [consentDone, setConsentDone] = useState(() => consentSettled())
  const [analyticsConsent, setAnalyticsConsent] = useState(readConsent)
  const [matchPrefs, setMatchPrefs] = useState(loadMatchPrefs)
  const [matchHits, setMatchHits] = useState([])

  // Analytics: nothing loads or is pushed without consent, and HASA views and Ruby's chat send nothing.
  useEffect(() => {
    trackView(window, document, { hashPath: window.location.hash.replace(/^#/, '') || '/', assistantOpen, consent: analyticsConsent })
  }, [route, assistantOpen, analyticsConsent])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const prefs = loadMatchPrefs()
      if (!prefs.enabled) return
      const result = await runMatchCheck(prefs)
      if (cancelled) return
      setMatchPrefs(result.prefs)
      if (result.matches.length) setMatchHits(result.matches)
    })()
    return () => { cancelled = true }
  }, [])

  const [assistantListingId, setAssistantListingId] = useState(null)
  const [messages, setMessages] = useState(() => [welcomeMessage(readLang())])
  // Refresh Ruby's welcome when the language toggles and the person has not started chatting yet.
  // Adjusted during render (not in an effect) so it never paints the old language first.
  const [welcomeLang, setWelcomeLang] = useState(lang)
  if (welcomeLang !== lang) {
    setWelcomeLang(lang)
    if (messages.length === 1 && messages[0]?.local) setMessages([welcomeMessage(lang)])
  }
  const [input, setInput] = useState('')
  const [pending, setPending] = useState(false)
  // Off by default. The choice is saved on this device for this person, and cleared by Delete my data.
  const [includePlan, setIncludePlanState] = useState(() => readItem(SHARE_KEY) === 'on')
  const setIncludePlan = useCallback((on) => {
    setIncludePlanState(Boolean(on))
    writeItem(SHARE_KEY, on ? 'on' : 'off')
  }, [])
  const [configured, setConfigured] = useState(null)
  const [canInstall, setCanInstall] = useState(false)
  const [accountLive, setAccountLive] = useState(false)
  const [accountTracksSignIn, setAccountTracksSignIn] = useState(false)
  const [signingIn, setSigningIn] = useState(false)
  const [signInError, setSignInError] = useState('')
  const [session, setSession] = useState({
    loaded: false,
    signedIn: false,
    email: '',
    anonymousRemaining: FREE_COACH_QUESTIONS,
    accountRemaining: null,
    googleClientId: '',
    googleNonce: '',
    secretReady: true,
    authReady: false,
  })

  if (session.signedIn !== accountTracksSignIn) {
    setAccountTracksSignIn(session.signedIn)
    setAccountLive(false)
  }

  const applyAccess = useCallback((data) => {
    setSession((current) => ({
      loaded: true,
      signedIn: Boolean(data.signedIn),
      email: data.email || '',
      anonymousRemaining: Number.isInteger(data.anonymousRemaining) ? data.anonymousRemaining : current.anonymousRemaining,
      accountRemaining: Number.isInteger(data.accountRemaining) ? data.accountRemaining : data.signedIn ? current.accountRemaining : null,
      googleClientId: typeof data.googleClientId === 'string' ? data.googleClientId : current.googleClientId,
      googleNonce: typeof data.googleNonce === 'string' ? data.googleNonce : current.googleNonce,
      secretReady: data.secretReady !== false,
      authReady: Boolean(data.authReady),
    }))
    if (typeof data.configured === 'boolean') setConfigured(data.configured)
  }, [])

  const writeAccountPlace = useCallback((place) => {
    setPlan((current) => {
      const next = {
        ...current,
        // program and situation are device-only: keep this phone's own values, never take them from the account.
        household: normalizeHousehold(place.household),
        letterRent: place.letterRent || '',
        utilities: place.utilities || '',
        receiving: place.receiving || '',
      }
      writeItem(PLAN_KEY, JSON.stringify(next))
      return next
    })
    const savedIds = Array.isArray(place.savedIds) ? place.savedIds.filter((id) => typeof id === 'string') : []
    const steps = Array.isArray(place.steps) ? place.steps.filter((index) => Number.isInteger(index)) : []
    writeItem(SAVED_KEY, JSON.stringify(savedIds))
    writeItem(STEPS_KEY, JSON.stringify(steps))
    writeItem(NEIGHBORHOOD_KEY, place.neighborhood || '')
    setSaved(savedIds)
    setChecked(steps)
    setFilters((current) => ({
      ...current,
      q: place.neighborhood || '',
    }))
  }, [])

  const stageRef = useRef(null)
  // The window scrolls now (not main.stage), so route changes reset the window.
  const scrollStage = () => window.scrollTo({ top: 0 })

  useEffect(() => onInstallAvailable(setCanInstall), [])

  useEffect(() => {
    const sync = () => {
      setRoute(parseHash())
      scrollStage()
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    const rubyRoute = route.name === 'home' || route.name === 'ruby' || route.name === 'pricing' || route.name === 'approve'
    const title = rubyRoute
      ? 'Ruby — AI Apartment Hunter ($19/mo)'
      : 'LeasePath'
    const description = rubyRoute
      ? 'Ruby is an AI apartment hunter for NYC renters. $19/month for 30 live minutes. She searches by budget and bedroom count. You tap Approve before any landlord inquiry goes out.'
      : 'LeasePath helps NYC renters search for an apartment.'
    document.title = title
    const setMeta = (selector, value) => {
      const node = document.querySelector(selector)
      if (node) node.setAttribute('content', value)
    }
    setMeta('meta[name="description"]', description)
    setMeta('meta[property="og:title"]', title)
    setMeta('meta[property="og:description"]', description)
  }, [route.name])

  useEffect(() => {
    let cancel = false
    fetch('/api/guide', { credentials: 'same-origin' })
      .then((response) => response.json())
      .then((data) => {
        if (!cancel) applyAccess(data)
      })
      .catch(() => {
        if (!cancel) setConfigured(false)
      })
    return () => {
      cancel = true
    }
  }, [applyAccess])

  useEffect(() => {
    writeItem(NEIGHBORHOOD_KEY, filters.q)
  }, [filters.q])

  useEffect(() => {
    if (!session.loaded || !session.signedIn) return undefined
    const controller = new AbortController()
    const storedPlan = loadPlan()
    const storedSaved = loadJson(SAVED_KEY, [])
    const storedSteps = loadJson(STEPS_KEY, [])
    const place = {
      neighborhood: readItem(NEIGHBORHOOD_KEY) || '',
      letterRent: storedPlan.letterRent,
      utilities: storedPlan.utilities,
      household: storedPlan.household,
      receiving: storedPlan.receiving,
      savedIds: Array.isArray(storedSaved) ? storedSaved : [],
      steps: Array.isArray(storedSteps) ? storedSteps : [],
    }
    fetch('/api/account', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ place }),
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}))
        if (controller.signal.aborted) return
        applyAccess(data)
        if (!response.ok || !data.place) {
          setSignInError(data.message || 'Your account did not load. Your letter stays on this phone.')
          return
        }
        setSignInError('')
        if (data.adopted === false) writeAccountPlace(data.place)
        setAccountLive(true)
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return
        setSignInError('LeasePath could not reach your account. Your letter stays on this phone.')
      })
    return () => controller.abort()
  }, [session.loaded, session.signedIn, applyAccess, writeAccountPlace])

  useEffect(() => {
    if (!accountLive || !session.signedIn) return undefined
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetch('/api/account', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          place: {
            neighborhood: filters.q,
            letterRent: plan.letterRent,
            utilities: plan.utilities,
            household: plan.household,
            receiving: plan.receiving,
            savedIds: saved,
            steps: checked,
          },
        }),
      })
        .then(async (response) => {
          if (response.status !== 401) return
          const data = await response.json().catch(() => ({}))
          applyAccess(data)
        })
        .catch(() => {})
    }, 400)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [accountLive, session.signedIn, plan, saved, checked, filters.q, applyAccess])

  useEffect(() => {
    if (!assistantOpen) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [assistantOpen])

  const closeAssistant = useCallback(() => setAssistantOpen(false), [])
  const markRubyIntroSeen = useCallback(() => {
    writeItem(RUBY_INTRO_KEY, '1')
  }, [])
  const dismissRubyIntro = useCallback(() => {
    markRubyIntroSeen()
    setRubyIntroOpen(false)
  }, [markRubyIntroSeen])
  const talkToRuby = useCallback(() => {
    markRubyIntroSeen()
    setRubyIntroOpen(false)
    setAssistantListingId(null)
    setAssistantOpen(false)
    window.location.hash = '#/ruby'
  }, [markRubyIntroSeen])
  const go = (hash) => {
    if (`#${window.location.hash.replace(/^#/, '')}` === hash || (hash === '#/' && !window.location.hash)) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    window.location.hash = hash
  }

  const listings = useMemo(
    () => filterListings(LISTINGS, filters, saved),
    [filters, saved],
  )

  const updatePlan = (patch) => {
    setPlan((current) => {
      const next = { ...current, ...patch }
      writeItem(PLAN_KEY, JSON.stringify(next))
      return next
    })
  }

  const updateChecks = (patch) => {
    setChecks((current) => {
      const next = { ...current, ...patch }
      writeItem(CHECKS_KEY, JSON.stringify(next))
      return next
    })
  }

  const closeOnboarding = () => {
    writeItem(ONBOARD_KEY, '1')
    setOnboardingOpen(false)
    setOnboardingPreset(null)
  }

  const chooseIntent = (next) => {
    writeItem(INTENT_KEY, next)
    writeItem(ONBOARD_KEY, '1')
    setIntent(next)
    if (next === 'letter') {
      updatePlan({ receiving: 'has' })
      setOnboardingPreset('letter')
      setOnboardingOpen(true)
      return
    }
    if (next === 'apply') {
      updatePlan({ receiving: 'none' })
      setOnboardingOpen(false)
      setOnboardingPreset(null)
    }
  }

  const saveOnboarding = (draft) => {
    const receiving = ['has', 'none', 'unsure'].includes(draft.receiving) ? draft.receiving : ''
    const program = receiving === 'none' || !VOUCHER_PROGRAMS.includes(draft.program) ? '' : draft.program
    updatePlan({
      receiving,
      program,
      household: draft.household || '',
      letterRent: receiving === 'none' ? '' : String(draft.letterRent || '').replace(/[^\d]/g, ''),
      utilities: receiving === 'none' ? '' : draft.utilities || '',
    })
    setFilters((current) => ({ ...current, program: PROGRAMS.includes(program) ? program : 'All' }))
    closeOnboarding()
  }

  const toggleSaved = (id) => {
    setSaved((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      writeItem(SAVED_KEY, JSON.stringify(next))
      return next
    })
  }

  const toggleStep = (index) => {
    setChecked((current) => {
      const next = current.includes(index) ? current.filter((item) => item !== index) : [...current, index]
      writeItem(STEPS_KEY, JSON.stringify(next))
      return next
    })
  }

  const signIn = useCallback(async (credential) => {
    setSignInError('')
    // Checked again here so no Google button anywhere can create an account without the age confirmation.
    if (!readAgeConfirmed()) {
      setSignInError('Confirm that you are 18 or older before signing up.')
      return
    }
    setSigningIn(true)
    try {
      const response = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      })
      const data = await response.json().catch(() => ({}))
      applyAccess(data)
      if (!response.ok) setSignInError(data.message || 'Google sign-in did not finish. Try again.')
    } catch {
      setSignInError('LeasePath could not reach sign-in. Check your connection and try again.')
    } finally {
      setSigningIn(false)
    }
  }, [applyAccess])

  const signUpWithEmail = useCallback(async ({ email, password, mode }) => {
    setSignInError('')
    if (mode === 'create' && !readAgeConfirmed()) {
      setSignInError('Confirm that you are 18 or older before creating an account.')
      return
    }
    setSigningIn(true)
    try {
      const response = await fetch('/api/auth/email', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, mode }),
      })
      const data = await response.json().catch(() => ({}))
      applyAccess(data)
      if (!response.ok) {
        setSignInError(data.message || 'That email sign-up did not finish. Try again.')
        return
      }
      if (data.created) {
        setOnboardingPreset('account')
        setOnboardingOpen(true)
      }
    } catch {
      setSignInError('LeasePath could not reach sign-in. Check your connection and try again.')
    } finally {
      setSigningIn(false)
    }
  }, [applyAccess])

  // Income typed into the pre-screen lives only on this device. It is cleared on sign-out and when the account is deleted,
  // so the next person on a shared phone does not see it.
  const clearIncome = useCallback(() => {
    setChecks((current) => {
      const next = { ...current, incomeAmount: '', incomePeriod: 'month' }
      writeItem(CHECKS_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const [deleteOpen, setDeleteOpen] = useState(false)
  const openDelete = useCallback(() => setDeleteOpen(true), [])

  // Server first (account row + counters + session cookie), then this device. If the server call fails, nothing is cleared.
  const deleteAccount = useCallback(async () => {
    // Income never leaves the device, so it is cleared first, even if the server call fails.
    clearIncome()
    setSignInError('')
    if (session.signedIn) {
      try {
        const response = await fetch('/api/account', { method: 'DELETE', credentials: 'same-origin' })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) return { ok: false, message: data.message }
        applyAccess(data)
      } catch {
        return { ok: false, message: 'LeasePath could not reach your account. Check your connection and try again. Nothing was deleted.' }
      }
    }
    await clearDeviceData()
    setPlan(emptyPlan())
    setChecks(emptyChecks())
    setSaved([])
    setChecked([])
    setMessages([welcomeMessage(lang)])
    return { ok: true }
  }, [applyAccess, clearIncome, lang, session.signedIn])

  const finishDelete = useCallback(async () => {
    setDeleteOpen(false)
    // State effects may have re-written empty values after the first clear; clear once more before reloading.
    await clearDeviceData()
    window.location.hash = '#/'
    window.location.reload()
  }, [])

  // Signed-in sign-out: save the latest details to the account, then clear this phone. They come back on the next sign-in.
  const signOut = useCallback(async () => {
    if (!window.confirm("Sign out of LeasePath?\n\nSigning out clears your voucher details from this phone. Income you typed won't be saved.")) return
    clearIncome()
    setSignInError('')
    let savedToAccount = true
    if (accountLive) {
      try {
        const response = await fetch('/api/account', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            place: {
              neighborhood: filters.q,
              letterRent: plan.letterRent,
              utilities: plan.utilities,
              household: plan.household,
              receiving: plan.receiving,
              savedIds: saved,
              steps: checked,
            },
          }),
        })
        savedToAccount = response.ok
      } catch {
        savedToAccount = false
      }
    }
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
      const data = await response.json().catch(() => ({}))
      applyAccess(data)
    } catch {
      setSignInError('LeasePath could not sign you out. Try again.')
      return
    }
    setAccountLive(false)
    await clearDeviceData()
    setPlan(emptyPlan())
    setChecks(emptyChecks())
    setSaved([])
    setChecked([])
    setFilters((current) => ({ ...current, q: '', program: 'All' }))
    setMessages([welcomeMessage(lang)])
    if (!savedToAccount) {
      window.alert('You are signed out and this phone is cleared, but your latest voucher details could not be saved to your account. When you sign in again, check them in My voucher.')
    }
  }, [accountLive, applyAccess, checked, clearIncome, filters.q, lang, plan, saved])

  const openResources = useCallback(() => {
    setAssistantOpen(false)
    window.location.hash = '#/resources'
  }, [])

  const send = useCallback(async (text, listingId = assistantListingId) => {
    const clean = text.trim()
    if (!clean || pending) return
    if (!session.signedIn && session.anonymousRemaining <= 0) {
      setAssistantOpen(true)
      return
    }
    if (session.loaded && session.secretReady === false) {
      setAssistantOpen(true)
      return
    }
    const nextMessages = [...messages, { role: 'user', content: clean }]
    setMessages(nextMessages)
    setInput('')
    setPending(true)
    setAssistantOpen(true)
    const listing = LISTINGS.find((item) => item.id === listingId) || null
    try {
      const post = (extra = {}) => fetch('/api/guide', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...extra,
          messages: nextMessages.filter((message) => !message.local).slice(-8),
          replyLanguage: looksLikeSpanish(clean) || lang === 'es' ? 'es' : 'en',
          includePlan,
          // Voucher details leave the phone only when the person has turned sharing on.
          plan: includePlan
            ? {
                // The program choice stays on this device and is never sent, even when sharing is on.
                household: plan.household,
                letterRent: plan.letterRent,
                utilities: plan.utilities,
              }
            : undefined,
          listing,
        }),
      })
      let response = await post()
      let data = await response.json().catch(() => ({}))
      if (response.status === 403 && data?.error === 'challenge_required') {
        // One quick Cloudflare check, then the Worker remembers it for a while.
        let turnstileToken = ''
        try {
          turnstileToken = await getTurnstileToken({ action: CHAT_ACTION })
        } catch {
          turnstileToken = ''
        }
        if (turnstileToken) {
          response = await post({ turnstileToken })
          data = await response.json().catch(() => ({}))
        }
      }
      if (data && typeof data === 'object') applyAccess(data)
      if (response.status === 503 && data.error === 'missing_key') setConfigured(false)
      if (data.error === 'sign_in_required') return
      const reply = data.reply || data.message || 'The assistant did not answer. Try again in a moment.'
      setMessages((current) => [...current, { role: 'assistant', content: reply }])
    } catch {
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: 'LeasePath could not reach Ruby. Check your connection and try again.' },
      ])
    } finally {
      setPending(false)
    }
  }, [assistantListingId, includePlan, lang, messages, pending, plan, session, applyAccess])

  const askAboutListing = (listingId, prompt) => {
    setAssistantListingId(listingId)
    send(prompt, listingId)
  }

  const listing = route.name === 'detail' ? LISTINGS.find((item) => item.id === route.id) : null
  const post = route.name === 'post' ? POSTS.find((item) => item.slug === route.id) : null
  const infoPage = route.name === 'info' ? SITE_PAGES.find((item) => item.slug === route.id) : null
  // Ruby's first-visit intro is for renters. On the landlord/broker and admin routes it would open
  // on top of the form and swallow the first click, so those routes never show it.
  const landlordRoute = route.name === 'list-unit' || route.name === 'listings-admin' || route.name === 'edit-listing'
  const rubyIntroShown = rubyIntroOpen && consentDone && !landlordRoute && !LEASEBOT_ONLY
  const dockActive = route.name === 'ruby' || route.name === 'approve'
    ? 'assistant'
    : route.name === 'home'
      ? 'home'
      : route.name === 'handbook' || route.name === 'steps' || route.name === 'after' || route.name === 'pack' || route.name === 'prep' || route.name === 'docs' || route.name === 'roadmap' || route.name === 'guides' || route.name === 'guide' || route.name === 'resources' || route.name === 'scam' || route.name === 'moving' || route.name === 'rights' || route.name === 'rights-movein' || route.name === 'utility' || route.name === 'youth' || route.name === 'install' || route.name === 'partners'
        ? 'handbook'
        : route.name === 'tools' || route.name === 'rent' || route.name === 'listing-check' || route.name === 'search' || route.name === 'plan' || route.name === 'waitlist' || route.name === 'match-alerts' || route.name === 'income-check' || route.name === 'viewing'
          ? 'handbook'
          : route.name === 'pricing'
            ? 'pricing'
            : route.name === 'detail'
              ? 'handbook'
              : 'home'
  const navSelect = (id) => {
    setAssistantOpen(false)
    setRubyIntroOpen(false)
    if (id === 'assistant') {
      go('#/ruby')
      return
    }
    if (id === 'home') {
      go('#/')
      return
    }
    go(`#/${id}`)
  }

  return (
    <div className={LEASEBOT_ONLY ? "app is-leasebot-only" : "app"}>
      <a className="skip-link" href="#main-content">{tx("Skip to main content")}</a>
      <Header
        navActive={dockActive}
        onNav={navSelect}
        canInstall={canInstall}
        onInstall={() => promptInstall()}
        planCurrent={route.name === 'ruby'}
        session={session}
        signingIn={signingIn}
        signInError={signInError}
        onGoogleCredential={signIn}
        onEmailAuth={signUpWithEmail}
        onSignOut={signOut}
      />
      <main id="main-content" className="stage" ref={stageRef} tabIndex={-1}>
        <Suspense fallback={<p className="route-loading" role="status">{tx("Loading…")}</p>}>
        <OfflineBanner />
        <div className="view" key={route.id ? `${route.name}-${route.id}` : route.name}>
        {route.name === 'home' && <HomePage />}
        {route.name === 'handbook' && <GuidesHubPage />}
        {route.name === 'tools' && <ToolsHubPage />}
        {route.name === 'pricing' && <PricingPage signedIn={session.signedIn} />}
        {route.name === 'ruby' && <RubyWorkspace />}
        {route.name === 'approve' && (
          <article className="page">
            <ApproveQueue />
          </article>
        )}
        {route.name === 'search' && (
          <>
            <MatchAlertBanner
              matches={matchHits}
              onDismiss={() => setMatchHits([])}
              onOpen={() => { setMatchHits([]); go('#/plan') }}
            />
            <SearchPage
              listings={listings}
              total={LISTINGS.length}
              filters={filters}
              onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
              saved={saved}
              onToggleSave={toggleSaved}
              onOpen={(id) => go(`#/listing/${id}`)}
              planFlags={(item) => assessListing(item, plan, checks)}
              intent={intent}
              onIntent={chooseIntent}
              onAsk={() => { setAssistantListingId(null); setAssistantOpen(true) }}
            />
          </>
        )}
        {route.name === 'detail' && listing && (
          <DetailPage
            listing={listing}
            flags={assessListing(listing, plan, checks)}
            plan={plan}
            checks={checks}
            saved={saved.includes(listing.id)}
            onToggleSave={() => toggleSaved(listing.id)}
            onBack={() => go('#/')}
            onAsk={(prompt) => askAboutListing(listing.id, prompt)}
            onDraft={() => setPaywall('drafts')}
          />
        )}
        {route.name === 'detail' && !listing && (
          <div className="empty">
            <h1>{tx("That sample is not on this list.")}</h1>
            <button type="button" className="button" onClick={() => go('#/')}>{tx("Back to search")}</button>
          </div>
        )}
        {route.name === 'steps' && <StepsPage checked={checked} onToggle={toggleStep} onAsk={() => { setAssistantListingId(null); setAssistantOpen(true) }} />}
        {route.name === 'after' && <AfterYouFindPage />}
        {route.name === 'pack' && <CaseworkerPackPage />}
        {route.name === 'prep' && <InspectionPrepPage />}
        {route.name === 'resources' && <ResourcesPage />}
        {route.name === 'roadmap' && <ShelterRoadmapPage />}
        {route.name === 'utility' && <UtilityHelpPage />}
        {route.name === 'viewing' && <ViewingChecklistPage />}
        {route.name === 'waitlist' && <WaitlistTrackerPage />}
        {route.name === 'youth' && <YouthLgbtqResourcesPage />}
        {route.name === 'install' && <InstallAndSharePage />}
        {route.name === 'scam' && <ScamAlertsPage />}
        {route.name === 'moving' && <MovingHelpPage />}
        {route.name === 'rights' && <KnowYourRightsPage />}
        {route.name === 'rights-movein' && <TenantRightsAfterMoveinPage />}
        {route.name === 'landlord' && <LandlordWelcomePage />}
        {route.name === 'leasebot' && <LeasebotPage />}
        {route.name === 'sponsor' && <SponsorPage />}
        {route.name === 'listing-check' && <ListingCheckerPage checks={checks} onChecks={updateChecks} />}
        {route.name === 'docs' && <DocsDeadlinePage />}
        {route.name === 'guides' && <BoroughGuidesIndex />}
        {route.name === 'guide' && <BoroughGuidePage slug={route.id} />}
        {route.name === 'partners' && <PartnerDirectoryPage />}
        {route.name === 'rent' && <RentCalculatorPage />}
        {route.name === 'plan' && <PlanPage plan={plan} onChange={updatePlan} checks={checks} onChecks={updateChecks} signedIn={session.signedIn} onDeleteAccount={openDelete} />}
        {route.name === 'match-alerts' && <MatchAlertsPage prefs={matchPrefs} onPrefs={setMatchPrefs} seed={{ borough: filters.borough && filters.borough !== 'All' ? filters.borough : '', bedrooms: checks.voucherBedrooms || '', program: plan.program || '' }} />}
        {route.name === 'income-check' && <IncomeCheckPage plan={plan} checks={checks} onChecks={updateChecks} onClear={clearIncome} />}
        {route.name === 'notfound' && (
          <article className="page empty">
            <h1>{t('notFound.title')}</h1>
            <p>{t('notFound.body')}</p>
            <a className="button" href="#/">{t('notFound.cta')}</a>
          </article>
        )}
        {route.name === 'blog' && <BlogList />}
        {route.name === 'post' && <BlogPost post={post} />}
        {route.name === 'list-unit' && <ListUnitPage />}
        {route.name === 'listings-admin' && <ListingsAdminPage />}
        {route.name === 'edit-listing' && <EditListingPage />}
        {route.name === 'voucher-ready' && (
          <article className="page">
            <VoucherReadyUnits />
          </article>
        )}
        {route.name === 'info' && <InfoPage page={infoPage} />}
        </div>
        <Footer compact={route.name === 'search'} />
        </Suspense>
      </main>
      <ConsentBar onChange={setAnalyticsConsent} onSettled={() => setConsentDone(true)} />
      <DeleteAccountDialog
        open={deleteOpen}
        signedIn={session.signedIn}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={deleteAccount}
        onDone={finishDelete}
      />
      {!LEASEBOT_ONLY && <Dock active={dockActive} onSelect={navSelect} />}
      <RubyIntro open={rubyIntroShown} onTalk={talkToRuby} onLater={dismissRubyIntro} />
      {assistantOpen && (
        <AssistantSheet
          messages={messages}
          pending={pending}
          input={input}
          includePlan={includePlan}
          configured={configured}
          access={{ ...session, signingIn, signInError }}
          onInput={setInput}
          onIncludePlan={setIncludePlan}
          onSend={send}
          onClose={closeAssistant}
          onGoogleCredential={signIn}
          onOpenResources={openResources}
        />
      )}
      {onboardingOpen && (
        <Onboarding plan={plan} onSave={saveOnboarding} onSkip={closeOnboarding} preset={onboardingPreset} />
      )}
      {paywall && <Paywall feature={paywall} onClose={() => setPaywall(null)} />}
    </div>
  )
}
