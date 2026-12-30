"use client";

import type { Business } from "@/lib/business";
import dynamic from "next/dynamic";
import type { User } from "firebase/auth";
import { Image as ImageIcon, Package, Pencil, Plus, Save, Search, Trash2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { withinProductCapacity } from "@/lib/product-capacity";
import { useProductCapacity } from "./use-product-capacity";
import { SIZE_LIMIT, formatNaira, parseNaira, type Product, type ProductInput } from "@/lib/product";
import { addProduct, productErrorMessage, removeProduct, updateProduct } from "@/lib/product-store";
import { PRODUCT_IMAGE_LIMIT, imageUrl, type ShopImage } from "@/lib/shop-image";
import { LoadingCards, RetryNotice, Spinner } from "./brand";
import { ImagePicker } from "./image-picker";
import { WritingAssist } from "./eazy-magic";
import { useProducts } from "./use-products";
import { Workspace } from "./workspace";

function ProductDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog className="merchant-product-dialog" ref={dialog} aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}

export function ProductEditor({ user, product, uploadsEnabled, magicAvailable, onClose }: {
  user: User; product: Product | null; uploadsEnabled: boolean; magicAvailable: boolean; onClose: () => void;
}) {
  const [images, setImages] = useState<ShopImage[]>(product?.images ?? []);
  const [descriptionDraft, setDescriptionDraft] = useState(product?.description ?? "");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (uploading || saving) return;
    const fields = new FormData(event.currentTarget);
    const field = (key: string) => String(fields.get(key) ?? "").trim();
    const name = field("name");
    const category = field("category");
    const description = field("description");
    const priceKobo = parseNaira(field("price"));
    const sizes = [...new Set(field("sizes").split(",").map((size) => size.trim()).filter(Boolean))];

    if (!name || !category || !description) {
      setError("Enter a product name, category and description.");
      return;
    }
    if (priceKobo === null) {
      setError("Enter a price greater than ₦0 with up to two decimal places.");
      return;
    }
    if (sizes.length > SIZE_LIMIT || sizes.some((size) => size.length > 20)) {
      setError("Add up to eight sizes, with no more than 20 characters per size.");
      return;
    }

    const data: ProductInput = { name, category, description, priceKobo, sizes, images, available: fields.get("available") === "yes" };
    setError("");
    setSaving(true);
    try {
      if (product) await updateProduct(user.uid, product.id, data, product.createdAt);
      else await addProduct(user.uid, data);
      onClose();
    } catch (problem) {
      setError(productErrorMessage(problem, "Couldn’t save this product. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ProductDialog title={product ? "Edit product" : "Add a product"} onClose={() => {
      if (!saving && !uploading) onClose();
    }}>
      <form className="merchant-form business-form" onSubmit={save}>
        <div className="merchant-field">
          <label htmlFor="product-name">Product name</label>
          <input id="product-name" name="name" defaultValue={product?.name} maxLength={80} required />
        </div>
        <div className="merchant-field">
          <label htmlFor="product-category">Category</label>
          <input id="product-category" name="category" defaultValue={product?.category} maxLength={50} required />
        </div>
        <div className="merchant-field business-form-wide">
          <label htmlFor="product-description">Description</label>
          <textarea id="product-description" name="description" rows={3} value={descriptionDraft}
            onChange={(event) => setDescriptionDraft(event.target.value)} maxLength={1000} required />
          <WritingAssist user={user} productId={product?.id} target="product" value={descriptionDraft} available={magicAvailable} apply={setDescriptionDraft} />
        </div>
        <div className="merchant-field">
          <label htmlFor="product-price">Price (₦)</label>
          <input id="product-price" name="price" inputMode="decimal" maxLength={11}
            defaultValue={product ? (product.priceKobo / 100).toFixed(2) : undefined} placeholder="12500.00" required />
        </div>
        <div className="merchant-field">
          <label htmlFor="product-sizes">Sizes (optional)</label>
          <input id="product-sizes" name="sizes" defaultValue={product?.sizes.join(", ")}
            placeholder="S, M, L" maxLength={176} aria-describedby="sizes-hint" />
          <p className="merchant-field-hint" id="sizes-hint">Separate sizes with commas.</p>
        </div>
        <div className="merchant-field">
          <label htmlFor="product-status">Availability</label>
          <select id="product-status" name="available" defaultValue={product?.available === false ? "no" : "yes"}>
            <option value="yes">Available</option>
            <option value="no">Sold out</option>
          </select>
        </div>
        <div className="business-form-wide">
          <ImagePicker user={user} kind="product" label="Product photos" images={images} limit={PRODUCT_IMAGE_LIMIT}
            enabled={uploadsEnabled} onChange={setImages} onBusyChange={setUploading} />
        </div>
        {error && <p className="merchant-notice merchant-notice--error business-form-wide" role="alert">{error}</p>}
        <div className="merchant-dialog-actions business-form-wide">
          <button className="merchant-logout" type="button" disabled={saving || uploading} onClick={onClose}>Cancel</button>
          <button className="merchant-button" type="submit" disabled={saving || uploading}>
            {saving ? <Spinner /> : <Save size={18} aria-hidden="true" />} {saving ? "Saving…" : "Save product"}
          </button>
        </div>
      </form>
    </ProductDialog>
  );
}

