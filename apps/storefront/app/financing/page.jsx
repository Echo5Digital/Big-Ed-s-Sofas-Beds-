import { CheckCircle2, HelpCircle, ListChecks, ShieldQuestion } from "lucide-react";
import Container from "@/components/ui/Container";
import FinancingPageHero from "@/components/ui/FinancingPageHero";
import Button from "@/components/ui/Button";
import { siteConfig } from "@/lib/mock-data/site-config";

export const metadata = {
  title: "No Credit Check Furniture Financing in Houston | Big Ed's",
  description:
    "Looking for no-credit-check furniture financing in Houston? Learn about payment options at Big Ed's Sofas & Beds and what to confirm before applying.",
  alternates: { canonical: "/financing" },
};

const beforeYouApply = [
  "Whether you can take the furniture home after the initial payment.",
  "Whether the furniture must be paid for in full before delivery.",
  "Whether a deposit or initial payment is required.",
  "When the first scheduled payment is due.",
  "Whether delivery is available under the payment arrangement.",
  "What happens if a scheduled payment is missed.",
];

const costDetails = [
  {
    label: "Furniture cash price",
    detail: "The regular price if you purchase without financing.",
  },
  {
    label: "Initial payment",
    detail: "The amount required before the agreement begins.",
  },
  {
    label: "Payment schedule",
    detail: "How often payments are due.",
  },
  {
    label: "Installment amount",
    detail: "How much each scheduled payment will be.",
  },
  {
    label: "Additional fees",
    detail: "Any application, service, late or other applicable charges.",
  },
  {
    label: "Total payment amount",
    detail: "The complete amount payable over the agreement.",
  },
  {
    label: "Early payoff",
    detail: "Whether you can pay the balance early and whether conditions apply.",
  },
];

const ownershipQuestions = [
  "Who legally owns the furniture during the payment period?",
  "Does ownership transfer when the furniture is delivered?",
  "Do you become the owner only after completing all payments?",
  "Are there conditions for early payoff?",
  "What happens if you miss payments or end the agreement early?",
];

const steps = [
  {
    title: "Choose Your Furniture",
    description:
      "Start by browsing the available furniture at Big Ed's Sofas & Beds. You can explore sofas, bedroom furniture, dining sets and multi-room packages. Consider the products you need and confirm whether they qualify for the payment option.",
  },
  {
    title: "Ask About the Available Payment Option",
    description:
      "Speak with the store team about the no-credit-check option. Ask for the provider's name, application process and eligibility requirements. Do not assume that every product or package is automatically eligible.",
  },
  {
    title: "Review the Application Requirements",
    description:
      "The provider can explain what information or documents are required. Ask whether the process includes a traditional credit check or other verification. If you have concerns about your eligibility, clarify them before applying.",
  },
  {
    title: "Read the Payment Agreement",
    description:
      "Before signing, review the complete agreement. Pay particular attention to the initial payment, installment schedule, additional fees, total cost and ownership conditions. If anything is unclear, request an explanation.",
  },
  {
    title: "Confirm Delivery or Collection",
    description:
      "Ask when the furniture can be collected or delivered. Confirm whether the payment arrangement has any specific release or delivery conditions.",
  },
];

const checklist = [
  "Is this arrangement genuinely offered without a traditional credit check?",
  "Is an identity or income verification process required?",
  "Who provides and manages the financing agreement?",
  "Is there an initial payment?",
  "When can I receive my furniture?",
  "How much is each installment?",
  "How often are payments due?",
  "What is the total amount I will pay?",
  "Are there any additional fees or charges?",
  "Can I pay off the balance early?",
  "When does legal ownership transfer to me?",
  "What happens if I miss a payment?",
];

const furnitureCategories = [
  {
    title: "Living Room Furniture",
    description:
      "Explore sofas, sectionals and other living room furniture for everyday comfort. Consider your room dimensions, seating requirements and preferred style before choosing.",
    cta: "Explore Sectional Sofas",
    href: "/shop/living-room",
  },
  {
    title: "Bedroom Furniture",
    description:
      "Browse bed frames, bedroom sets, dressers and nightstands. Check the available sizes and confirm whether mattresses are included with the products you select.",
    cta: "Explore Bedroom Furniture",
    href: "/shop/bedroom",
  },
  {
    title: "Dining Room Furniture",
    description:
      "Compare dining tables and chairs in different styles and sizes. Choose a combination that suits your available dining space and household needs.",
    cta: "Explore Dining Furniture",
    href: "/shop/dining",
  },
];

