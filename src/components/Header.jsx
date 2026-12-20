import { tx } from '../i18nAuto.js'
import { useEffect, useState } from 'react'
import { AccountDialog } from './AccountDialog.jsx'
import { NAV_TABS } from '../navTabs.js'
import { Icon } from './Icon.jsx'
import { LanguageToggle } from './LanguageToggle.jsx'
import { useLanguage } from './languageContext.js'
import { LEASEBOT_ONLY, SPANISH_UI_ENABLED } from '../features.js'

export function Header({ canInstall, onInstall, planCurrent, session, signingIn, signInError, onGoogleCredential, onEmailAuth, onSignOut, navActive, onNav }) {
  const { t } = useLanguage()
  const [accountOpen, setAccountOpen] = useState(false)
  const closeAccount = () => setAccountOpen(false)
  if (session?.signedIn && accountOpen) setAccountOpen(false)
  useEffect(() => {
    const open = () => setAccountOpen(true)
    window.addEventListener('leasepath:open-account', open)
    return () => window.removeEventListener('leasepath:open-account', open)
  }, [])

  return (
    <header className="topbar">
      <a className="brand" href="#/" aria-label={tx("LeasePath home")}>
        <img className="brand-mark" src="/favicon.svg" alt="" width="36" height="36" />
        <span className="brand-name" aria-hidden="true">{tx("Lease")}<span>{tx("Path")}</span></span>
      </a>
      {!LEASEBOT_ONLY && <p className="topbar-note">{tx('Ruby · $19/mo')}</p>}
      {onNav && !LEASEBOT_ONLY && (
        <nav className="topnav" aria-label={t("nav.main")}>
          {NAV_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`${navActive === tab.id ? 'is-active' : ''}${tab.id === 'assistant' ? ' is-ruby' : ''}`}
              aria-current={navActive === tab.id ? 'page' : undefined}
              onClick={() => onNav(tab.id)}
            >
              {t(`nav.${tab.id === 'assistant' ? 'ruby' : tab.id}`)}
            </button>
          ))}
        </nav>
      )}
      <div className="topbar-actions">
        {LEASEBOT_ONLY && (
          <button
            type="button"
            className="help-now-link"
            onClick={() => {
              const box = document.getElementById('need-help-now')
              if (!box) return
              box.scrollIntoView({ behavior: 'smooth', block: 'start' })
              box.focus({ preventScroll: true })
            }}
          >
            {t('resources.helpNow')}
          </button>
        )}
        {SPANISH_UI_ENABLED && <LanguageToggle />}
        {!LEASEBOT_ONLY && canInstall && (
          <button type="button" className="install-button" onClick={onInstall}>
            <span className="install-long">{t("install.long")}</span>
            <span className="install-short">{t("install.short")}</span>
          </button>
        )}
        {!LEASEBOT_ONLY && (
        <a className="plan-pill" href="#/ruby" aria-label={tx("My search")} aria-current={planCurrent ? 'page' : undefined}>
          <span className="plan-mark" aria-hidden="true"><Icon name="heart" size={15} /></span>
          <span className="plan-pill-label" aria-hidden="true">{t("nav.plan")}</span>
          <Icon name="chevron" size={16} />
        </a>
        )}
        {session?.signedIn ? (
          <>
            <span className="account-email" title={session.email}>{session.email}</span>
            <button type="button" className="account-button" onClick={onSignOut}>
              <span className="account-long">{tx("Sign out")}</span>
              <span className="account-short">{tx("Sign out")}</span>
            </button>
          </>
        ) : (
          <button type="button" className="account-button" onClick={() => setAccountOpen(true)}>
            <span className="account-long">{t("auth.signUp")}</span>
            <span className="account-short">{t("auth.signIn")}</span>
          </button>
        )}
      </div>
      {session?.signedIn && signInError ? <p className="account-sync-error" role="status">{signInError}</p> : null}
      <AccountDialog
        open={accountOpen}
        onClose={closeAccount}
        clientId={session?.googleClientId || ''}
        nonce={session?.googleNonce || ''}
        signingIn={signingIn}
        signInError={signInError}
        onGoogleCredential={onGoogleCredential}
        onEmailAuth={onEmailAuth}
      />
    </header>
  )
}
