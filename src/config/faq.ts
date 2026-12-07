export interface FaqItem {
  question: string;
  answer: string;
}

export const faqs: FaqItem[] = [
  { question: "How does Texas Contractor Hub work?",
    answer: "You tell us what job you need done, where it is and how to reach you. We review the request and help connect you with a suitable independent local contractor when one is available." },
  { question: "Do you do the work yourselves?",
    answer: "No. We are a referral service. All work is performed by independent contractors, not by us." },
  { question: "What kinds of jobs can I submit?",
    answer: "Remodeling, additions and new construction, roofing, plumbing, electrical, heating and cooling, painting, flooring, concrete, decks, fencing, handyman repairs and commercial work. Choose Other if your job isn't listed." },
  { question: "What information do I need to submit?",
    answer: "The type of work (you can select more than one) and your timing, the job address, your name, phone number and email, and your preferred contact method. A description of the job and property details are optional but helpful." },
  { question: "Will I be connected with a local contractor?",
    answer: "We aim to help, but we can't promise a match. Connections depend on whether a suitable contractor serves your area and can take the work." },
  { question: "How quickly will a contractor contact me?",
    answer: "We can't promise a response time. Timing depends on contractor availability in your area. If your situation is dangerous, contact local emergency services or your utility rather than waiting on a reply." },
  { question: "Is submitting a request free?",
    answer: "Submitting the request form does not ask for payment. Prices for the work are agreed directly between you and the contractor, and we can't promise what a contractor will charge." },
  { question: "Which areas do you serve?",
    answer: "Coverage is still being established and varies by location. Enter your address in the request form and we will do our best to help find options near you." },
  { question: "What happens after I submit my information?",
    answer: "We review your request and may share the relevant details with suitable independent contractors so they can respond to you using your preferred contact method." },
];