const faqs = [
  {
    question: "Can I get furniture financing without a credit check?",
    answer:
      "Big Ed's Sofas & Beds offers a no-credit-check payment option. However, the exact application requirements depend on the financing provider. Ask whether the provider performs any credit-history review or requires other forms of verification. No-credit-check does not automatically mean guaranteed approval.",
  },
  {
    question: "Does no-credit-check furniture financing mean everyone is approved?",
    answer:
      "No. A no-credit-check option does not necessarily mean automatic approval. The financing provider may have eligibility requirements and its own application process. Contact the store to understand the requirements before applying.",
  },
  {
    question: "Can I take furniture home and make payments later?",
    answer:
      "That depends on the payment agreement. Some arrangements may allow furniture to be released after an initial payment, while others may have different conditions. Confirm when the furniture can be collected or delivered before agreeing to the payment terms.",
  },
];

function SectionHeading({ icon: Icon, eyebrow, children }) {
  return (
    <div className="flex flex-col gap-2.5">
      {eyebrow && (
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-brand-red" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-[0.14em] text-brand-red uppercase">
            {eyebrow}
          </span>
        </div>
      )}
      <div className="flex items-center gap-3">
        {Icon && (
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-red/10">
            <Icon className="size-4.5 text-brand-red" aria-hidden="true" />
          </span>
        )}
        <h2 className="font-display text-xl font-semibold text-brand-charcoal sm:text-2xl">
          {children}
        </h2>
      </div>
    </div>
  );
}

