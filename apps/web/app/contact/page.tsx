import Link from "next/link";
import { InfoPage } from "@/components/InfoPage";
export const metadata={title:"Contact"};
export default function ContactPage(){return <><InfoPage eyebrow="CONTACT" title="Get in touch" intro="Use the right channel for product questions, project collaboration, or a security concern." sections={[{title:"Product help",body:"Start with the Help / FAQ guide for task states, deadlines, payouts, and disputes."},{title:"Project and security",body:"Use the Taskrypt GitHub profile linked in the footer. For security reports, share only the minimum information needed and avoid public disclosure until it is reviewed."}]}/><span className="sr-only"><Link href="/docs">Open help</Link></span></>;}
