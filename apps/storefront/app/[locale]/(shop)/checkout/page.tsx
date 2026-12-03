"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { useCart } from "@/context/cart-context";
import { useCurrency } from "@/context/currency-context";
import { api, ApiError } from "@/lib/api/client";
import { mediaUrl } from "@/lib/media-url";
import type {
  ApiAddress,
  ApiAppliedCoupon,
  ApiCartItem,
  ApiCountry,
  ApiCreatePaymentResponse,
  ApiPaymentMethodInfo,
  ApiProfile,
  ApiShippingMethod,
  ApiTaxPreview,
  ApiRegion,
} from "@/lib/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link, useRouter } from "@/i18n/navigation";
import { isSafeExternalUrl } from "@/lib/url-safety";
import { uuidv4 } from "@/lib/utils";

const EMPTY_ADDRESS_FORM = {
  full_name: "",
  phone: "",
  address_line: "",
  city: "",
  postal_code: "",
  country_code: "",
  region_code: "",
  vat_id: "",
};

/**
 * Full checkout: pick or create a shipping address (shipping quotes are
 * country-driven), choose shipping + payment methods, then place the order
 * (idempotent) and start a payment — manual stays on-site, hosted-checkout
 * methods (e.g. Stripe) redirect away and finish on /payment/return.
 */
