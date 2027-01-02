import Link from "next/link";

const H3 = ({ children }: { children: React.ReactNode }) => (
  <h3 className="font-bold text-gray-900">{children}</h3>
);

export const PRIVACY_EFFECTIVE_DATE = "1 January 2027";

export function PrivacyContent() {
  return (
    <div className="space-y-6 text-gray-700">
      <div>
        <h2 className="text-xl font-black text-gray-900 tracking-tight">
          JEHOSTARTER PRIVACY POLICY
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          Effective Date: {PRIVACY_EFFECTIVE_DATE}
        </p>
        <p className="mt-3">
          This policy explains what personal information Jehostarter collects,
          why we collect it, who can see it, how long we keep it and the
          choices you have. It applies to the Jehostarter website, apps and
          related services, including Chaprone (our chaperone service). We
          handle personal information in line with the Australian Privacy Act
          1988 and the Australian Privacy Principles, and the privacy laws of
          other countries where they apply to you.
        </p>
      </div>

      <section>
        <H3>1. Information we collect</H3>
        <p className="mt-1 font-semibold">Information you give us</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">Account details:</span> name,
            username, email address, phone number, password (stored only in
            scrambled form), and your migration status.
          </li>
          <li>
            <span className="font-semibold">Location details:</span> the country
            and city you live in now and the country you plan to move to. We use
            these to show you services that apply to you. If you allow it, we
            also use your device&apos;s location to show nearby shops, services
            and pickups. You can turn this off at any time in your browser or
            phone settings.
          </li>
          <li>
            <span className="font-semibold">Profile and content:</span> profile
            photo, shop details, listings, community posts, comments, messages
            and files you send in chats.
          </li>
          <li>
            <span className="font-semibold">Identity verification:</span> if you
            offer chaperone or driving services or open a shop, we ask for a
            photo ID (passport, driver&apos;s licence or national ID card) and a
            selfie holding it. Chaperones also provide a police check and proof
            of their right to work, and a driver&apos;s licence if they offer
            transport. Drivers provide vehicle details and photos.
          </li>
          <li>
            <span className="font-semibold">Eligibility checks:</span> to buy on
            instalments or use some services, we may ask for visa details,
            employment details, payslips, bank statements and proof of address.
          </li>
          <li>
            <span className="font-semibold">Bookings and orders:</span> service
            requests, pickup and drop-off addresses, booking times, hours worked,
            distance travelled, work summaries, ratings and order history.
          </li>
          <li>
            <span className="font-semibold">Support requests:</span> what you
            tell our customer support team.
          </li>
        </ul>

        <p className="mt-3 font-semibold">Payment information</p>
        <p>
          Card payments and payouts are processed by Stripe. Your full card
          number and bank details go straight to Stripe and are never stored on
          Jehostarter&apos;s servers. We keep a record of each payment (amount,
          date, what it was for, the last four digits and card brand) and
          whether a provider&apos;s payout account is set up.
        </p>

        <p className="mt-3 font-semibold">Information collected automatically</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Technical details such as IP address, browser and device type, and
            the times you use the service, used to keep the service secure and
            working.
          </li>
          <li>
            Cookies and similar storage that keep you signed in. We do not use
            advertising cookies.
          </li>
        </ul>

        <p className="mt-3 font-semibold">Information from others</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            If you sign in with Google, Google shares your name, email address
            and profile photo with us.
          </li>
          <li>
            Other users may give us information about you, for example when
            they book you, rate you, invite you to a group or report content.
          </li>
        </ul>
      </section>

      <section>
        <H3>2. How we use your information</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>To create and run your account and keep it secure.</li>
          <li>
            To show you services, shops and people in the right countries,
            including your destination country if you have Gold membership.
          </li>
          <li>
            To check the identity of chaperones, drivers and sellers, and the
            eligibility of buyers who use instalments.
          </li>
          <li>
            To arrange bookings and orders, take payments, pay providers and
            handle refunds.
          </li>
          <li>
            To send you messages, notifications and emails about your account,
            bookings, orders and payments.
          </li>
          <li>To provide customer support and resolve complaints and disputes.</li>
          <li>
            To prevent fraud, misuse and unsafe behaviour, and to enforce our{" "}
            <Link href="/terms" className="text-teal-700 underline">
              Terms &amp; Conditions
            </Link>
            .
          </li>
          <li>To meet our legal obligations.</li>
        </ul>
        <p className="mt-2">
          We do not sell your personal information, and we do not use it for
          advertising by other companies.
        </p>
      </section>

      <section>
        <H3>3. Who can see your information</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">Other users</span> can see your
            public profile (name, username, photo, city), your shop and
            listings, your community posts, and your ratings.
          </li>
          <li>
            <span className="font-semibold">Verification:</span> other users
            only see a &quot;Verified&quot; badge. They never see your ID
            documents, ID numbers, tax numbers, police check, selfie,
            eligibility documents or home address.
          </li>
          <li>
            <span className="font-semibold">People you deal with</span> see what
            is needed for that booking or order. For example, a chaperone sees
            the meeting place and time of a job they accept, and a seller sees
            the buyer&apos;s name on an instalment proposal.
          </li>
          <li>
            <span className="font-semibold">Jehostarter reviewers and customer
            support</span> can view verification and eligibility documents to
            approve or reject them, and can see account details needed to help
            you. Access is limited to staff who need it, and document links
            expire after a few hours.
          </li>
        </ul>
      </section>

      <section>
        <H3>4. Who we share it with</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">Stripe</span>, to process card
            payments, refunds and provider payouts. Stripe may need to check
            the identity of people who receive payouts.
          </li>
          <li>
            <span className="font-semibold">Google</span>, if you choose Google
            sign-in, and as the service that delivers our emails.
          </li>
          <li>
            <span className="font-semibold">Our hosting provider</span>, which
            runs the servers where Jehostarter and its data are stored.
          </li>
          <li>
            <span className="font-semibold">Authorities</span>, such as police
            or courts, when the law requires it or when needed to protect
            someone&apos;s safety.
          </li>
          <li>
            <span className="font-semibold">Debt recovery or legal advisers</span>,
            only where lawful and needed to recover money owed under an
            instalment plan.
          </li>
        </ul>
        <p className="mt-2">
          Some of these providers store or process information outside
          Australia, including in the United States and the European Union. We
          use providers that protect personal information to a standard similar
          to Australian law.
        </p>
      </section>

      <section>
        <H3>5. How we protect your information</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>All connections to Jehostarter are encrypted (HTTPS).</li>
          <li>
            Identity and eligibility documents and chat files are private. They
            open only through short-lived links for you and authorised
            reviewers, and cannot be found by guessing a web address.
          </li>
          <li>Passwords are stored only in scrambled (hashed) form.</li>
          <li>
            Staff access to documents is limited to reviewers and customer
            support who need it.
          </li>
        </ul>
        <p className="mt-2">
          No system is completely secure. If a data breach is likely to cause
          you serious harm, we will tell you and the Office of the Australian
          Information Commissioner as the law requires.
        </p>
      </section>

      <section>
        <H3>6. How long we keep it</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">Account and profile:</span> while
            your account is open. When you close it, we anonymise it within 90
            days (your name, email, phone, photo and location are removed),
            except what we must keep as listed below.
          </li>
          <li>
            <span className="font-semibold">Identity and eligibility
            documents:</span> while your account is open and for up to 2 years
            after it closes or the check ends, for fraud, safety and dispute
            purposes. Documents from rejected applications are deleted within
            90 days.
          </li>
          <li>
            <span className="font-semibold">Payment, booking and order
            records:</span> 7 years, because tax and financial record-keeping
            laws require it.
          </li>
          <li>
            <span className="font-semibold">Messages and community posts:</span>{" "}
            until you or the other person deletes them. When your account is
            closed, your name and details are removed from them within 90 days.
            Reported content may be kept longer while a complaint or
            investigation is open.
          </li>
        </ul>
      </section>

      <section>
        <H3>7. Your choices and rights</H3>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <span className="font-semibold">See and correct:</span> you can view
            and update most of your details in your profile. You can ask us for
            a copy of the personal information we hold about you.
          </li>
          <li>
            <span className="font-semibold">Delete:</span> you can ask us to
            close your account and delete your information, apart from records
            the law requires us to keep.
          </li>
          <li>
            <span className="font-semibold">Notifications:</span> you can manage
            which notifications you receive. We will still send messages needed
            to run your account, such as payment receipts and security alerts.
          </li>
          <li>
            <span className="font-semibold">Complain:</span> if you are unhappy
            with how we handled your information, contact us first. We aim to
            reply within 30 days. If you are not satisfied, you can complain to
            the Office of the Australian Information Commissioner (OAIC) at
            oaic.gov.au, or to the privacy regulator in your country.
          </li>
        </ul>
        <p className="mt-2">
          We may need to confirm your identity before acting on a request.
        </p>
      </section>

      <section>
        <H3>8. Age</H3>
        <p>
          Jehostarter is for people aged 18 and over. We do not knowingly
          collect information from anyone under 18.
        </p>
      </section>

      <section>
        <H3>9. Changes to this policy</H3>
        <p>
          We may update this policy as Jehostarter changes. We will show the new
          effective date at the top, and tell you in the app or by email about
          important changes.
        </p>
      </section>

      <section>
        <H3>10. Contact us</H3>
        <p>
          For privacy questions or requests, email{" "}
          <a href="mailto:jehostarter@gmail.com" className="text-teal-700 underline">
            jehostarter@gmail.com
          </a>{" "}
          with the subject &quot;Privacy&quot;, or message Customer Support in
          the app.
        </p>
      </section>
    </div>
  );
}
