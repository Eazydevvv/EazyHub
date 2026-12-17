import { accessSync, constants, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { applicationDefault, cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const projectDirectory = fileURLToPath(new URL("../", import.meta.url));
nextEnv.loadEnvConfig(projectDirectory, false, { info() {}, error() {} });

function fail(code, message) {
  throw Object.assign(new Error(message), { code });
}

function configuredCredential(projectId) {
  const inline = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
  if (inline) {
    let account;
    try {
      account = JSON.parse(inline);
    } catch {
      fail("bootstrap/invalid-inline-credential", "FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON is not valid JSON.");
    }
    if (!account || account.project_id !== projectId) {
      fail("bootstrap/project-mismatch", "The inline service account belongs to a different Firebase project.");
    }
    return cert(account);
  }

  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (file) {
    try {
      if (!statSync(file).isFile()) {
        fail("bootstrap/credential-path-is-not-a-file", "GOOGLE_APPLICATION_CREDENTIALS must point to a credential file.");
      }
      accessSync(file, constants.R_OK);
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") {
        fail("bootstrap/credential-file-not-found", "Check the directory and exact filename in GOOGLE_APPLICATION_CREDENTIALS.");
      }
      if (error.code === "EACCES" || error.code === "EPERM") {
        fail("bootstrap/credential-file-unreadable", "The file in GOOGLE_APPLICATION_CREDENTIALS could not be read.");
      }
      throw error;
    }
  }

  return applicationDefault();
}

function sanitizedMessage(error) {
  let message = typeof error?.message === "string" ? error.message : "";
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (file) {
    message = message.replaceAll(file, "[credential file]");
    message = message.replaceAll(JSON.stringify(file).slice(1, -1), "[credential file]");
  }

  return message
    .split(/(?:raw (?:server )?response|(?:request|response) (?:body|headers)|request config)\s*:/i)[0]
    .replace(/\{[\s\S]*$/, "[details omitted]")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*/gi, "[private key redacted]")
    .replace(/\b(?:Bearer|Basic)\s+\S+/gi, "[authorization redacted]")
    .replace(/\b(?:access_token|refresh_token|id_token|client_secret|private_key|assertion|api_key|password)\b["']?\s*[:=]\s*(?:"[^"]*"|'[^']*'|[^,\s;]+)/gi, "[credential redacted]")
    .replace(/\b(?:ya29\.|AIza|eyJ)[A-Za-z0-9._~+/-]{12,}={0,2}/g, "[token redacted]")
    .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .replace(/[\x00-\x1f\x7f]+/g, " ")
    .trim()
    .slice(0, 400) || "Firebase returned no diagnostic message.";
}

async function main() {
  let step = "validate arguments";
  const [uid, targetProject, option, ...extra] = process.argv.slice(2);
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const checkOnly = option === "--check";

  try {
    if (!uid || uid.length > 128 || !targetProject || (option && !checkOnly) || extra.length) {
      fail("bootstrap/invalid-arguments", "Usage: node scripts/set-founder.mjs <firebase-user-uid> <project-id> [--check].");
    }
    if (!projectId || targetProject !== projectId) {
      fail("bootstrap/project-mismatch", "The project argument must match NEXT_PUBLIC_FIREBASE_PROJECT_ID.");
    }
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      fail("bootstrap/auth-emulator-enabled", "Unset FIREBASE_AUTH_EMULATOR_HOST before using this script.");
    }

    step = "load credentials";
    const credential = configuredCredential(projectId);
    const auth = getAuth(initializeApp({ projectId, credential }));
    step = "look up user";
    const user = await auth.getUser(uid);
    if (user.disabled) fail("bootstrap/account-disabled", "The Firebase Authentication account is disabled.");

    if (checkOnly) {
      console.log("Read-only check passed. The Firebase Authentication UID exists and is enabled in the selected project.");
      return;
    }

    step = "assign founder claim";
    await auth.setCustomUserClaims(uid, { ...user.customClaims, founder: true });
    console.log("Founder claim assigned. Sign out and in again to refresh the account token.");
  } catch (error) {
    const candidate = typeof error?.code === "string" ? error.code : "";
    const code = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)?$/.test(candidate) && candidate.length < 64
      ? candidate : "unknown";
    const message = sanitizedMessage(error);
    console.error("Founder bootstrap failed (" + step + ") [" + code + "]: " + message);
    if (/could not load the default credentials/i.test(message)) {
      console.error("Set GOOGLE_APPLICATION_CREDENTIALS to the absolute path of your service-account JSON.");
    }
    if (/unable to verify (?:the first certificate|the leaf signature)|self[- ]signed certificate|certificate verify failed/i.test(message)) {
      console.error("Node could not verify the Google TLS connection. Use Node's system CA support or set NODE_EXTRA_CA_CERTS to a trusted CA bundle before starting Node.");
    }
    process.exitCode = 1;
  }
}

await main();
