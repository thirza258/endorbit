import { useEffect, useState } from "react";
import { useFieldArray, useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Info,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { useCategories } from "../lib/queries";
import { toast } from "../store/toast";
import { CONDITION_LABELS, money } from "../lib/format";
import { ProductImage } from "../components/product/ProductImage";
import { SimulationNotice } from "../components/ui/SimulationNotice";
import type { Product } from "../types";

const optionalAmount = z
  .string()
  .optional()
  .refine((value) => !value || /^\d+(\.\d{1,2})?$/.test(value), "Use a number like 150000");

const schema = z
  .object({
    name: z.string().min(3, "Use at least 3 characters").max(200),
    description: z.string().min(10, "Add at least 10 characters").max(5000),
    category: z.coerce.number().int().positive("Choose a category"),
    brand: z.string().max(120).optional(),
    sku: z.string().max(80).optional(),
    condition: z.enum(["new", "like_new", "good", "fair", "refurbished"]),
    tags: z.string().max(300).optional(),
    price: z
      .string()
      .min(1, "Enter a price")
      .refine((value) => /^\d+(\.\d{1,2})?$/.test(value), "Use a number like 250000")
      .refine((value) => Number(value) > 0, "Price must be greater than zero"),
    original_price: optionalAmount,
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(1_000_000),
    max_per_purchase: z.coerce.number().int().min(1).max(99),
    status: z.enum(["draft", "published", "paused"]),
    variants: z.array(
      z.object({
        option_type: z.enum(["color", "size", "storage", "material", "custom"]),
        option_value: z.string().min(1, "Name the option").max(80),
        sku: z.string().max(80).optional(),
        stock: z.coerce.number().int().min(0).max(1_000_000),
        price_adjustment: z.coerce.number().min(0),
      }),
    ),
    specs: z.array(
      z.object({
        key: z.string().max(60).optional(),
        value: z.string().max(120).optional(),
      }),
    ),
  })
  .refine(
    (values) =>
      !values.original_price || Number(values.original_price) >= Number(values.price),
    { path: ["original_price"], message: "Original price cannot be lower than the price" },
  )
  .refine(
    (values) => {
      const seen = new Set<string>();
      for (const variant of values.variants) {
        const key = `${variant.option_type}:${variant.option_value.trim().toLowerCase()}`;
        if (variant.option_value.trim() && seen.has(key)) return false;
        seen.add(key);
      }
      return true;
    },
    { path: ["variants"], message: "Variant options must be unique" },
  );

type FormValues = z.infer<typeof schema>;

const defaults: FormValues = {
  name: "",
  description: "",
  category: 0,
  brand: "",
  sku: "",
  condition: "new",
  tags: "",
  price: "",
  original_price: "",
  stock: 1,
  max_per_purchase: 10,
  status: "published",
  variants: [],
  specs: [],
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { data: categoryData } = useCategories();
  const [files, setFiles] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: defaults,
  });

  const variants = useFieldArray({ control, name: "variants" });
  const specs = useFieldArray({ control, name: "specs" });

  const productQuery = useQuery<{ product: Product } | Product>({
    queryKey: ["seller-product-edit", id],
    queryFn: async () => (await api.get(`/seller/products/${id}/`)).data,
    enabled: isEdit,
  });
  const existingProduct = productQuery.data as Product | undefined;

  useEffect(() => {
    if (!existingProduct) return;
    reset({
      name: existingProduct.name,
      description: existingProduct.description || "",
      category: existingProduct.category.id,
      brand: existingProduct.brand || "",
      sku: existingProduct.sku || "",
      condition: (existingProduct.condition as FormValues["condition"]) || "new",
      tags: (existingProduct.tags || []).join(", "),
      price: existingProduct.price,
      original_price: existingProduct.original_price || "",
      stock: existingProduct.stock,
      max_per_purchase: existingProduct.max_per_purchase,
      status:
        existingProduct.status === "archived"
          ? "paused"
          : ((existingProduct.status as FormValues["status"]) ?? "draft"),
      variants: (existingProduct.variants || []).map((variant) => ({
        option_type: variant.option_type as FormValues["variants"][number]["option_type"],
        option_value: variant.option_value,
        sku: variant.sku,
        stock: variant.stock,
        price_adjustment: Number(variant.price_adjustment),
      })),
      specs: Object.entries(existingProduct.specs || {}).map(([key, value]) => ({
        key,
        value: String(value),
      })),
    });
  }, [existingProduct, reset]);

  const watchName = watch("name");
  const watchPrice = watch("price");
  const watchCategory = watch("category");
  const watchVariants = watch("variants");
  const categoryName = categoryData?.flat?.find((item) => item.id === Number(watchCategory))?.name;

  const uploadImages = async (productId: number, selected: File[]) => {
    if (!selected.length) return null;
    const formData = new FormData();
    selected.forEach((file) => formData.append("images", file));
    try {
      await api.post(`/seller/products/${productId}/images/`, formData);
      return null;
    } catch (error) {
      return errorMessage(error);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);
    try {
      const tags = values.tags
        ? values.tags.split(",").map((tag: string) => tag.trim()).filter(Boolean)
        : [];
      const specsObject = Object.fromEntries(
        values.specs
          .filter((row: FormValues["specs"][number]) => row.key?.trim())
          .map((row: FormValues["specs"][number]) => [row.key!.trim(), row.value?.trim() || ""]),
      );
      const payload = {
        name: values.name,
        description: values.description,
        category: values.category,
        brand: values.brand || "",
        sku: values.sku || "",
        condition: values.condition,
        tags,
        specs: specsObject,
        price: values.price,
        original_price: values.original_price ? values.original_price : null,
        stock: values.stock,
        max_per_purchase: values.max_per_purchase,
        status: values.status,
        variants: values.variants.map((variant: FormValues["variants"][number]) => ({
          option_type: variant.option_type,
          option_value: variant.option_value,
          sku: variant.sku || "",
          stock: variant.stock,
          price_adjustment: variant.price_adjustment,
        })),
      };

      const response = isEdit
        ? await api.patch(`/seller/products/${id}/`, payload)
        : await api.post("/seller/products/create/", payload);
      const productId = response.data.id;

      const uploadError = await uploadImages(productId, files);
      setFiles([]);
      if (uploadError) {
        toast.error(`Listing saved, but images failed: ${uploadError}`);
      } else {
        toast.success(isEdit ? "Listing updated." : "Listing published to the marketplace.");
      }
      navigate("/seller/products");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  });

  const deleteProduct = async () => {
    if (!id) return;
    if (!confirm("Delete this listing? Historical orders keep their snapshots, but the listing will disappear.")) return;
    setDeleting(true);
    try {
      await api.delete(`/seller/products/${id}/`);
      toast.success("Listing deleted.");
      navigate("/seller/products");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const removeExistingImage = async (imageId: number) => {
    try {
      await api.delete(`/seller/products/${id}/images/${imageId}/`);
      await productQuery.refetch();
      toast.success("Image removed.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const makePrimary = async (imageId: number) => {
    try {
      await api.patch(`/seller/products/${id}/images/${imageId}/`, { is_primary: true });
      await productQuery.refetch();
      toast.success("Primary image updated.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const reorderImage = async (imageId: number, direction: -1 | 1) => {
    const images = existingProduct?.images ?? [];
    const index = images.findIndex((image) => image.id === imageId);
    const target = images[index + direction];
    if (!target) return;
    try {
      await Promise.all([
        api.patch(`/seller/products/${id}/images/${imageId}/`, {
          sort_order: target.sort_order,
        }),
        api.patch(`/seller/products/${id}/images/${target.id}/`, {
          sort_order: images[index].sort_order,
        }),
      ]);
      await productQuery.refetch();
      toast.success("Image order updated.");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const invalid = incoming.find((file) => file.size > 5 * 1024 * 1024);
    if (invalid) {
      toast.error(`${invalid.name} is larger than 5 MB.`);
      return;
    }
    setFiles((current) => [...current, ...incoming].slice(0, Math.max(0, 8 - (existingProduct?.images?.length ?? 0))));
  };

  if (isEdit && productQuery.isLoading) {
    return (
      <div className="container-page py-16">
        <div className="skeleton mx-auto h-10 w-64" />
        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="skeleton h-[600px]" />
          <div className="skeleton h-80" />
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <Link to="/seller/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> My listings
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{isEdit ? "Edit listing" : "New listing"}</p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {isEdit ? "Update your product" : "Publish a product to the marketplace"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">
            Your listing is visible to every visitor. Guests can publish too, subject to
            rate limits and moderation.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="mt-5 grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Product information</h2>
            <div className="mt-4 space-y-3">
              <Field label="Product name" error={errors.name?.message}>
                <input {...register("name")} className="input" placeholder="e.g. Aurora Mechanical Keyboard" />
              </Field>
              <Field label="Description" error={errors.description?.message}>
                <textarea {...register("description")} rows={5} className="input resize-none" placeholder="Describe the condition, what's included, and why someone should buy it." />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Category" error={errors.category?.message}>
                  <select {...register("category", { valueAsNumber: true })} className="input">
                    <option value={0}>Choose a category</option>
                    {(categoryData?.flat ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Condition" error={errors.condition?.message}>
                  <select {...register("condition")} className="input">
                    {Object.entries(CONDITION_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Brand (optional)" error={errors.brand?.message}>
                  <input {...register("brand")} className="input" placeholder="Aurora" />
                </Field>
                <Field label="SKU (optional)" error={errors.sku?.message}>
                  <input {...register("sku")} className="input" placeholder="AUR-KB-01" />
                </Field>
              </div>
              <Field label="Tags (comma separated)" error={errors.tags?.message} hint="Tags help buyers discover your listing through search.">
                <input {...register("tags")} className="input" placeholder="mechanical keyboard, wireless, programming" />
              </Field>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-base font-bold">Pricing</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Selling price (IDR)" error={errors.price?.message}>
                <input {...register("price")} inputMode="numeric" className="input" placeholder="850000" />
              </Field>
              <Field label="Original price (optional)" error={errors.original_price?.message} hint="Shown struck through to indicate a discount.">
                <input {...register("original_price")} inputMode="numeric" className="input" placeholder="1100000" />
              </Field>
            </div>
            <p className="mt-2 text-[10px] text-ink-400">
              Prices are simulated. The backend recalculates discounts and totals at checkout.
            </p>
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Inventory & variants</h2>
                <p className="mt-0.5 text-[11px] text-ink-400">
                  {watchVariants.length > 0
                    ? "Stock is derived from the sum of variant stock."
                    : "Set available quantity and per-order limits."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => variants.append({ option_type: "color", option_value: "", stock: 1, price_adjustment: 0, sku: "" })}
                className="btn-secondary btn-sm"
              >
                <Plus className="h-3.5 w-3.5" /> Variant
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Available stock" error={errors.stock?.message}>
                <input {...register("stock", { valueAsNumber: true })} type="number" min={0} className="input" disabled={watchVariants.length > 0} />
              </Field>
              <Field label="Max per simulated order" error={errors.max_per_purchase?.message}>
                <input {...register("max_per_purchase", { valueAsNumber: true })} type="number" min={1} max={99} className="input" />
              </Field>
            </div>

            {watchVariants.length > 0 ? (
              <div className="mt-4 space-y-2">
                {variants.fields.map((field, index) => (
                  <div key={field.id} className="rounded-2xl border border-ink-100 bg-cream/40 p-3">
                    <div className="grid gap-2 sm:grid-cols-[0.8fr_1.3fr_0.6fr_0.7fr_auto]">
                      <select {...register(`variants.${index}.option_type`)} className="input !px-2.5 !py-1.5 text-xs">
                        {["color", "size", "storage", "material", "custom"].map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                      <input {...register(`variants.${index}.option_value`)} className="input !px-2.5 !py-1.5 text-xs" placeholder="Value (e.g. Black)" />
                      <input {...register(`variants.${index}.stock`, { valueAsNumber: true })} type="number" min={0} className="input !px-2.5 !py-1.5 text-xs" placeholder="Stock" aria-label="Variant stock" />
                      <input {...register(`variants.${index}.price_adjustment`, { valueAsNumber: true })} type="number" min={0} className="input !px-2.5 !py-1.5 text-xs" placeholder="+Price" aria-label="Variant price adjustment" />
                      <button type="button" onClick={() => variants.remove(index)} className="rounded-xl p-2 text-ink-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove variant">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {errors.variants?.[index]?.option_value ? (
                      <p className="mt-1 text-[10px] font-medium text-red-600">{errors.variants[index]?.option_value?.message}</p>
                    ) : null}
                  </div>
                ))}
                {errors.variants?.message ? (
                  <p className="text-[10px] font-medium text-red-600">{errors.variants.message}</p>
                ) : null}
              </div>
            ) : null}
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Images</h2>
                <p className="mt-0.5 text-[11px] text-ink-400">Up to 8 images, 5 MB each. JPEG, PNG, WebP or GIF.</p>
              </div>
              <span className="chip">{existingProduct?.images?.length ?? 0} saved · {files.length} new</span>
            </div>

            {existingProduct?.images?.length ? (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {existingProduct.images.map((image) => (
                  <div key={image.id} className="group relative overflow-hidden rounded-xl border border-ink-100">
                    <img src={image.url} alt={image.alt} className="aspect-square w-full object-cover" />
                    {image.is_primary ? (
                      <span className="absolute left-1 top-1 rounded-full bg-brand-500 px-1.5 py-0.5 text-[8px] font-bold text-white">Primary</span>
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-ink-950/60 p-1 opacity-0 backdrop-blur transition group-hover:opacity-100">
                      <button type="button" onClick={() => reorderImage(image.id, -1)} disabled={existingProduct.images?.[0]?.id === image.id} className="rounded-full bg-white p-1 text-ink-700 disabled:opacity-30" title="Move earlier">
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <button type="button" onClick={() => reorderImage(image.id, 1)} disabled={existingProduct.images?.[existingProduct.images.length - 1]?.id === image.id} className="rounded-full bg-white p-1 text-ink-700 disabled:opacity-30" title="Move later">
                        <ChevronDown className="h-3 w-3" />
                      </button>
                      {!image.is_primary ? (
                        <button type="button" onClick={() => makePrimary(image.id)} className="rounded-full bg-white p-1 text-ink-700" title="Make primary">
                          <Star className="h-3 w-3" />
                        </button>
                      ) : null}
                      <button type="button" onClick={() => removeExistingImage(image.id)} className="rounded-full bg-white p-1 text-red-600" title="Delete image">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 bg-cream/40 px-4 py-8 text-center transition hover:border-brand-300 hover:bg-brand-50/40">
              <UploadCloud className="h-7 w-7 text-brand-500" />
              <span className="text-xs font-bold text-ink-800">Click to choose images</span>
              <span className="text-[10px] text-ink-400">Uploads happen when you save</span>
              <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
            </label>
            {files.length ? (
              <ul className="mt-3 space-y-1.5">
                {files.map((file, index) => (
                  <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 rounded-lg bg-cream px-3 py-2 text-[11px]">
                    <span className="flex items-center gap-2 truncate"><ImagePlus className="h-3.5 w-3.5 text-brand-500" /> {file.name}</span>
                    <button type="button" onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="text-ink-400 hover:text-red-600" aria-label="Remove selected image">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-bold">Specifications</h2>
                <p className="mt-0.5 text-[11px] text-ink-400">Optional key/value details shown on the product page.</p>
              </div>
              <button type="button" onClick={() => specs.append({ key: "", value: "" })} className="btn-secondary btn-sm">
                <Plus className="h-3.5 w-3.5" /> Row
              </button>
            </div>
            {specs.fields.length ? (
              <div className="mt-4 space-y-2">
                {specs.fields.map((field, index) => (
                  <div key={field.id} className="flex gap-2">
                    <input {...register(`specs.${index}.key`)} className="input !py-2 text-xs" placeholder="Label (e.g. Battery)" />
                    <input {...register(`specs.${index}.value`)} className="input !py-2 text-xs" placeholder="Value (e.g. 40 hours)" />
                    <button type="button" onClick={() => specs.remove(index)} className="rounded-xl px-2 text-ink-400 hover:text-red-600" aria-label="Remove specification">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-cream px-3 py-2 text-[10px] text-ink-400">
                Add rows for dimensions, materials, battery life, etc.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32">
          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Listing status</h2>
            <div className="mt-3 space-y-2">
              {[
                ["published", "Published", "Visible to every marketplace visitor."],
                ["draft", "Draft", "Only you can see it until you publish."],
                ["paused", "Paused", "Hidden from discovery, kept for later."],
              ].map(([value, label, help]) => (
                <label key={value} className={`flex cursor-pointer gap-2 rounded-xl border p-2.5 ${watch("status") === value ? "border-brand-400 bg-brand-50/50" : "border-ink-200"}`}>
                  <input type="radio" value={value} {...register("status")} className="mt-0.5 accent-brand-500" />
                  <span>
                    <span className="block text-xs font-bold text-ink-900">{label}</span>
                    <span className="block text-[10px] text-ink-400">{help}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="font-display text-base font-bold">Live preview</h2>
            <div className="mt-3 overflow-hidden rounded-2xl border border-ink-100">
              <ProductImage src={files.length ? URL.createObjectURL(files[0]) : existingProduct?.cover_image} alt={watchName || "Product preview"} className="aspect-[4/3] w-full" />
              <div className="p-3">
                <p className="text-[9px] font-bold uppercase tracking-wide text-brand-600">{categoryName || "Category"}</p>
                <p className="mt-0.5 line-clamp-2 min-h-8 text-xs font-bold text-ink-900">{watchName || "Your product name"}</p>
                <p className="mt-1 text-sm font-extrabold text-ink-900">{watchPrice ? money(watchPrice) : "Rp0"}</p>
              </div>
            </div>
          </div>

          <SimulationNotice compact text="Endorbit listings, prices and purchases are simulated. Do not publish prohibited or misleading content." />

          <div className="space-y-2">
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isEdit ? "Save changes" : "Publish listing"}
            </button>
            <Link to="/seller/products" className="btn-secondary w-full">Cancel</Link>
            {isEdit ? (
              <button type="button" onClick={deleteProduct} disabled={deleting} className="btn-ghost w-full text-red-600 hover:bg-red-50">
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete listing
              </button>
            ) : null}
          </div>

          <div className="rounded-xl border border-ink-100 bg-white p-3 text-[10px] leading-relaxed text-ink-400">
            <p className="flex items-center gap-1.5 font-bold text-ink-600"><Info className="h-3 w-3" /> Guest sellers</p>
            <p className="mt-1">Up to 15 active listings and 20 per day. Register to remove those limits and keep your storefront permanently.</p>
          </div>
        </aside>
      </form>
    </div>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className="label">{label}</span>
      {children}
      {error ? <p className="mt-1 text-[10px] font-semibold text-red-600">{error}</p> : null}
      {!error && hint ? <p className="mt-1 text-[10px] text-ink-400">{hint}</p> : null}
    </div>
  );
}