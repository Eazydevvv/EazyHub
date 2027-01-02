import { CampaignChoice } from "./_components/campaign";
import { LandingMenu } from "./_components/landing-menu";
import { capacityPrices } from "@/lib/product-capacity";
import { ChristmasBanner, ChristmasOfferProvider, LaunchCountdown } from "./launch-countdown";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronDown, Globe2,
  LayoutDashboard, Link2, MessageCircle, Package, Palette, ShoppingBag, Store,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import "./landing.css";
import { CustomerCare } from "./_components/customer-care";
import { EAZY_CUSTOM_STARTING_PRICE_KOBO, EAZY_ORDER_LAUNCH_LIMIT, formatPlanPrice, renewalPlanPrice } from "@/lib/plans";

const url="https://www.geteazyhub.com.ng/";
const title="EazyHub | Create an online store in Nigeria";
const description="Design your storefront, list products, set delivery fees and take WhatsApp orders. Build and preview your shop for free before you publish.";
export const metadata={
  title,description,alternates:{canonical:url},
  openGraph:{title,description,url,siteName:"EazyHub",type:"website",locale:"en_NG",images:[{url:url+"share-card.png",width:1200,height:630,alt:"EazyHub. One link for your shop. Orders on WhatsApp."}]},
  twitter:{card:"summary_large_image",title,description,images:[url+"share-card.png"]}
} satisfies import("next").Metadata;
const brand={"@context":"https://schema.org","@graph":[
  {"@type":"Organization","@id":url+"#organization",name:"EazyHub",url,logo:url+"eazyhub/icon.png",areaServed:"Nigeria"},
  {"@type":"WebSite",name:"EazyHub",url,description,publisher:{"@id":url+"#organization"}}
]};

const steps = [
  { label: "Make it yours", detail: "Add up to ten products and choose the design, colours and type that suit your business.", icon: Palette },
  { label: "Share one shop link", detail: "Put your storefront in your Instagram bio, WhatsApp status or anywhere you already sell.", icon: Link2 },
  { label: "Take orders in WhatsApp", detail: "Customers browse, build a bag and send their order details straight to your WhatsApp.", icon: MessageCircle },
];

const benefits = [
  { label: "A storefront that feels like your business", detail: "Show customers your collection, prices and brand in one place.", icon: Store },
  { label: "A better way to take orders", detail: "Start each WhatsApp conversation with the items and quantities already filled in.", icon: MessageCircle },
  { label: "A link customers can keep", detail: "Give people a permanent address they can save, share and revisit.", icon: Globe2 },
];

const questions = [
  { question: "Can I start setting up my shop today?", answer: "Yes. Create an account, reserve your shop address, and build your catalogue. Preview everything privately before your subscription is confirmed and your shop is published." },
  { question: "How do customers place an order?", answer: "Customers add items to their bag and send a prefilled order to your WhatsApp. You can then confirm availability, delivery and payment in the conversation." },
  { question: "Can I use my shop link on Instagram or WhatsApp?", answer: "Yes. Once your shop is live, put the link in your Instagram bio, share it in WhatsApp chats or post it on any social platform you use." },
  { question: "How do customers pay for an order?", answer: "Arrange payment and delivery directly with your customer in WhatsApp." },
  { question: "Do I need to design the website myself?", answer: "No. EazyHub starts with a storefront suited to your category, using your business details and product photos. You can personalize it with the Design Studio before paying." },
  { question: "What does the Eazy Order launch fee include?", answer: `Your setup payment includes your first 12 months of hosting. After that, renew for ${formatPlanPrice(renewalPlanPrice("eazy-order"))} per year. You choose when to renew; there are no automatic deductions.` },
  { question: "Is the launch offer limited?", answer: `The first ${EAZY_ORDER_LAUNCH_LIMIT} businesses to pay through our launch checkout get ₦10,000 setup. Once those places sell out, new shops pay ₦15,000. Hosting renewal stays ₦6,000 a year.` },
  { question: "Can I use my own domain?", answer: "Yes, customer care can help with a domain you already own or with purchasing one. Registration, renewal and connection fees are separate and quoted before setup." },
  { question: "What if I need a multi-page website?", answer: "Choose Eazy Custom. Tell us what your business needs and we will agree on the design, pages, price, hosting and ongoing maintenance before work starts." },
];

function LandingBrand() {
  return <Link className="landing-brand" href="/" aria-label="EazyHub home">eazyhub<span>.</span></Link>;
}

