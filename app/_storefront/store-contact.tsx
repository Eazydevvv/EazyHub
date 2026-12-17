import { AtSign, Camera, CirclePlay, Ghost, Globe2, MapPin, MessageCircle, Music2, UsersRound } from "lucide-react";
import { hasBusinessLocation, socialKeys, socialPlatforms } from "@/lib/contact";
import type { StorefrontShop } from "@/lib/storefront";

const icons = {
  instagram: Camera,
  tiktok: Music2,
  facebook: UsersRound,
  x: AtSign,
  snapchat: Ghost,
  youtube: CirclePlay,
  website: Globe2,
};

export function StoreContact({ shop, preview }: { shop: StorefrontShop; preview: boolean }) {
  const location = shop.contact?.location;
  const phone = shop.whatsappNumber.replace(/^\+/, "");
  const phoneIsValid = /^234\d{10}$/.test(phone);
  const links = socialKeys.flatMap((platform) => {
    const href = shop.contact?.socials[platform];
    return href ? [{ platform, href }] : [];
  });

  return (
    <section id="contact" className="shop-wrap shop-contact" aria-labelledby="shop-contact-title">
      <h2 id="shop-contact-title">Contact us</h2>
      <div className="shop-contact-details">
        {phoneIsValid && (preview ? (
          <p className="shop-contact-row"><MessageCircle size={19} aria-hidden="true" /> WhatsApp · +{phone}</p>
        ) : (
          <a className="shop-contact-row" href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={19} aria-hidden="true" /> WhatsApp · +{phone}
          </a>
        ))}
        {location && hasBusinessLocation(location) && (
          <div className="shop-contact-row">
            <MapPin size={19} aria-hidden="true" />
            <address>{[location.address, [location.city, location.state].filter(Boolean).join(", ")].filter(Boolean).join("\n")}</address>
          </div>
        )}
        {links.length > 0 && (
          <ul className="shop-socials" aria-label="Shop social profiles and website">
            {links.map(({ platform, href }) => {
              const Icon = icons[platform];
              return (
                <li key={platform}>
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    <Icon size={18} aria-hidden="true" /> {socialPlatforms[platform]}
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
