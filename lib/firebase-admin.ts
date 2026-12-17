import "server-only";

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { firebaseConfig } from "./firebase-config";

function adminApp() {
  const projectId = firebaseConfig.projectId;
  if (!projectId || (process.env.NODE_ENV === "production" &&
    (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST))) {
    throw new Error("Firebase Admin is not configured.");
  }

  const name = "eazyhub-founder";
  const existing = getApps().find((app) => app.name === name);
  if (existing) return existing;

  const json = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON;
  if (!json) return initializeApp({ projectId, credential: applicationDefault() }, name);

  const account = JSON.parse(json) as { project_id?: string; client_email?: string; private_key?: string };
  if (account.project_id !== projectId || !account.client_email || !account.private_key) {
    throw new Error("Firebase Admin credentials do not match the configured project.");
  }
  return initializeApp({
    projectId,
    credential: cert({ projectId, clientEmail: account.client_email, privateKey: account.private_key }),
  }, name);
}

export function founderAuth() {
  return getAuth(adminApp());
}

export function adminFirestore() {
  return getFirestore(adminApp());
}