function StorefrontPreview() {
  return (
    <div className="landing-preview-stage">
      <figure className="landing-preview" aria-label="Preview of the MÉRA Studio demo storefront">
        <div className="landing-preview-browser">
          <span className="landing-preview-dots" aria-hidden="true"><i /><i /><i /></span>
          <span><Link2 aria-hidden="true" size={12} /> MÉRA Studio · Demo</span>
        </div>
        <div className="landing-preview-nav">
          <strong>MÉRA<span>.</span></strong>
          <span><ShoppingBag aria-hidden="true" size={15} /> Bag</span>
        </div>
        <div className="landing-preview-hero">
          <Image
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=880"
            alt=""
            width={880}
            height={500}
            loading="eager"
            sizes="(max-width: 850px) 90vw, 500px"
            unoptimized
          />
          <div>
            <p>EVERYDAY ESSENTIALS</p>
            <span>The everyday<br />collection.</span>
          </div>
        </div>
        <div className="landing-preview-products">
          <div>
            <Image src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400"
              alt="" width={400} height={260} unoptimized />
            <p>Classic Everyday Tee</p><span>₦12,500</span>
          </div>
          <div>
            <Image src="https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=400"
              alt="" width={400} height={260} unoptimized />
            <p>Premium Streetwear Hoodie</p><span>₦28,000</span>
          </div>
        </div>
        <div className="landing-preview-order"><MessageCircle aria-hidden="true" size={15} /> Order on WhatsApp</div>
      </figure>
    </div>
  );
}