function ConfirmDelete({ user, product, onClose }: { user: User; product: Product; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await removeProduct(user.uid, product);
      onClose();
    } catch (problem) {
      setError(productErrorMessage(problem, "Couldn’t delete this product. Please try again."));
      setBusy(false);
    }
  }

  return (
    <ProductDialog title="Delete product?" onClose={() => { if (!busy) onClose(); }}>
      <p className="merchant-description">Remove <strong>{product.name}</strong> from your shop?</p>
      {error && <p className="merchant-notice merchant-notice--error" role="alert">{error}</p>}
      <div className="merchant-dialog-actions">
        <button className="merchant-logout" type="button" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="merchant-button merchant-danger" type="button" onClick={remove} disabled={busy}>
          {busy ? <Spinner /> : <Trash2 size={17} aria-hidden="true" />} {busy ? "Deleting…" : "Delete product"}
        </button>
      </div>
    </ProductDialog>
  );
}

const Flyer=dynamic(()=>import("@/app/_orders/flyer"),{ssr:false});
function ProductManager({ user, business, uploadsEnabled, magicAvailable }: { user: User; business:Business; uploadsEnabled: boolean; magicAvailable: boolean }) {
  const [fly,setFly]=useState<Product>();
  const catalog = useProducts(user.uid);
  const capacity = useProductCapacity(user.uid);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Product | null | undefined>();
  const [deleting, setDeleting] = useState<Product>();
  const products = catalog.status === "ready" ? catalog.products : [];
  const query = search.trim().toLowerCase();
  const results = products.filter((product) =>
    `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(query));
  const publishedCount = products.filter(product => withinProductCapacity(product.id, capacity.limit)).length;
  const atLimit = publishedCount >= capacity.limit;
  const hiddenCount = products.length - publishedCount;

  return (
    <main className="merchant-dashboard">
      <header className="merchant-dashboard-intro merchant-page-heading">
        <div>
          <h1>Products</h1>
          {catalog.status === "ready" && <p className="merchant-description">{publishedCount} of {capacity.limit} product slots</p>}
        </div>
        <button className="merchant-button" type="button" disabled={catalog.status !== "ready" || atLimit}
          onClick={() => setEditing(null)}>
          <Plus size={19} aria-hidden="true" /> Add product
        </button>
      </header>

      {catalog.status === "loading" && <LoadingCards label="Loading products" />}
      {catalog.status === "error" && (
        <RetryNotice message={productErrorMessage(catalog.error, "Couldn’t load your products.")} />
      )}
      {catalog.status === "ready" && (
        <>
          {atLimit && <p className="merchant-notice">You’ve reached your product limit. <Link href="/dashboard/billing">Upgrade your product capacity</Link> or delete a product.</p>}
          {hiddenCount > 0 && <p className="merchant-notice">{hiddenCount} saved products are outside your current allowance and are hidden from your public shop. Renew or upgrade in <Link href="/dashboard/billing">Billing</Link> to restore them.</p>}
          {products.length > 0 && (
            <div className="merchant-field merchant-product-search">
              <label htmlFor="product-search">Search products</label>
              <div className="business-input-icon">
                <Search size={18} aria-hidden="true" />
                <input id="product-search" type="search" placeholder="Search by name or category" value={search}
                  onChange={(event) => setSearch(event.target.value)} />
              </div>
            </div>
          )}
          {results.length === 0 ? (
            <section className="merchant-setup">
              <span className="business-feature-icon"><Package size={22} aria-hidden="true" /></span>
              <div>
                <h2>{query ? "No matching products" : "Add your first product"}</h2>
                <p>{query ? "Try a different name or category." : "Add an item with its price to start building your shop collection."}</p>
              </div>
            </section>
          ) : (
            <ul className="merchant-product-grid">
              {results.map((product) => (
                <li className="merchant-product-card" key={product.id}>
                  {product.images[0] ? (
                    <Image src={imageUrl(product.images[0], 460)} alt="" width={460} height={320} unoptimized />
                  ) : <div className="merchant-product-no-photo"><ImageIcon size={29} aria-hidden="true" /></div>}
                  <div className="merchant-product-card-body">
                    <p className="merchant-field-hint">{product.category}</p>
                    <h2>{product.name}</h2>
                    <p>{formatNaira(product.priceKobo)} · {!withinProductCapacity(product.id, capacity.limit) ? "Hidden · outside allowance" : product.available ? "Available" : "Sold out"}</p>
                    {product.available && withinProductCapacity(product.id,capacity.limit)&&<button className="merchant-logout" style={{minHeight:44}} onClick={()=>setFly(product)}><ImageIcon size={16}/> Create flyer</button>}
                    <div className="merchant-dialog-actions">
                      <button type="button" className="merchant-logout" onClick={() => setEditing(product)}
                        aria-label={`Edit ${product.name}`}><Pencil size={16} aria-hidden="true" /> Edit</button>
                      <button type="button" className="merchant-icon-button" onClick={() => setDeleting(product)}
                        aria-label={`Delete ${product.name}`}><Trash2 size={18} aria-hidden="true" /></button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {editing !== undefined && (
        <ProductEditor user={user} product={editing} uploadsEnabled={uploadsEnabled} magicAvailable={magicAvailable} onClose={() => setEditing(undefined)} />
      )}
      {fly && <Flyer business={business} product={fly} onClose={()=>setFly(undefined)}/>}
      {deleting && <ConfirmDelete user={user} product={deleting} onClose={() => setDeleting(undefined)} />}
    </main>
  );
}

export function MerchantProducts({ uploadsEnabled, magicAvailable }: { uploadsEnabled: boolean; magicAvailable: boolean }) {
  return <Workspace>{(user,business) => <ProductManager business={business} user={user} uploadsEnabled={uploadsEnabled} magicAvailable={magicAvailable} />}</Workspace>;
}