export default function CheckoutPage() {
  const t = useTranslations("checkout.checkout");
  const tCommon = useTranslations("shared.common");
  const tLayout = useTranslations("shared.layout");
  const format = useFormatter();
  const { status, token } = useAuth();
  const { currency, base, isBase, convert } = useCurrency();
  const { refresh } = useCart();
  const router = useRouter();

  const [cartItems, setCartItems] = useState<ApiCartItem[]>([]);
  const [addresses, setAddresses] = useState<ApiAddress[]>([]);
  const [countries, setCountries] = useState<ApiCountry[]>([]);
  const [regions, setRegions] = useState<ApiRegion[]>([]);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addressForm, setAddressForm] = useState({ ...EMPTY_ADDRESS_FORM });
  const [methods, setMethods] = useState<ApiShippingMethod[]>([]);
  const [methodId, setMethodId] = useState<number | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<ApiPaymentMethodInfo[]>(
    [],
  );
  const [paymentMethod, setPaymentMethod] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<ApiAppliedCoupon | null>(null);
  const [taxPreview, setTaxPreview] = useState<ApiTaxPreview | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponPending, setCouponPending] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?next=/checkout");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated" || !token) return;
    void (async () => {
      try {
        const [items, savedAddresses, countryList, profile, payableMethods, coupon] =
          await Promise.all([
            api.get<ApiCartItem[]>("/cart/user/cart-items", { token }),
            api.get<ApiAddress[]>("/user/user/addresses", { token }),
            api.get<ApiCountry[]>("/core/public/countries"),
            // A missing profile row must not fail checkout; it only pre-fills
            // the address form's name.
            api.get<ApiProfile>("/user/user/profile", { token }).catch(() => null),
            api.get<ApiPaymentMethodInfo[]>("/payment/user/methods", { token }),
            // Applied coupon + server-computed discount; the backend
            // self-heals codes invalidated since they were applied
            api.get<ApiAppliedCoupon>("/cart/user/cart/coupon", { token }).catch(() => null),
          ]);
        setCartItems(items);
        setAddresses(savedAddresses);
        setCountries(countryList);
        setPaymentMethods(payableMethods);
        setAppliedCoupon(coupon);
        setPaymentMethod(
          payableMethods.length > 0 ? payableMethods[0].method : null,
        );
        if (profile?.full_name) {
          const name = profile.full_name;
          setAddressForm((form) => ({ ...form, full_name: name }));
        }
        const preferred =
          savedAddresses.find((address) => address.is_default) ??
          savedAddresses[0];
        if (preferred) {
          setAddressId(preferred.id);
        } else {
          setShowAddressForm(true);
        }
      } catch (cause) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : tCommon("messages.error.general"),
        );
      }
    })();
  }, [status, token, tCommon]);

  const loadMethods = useCallback(
    async (chosenAddressId: number) => {
      try {
        const quotes = await api.get<ApiShippingMethod[]>(
          `/shipping/user/methods?address_id=${chosenAddressId}`,
          { token },
        );
        setMethods(quotes);
        setMethodId(quotes.length > 0 ? quotes[0].id : null);
        setError(null);
      } catch (cause) {
        // Drop any quotes from a previously selected address, or an order
        // could be placed with a method quoted for another country
        setMethods([]);
        setMethodId(null);
        setError(
          cause instanceof ApiError
            ? cause.message
            : tCommon("messages.error.general"),
        );
      }
    },
    [token, tCommon],
  );

  // Advisory tax figure from the same calculator the order charges with;
  // refreshed whenever the address, method or coupon changes the base.
  const loadTaxPreview = useCallback(
    async (chosenAddressId: number, chosenMethodId: number | null) => {
      try {
        const query = new URLSearchParams({ address_id: String(chosenAddressId) });
        if (chosenMethodId !== null) {
          query.set("shipping_method_id", String(chosenMethodId));
        }
        const preview = await api.get<ApiTaxPreview>(
          `/cart/user/cart/tax-preview?${query.toString()}`,
          { token },
        );
        setTaxPreview(preview);
        setError(null);
      } catch {
        // Preview only — an unavailable figure shows as "—" and the server
        // still computes the authoritative tax at order placement
        setTaxPreview(null);
      }
    },
    [token],
  );

  useEffect(() => {
    if (addressId !== null) {
      // See cart page: fetch-on-change effect, setState only in the async
      // continuation.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadMethods(addressId);
      void loadTaxPreview(addressId, methodId);
    }
  }, [addressId, methodId, appliedCoupon, loadMethods, loadTaxPreview]);

  // Regions for a country (gap-C1a): loaded on country change; empty
  // for countries without seeded regions (no select rendered).
  const loadRegionOptions = async (countryCode: string) => {
    if (!countryCode) {
      setRegions([]);
      return;
    }
    try {
      setRegions(
        await api.get<ApiRegion[]>(
          `/core/public/regions?country_code=${countryCode}`,
        ),
      );
    } catch {
      setRegions([]);
    }
  };

  const onCreateAddress = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const created = await api.post<ApiAddress>(
        "/user/user/addresses",
        {
          ...addressForm,
          ...(addressForm.region_code ? {} : { region_code: null }),
          ...(addressForm.vat_id ? {} : { vat_id: null }),
          type: "shipping",
          is_default: addresses.length === 0,
        },
        { token },
      );
      setAddresses((previous) => [...previous, created]);
      setAddressId(created.id);
      setShowAddressForm(false);
      setAddressForm({ ...EMPTY_ADDRESS_FORM });
    } catch (cause) {
      if (cause instanceof ApiError && cause.errors) {
        const first = Object.values(cause.errors).flat()[0];
        setError(first ?? cause.message);
      } else {
        setError(
          cause instanceof ApiError
            ? cause.message
            : tCommon("messages.error.general"),
        );
      }
    } finally {
      setPending(false);
    }
  };

  const selectedAddress = useMemo(
    () => addresses.find((address) => address.id === addressId) ?? null,
    [addresses, addressId],
  );
  const selectedMethod = useMemo(
    () => methods.find((method) => method.id === methodId) ?? null,
    [methods, methodId],
  );

  const subtotal = cartItems.reduce(
    (sum, item) => sum + Number(item.price_snapshot) * item.quantity,
    0,
  );
  // Server-authoritative discount (recomputed by the backend on every
  // read, re-validated again at order placement) — like the shipping quote
  const discount = appliedCoupon?.coupon ? Number(appliedCoupon.discount_amount) : 0;
  const shippingCost = selectedMethod?.price ?? 0;
  const taxAmount = taxPreview ? Number(taxPreview.tax_amount) : 0;
  const total = subtotal - discount + shippingCost + taxAmount;



  const onApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code || couponPending) return;
    setCouponPending(true);
    setCouponError(null);
    try {
      const applied = await api.post<ApiAppliedCoupon>(
        "/cart/user/cart/coupon",
        { code },
        { token },
      );
      setAppliedCoupon(applied);
      setCouponInput("");
      if (applied.coupon) {
        toast.success(t("coupon.messages.applied", { code: applied.coupon.code }));
      }
    } catch (cause) {
      setCouponError(
        cause instanceof ApiError
          ? cause.message
          : tCommon("messages.error.general"),
      );
    } finally {
      setCouponPending(false);
    }
  };

  const onRemoveCoupon = async () => {
    if (!appliedCoupon?.coupon || couponPending) return;
    setCouponPending(true);
    setCouponError(null);
    try {
      await api.delete("/cart/user/cart/coupon", { token });
      setAppliedCoupon({ coupon: null, discount_amount: "0.00" });
    } catch (cause) {
      setCouponError(
        cause instanceof ApiError
          ? cause.message
          : tCommon("messages.error.general"),
      );
    } finally {
      setCouponPending(false);
    }
  };

  const onPlaceOrder = async () => {
    if (addressId === null || methodId === null) return;
    setPending(true);
    setError(null);
    try {
      // Idempotency guards against double-submits creating two orders
      const idempotencyKey = uuidv4();
      const { order_code: orderCode } = await api.post<{ order_code: string }>(
        "/cart/user/checkout",
        {
          address_id: addressId,
          shipping_method_id: methodId,
          // Snapshot what the customer saw; charging stays in the base
          // currency and the server resolves the rate itself
          ...(isBase ? {} : { display_currency: currency.code }),
        },
        { token, headers: { "X-Idempotency-Key": idempotencyKey } },
      );
      const payment = await api.post<ApiCreatePaymentResponse>(
        "/payment/user/process",
        { order_code: orderCode, method: paymentMethod ?? "manual" },
        { token },
      );
      if (payment.payment_url) {
        // Hosted checkout (e.g. Stripe): settlement happens via the gateway
        // webhook; the return page takes over after the redirect. Only https
        // (or localhost gateways in dev) — a misconfigured payment driver
        // must not silently send customers to an attacker host.
        if (!isSafeExternalUrl(payment.payment_url)) {
          setError(tCommon("messages.error.general"));
          return;
        }
        window.location.assign(payment.payment_url);
        return;
      }
      setPlacedOrder(orderCode);
      // The backend emptied the cart at checkout; sync the shared cart context
      // (header badge, cart page). Best-effort — a failure here must not hide
      // the success panel for an order that was already placed.
      void refresh().catch(() => {});
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : tCommon("messages.error.general"),
      );
    } finally {
      setPending(false);
    }
  };

  if (status !== "authenticated" || !token) {
    return (
      <section className="mx-auto max-w-7xl px-6 py-24 text-center">
        <p className="text-base text-secondary-text rtl:normal-case rtl:tracking-normal">
          {tCommon("messages.info.loading")}
        </p>
      </section>
    );
  }

  if (placedOrder !== null) {
    return (
      <section className="mx-auto max-w-2xl px-6 py-24 text-center">
        <h1 className="text-3xl font-bold text-foreground rtl:normal-case rtl:tracking-normal">
          {t("success.texts.title")}
        </h1>
        <p className="mt-4 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
          {t("success.texts.order_number", { code: placedOrder })}
        </p>
        <p className="mt-2 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
          {t("success.texts.description")}
        </p>
        <Link
          href="/products"
          className="mt-10 inline-flex h-12 items-center justify-center rounded-default bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 rtl:normal-case rtl:tracking-normal"
        >
          {t("success.actions.continue_shopping")}
        </Link>
      </section>
    );
  }

  return (
    <>
      <nav
        aria-label={tLayout("breadcrumb.labels.navigation")}
        className="border-b border-border-light bg-muted"
      >
        <ol className="mx-auto flex max-w-7xl items-center gap-2 px-6 py-4 text-sm text-secondary-text">
          <li>
            <Link
              href="/"
              className="transition-colors hover:text-accent rtl:normal-case rtl:tracking-normal"
            >
              {tLayout("breadcrumb.links.home")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-medium text-foreground rtl:normal-case rtl:tracking-normal">
            {t("texts.title")}
          </li>
        </ol>
      </nav>

      <section className="mx-auto max-w-7xl px-6 py-12">
        <h1 className="text-3xl font-bold text-foreground rtl:normal-case rtl:tracking-normal">
          {t("texts.title")}
        </h1>

        {cartItems.length === 0 ? (
          <div className="mt-8 text-center">
            <p className="text-base text-foreground rtl:normal-case rtl:tracking-normal">
              {t("texts.empty_cart")}
            </p>
            <Link
              href="/products"
              className="mt-6 inline-flex h-12 items-center justify-center rounded-default bg-primary px-8 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 rtl:normal-case rtl:tracking-normal"
            >
              {t("success.actions.continue_shopping")}
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-12 lg:grid-cols-[1fr_420px]">
            <div className="space-y-10">
              {/* Address */}
              <div>
                <h2 className="text-lg font-semibold text-foreground rtl:normal-case rtl:tracking-normal">
                  {t("address.texts.title")}
                </h2>

                {addresses.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {addresses.map((address) => (
                      <label
                        key={address.id}
                        className="flex cursor-pointer items-start gap-3 rounded-default border border-border px-4 py-4 transition-colors hover:bg-muted"
                      >
                        <input
                          type="radio"
                          name="address"
                          checked={addressId === address.id}
                          onChange={() => setAddressId(address.id)}
                          className="mt-1 size-4 accent-accent"
                        />
                        <span className="text-sm text-foreground rtl:normal-case rtl:tracking-normal">
                          <span className="block font-medium">
                            {address.full_name}
                          </span>
                          <span className="mt-1 block text-secondary-text">
                            {address.address_line}، {address.city}،{" "}
                            {address.country_code}
                            {address.postal_code
                              ? `، ${address.postal_code}`
                              : ""}
                          </span>
                          <span className="mt-1 block text-secondary-text">
                            {address.phone}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                ) : null}

                {addresses.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setShowAddressForm((value) => !value)}
                    className="mt-3 text-sm font-medium text-accent hover:underline rtl:normal-case rtl:tracking-normal"
                  >
                    {t("address.actions.new")}
                  </button>
                ) : null}

                {showAddressForm ? (
                  <form
                    className="mt-4 grid grid-cols-1 gap-4 rounded-default border border-border-light p-4 sm:grid-cols-2"
                    onSubmit={onCreateAddress}
                  >
                    <Input
                      required
                      label={t("address.labels.full_name")}
                      placeholder={t("address.placeholders.full_name")}
                      value={addressForm.full_name}
                      onChange={(event) =>
                        setAddressForm((form) => ({
                          ...form,
                          full_name: event.target.value,
                        }))
                      }
                    />
                    <Input
                      required
                      type="tel"
                      label={t("address.labels.phone")}
                      placeholder={t("address.placeholders.phone")}
                      value={addressForm.phone}
                      onChange={(event) =>
                        setAddressForm((form) => ({
                          ...form,
                          phone: event.target.value,
                        }))
                      }
                    />
                    <div className="sm:col-span-2">
                      <Input
                        required
                        label={t("address.labels.address_line")}
                        placeholder={t("address.placeholders.address_line")}
                        value={addressForm.address_line}
                        onChange={(event) =>
                          setAddressForm((form) => ({
                            ...form,
                            address_line: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <Input
                      required
                      label={t("address.labels.city")}
                      placeholder={t("address.placeholders.city")}
                      value={addressForm.city}
                      onChange={(event) =>
                        setAddressForm((form) => ({
                          ...form,
                          city: event.target.value,
                        }))
                      }
                    />
                    <Input
                      label={t("address.labels.postal_code")}
                      placeholder={t("address.placeholders.postal_code")}
                      value={addressForm.postal_code}
                      onChange={(event) =>
                        setAddressForm((form) => ({
                          ...form,
                          postal_code: event.target.value,
                        }))
                      }
                    />
                    <div>
                      <label
                        htmlFor="country"
                        className="mb-2 block text-sm text-secondary-text rtl:normal-case rtl:tracking-normal"
                      >
                        {t("address.labels.country")}
                      </label>
                      <select
                        id="country"
                        required
                        value={addressForm.country_code}
                        onChange={(event) => {
                          setAddressForm((form) => ({
                            ...form,
                            country_code: event.target.value,
                            region_code: "",
                          }));
                          void loadRegionOptions(event.target.value);
                        }}
                        className="h-14 w-full rounded-default border border-border bg-background px-4 text-base text-foreground focus:border-primary focus:outline-none"
                      >
                        <option value="">
                          {tCommon("form.placeholders.select")}
                        </option>
                        {countries.map((country) => (
                          <option key={country.id} value={country.code}>
                            {country.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="vat_id"
                        className="mb-2 block text-sm text-secondary-text rtl:normal-case rtl:tracking-normal"
                      >
                        {t("address.labels.vat_id")}
                      </label>
                      <input
                        id="vat_id"
                        type="text"
                        value={addressForm.vat_id}
                        onChange={(event) =>
                          setAddressForm((form) => ({
                            ...form,
                            vat_id: event.target.value,
                          }))
                        }
                        className="h-14 w-full rounded-default border border-border bg-background px-4 text-base text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                    {regions.length > 0 ? (
                      <div>
                        <label
                          htmlFor="region"
                          className="mb-2 block text-sm text-secondary-text rtl:normal-case rtl:tracking-normal"
                        >
                          {t("address.labels.region")}
                        </label>
                        <select
                          id="region"
                          value={addressForm.region_code}
                          onChange={(event) =>
                            setAddressForm((form) => ({
                              ...form,
                              region_code: event.target.value,
                            }))
                          }
                          className="h-14 w-full rounded-default border border-border bg-background px-4 text-base text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="">
                            {tCommon("form.placeholders.select")}
                          </option>
                          {regions.map((region) => (
                            <option key={region.code} value={region.code}>
                              {region.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <div className="flex items-end">
                      <Button type="submit" variant="primary" fullWidth={false}>
                        {t("address.actions.save")}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </div>

              {/* Shipping method */}
              <div>
                <h2 className="text-lg font-semibold text-foreground rtl:normal-case rtl:tracking-normal">
                  {t("shipping_method.texts.title")}
                </h2>
                {selectedAddress === null ? (
                  <p className="mt-4 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
                    {t("shipping_method.texts.select_address_first")}
                  </p>
                ) : methods.length === 0 && !error ? (
                  <p className="mt-4 text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
                    {t("shipping_method.texts.none_available")}
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {methods.map((method) => (
                      <label
                        key={method.id}
                        className="flex cursor-pointer items-center justify-between gap-4 rounded-default border border-border px-4 py-4 transition-colors hover:bg-muted"
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shipping"
                            checked={methodId === method.id}
                            onChange={() => setMethodId(method.id)}
                            className="size-4 accent-accent"
                          />
                          <span className="text-sm font-medium text-foreground rtl:normal-case rtl:tracking-normal">
                            {method.name}
                          </span>
                        </span>
                        <span className="text-sm font-medium text-foreground">
                          {format.number(convert(method.price), "price")}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Payment */}
              <div>
                <h2 className="text-lg font-semibold text-foreground rtl:normal-case rtl:tracking-normal">
                  {t("payment.texts.title")}
                </h2>
                <div className="mt-4 space-y-3">
                  {paymentMethods.length === 0 ? (
                    <p className="rounded-default border border-border px-4 py-4 text-sm text-secondary-text">
                      {t("payment.texts.empty")}
                    </p>
                  ) : (
                    paymentMethods.map((info) => {
                      // Extension-registered methods have no built-in
                      // translation: fall back to the raw slug instead of
                      // rendering the key path.
                      const labelKey = `payment.methods.${info.method}.label`;
                      const descriptionKey = `payment.methods.${info.method}.description`;
                      const label = t.has(labelKey) ? t(labelKey) : info.method;
                      const description = t.has(descriptionKey)
                        ? t(descriptionKey)
                        : "";

                      return (
                        <label
                          key={info.method}
                          className="flex cursor-pointer items-start gap-3 rounded-default border border-border px-4 py-4 transition-colors hover:bg-muted"
                        >
                          <input
                            type="radio"
                            name="payment"
                            checked={paymentMethod === info.method}
                            onChange={() => setPaymentMethod(info.method)}
                            className="mt-1 size-4 accent-accent"
                          />
                          <span className="text-sm text-foreground rtl:normal-case rtl:tracking-normal">
                            <span className="block font-medium">{label}</span>
                            {description ? (
                              <span className="mt-1 block text-secondary-text">
                                {description}
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Summary */}
            <aside
              className="h-fit rounded-default border border-border-light p-6 lg:sticky lg:top-28"
              aria-label={t("summary.labels.aside")}
            >
              <h2 className="text-lg font-semibold text-foreground rtl:normal-case rtl:tracking-normal">
                {t("summary.labels.title")}
              </h2>
              <ul className="mt-6 space-y-4">
                {cartItems.map((item) => (
                  <li key={item.id} className="flex items-center gap-4">
                    {item.image_url ? (
                      // Backend-served images come from arbitrary hosts,
                      // so this is a plain img rather than next/image.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaUrl(item.image_url)}
                        alt=""
                        loading="lazy"
                        className="size-16 shrink-0 rounded-default border border-border object-cover"
                      />
                    ) : (
                      <span
                        className="size-16 shrink-0 rounded-default border border-border bg-muted"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground rtl:normal-case rtl:tracking-normal">
                        {item.product_name_snapshot}
                      </span>
                      {item.variant_label ? (
                        <span className="block text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
                          {item.variant_label}
                        </span>
                      ) : null}
                      <span className="block text-sm text-secondary-text rtl:normal-case rtl:tracking-normal">
                        {t("summary.texts.qty", { count: item.quantity })}
                      </span>
                    </span>
                    <span className="text-sm font-medium text-foreground">
                      {format.number(
                        Number(item.price_snapshot) * item.quantity,
                        "price",
                      )}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 space-y-3 border-t border-border-light pt-6 text-sm">
                <p className="flex items-center justify-between text-secondary-text rtl:normal-case rtl:tracking-normal">
                  <span>{t("summary.labels.subtotal")}</span>
                  <span className="font-medium text-foreground">
                    {format.number(convert(subtotal), "price")}
                  </span>
                </p>

                {appliedCoupon?.coupon ? (
                  <div className="flex items-center justify-between gap-2 text-secondary-text rtl:normal-case rtl:tracking-normal">
                    <span>
                      {t("summary.labels.discount", {
                        code: appliedCoupon.coupon.code,
                      })}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-accent">
                        −{format.number(convert(discount), "price")}
                      </span>
                      <button
                        type="button"
                        onClick={onRemoveCoupon}
                        disabled={couponPending}
                        aria-label={t("coupon.actions.remove")}
                        className="text-xs text-secondary-text underline transition-colors hover:text-accent disabled:opacity-50"
                      >
                        {t("coupon.actions.remove")}
                      </button>
                    </span>
                  </div>
                ) : (
                  <div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(event) => setCouponInput(event.target.value)}
                        placeholder={t("coupon.placeholders.code")}
                        aria-label={t("coupon.placeholders.code")}
                        autoComplete="off"
                        className="h-10 min-w-0 flex-1 rounded-default border border-border bg-background px-3 text-sm uppercase text-foreground placeholder:normal-case focus:border-primary focus:outline-none"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        fullWidth={false}
                        className="h-10 px-4 text-sm"
                        disabled={!couponInput.trim() || couponPending}
                        onClick={onApplyCoupon}
                      >
                        {couponPending
                          ? tCommon("messages.info.loading")
                          : t("coupon.actions.apply")}
                      </Button>
                    </div>
                    {couponError ? (
                      <p
                        role="alert"
                        className="mt-2 text-xs text-red-600 rtl:normal-case rtl:tracking-normal"
                      >
                        {couponError}
                      </p>
                    ) : null}
                  </div>
                )}

                <p className="flex items-center justify-between text-secondary-text rtl:normal-case rtl:tracking-normal">
                  <span>{t("summary.labels.shipping")}</span>
                  <span className="font-medium text-foreground">
                    {selectedMethod
                      ? format.number(convert(shippingCost), "price")
                      : "—"}
                  </span>
                </p>
                <p className="flex items-center justify-between text-secondary-text rtl:normal-case rtl:tracking-normal">
                  <span>
                    {t("summary.labels.tax")}
                    {taxPreview?.prices_contain_tax ? (
                      <span className="ml-1 text-xs">
                        ({t("summary.labels.tax_included")})
                      </span>
                    ) : null}
                  </span>
                  <span className="font-medium text-foreground">
                    {taxPreview ? format.number(convert(taxAmount), "price") : "—"}
                  </span>
                </p>
                <p className="flex items-center justify-between border-t border-border-light pt-3 text-base font-semibold text-foreground rtl:normal-case rtl:tracking-normal">
                  <span>{t("summary.labels.total")}</span>
                  <span>{selectedMethod ? format.number(convert(total), "price") : "—"}</span>
                </p>
                {!isBase ? (
                  <p className="text-xs text-secondary-text rtl:normal-case rtl:tracking-normal">
                    {t("summary.labels.charged_in", { display: currency.code, code: base.code })}
                  </p>
                ) : null}
              </div>

              {error ? (
                <p
                  role="alert"
                  className="mt-4 text-sm text-red-600 rtl:normal-case rtl:tracking-normal"
                >
                  {error}
                </p>
              ) : null}

              <Button
                variant="accent"
                fullWidth
                className="mt-6"
                disabled={
                  pending ||
                  addressId === null ||
                  methodId === null ||
                  paymentMethod === null
                }
                onClick={onPlaceOrder}
              >
                {pending
                  ? tCommon("messages.info.loading")
                  : t("actions.place_order")}
              </Button>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
