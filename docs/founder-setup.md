# Founder access

1. Publish the current [firestore.rules](../firestore.rules) to the same Firebase project configured in EazyHub.
2. In Firebase Console, open **Authentication → Users** and copy the UID of the founder’s existing account. Verify that the account is under the founder’s control before granting access.
3. On a trusted administrator workstation, use Application Default Credentials with permission to update Firebase Auth custom claims. For a service-account file, set `GOOGLE_APPLICATION_CREDENTIALS` to its absolute path outside the repository. An IAM administrator can grant `roles/firebaseauth.admin` to the identity performing this setup.
4. From the `eazyhub` project folder, run the bootstrap command with the verified UID and the exact Firebase project ID.

   ```powershell
   node scripts/set-founder.mjs "<founder-uid>" "<firebase-project-id>"
   ```

5. Sign out and back in with that account, then open `/admin`. Use a separate merchant account to confirm it cannot enter the founder dashboard or perform founder operations.

The script preserves existing custom claims and sets `founder: true` only for the supplied UID. Keep the credential used for granting claims on the trusted workstation.

### Check the credential and UID before assigning the claim

In PowerShell, point to the exact credential filename, then run the read-only check.

```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = (Resolve-Path -LiteralPath 'C:\secure\eazyhub-admin.json').Path
node scripts/set-founder.mjs "<founder-uid>" "<project-id>" --check
```

The check verifies that the selected Firebase project contains the enabled account. The assignment step also requires `firebaseauth.users.update`. If Node reports a TLS certificate trust error on Windows, use a Node version with `--use-system-ca` or set `NODE_EXTRA_CA_CERTS` to a trusted PEM CA bundle before running the command. [Node.js TLS options](https://nodejs.org/api/cli.html#--use-system-ca)

## Owner names and emails

The server resolves names and emails through Firebase Admin Auth after verifying the founder’s ID token and checking revocation. Configure Application Default Credentials for the deployed server, or set the server-only `FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON` secret to the service-account JSON for the matching project. Use a runtime identity with Firebase Authentication read access, such as `roles/firebaseauth.viewer`.

The dashboard displays Firebase owner UIDs while name and email lookup is unavailable.

## Publishing and subscriptions

Approve a shop to mark it reviewed. Publishing and reactivating make the shop public. Pausing hides it. Subscription payment confirmations are recorded manually with start and expiry dates and an optional reference. Confirming a payment and changing publishing status are separate actions.

- [Firebase custom claims guide](https://firebase.google.com/docs/auth/admin/custom-claims)
- [Firebase Admin SDK setup](https://firebase.google.com/docs/admin/setup)
