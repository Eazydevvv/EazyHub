# EazyHub launch update

This archive contains the full updated project source based on EazyHub-review.zip. Extract into the existing eazyhub directory (the folder containing package.json), allowing replacement. Back up your project first. Do not delete your existing .env.local or local credentials.

## Prices and product allowance

- Eazy Order: ₦10,000 Christmas setup, then ₦15,000 regular setup with one year of hosting; ₦6,000 yearly hosting renewal and 10 products included. The holiday discount is limited to the first 100 verified Paystack launch setups, with no date cutoff.
- Active Eazy Order merchants can purchase 20 total products for ₦2,000/year, 50 for ₦5,000/year, or 100 for ₦10,000/year, in addition to hosting.
- Same-tier renewal extends remaining time by one year. A higher tier costs its full listed price and starts a fresh year; no automatic prorating, refund or downgrade. If a late payment would downgrade a higher tier it is recorded for review.
- Expired add-ons keep all saved products but publish only the first ten numbered slots until capacity is renewed. The owner can edit/delete saved products.
- Eazy Custom: quotation from ₦35,000; existing Plus accounts remain supported.
- Manual Design Studio stays available. Eazy Magic is opt-in with EAZY_MAGIC_ENABLED=true and valid existing OpenAI settings.

## Windows CMD

From the project folder:
    node -v
    npm ci
    npm run lint
    npm run build

Use Node.js 22 or 24 (local and Vercel). Do not install older Node versions for this update.

## Test deployment first

1. Confirm the Vercel testing environment uses the eazyhub-test Firebase browser configuration AND matching server-side FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON (not a Windows path). Keep all server secrets private.
2. Set PAYSTACK_MODE=test, PAYSTACK_TEST_PROJECT_ID=eazyhub-test, the Paystack test secret and EAZYHUB_APP_ORIGIN to your exact public HTTPS test deployment origin, without a path. On your PC the origin may be http://localhost:3000 instead. Do not put localhost in the deployed Vercel environment. Use a stable publicly reachable test URL.
3. Publish the included firestore.rules in eazyhub-test before testing. Do not publish them to the production Firebase project until the new build has been tested and is ready for production.
4. Deploy this updated build to the test environment. Set the Paystack test webhook to https://YOUR-TEST-HOST/api/billing/webhook.
5. Create two test merchants, check that one cannot view or change the other's data, and confirm a signed-out user cannot access merchant or admin actions.
6. Activate a fresh shop with a Paystack test payment. Verify the callback returns to Billing, the receipt appears, the public shop opens in incognito and WhatsApp checkout contains the correct merchant and products.
7. Purchase each additional product tier using test payments; verify receipt, capacity, hosting renewal date, and launch count. Test same-tier renewal and try to add one product over the limit. Do not charge real money.
8. Upload a logo, a cover image, and product photos; verify the public template, design saving, and mobile preview. Test founder pause/reactivate.

## Production configuration

Only after testing: switch to separately configured production Firebase and live Paystack credentials. Set PAYSTACK_MODE=live, PAYSTACK_LIVE_PROJECT_ID=eazyhub-53e06 (must match NEXT_PUBLIC_FIREBASE_PROJECT_ID), and the actual production EAZYHUB_APP_ORIGIN. Never use test payments with production Firebase. Configure the live webhook separately, publish the rules to production and deploy the updated build. Coordinate rules and deployment so the old app is not left serving with incompatible rules.

Never commit .env files, service-account JSON files, ZIPs, or credential backups. Revoke any private keys previously shared or committed. Configure Vercel/Firebase/Cloudinary usage monitoring and spend alerts as supported. Budget alerts are not hard spending caps.

## Security changes and limits

Verified server-side payments, signed webhooks, replay protection, access scope, Firestore limits, request quotas, and basic browser security headers. Upload quotas are 30 per 10 minutes and 150 per UTC day per merchant; payment verification is capped at 20 per minute per merchant for unconfirmed intents. These are account-based controls, not blanket DDoS protection. A 15-minute in-progress product checkout hold reduces overlapping upgrade payments.

Optional Firebase App Check: configure an Enterprise web site key in Firebase, set NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY, redeploy, monitor legitimate traffic, and only enable enforcement after checking all clients. It is not enabled automatically by this ZIP.

Dependency audit reported zero known vulnerabilities at the time of the scan. A clean audit is not a guarantee of application security. Security regression tests used a local Firestore emulator and fake provider responses, not a live attack or real payment. Real Paystack, live Firestore rules, App Check enrollment, and Cloudinary upload need deployment-side verification.

## Local regression checks

The supplied scripts/platform-security.mjs covers Firestore isolation, payment tampering and replay, concurrency, expiry and quotas. Run against a local emulator with the demo-eazyhub-platform project. scripts/platform-browser.mjs exercises public routes, mobile layout, account screens, preview redirects and unauthorized API rejection; it needs a local browser and a successful build with Firebase web config.

## Christmas launch and automatic storefronts (23 December 2026)

This is the cumulative update: it includes all previous launch hardening/product-capacity changes plus the Christmas campaign. You can extract it over the uploaded review version or the earlier launch-update version.

- Christmas setup: ₦10,000 including the first 12 months of hosting. Regular setup price: ₦15,000. Hosting renewal remains ₦6,000/year; Eazy Custom and capacity add-ons are unchanged.
- Once 100 paid places sell out, new checkouts continue at ₦15,000. No calendar deadline applies. The counter refreshes about every 30 seconds.
- The server calculates the price using the launch ledger. Checkout rejects a changed displayed price and asks the merchant to refresh Billing; it does not silently charge more. Already initialized discounted references retain their verified price, subject to the existing launch reservation/late-payment reconciliation rule. Duplicate late setup payments are marked for manual review. Existing customers do not pay the new setup price when renewing.
- Test and live counters use launchOffers/order-test and launchOffers/order-live respectively. Prior paid places count. Signups, renewals, add-ons and manual founder entries do not count. A pending checkout holds a place for 15 minutes. Late payments without an available spot go to manual review.
- The update also includes responsive navigation, refreshed dropdowns, branded loading screens and storefront skeletons.
- The temporary campaign is on the EazyHub platform, not imposed on merchants' stores. No AI required. Eight category starters now suggest colours during onboarding; a chosen colour remains yours. If a merchant has no cover image, the hero can compose up to three unique available product photos, or use the first photo for the overlay layout. Uploaded covers override automatically composed imagery. No stock products or fabricated business claims are generated. Existing saved designs, contact privacy, product rules and custom studio controls remain.
- Before going live, activate a new test business during the offer, verify the ₦10,000 test receipt, and test the regular setup rollover in an isolated test fixture. Ensure the published website opens. Add a cover, remove it, and verify the auto-photo fallback; preview several categories on a phone. Confirm customers can still start a shop and pay at the regular price once the promotion closes.

Local production build, lint, Firestore security emulator tests (including two simultaneous buyers for place 100, sold-out rollover, stale price rejection, duplicate setup review and renewal amount) and browser smoke tests were successful. The real deployment configuration and actual Paystack transactions still require manual sandbox verification.
