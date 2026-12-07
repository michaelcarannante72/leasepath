# Data Safety Form Draft - LeasePath (app.leasepath)

## Data Collection Overview
LeasePath collects **no personal data** through the Android layer. All data handling is performed by the web app (PWA) at https://leasepath.app, which the TWA loads. The Android app itself:
- Has **INTERNET** permission only
- Does **not** integrate Firebase, Google Analytics, or any ad SDK
- Does **not** collect device identifiers, location, or usage metrics
- Does **not** send any data to third parties

## Data Collected by the Web App (User-Initiated, Device-Local)
The following data is entered by the user and stored **locally on the device** (localStorage/IndexedDB). It never leaves the device unless the user explicitly enables "Share with Leasebot" in the chat:

| Data Type | Collected? | Purpose | Shared? |
|-----------|------------|---------|---------|
| Voucher program (HASA/CityFHEPS/Section 8) | Yes (local) | Filter listings, calculate rent | Only if user enables sharing |
| Household size | Yes (local) | Calculate voucher allowance | Only if user enables sharing |
| Letter rent amount | Yes (local) | Compare with listing rents | Only if user enables sharing |
| Utility amounts | Yes (local) | Rent calculator | Only if user enables sharing |
| Income amount & period (pre-screen) | Yes (local) | Income eligibility check | Never |
| Saved listing IDs | Yes (local) | User's saved apartments | Never |
| Completed checklist steps | Yes (local) | Progress tracking | Never |
| Chat messages (Leasebot) | Yes (local + server if chatting) | Assistant conversation | Server only during active chat |
| Language preference | Yes (local) | UI language | Never |

## Data NOT Collected
- **No** health data, HIV status, or medical information
- **No** precise or approximate location (no geolocation permission)
- **No** contacts, photos, camera, microphone access
- **No** device identifiers (IMEI, Android ID, Advertising ID)
- **No** authentication tokens stored by Android layer (handled by web via cookies)
- **No** analytics events without explicit consent (Google Tag Manager is consent-gated)

## Data Sharing
- **No data shared with third parties** by the Android app
- Web app shares chat messages with `/api/guide` endpoint **only during active chat session**
- Voucher details sent to `/api/guide` **only if user toggles "Share with Leasebot"**
- No data sold, no advertising profiles built

## Data Deletion
- Users can clear all local data via "Delete my data" in the app (Settings → My voucher → Delete account)
- Signing out clears device-local voucher details
- Uninstalling the app removes all local storage

## Security
- All network traffic uses HTTPS (enforced by Cloudflare Worker HSTS)
- Content Security Policy restricts scripts, styles, frames
- Digital Asset Links verify app-domain association
- No WebView debugging enabled in release builds

## Compliance Notes
- **Children**: App not directed at children under 13
- **HIPAA**: No health data collected
- **GDPR/CCPA**: No personal data processed by Android layer; web app provides deletion via in-app "Delete my data"

## Play Console Declaration
- **Data collected**: No (by Android app)
- **Data shared**: No
- **Security practices**: Data encrypted in transit (HTTPS), user can request deletion
- **Family policy**: Not applicable