export default function LandingPage() {
  return (
    <ChristmasOfferProvider><div className="landing">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(brand)}} />
      <ChristmasBanner />
      <header className="landing-header">
        <div className="landing-wrap landing-nav">
          <LandingBrand />
          <LandingMenu />
          <div className="landing-nav-actions">
            <Link href="/login">Log in</Link>
            <Link href="/signup" className="landing-button landing-button-small">Get started <ArrowRight aria-hidden="true" size={16} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="landing-wrap landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker"><span /> For Nigerian businesses</p>
            <h1 id="landing-title">Your own shop. <em>Orders on WhatsApp.</em></h1>
            <p>Add your products and get a shop link to share. Customers pick what they want and send the full order straight to your WhatsApp.</p>
            <div className="landing-actions">
              <Link href="/signup" className="landing-button">Build my shop <ArrowRight aria-hidden="true" size={19} /></Link>
              <Link href="/demo" className="landing-button landing-button-outline">View demo <ArrowUpRight aria-hidden="true" size={18} /></Link>
            </div>
          </div>
          <StorefrontPreview />
        </section>
        <CampaignChoice />

        <section id="how-it-works" className="landing-band landing-work" aria-labelledby="work-title">
          <div className="landing-wrap">
            <div className="landing-section-intro">
              <p className="landing-kicker"><span /> How it works</p>
              <h2 id="work-title">From your shop link to a WhatsApp order.</h2>
            </div>
            <ol className="landing-step-list">
              {steps.map(({ label, detail, icon: Icon }) => (
                <li key={label}>
                  <Icon aria-hidden="true" className="landing-step-icon" size={25} />
                  <h3>{label}</h3>
                  <p>{detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-wrap landing-benefits" aria-labelledby="benefits-title">
          <div>
            <h2 id="benefits-title">Make it easier to shop with you.</h2>
            <p>Give customers a clear place to browse, whether they find you on Instagram, WhatsApp or through a friend.</p>
            <Link href="/demo" className="landing-text-link">Explore the sample shop <ArrowUpRight aria-hidden="true" size={18} /></Link>
          </div>
          <ul>
            {benefits.map(({ label, detail, icon: Icon }) => (
              <li key={label}>
                <span><Icon aria-hidden="true" size={23} /></span>
                <div><h3>{label}</h3><p>{detail}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <section id="designs" className="landing-wrap landing-designs" aria-labelledby="designs-title">
          <div className="landing-section-intro">
            <p className="landing-kicker"><span /> Storefront designs</p>
            <h2 id="designs-title">Choose a look that suits what you sell.</h2>
            <p>Start with a design tailored to your business category. Customize colours, fonts, product layouts and more.</p>
          </div>
          <div className="landing-design-grid">
            {[
              { personality: "Luxury", name: "MÉRA Studio", image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=420", detail: "Editorial fashion storefront" },
              { personality: "Minimal", name: "Sunday Goods", image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=420", detail: "Product-led basics catalogue" },
              { personality: "Bold", name: "Street Edit", image: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=420", detail: "High-contrast streetwear shop" },
              { personality: "Vibrant", name: "The Fresh Table", image: "https://images.unsplash.com/photo-1556386470-bcdc6a5e9b9e?w=420", detail: "Colourful food storefront example" },
            ].map(({ personality, name, image, detail }) => (
              <figure className="landing-design-example" key={personality} data-look={personality.toLowerCase()}>
                <div className="landing-example-shop">
                  <strong>{name}</strong>
                  <Image src={image} alt="" width={420} height={280} unoptimized />
                </div>
                <figcaption><b>{personality}</b><span>{detail}</span></figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="landing-wrap landing-dashboard-feature" aria-labelledby="dashboard-feature-title">
          <div>
            <p className="landing-kicker"><span /> Merchant dashboard</p>
            <h2 id="dashboard-feature-title">Keep your catalogue ready to share.</h2>
            <ul>
              <li><Package aria-hidden="true" size={19} /> Update prices, photos and availability.</li>
              <li><Palette aria-hidden="true" size={19} /> Test your new look in a private preview.</li>
              <li><MessageCircle aria-hidden="true" size={19} /> Receive the items, sizes and totals in WhatsApp.</li>
            </ul>
          </div>
          <figure className="landing-dashboard-example" aria-label="Illustration of the EazyHub merchant dashboard">
            <div><LayoutDashboard aria-hidden="true" size={19} /> Shop overview</div>
            <p>MÉRA Studio</p>
            <dl>
              <div><dt>Products</dt><dd>4 of 10</dd></div>
              <div><dt>Shop status</dt><dd>Draft</dd></div>
            </dl>
            <span><Palette aria-hidden="true" size={17} /> Storefront design</span>
            <span><ShoppingBag aria-hidden="true" size={17} /> Private shop preview</span>
          </figure>
        </section>

        <section id="pricing" className="landing-band landing-pricing" aria-labelledby="pricing-title">
          <div className="landing-wrap">
            <div className="landing-section-intro">
              <p className="landing-kicker"><span /> Pricing</p>
              <h2 id="pricing-title">Launch your website. Grow your business.</h2>
              <p>Start with an affordable online shop, or work with us on a custom website.</p>
            </div>
            <div className="landing-plans" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 22rem), 1fr))", alignItems: "stretch" }}>
              <article className="landing-plan landing-plan-featured">
                <h3>Eazy Order</h3>
                <LaunchCountdown landing />
                <p>Includes your first 12 months of hosting.</p>
                <ul>
                  {["Eight business-category starter designs", "10 products included, expandable to 100", "Private previews before activation", "Merchant dashboard and sold-out controls", "Shopping cart and WhatsApp ordering", "Business address and social media links", "Your included EazyHub website link", "Optional personal domain setup via Customer Care"].map((feature) => (
                    <li key={feature}><Check aria-hidden="true" size={17} /> {feature}</li>
                  ))}
                </ul>
                <p>Add 10 more products for {formatPlanPrice(capacityPrices[10])} per year. Choose how many packs you need.</p>
                <p><strong>{formatPlanPrice(renewalPlanPrice("eazy-order"))}/year</strong> for hosting renewal after the first year. Domain charges are separate.</p>
                <Link href="/signup" className="landing-button landing-button-light">Build your shop <ArrowRight aria-hidden="true" size={18} /></Link>
              </article>
              <article className="landing-plan">
                <h3>Eazy Custom</h3>
                <p><strong>Professionally designed for your business</strong></p>
                <p className="landing-plan-price">{formatPlanPrice(EAZY_CUSTOM_STARTING_PRICE_KOBO)} <small>from · one-time setup</small></p>
                <p>Tell us what you need. We’ll agree on a tailored website and quotation.</p>
                <ul>
                  {["Personalized website design and branding", "Multiple pages for your business", "Custom sections and features based on your brief", "Personal domain connection support", "Direct communication with our developer"].map((feature) => (
                    <li key={feature}><Check aria-hidden="true" size={17} /> {feature}</li>
                  ))}
                </ul>
                <p>Final cost, hosting, domain and ongoing maintenance are agreed before development.</p>
                <p className="landing-plan-contact"><MessageCircle aria-hidden="true" size={19} /> Quotations via WhatsApp</p>
                <Link href="/pricing/custom" className="landing-button">Plan my custom website <ArrowRight aria-hidden="true" size={18} /></Link>
              </article>
            </div>
          </div>
        </section>

        <section id="faqs" className="landing-wrap landing-faq" aria-labelledby="faq-title">
          <div>
            <p className="landing-kicker"><span /> FAQs</p>
            <h2 id="faq-title">Good to know.</h2>
          </div>
          <div className="landing-faq-list">
            {questions.map(({ question, answer }) => (
              <details key={question}>
                <summary>{question}<ChevronDown aria-hidden="true" size={20} /></summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="landing-wrap landing-cta" aria-labelledby="cta-title">
          <div>
            <ArrowDownRight aria-hidden="true" />
            <h2 id="cta-title">Build first. Go live when you’re ready.</h2>
            <Link href="/signup" className="landing-button">Build my shop <ArrowRight aria-hidden="true" size={19} /></Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-wrap">
          <LandingBrand />
          <p>Storefronts for Nigerian small businesses.</p>
          <nav aria-label="Footer navigation">
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/terms/refunds">Refunds</Link>
            <Link href="/demo">View demo</Link>
            <a href="#pricing">Pricing</a>
            <Link href="/login">Log in</Link>
            <CustomerCare context="choosing a plan or getting started with EazyHub" className="landing-support" label="Need Help?" />
          </nav>
        </div>
      </footer>
    </div></ChristmasOfferProvider>
  );
}