function InfoCard({ title, items, Icon }) {
  return (
    <div className="rounded-xl border border-brand-charcoal/10 bg-brand-cream/60 p-6 sm:p-7">
      <p className="font-display text-sm font-semibold text-brand-charcoal">{title}</p>
      <ul className="mt-4 flex flex-col gap-3">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <Icon className="mt-0.5 size-4.5 shrink-0 text-brand-red" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function FinancingPage() {
  return (
    <div className="bg-brand-cream pb-16 sm:pb-20">
      <FinancingPageHero
        title="No Credit Check Furniture Financing in Houston"
        subtitle="Need furniture for your home but prefer not to pay the entire amount upfront? Big Ed's Sofas & Beds offers a no-credit-check payment option for customers exploring ways to pay for furniture over time."
      />

      <Container className="mt-14 flex flex-col gap-10 sm:mt-16 sm:gap-12">
        {/* Intro */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <p className="text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            If you are searching for no-credit-check furniture financing, you probably have a few
            important questions. Does the application involve a traditional credit check? Can you
            take the furniture home and make payments later? How much will you pay altogether? And
            when does the furniture legally become yours?
          </p>
          <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            These are important details to understand before agreeing to any payment arrangement.
            We encourage customers to review the terms carefully, understand the total cost and ask
            questions before making a decision.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Explore furniture options and speak with our team about available payment arrangements.
          </p>
          <div className="mt-7 flex justify-center">
            <Button href="/shop/room-packages" variant="primary" size="md">
              Explore Furniture Packages
            </Button>
          </div>
        </section>

        {/* What does no-credit-check mean */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="Understanding the option">
            What Does No-Credit-Check Furniture Financing Mean?
          </SectionHeading>
          <div className="mt-5 flex flex-col gap-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>
              When you apply for traditional credit, a lender may review your credit history to
              understand how you have handled borrowing and repayments in the past. This review is
              commonly called a credit check.
            </p>
            <p>
              A no-credit-check payment option generally means that the provider does not use a
              traditional credit-history check as part of its application process. However, this
              does not automatically mean that everyone qualifies or that no other verification is
              required.
            </p>
            <p>
              A provider may still have its own application requirements, identity checks, income
              requirements or payment conditions.
            </p>
            <p>
              At Big Ed&rsquo;s Sofas &amp; Beds, customers can ask about the available
              no-credit-check payment option and learn which requirements apply before proceeding.
            </p>
          </div>
        </section>

        {/* Guaranteed approval */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="Set clear expectations">
            Does No Credit Check Mean Guaranteed Approval?
          </SectionHeading>
          <div className="mt-5 flex flex-col gap-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>
              No. The phrase &ldquo;no credit check&rdquo; should not be understood as guaranteed
              approval.
            </p>
            <p>
              The financing provider may have its own eligibility requirements and approval
              process. The store or provider can explain what information is needed, how
              applications are reviewed and whether additional conditions apply.
            </p>
            <p>If you have questions about eligibility, ask before submitting an application.</p>
          </div>
        </section>

        {/* Take furniture home */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="Delivery timing">
            Can You Take Furniture Home and Pay Over Time?
          </SectionHeading>
          <div className="mt-5 flex flex-col gap-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>
              This is one of the most important questions to ask when considering a furniture
              payment arrangement.
            </p>
            <p>
              Some furniture payment programs may allow customers to receive eligible furniture
              before completing all scheduled payments. Other arrangements may require an initial
              payment, a waiting period or specific conditions before the furniture can be
              released.
            </p>
            <p>The exact process depends on the provider and the agreement.</p>
          </div>

          <div className="mt-6">
            <InfoCard title="Before signing up, confirm:" items={beforeYouApply} Icon={CheckCircle2} />
          </div>

          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Do not assume that every no-credit-check option works the same way. Ask the store or
            financing provider to explain the process for your selected furniture and agreement.
          </p>
        </section>

        {/* Total cost */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="Know the full cost">How Much Will You Pay in Total?</SectionHeading>
          <div className="mt-5 flex flex-col gap-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>
              The advertised furniture price is only one part of the decision. If you choose a
              payment arrangement, you should understand the complete amount you may be required
              to pay.
            </p>
            <p>
              For example, a furniture purchase may involve an initial payment followed by
              scheduled installments. Depending on the agreement, additional fees or charges may
              also apply.
            </p>
            <p>Before accepting an offer, request a clear breakdown of the following:</p>
          </div>

          <div className="mt-6 overflow-hidden rounded-xl border border-brand-charcoal/10 bg-brand-cream/60">
            <div className="overflow-x-auto">
              <table className="w-full min-w-130 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-brand-charcoal/12 bg-brand-charcoal/4">
                    <th
                      scope="col"
                      className="px-5 py-3.5 font-display text-sm font-semibold text-brand-charcoal sm:px-6"
                    >
                      Cost detail
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-3.5 font-display text-sm font-semibold text-brand-charcoal sm:px-6"
                    >
                      What you should confirm
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-charcoal/10">
                  {costDetails.map((row) => (
                    <tr key={row.label}>
                      <td className="px-5 py-3.5 align-top font-semibold whitespace-nowrap text-brand-charcoal sm:px-6">
                        {row.label}
                      </td>
                      <td className="px-5 py-3.5 align-top text-brand-charcoal/75 sm:px-6">
                        {row.detail}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <span className="font-semibold text-brand-charcoal">A useful tip:</span> Do not compare
            payment options only by looking at the installment amount. A smaller payment may extend
            over a longer period or involve additional costs. Always compare the total amount you
            will pay.
          </p>
        </section>

        {/* Ownership */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="Ownership terms">
            When Do You Actually Own the Furniture?
          </SectionHeading>
          <div className="mt-5 flex flex-col gap-4 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>Another important detail is ownership.</p>
            <p>
              Receiving furniture at your home does not necessarily mean you immediately own it
              outright. Depending on the agreement, ownership may transfer at the time of purchase,
              after all scheduled payments are completed or under other specific conditions.
            </p>
            <p>This is particularly important when comparing different payment arrangements.</p>
          </div>

          <div className="mt-6">
            <InfoCard
              title="Before signing an agreement, ask:"
              items={ownershipQuestions}
              Icon={ShieldQuestion}
            />
          </div>

          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Ask the financing provider to explain the ownership terms in writing. Make sure you
            understand these conditions before accepting the agreement.
          </p>
        </section>

        {/* Process steps */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading eyebrow="What to expect">
            How Does the Furniture Financing Process Work?
          </SectionHeading>
          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            The exact process depends on the available provider and the agreement you choose.
            However, the following steps can help you understand what to expect when exploring a
            payment option.
          </p>

          <ol className="mt-7 flex flex-col gap-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex gap-4 rounded-xl border border-brand-charcoal/10 bg-brand-cream/60 p-5 sm:p-6"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-charcoal font-display text-sm font-semibold text-white">
                  {index + 1}
                </span>
                <div>
                  <p className="font-display text-sm font-semibold text-brand-charcoal sm:text-base">
                    Step {index + 1}: {step.title}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          <p className="mt-6 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Once you understand the agreement and have completed the required steps, follow the
            provider&rsquo;s instructions for finalizing your purchase.
          </p>
        </section>

        {/* Checklist */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading icon={ListChecks} eyebrow="Before you apply">
            Questions to Ask Before Choosing Furniture Financing
          </SectionHeading>
          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            A payment option should make the purchase easier to understand, not leave you
            uncertain about what you are agreeing to.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Use this checklist when speaking with the store or financing provider:
          </p>

          <div className="mt-6 rounded-xl border border-brand-charcoal/10 bg-brand-cream/60 p-6 sm:p-7">
            <ul className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2">
              {checklist.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base"
                >
                  <CheckCircle2 className="mt-0.5 size-4.5 shrink-0 text-brand-red" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            Getting clear answers to these questions can help you compare the available options
            with confidence.
          </p>
        </section>

        {/* Furniture categories */}
        <section className="mx-auto w-full max-w-5xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <div className="mx-auto max-w-3xl text-center">
            <SectionHeading eyebrow="Browse the showroom">
              What Furniture Can You Explore at Big Ed&rsquo;s?
            </SectionHeading>
          </div>
          <div className="mx-auto mt-5 max-w-3xl text-center text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
            <p>
              Whether you are furnishing one room or several areas of your home, Big Ed&rsquo;s
              Sofas &amp; Beds offers furniture options to explore.
            </p>
            <p className="mt-3">
              You can browse different furniture categories and ask the store team whether your
              selected items qualify for the available payment arrangement.
            </p>
          </div>

          <div className="mt-9 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {furnitureCategories.map((category) => (
              <div
                key={category.title}
                className="flex flex-col rounded-xl border border-brand-charcoal/10 bg-brand-cream/60 p-6"
              >
                <h3 className="font-display text-base font-semibold text-brand-charcoal">
                  {category.title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-brand-charcoal/75">
                  {category.description}
                </p>
                <Button href={category.href} variant="outline" size="sm" className="mt-5 self-start">
                  {category.cta}
                </Button>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-6 max-w-3xl rounded-xl border border-brand-charcoal/10 bg-brand-cream/60 p-6 sm:p-7">
            <h3 className="font-display text-base font-semibold text-brand-charcoal">
              Three-Room and Five-Room Furniture Packages
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-brand-charcoal/75 sm:text-base">
              If you are furnishing several areas at once, compare the available multi-room
              packages. These combinations can help you plan furniture for your living room,
              bedrooms and dining area.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Button href="/shop/room-packages#three-room-heading" variant="primary" size="md">
                View Three-Room Furniture Packages
              </Button>
              <Button href="/shop/room-packages#five-room-heading" variant="primary" size="md">
                View Five-Room Furniture Packages
              </Button>
            </div>
          </div>

          <p className="mx-auto mt-6 max-w-3xl text-center text-xs text-brand-charcoal/50">
            Important: Product eligibility, package availability and payment conditions may vary.
            Contact the store to confirm the details for the furniture you want to purchase.
          </p>
        </section>

        {/* FAQ */}
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-brand-charcoal/10 bg-white p-7 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.14)] sm:p-10">
          <SectionHeading icon={HelpCircle} eyebrow="Common questions">
            Frequently Asked Questions
          </SectionHeading>
          <div className="mt-6 flex flex-col divide-y divide-brand-charcoal/10 rounded-xl border border-brand-charcoal/10 bg-brand-cream/60">
            {faqs.map((faq, index) => (
              <details key={faq.question} name="financing-faq" className="group px-6 py-1.5">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-3.5 font-semibold text-brand-charcoal marker:content-none">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-charcoal/8 text-xs font-bold text-brand-red">
                    {index + 1}
                  </span>
                  {faq.question}
                </summary>
                <p className="mt-1 pb-4 pl-9 text-sm leading-relaxed text-brand-charcoal/75">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Closing CTA */}
        <section className="rounded-xl border border-brand-charcoal bg-brand-charcoal px-6 py-12 text-center sm:px-12 sm:py-14">
          <h2 className="font-display text-xl font-bold text-brand-gold sm:text-2xl">
            Explore Your Furniture Payment Options at Big Ed&rsquo;s Sofas &amp; Beds
          </h2>
          <div className="mx-auto mt-5 flex max-w-2xl flex-col gap-4 text-sm leading-relaxed text-white/80 sm:text-base">
            <p>
              Choosing furniture is an important decision, and understanding how you will pay for
              it is just as important.
            </p>
            <p>
              If you are interested in a no-credit-check furniture payment option, speak with Big
              Ed&rsquo;s Sofas &amp; Beds. Our team can help you explore furniture selections and
              direct you to the available payment option so you can understand the requirements and
              terms.
            </p>
          </div>

          <div className="mx-auto mt-7 max-w-md rounded-lg bg-white/5 p-6 ring-1 ring-white/10">
            <p className="font-display font-semibold text-white">Visit Big Ed&rsquo;s Sofas &amp; Beds</p>
            <p className="mt-2 text-sm text-white/75">
              {siteConfig.address.line1}
              <br />
              {siteConfig.address.line2}
            </p>
            <a
              href={siteConfig.phoneHref}
              className="mt-3 inline-block text-sm font-semibold text-brand-gold hover:underline"
            >
              Call: {siteConfig.phone}
            </a>
          </div>

          <p className="mx-auto mt-7 max-w-2xl text-sm leading-relaxed text-white/60">
            Ask about the available payment option, eligible furniture and application requirements
            before making your decision.
          </p>
        </section>
      </Container>
    </div>
  );
}
