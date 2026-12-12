import { LegalLayout, LegalList, LegalSection } from "../components/legal/LegalLayout";

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="The rules for participating in Endorbit, an educational social e-commerce simulation with no real payments or shipments."
    >
      <LegalSection title="1. Acceptance">
        <p>
          By accessing or using Endorbit, you agree to these Terms of Service and the Privacy
          Policy. If you do not agree, please discontinue use. Endorbit is a demonstration project
          operated under{" "}
          <a href="https://nevatal.id" target="_blank" rel="noopener noreferrer" className="link">
            nevatal.id
          </a>{" "}
          for educational purposes.
        </p>
      </LegalSection>

      <LegalSection title="2. The service is a simulation">
        <p>
          Endorbit is a shared marketplace simulator. Listings, prices, discounts, stock,
          payments, delivery methods, order statuses, seller revenue and analytics are
          fictional. The platform does not process real money, hold funds, transfer value, arrange
          shipping or guarantee that any described product exists.
        </p>
        <p>
          Order confirmations and “payment” records are simulation artifacts. They are not
          receipts, invoices, proof of purchase, financial records or evidence of a real-world
          transaction. Do not enter real card numbers, bank details, OTPs, wallet credentials or
          other financial secrets; the platform neither requests nor supports them.
        </p>
      </LegalSection>

      <LegalSection title="3. Guests and accounts">
        <LegalList
          items={[
            "Guest participation is allowed without registration. Guest identities are temporary, browser-bound and protected by a session cookie.",
            "Registering is optional and migrates eligible guest activity after the original guest session is verified.",
            "You are responsible for keeping your account credentials secure and for activity performed through your account.",
            "You must not impersonate another person, create accounts to evade moderation, or attempt to take ownership of another participant's listings, orders or identity.",
          ]}
        />
      </LegalSection>

      <LegalSection title="4. User-generated content">
        <p>
          Listings, images, descriptions, prices, reviews and other content are supplied by
          marketplace participants. Endorbit does not verify authenticity, legality, ownership,
          condition or safety of items. You are solely responsible for content you publish.
        </p>
        <p>
          By publishing content, you confirm that you have the right to share it and grant the
          platform permission to store, display, resize and distribute it as part of the
          marketplace experience. You retain ownership of your original content, subject to the
          rights of third parties.
        </p>
      </LegalSection>

      <LegalSection title="5. Prohibited content and conduct">
        <p>You must not publish or transmit content that:</p>
        <LegalList
          items={[
            "is illegal, fraudulent, deceptive, harassing, hateful, sexually exploitative or otherwise harmful;",
            "infringes intellectual property, privacy or publicity rights;",
            "promotes real weapons, controlled substances, stolen goods, malware or other prohibited items;",
            "contains real payment credentials, identity documents, private addresses or sensitive personal data;",
            "attempts to scam, phish, spam or mislead other participants;",
            "interferes with the platform, bypasses rate limits, probes other identities' data or attempts unauthorised access;",
            "uses automated means to scrape, overwhelm or abuse the service.",
          ]}
        />
        <p>
          Listings and behaviour may be reported by any visitor and reviewed by moderators.
          Prohibited content can be hidden or removed, and abusive identities can be suspended.
        </p>
      </LegalSection>

      <LegalSection title="6. Listings, orders and reviews">
        <LegalList
          items={[
            "Sellers may only edit or delete their own listings and may not buy their own products.",
            "Prices and stock are validated by the backend. Inventory is reserved transactionally for simulated orders.",
            "A buyer may cancel an eligible order within the configured simulated cancellation window. Inventory is restored and the simulated payment status may be marked refunded.",
            "Sellers may accept, process and complete eligible simulated orders using only the supported status transitions.",
            "Only buyers with a delivered or completed simulated purchase can leave a verified review. Duplicate reviews for the same order item are blocked.",
            "Historical order items retain snapshots of product names, prices, variants and sellers even if a listing is later edited or deleted.",
          ]}
        />
      </LegalSection>

      <LegalSection title="7. Moderation and enforcement">
        <p>
          Moderators may review listings, reports and identities; hide or remove content; pause
          seller listings; restrict guest sessions; suspend accounts; resolve reports; and record
          moderation actions in an audit log. Enforcement decisions are made to protect the
          community and the integrity of the simulation, and may be appealed by contacting the
          operator.
        </p>
      </LegalSection>

      <LegalSection title="8. AI-assisted features">
        <p>
          The product assistant searches current public listings and may generate explanatory
          prose through an optional AI provider. AI output can be incomplete, inconsistent or
          incorrect. It is not professional advice, a factual guarantee, a price quote or a
          promise about stock, ownership or order state. The deterministic marketplace backend
          remains authoritative for prices, inventory and order transitions.
        </p>
      </LegalSection>

      <LegalSection title="9. Intellectual property">
        <p>
          The Endorbit source code, design system, branding and original platform content belong
          to the project and its licensors. Third-party libraries, fonts, icons and demo imagery
          remain subject to their own licences. You may not use the Endorbit name or branding to
          misrepresent a real commercial service or to impersonate the project.
        </p>
      </LegalSection>

      <LegalSection title="10. Availability and changes">
        <p>
          The service is provided on an “as is” and “as available” basis for educational and
          demonstration purposes. Features, data, limits, categories and these terms may change
          or be discontinued at any time. Simulated data may be reset, seeded or removed during
          maintenance. The operator does not guarantee uptime, preservation of guest identities,
          storage of uploaded media or continued availability of the deployment.
        </p>
      </LegalSection>

      <LegalSection title="11. Disclaimer and limitation of liability">
        <p>
          To the maximum extent permitted by law, the project maintainers and operator are not
          liable for any loss arising from use of Endorbit, including lost listings, lost order
          history, lost reviews, unavailable AI providers, moderation decisions, third-party
          service failures, or any reliance on simulated prices, stock, ratings or analytics. The
          platform is not a real marketplace, payment processor, escrow service, delivery service
          or financial record.
        </p>
      </LegalSection>

      <LegalSection title="12. Contact and revisions">
        <p>
          These terms may be updated as the project evolves. The last-updated date at the top of
          this page reflects the current version. Questions, moderation appeals and legal
          enquiries can be sent to{" "}
          <a href="mailto:nevatalapp@gmail.com" className="link">
            nevatalapp@gmail.com
          </a>
          . The project is maintained under{" "}
          <a href="https://nevatal.id" target="_blank" rel="noopener noreferrer" className="link">
            nevatal.id
          </a>{" "}
          for educational purposes.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}