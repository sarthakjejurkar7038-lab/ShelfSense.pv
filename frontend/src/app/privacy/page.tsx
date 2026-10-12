import type { Metadata } from "next";
import LegalPage, { Clause } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="12 October 2026">
      <Clause title="1. Who we are">
        <p>
          ShelfSense is operated by Sarthak Jejurkar. You can contact us at shelfsense.support@gmail.com . This page explains what personal data we collect and how we use it.
        </p>
      </Clause>

      <Clause title="2. What we collect">
        <ul className="list-disc space-y-1 pl-6">
          <li>Account: your email address, your role, and your password in a scrambled form.</li>
          <li>
            Profile (optional): name, mobile number, PIN code, city, and a saved location for finding
            nearby deals.
          </li>
          <li>Orders: what you reserved, quantities, status and times.</li>
          <li>
            Stores: store name, address, location, pickup hours, and GST and FSSAI numbers if the
            store adds them.
          </li>
          <li>Ratings, problem reports and the notifications we send you.</li>
          <li>Basic technical logs on our servers, such as your IP address and the time of a request.</li>
        </ul>
      </Clause>

      <Clause title="3. Why we use it">
        <p>
          We use your data to run the service: to log you in, show nearby deals, handle reservations
          and pickups, send notices, keep the platform safe and handle reports, and understand how
          the service is used. We do this with your consent, which you give when you create an
          account, and where the law allows.
        </p>
      </Clause>

      <Clause title="4. Who can see it">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Stores see the order details (product, quantity, price and status). They do not see your
            email address or mobile number.
          </li>
          <li>Ratings are shown to stores without your name.</li>
          <li>Our team can see your email address when handling a problem report.</li>
          <li>
            Our service providers process data for us: hosting and database providers
            Render, Neon and Vercel and, when we use one, an email
            provider.
          </li>
          <li>We do not sell your data and we do not show advertising.</li>
        </ul>
      </Clause>

      <Clause title="5. Where it is stored">
        <p>
          Your data is stored with our hosting providers. Their servers may be outside India, for
          example in Singapore.
        </p>
      </Clause>

      <Clause title="6. How long we keep it">
        <p>
          We keep your data while your account is active. If you ask us to delete your account, we
          delete or anonymise your data within 30 days, except records we must keep by law.
        </p>
      </Clause>

      <Clause title="7. Your rights">
        <p>
          You can ask to see, correct or delete your data, and you can withdraw your consent. Write
          to shelfsense.support@gmail.com  and we will reply within 30 days. Our grievance contact is
          Sarthak Jejurkar , shelfsense.support@gmail.com . If your complaint is not resolved, you may
          approach the Data Protection Board of India where the law allows.
        </p>
      </Clause>

      <Clause title="8. Location">
        <p>
          We use your location only to show deals near you. You can type a location instead of
          allowing the browser to find it.
        </p>
      </Clause>

      <Clause title="9. Browser storage">
        <p>
          We keep your login tokens in your browser so you stay logged in. We do not use advertising
          cookies.
        </p>
      </Clause>

      <Clause title="10. Children">
        <p>ShelfSense is for people aged 18 and over.</p>
      </Clause>

      <Clause title="11. Security">
        <p>
          We scramble passwords, use secure connections and limit who can see data. No system is
          perfectly secure. If a breach affects you, we will tell you as the law requires.
        </p>
      </Clause>

      <Clause title="12. Changes">
        <p>
          We may update this policy. The date above shows the latest version, and we will tell you in
          the app if the change is important.
        </p>
      </Clause>
    </LegalPage>
  );
}