import { doc, getDocFromServer, serverTimestamp, writeBatch } from "firebase/firestore";
import {
  emptyBusinessLocation, hasBusinessLocation, type PrivateBusinessLocation, type PublicBusinessContact, type SocialLinks,
} from "./contact";

export async function loadBusinessLocation(ownerId: string) {
  const { db } = await import("./firebase");
  const location = await getDocFromServer(doc(db, "businessLocations", ownerId));
  if (!location.exists()) return emptyBusinessLocation;

  const { address, city, state, showAddress } = location.data() as PrivateBusinessLocation;
  return { address, city, state, showAddress };
}

export async function saveBusinessContact(ownerId: string, location: PrivateBusinessLocation, socials: SocialLinks) {
  const { db } = await import("./firebase");
  const { address, city, state, showAddress } = location;
  const visible = { address, city, state };
  const contact: PublicBusinessContact = {
    socials,
    ...(showAddress && hasBusinessLocation(visible) ? { location: visible } : {}),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, "businessLocations", ownerId), { ...location, updatedAt: serverTimestamp() });
  batch.update(doc(db, "businesses", ownerId), { contact, updatedAt: serverTimestamp() });
  await batch.commit();
}
