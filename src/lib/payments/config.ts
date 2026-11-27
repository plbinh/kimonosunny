export type PaymentClientConfig = {
  stripe: { mode: "live" | "demo"; publishableKey?: string };
  paypal: { mode: "live" | "demo"; clientId?: string; environment: "sandbox" | "production" };
};

export function stripeSecretKey() {
  return process.env.STRIPE_SECRET_KEY || undefined;
}

export function paypalCredentials() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  const environment: "sandbox" | "production" =
    process.env.PAYPAL_ENVIRONMENT === "production" ? "production" : "sandbox";
  return clientId && clientSecret ? { clientId, clientSecret, environment } : { environment };
}

export function getPaymentClientConfig(): PaymentClientConfig {
  const stripeKey = process.env.STRIPE_PUBLISHABLE_KEY;
  const paypal = paypalCredentials();
  return {
    stripe: stripeSecretKey() && stripeKey ? { mode: "live", publishableKey: stripeKey } : { mode: "demo" },
    paypal:
      "clientId" in paypal
        ? { mode: "live", clientId: paypal.clientId, environment: paypal.environment }
        : { mode: "demo", environment: paypal.environment },
  };
}
