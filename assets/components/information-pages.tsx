import { useEffect, useState } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import type { Route } from "@/lib/types";
import information from "@/content/information.json";

export function InformationPages({
  route,
  hash,
}: {
  route: Route;
  hash: string;
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  useEffect(() => {
    if (hash !== "#research-sources") return;
    setExpanded((values) => [...new Set([...values, "sources"])]);
    const frame = requestAnimationFrame(() =>
      document
        .getElementById("research-sources")
        ?.scrollIntoView({ block: "start", behavior: "instant" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [hash]);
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
                <a href="#research-sources">{information.allergens.sources_link_label}</a> · Обновлено{" "}
                {new Intl.DateTimeFormat("ru-RU", { timeZone: "UTC" }).format(new Date(information.allergens.updated_on + "T12:00:00Z"))}
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem
            value="sources"
            id="research-sources"
            className="research-sources"
          >
            <AccordionTrigger>
              {information.allergens.sources_heading}
            </AccordionTrigger>
            <AccordionContent>
              <p>{information.allergens.sources_intro}</p>
              <ul>
                {information.allergens.sources.map(source => (
                  <li key={source.id}>
                    <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                    <small>{source.scope}</small>
                  </li>
                ))}
              </ul>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </section>
      <section
        id="login-page"
        className="site-page login-page"
        data-page="login"
        hidden={route !== "login"}
        aria-labelledby="login-title"
      >
        <Card className="login-card">
          <h1 id="login-title" tabIndex={-1}>
            Вход в личный кабинет
          </h1>
          <p id="login-availability">
            Вход скоро появится. Пока можно оформить заказ без регистрации!
          </p>
{/*          <form
            className="login-form"
            aria-label="Форма входа"
            onSubmit={(event) => event.preventDefault()}
          >
            <Label htmlFor="login-phone">Номер телефона</Label>
            <Input
              id="login-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="+357"
              aria-describedby="login-availability"
            />
            <Button type="submit" disabled>
              Получить код
            </Button>
          </form>*/}
          <a className="login-return" href="#catalog">
            Вернуться в меню
          </a>
        </Card>
      </section>
    </>
  );
}
