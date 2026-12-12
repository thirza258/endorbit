import { LegalLayout, LegalList, LegalSection } from "../components/legal/LegalLayout";

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="How Endorbit handles guest identities, account data, listings, simulated orders, moderation records and optional AI requests."
    >
      <LegalSection title="1. Overview">
        <p>
          Endorbit is a public, community-driven e-commerce simulation operated under{" "}
          <a href="https://nevatal.id" target="_blank" rel="noopener noreferrer" className="link">
            nevatal.id
          </a>{" "}
          for educational purposes. It lets visitors publish listings, browse other people's
          products, fill carts and complete simulated checkouts. Every price, payment, order
          status and delivery is fictional. No real financial transaction or physical shipment
          occurs.
        </p>
        <p>
          This policy explains what information the platform processes, why, and the choices
          available to guests and registered members.
        </p>
      </LegalSection>

      <LegalSection title="2. Information we process">
        <LegalList
          items={[
            <>
              <strong>Guest identity:</strong> a random, server-generated session identifier,
              a temporary display name (for example “Guest A1B2”), timestamps, IP address and
              user-agent string used for session security and rate limiting.
            </>,
            <>
              <strong>Account data (optional):</strong> username, email address, password hash,
              optional display name, biography and avatar URL. Passwords are stored using
              Django's password hashing and are never stored in plain text.
            </>,
            <>
              <strong>Marketplace content:</strong> listings, descriptions, categories, tags,
              prices, stock, variants, uploaded images, cart items, wishlist entries and
              reviews.
            </>,
            <>
              <strong>Simulated commerce records:</strong> checkout references, seller orders,
              item snapshots, fictional delivery details, fictional payment method labels,
              order status history, inventory logs and simulated totals.
            </>,
            <>
              <strong>Community and safety records:</strong> notifications, product reports,
              moderation notes, suspension reasons and audit events.
            </>,
            <>
              <strong>Technical data:</strong> request timestamps, IP address, user-agent,
              cookies and cache-backed rate-limit keys used to operate and protect the service.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection title="3. Cookies and browser storage">
        <p>Endorbit uses a small number of first-party cookies:</p>
        <LegalList
          items={[
            <>
              <strong>endorbit_session</strong> — an HttpOnly guest-session cookie containing a
              random reference to a server-side guest identity. It is not derived from a device
              fingerprint.
            </>,
            <>
              <strong>endorbit_csrf</strong> — a non-HttpOnly CSRF token used by the storefront to
              protect state-changing API requests.
            </>,
            <>
              <strong>sessionid</strong> — Django's session cookie for registered users who sign
              in.
            </>,
          ]}
        />
        <p>
          The product pages also store a small “recently viewed” list in your browser's
          localStorage for convenience. It is never sent to the server automatically and can be
          cleared with your browser data.
        </p>
        <p>
          No advertising, cross-site tracking or third-party analytics cookies are set by
          Endorbit.
        </p>
      </LegalSection>

      <LegalSection title="4. How we use information">
        <LegalList
          items={[
            "Operate guest and account identities, carts, listings, orders, reviews and notifications.",
            "Verify ownership so sellers can only manage their own listings and buyers can only see their own checkouts.",
            "Validate stock, calculate simulated totals and prevent duplicate checkout submissions.",
            "Apply rate limits, investigate abuse, moderate reports and suspend identities where necessary.",
            "Produce market and seller analytics. All sales and conversion figures are simulated and labelled as such.",
            "Provide search and AI-assisted product discovery over current public listings.",
            "Maintain audit records and debug operational issues.",
          ]}
        />
        <p>
          We do not sell personal information, run advertising profiles, or process real payment
          card data.
        </p>
      </LegalSection>

      <LegalSection title="5. AI-assisted discovery">
        <p>
          Endorbit's product assistant retrieves current public marketplace listings and ranks
          them against your query. It never changes prices, stock, ownership or order state.
        </p>
        <p>
          If an optional DeepSeek or OpenAI key is configured by the operator, the assistant may
          send your natural-language query plus a short list of retrieved product names, prices,
          ratings and seller display names to that provider to generate a prose explanation.
          Payment credentials, account passwords, private order details and guest identifiers are
          never included in that request. Without a configured key, recommendations are produced
          deterministically on the server.
        </p>
      </LegalSection>

      <LegalSection title="6. Sharing and service providers">
        <p>
          Information is processed by the infrastructure that hosts the deployment, including
          its database, cache and web server. If the operator configures an external AI provider,
          the limited recommendation context described above may be sent to that provider under
          its own privacy terms. We do not otherwise share personal data with data brokers or
          advertisers.
        </p>
        <p>
          Public listing content, seller display names and verified reviews are visible to other
          marketplace visitors by design. Private guest identifiers, email addresses and
          simulated order details are not shown publicly.
        </p>
      </LegalSection>

      <LegalSection title="7. Retention and deletion">
        <p>
          Guest sessions expire and may be rotated. Guest-owned content remains associated with
          the guest identity until the listing is deleted or the operator removes it. Registering
          migrates eligible guest activity to the account after verifying the original guest
          session.
        </p>
        <p>
          Account, listing, order, review and moderation records are retained while needed to
          operate the marketplace, preserve historical order snapshots, resolve disputes and meet
          safety obligations. To request deletion of account data, contact the address below;
          some records may be retained in an anonymised or snapshot form where required for
          integrity and audit.
        </p>
        <p>
          Clearing cookies removes your current guest identity from this browser. It does not
          automatically delete listings or orders already stored on the server, because those
          remain part of the shared marketplace record.
        </p>
      </LegalSection>

      <LegalSection title="8. Security">
        <p>
          Endorbit uses HttpOnly session cookies, CSRF protection, server-side ownership checks,
          upload validation, rate limiting, transactional inventory updates, moderation tools and
          staff-only administrative access. No system is perfectly secure, and this educational
          deployment is not intended for sensitive personal or financial information. Do not
          submit real payment credentials — the platform never asks for them.
        </p>
      </LegalSection>

      <LegalSection title="9. Children's privacy">
        <p>
          Endorbit is a general-audience demonstration and is not directed at children under 13.
          Do not create an account or publish personal information if you are under the age
          required by your local law. Parents and guardians should supervise younger visitors.
        </p>
      </LegalSection>

      <LegalSection title="10. Your choices">
        <LegalList
          items={[
            "Browse and participate as a guest without creating an account.",
            "Edit or delete your profile, listings, wishlist and eligible reviews from the storefront.",
            "Clear cookies to discard the current guest identity.",
            "Contact the operator to request access, correction or deletion of account information.",
            "Set COOKIE_SECURE and HTTPS at the deployment level to protect session cookies in transit.",
          ]}
        />
      </LegalSection>

      <LegalSection title="11. Changes and contact">
        <p>
          This policy may be updated as the platform evolves; the date at the top of this page
          shows the latest revision. Questions about privacy or this deployment can be sent to{" "}
          <a href="mailto:nevatalapp@gmail.com" className="link">
            nevatalapp@gmail.com
          </a>
          .
        </p>
      </LegalSection>
    </LegalLayout>
  );
}