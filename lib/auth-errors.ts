import { FirebaseError } from "firebase/app";

export function authErrorCode(error: unknown) {
  return error instanceof FirebaseError ? error.code : undefined;
}

export function authErrorMessage(error: unknown, fallback: string) {
  switch (authErrorCode(error)) {
    case "auth/invalid-credential":
    case "auth/invalid-login-credentials":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "The email or password is incorrect.";
    case "auth/email-already-in-use":
      return "An account already uses this email. Log in or reset your password.";
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/weak-password":
      return "Choose a stronger password. Try a longer mix of letters, numbers and symbols.";
    case "auth/password-does-not-meet-requirements":
      return "Try a longer password with uppercase and lowercase letters, numbers and symbols.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/too-many-requests":
      return "There have been too many attempts. Wait a moment and try again.";
    case "auth/network-request-failed":
      return "Check your internet connection and try again.";
    default:
      return fallback;
  }
}
