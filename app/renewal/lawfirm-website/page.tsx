import type { Metadata } from "next";
import ServicePage, { serviceJsonLd } from "@/components/renewal/ServicePage";
import { getService } from "@/data/renewal/services";
import { absUrl, ogImage } from "@/data/renewal/site";
import { renewalRobots } from "../flags";

const SLUG = "lawfirm-website";
const URL = absUrl(`/${SLUG}`);
const service = getService(SLUG)!;

export const metadata: Metadata = {
    title: { absolute: service.metaTitle },
    description: service.metaDescription,
    keywords: null,
    alternates: { canonical: URL },
    robots: renewalRobots(),
    openGraph: {
        title: service.metaTitle,
        description: service.metaDescription,
        url: URL,
        type: "website",
        locale: "ko_KR",
        images: [{ ...ogImage(SLUG), alt: service.metaTitle }],
    },
    twitter: {
        card: "summary_large_image",
        title: service.metaTitle,
        description: service.metaDescription,
        images: [ogImage(SLUG).url],
    },
};

export default function Page() {
    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd(service, URL)) }}
            />
            <ServicePage service={service} />
        </>
    );
}
