import { useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Card } from "@/components/ui/card";
import type { Route } from "@/lib/types";
import information from "@/content/information.json";

export function InformationPages({ route }: { route: Route }) {
  const [expanded, setExpanded] = useState<string[]>([]);
  return (
    <>
      <section
        id="delivery-page"
        className="site-page information-page"
        data-page="delivery"
        hidden={route !== "delivery"}
        aria-labelledby="delivery-title"
      >
        <h1 id="delivery-title" tabIndex={-1}>
          {information.delivery.title}
        </h1>
        <Card className="info-card">
          <h2>{information.delivery.heading}</h2>
          {information.delivery.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </Card>
      </section>
      <section
        id="faq-page"
        className="site-page information-page"
        data-page="faq"
        hidden={route !== "faq"}
        aria-labelledby="faq-title"
      >
        <h1 id="faq-title" tabIndex={-1}>
          {information.questions.title}
        </h1>
        <Card className="info-card menu-information">
          <h2>{information.questions.heading}</h2>
          <div>
            <p>{information.questions.checklist_heading}</p>
            <ol>
              {information.questions.items.map((item, index) => <li key={index}>{item}</li>)}
            </ol>
          </div>
        </Card>
        <Accordion type="multiple" value={expanded} onValueChange={setExpanded}>
          <AccordionItem value="notice" className="allergen-notice">
            <AccordionTrigger>
              {information.allergens.title}
            </AccordionTrigger>
            <AccordionContent>
              <p>{information.allergens.disclaimer}</p>
              <p>{information.allergens.notice}</p>
              <p>
                Обновлено{" "}
                {new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC" }).format(new Date(information.allergens.updated_on + "T12:00:00Z"))}
              </p>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>
    </>
  );
}
