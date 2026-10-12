import type { Metadata } from "next";
import LegalPage, { Clause } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="12 October 2026">
      <Clause title="1. About ShelfSense">
        <p>
          ShelfSense is an online platform operated by Sarthak Jejurkar. It lets stores
          list food and other goods that are still within their printed date at reduced prices, and
          lets shoppers reserve them for pickup. ShelfSense is not the seller. Each sale is between
          the store and the shopper.
        </p>
      </Clause>

      <Clause title="2. Who can use it">
        <p>
          You must be 18 or older. Give us correct information and keep your password safe. You are
          responsible for what happens under your account.
        </p>
      </Clause>

      <Clause title="3. Reservations and payment">
        <ul className="list-disc space-y-1 pl-6">
          <li>Reserving is free. A reservation is held for about 2 hours.</li>
          <li>
            You pay the store when you collect the goods. At the moment ShelfSense does not take
            payments.
          </li>
          <li>
            You can refuse the goods at pickup if you are not happy with the date or the condition.
            In that case you owe nothing.
          </li>
          <li>
            Please cancel a reservation you will not use. We may limit accounts that often reserve
            and do not collect.
          </li>
        </ul>
      </Clause>

      <Clause title="4. Dates and food safety">
        <ul className="list-disc space-y-1 pl-6">
          <li>
            Stores may list only goods that are within the date printed on the pack, stored as the
            maker directs. Expired goods must never be listed or sold.
          </li>
          <li>
            Some products are not allowed in the marketplace at all, such as infant food, medicines
            and supplements, and raw meat and fish.
          </li>
          <li>
            The date shown in the app is entered by the store. Always check the printed date and the
            pack before you pay. We cannot inspect the goods.
          </li>
        </ul>
      </Clause>

      <Clause title="5. Responsibilities of stores">
        <p>
          Stores must hold the licences the law requires for what they sell (for example FSSAI and
          GST where they apply), give correct prices, dates and quantities, keep goods properly
          stored, honour reservations, and deal fairly with complaints.
        </p>
      </Clause>

      <Clause title="6. Problems and reports">
        <p>
          If something is wrong with goods you collected, use the report button in the app. We may
          review it, contact the store, and suspend stores or accounts where needed.
        </p>
      </Clause>

      <Clause title="7. What you must not do">
        <ul className="list-disc space-y-1 pl-6">
          <li>Break the law or sell goods that are unsafe, expired or not allowed.</li>
          <li>Post fake ratings or false reports.</li>
          <li>
            Copy, scrape, reverse engineer or attack ShelfSense, or try to get around its limits.
          </li>
        </ul>
      </Clause>

      <Clause title="8. Our rights">
        <p>
          ShelfSense, its software, design and name belong to Sarthak Jejurkar. All
          rights are reserved. You may use the service for its normal purpose only. Content that a
          store adds (such as product names and prices) stays with the store, and the store allows
          us to show it in the app.
        </p>
      </Clause>

      <Clause title="9. This is a pilot">
        <p>
          ShelfSense is being tested. Features may change, pause or stop, may contain mistakes, and
          test data may be removed.
        </p>
      </Clause>

      <Clause title="10. Our responsibility">
        <p>
          To the extent the law allows, we are not responsible for the quality, safety or
          suitability of goods sold by stores, or for losses caused by the service being unavailable.
          Nothing here limits any right you have under law that cannot be limited.
        </p>
      </Clause>

      <Clause title="11. Suspending or closing accounts">
        <p>
          We may suspend or close accounts that break these terms. You can ask us to delete your
          account at any time by writing to sarthakjejurkar7038@gmail.com.
        </p>
      </Clause>

      <Clause title="12. Changes to these terms">
        <p>
          We may update these terms. We will show the new date above, and tell you in the app if the
          change is important. Using ShelfSense after a change means you accept it.
        </p>
      </Clause>

      <Clause title="13. Law, complaints and contact">
        <p>
          These terms are governed by the laws of India, and the courts at Chhatrapati Sambhajinagar have
          jurisdiction, as far as the law allows. For questions or complaints write to shelfsense.support@gmail.com . Our grievance contact is Sarthak Jejurkar , shelfsense.support@gmail.com .
        </p>
      </Clause>
    </LegalPage>
  );
}