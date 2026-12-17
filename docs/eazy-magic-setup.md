# Storefront design and Eazy Magic

## Deployment

1. Configure Firebase Admin Application Default Credentials on the app server, or set the existing server-only `FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON` secret. The runtime identity needs Firebase Authentication read access to verify Eazy Magic callers and Cloud Datastore access to read shops and subscriptions and transact Eazy Magic usage. `roles/firebaseauth.viewer` and `roles/datastore.user` cover these operations. Keep local service-account files outside the repository and deployment directory.
2. Confirm that live shops have a current paid subscription recorded in the founder dashboard. Deploy the updated app with Firebase Admin configured, then publish the updated [Firestore rules](../firestore.rules) to the same Firebase project. The new app serves the public catalogue from the server and the updated rules close direct public Firestore catalogue reads.
3. Add the following server-only values to the protected deployment environment or your local `.env.local`. Choose a model available to your OpenAI project that supports Responses API Structured Outputs. Configure production values before building so the dashboard displays the correct Eazy Magic availability.

   ```dotenv
   OPENAI_API_KEY=
   OPENAI_MODEL=
   ```

   For a temporary Windows CMD session, set the variables and start the app from that same window.

   ```cmd
   set "OPENAI_API_KEY=<your project API key>"
   set "OPENAI_MODEL=<your structured-output model>"
   npm.cmd run dev
   ```

   [OpenAI Responses setup](https://developers.openai.com/api/docs/quickstart) and [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs).

## Verify after deployment

- Sign in as a merchant and choose a personality, colour, type and layout under **My Website → Website design**. Check the cover fit and focal point in Desktop, Tablet and Mobile previews. Save and confirm product and contact settings are preserved.
- Use a test shop with an active subscription. Try writing assistance on a business description, product description, and an Eazy Plus headline, About page or services section. Test spelling and grammar, improving, professional tone and shortening. Review a suggestion, apply it, undo it and verify the original is restored. Field edits are still private until saved and published as appropriate.
- A subscription is active from its recorded start timestamp until its expiry timestamp. Public requests are checked against the private subscription records even when the shop status says Live. A future renewal preserves access during the current paid period.
- Eazy Order and Eazy Plus allow three successful generations per subscription year, shared across writing, design and eligible website suggestions. A failed or unusable response leaves the successful-generation count unchanged. Multiple browser tabs share the same server-enforced allowance and rate limit.
