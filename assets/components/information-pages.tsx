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
          Доставка и оплата
        </h1>
        <Card className="info-card">
          <h2>Условия доставки и оплаты</h2>
          <p>
            Никосия и Ларнака — 4 €. Лимассол и Пафос — 5 €.
          </p>
          <p>Летом доставка будет осуществляться в вечернее время (после 18:00), в зимний период можно скорректировать время.</p>

          <p>
            💰 Оплата наличными или на карту после (во время) получения заказа.
          </p>

          <p>
            Также принимаем предварительные заказы на праздничные дни (Новый
            год, день рождения, Рождество и другие праздники) + можно заказать
            блюда на свой вкус, которых нет в меню ❤️
          </p>

          <p>
            ❤️ Заказ принимаем в личные сообщения в Инстаграме, Facebook,
            WhatsApp ☀️ Instagram – infood0501 ❤️
          </p>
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
          Вопросы
        </h1>
        <Card className="info-card menu-information">
          <h2>Информация о меню</h2>
          <p>
            ⚠️Котлеты: в PDF «свинина/свинина». Бешбармак: 1 литр. Два тыквенных
            кекса: 2 €/шт. и 11 € без фасовки. Полуфабрикаты и произвольные
            начинки требуют согласования.{" "}
          </p>
          <p>
            Цены перенесены из исходника. Дата их действия неизвестна. Фасовка,
            состав, аллергены и наличие требуют подтверждения.
          </p>
          <p className="allergen-full">
            ⚠️Фото, КБЖУ и полные рецептуры отсутствуют. Краткие описания блюд
            сгенерированы и требуют проверки.
          </p>
          <div>
            <p>ЧТО ИСПРАВИТЬ ПЕРЕД ПРОДАЖАМИ</p>
            <ol type="1">
              <li>

              </li>
              <li>
                Подтвердить вес/объём/число штук каждой позиции с portion=null. Нельзя переносить 1 кг от первого салата на все салаты; вес большинства салатов не указан.
              </li>
              <li>
                Котлеты (стр. 9): «курица — 13; свинина/свинина — 12,50». Повтор сохранён буквально. Не заменять догадкой на смесь свинины и говядины.
              </li>
              <li>
                3. Шницель: 1 кг явно указан только для курицы; для свинины фасовка неизвестна. Холодец: 1 л явно указан только для свинины; для курицы объём неизвестен. Пельмени: фасовка отсутствует у всех трёх вариантов.
              </li>
              <li>
                4. Бешбармак: в PDF 1 литр. Не исправлялся на килограмм автоматически.
              </li>
              <li>
                5. Тыквенный кекс: 2 EUR/шт. (стр. 15) и 11 EUR без фасовки (стр. 16). Сохранены две карточки, требуется подтвердить разную упаковку или ошибку.
              </li>
              <li>
                6. Уточнить рецептуры, полный состав, аллергены и перекрёстный контакт для всех блюд. Уточнить содержимое Рафаэлло, горячих бутербродов, закуски из лаваша и других позиций, название которых не раскрывает состав.
              </li>
              <li>
                7. Получить актуальные цены, наличие и фотографии.
              </li>
              <li>
                8. Для полуфабрикатов определить отдельные SKU, состояние (готовое/замороженное), фасовку и цену. Сам заголовок раздела не доказывает наличие каждого блюда замороженным.
              </li>
              <li>
                9. Установить минимальную сумму, срок предзаказа, время приготовления, график, срок доставки, границы зон, часовой пояс и правила оплаты/упаковки.
              </li>
              <li>
                10. Летом доставка после 18:00, зимой время согласуется. Даты сезонов, дни недели и точные интервалы неизвестны, автоматический календарь не создан.
              </li>
              <li>
                11. Клубничное тирамису доступно в сезон клубники; даты сезона неизвестны.
              </li>
              <li>
                12. Произвольные блюда, начинки блинов и праздничные заказы оформлять как запрос с последующим согласованием цены; неопределённых SKU с нулевой ценой нет.
              </li>
            </ol>
          </div>
        </Card>
        <Accordion type="multiple" value={expanded} onValueChange={setExpanded}>
          <AccordionItem value="notice" className="allergen-notice">
            <AccordionTrigger>
              Аллергены: предварительная оценка по меню и типичным рецептам
            </AccordionTrigger>
            <AccordionContent>
              <p>
                Предварительная оценка. Кухня не подтвердила состав и
                перекрёстный контакт. Список может быть неполным; перед заказом
                при аллергии уточните состав у продавца.
              </p>
              <p>
                В попапах блюд указан список аллергенов по тексту меню и
                типичным рецептам. Все отметки требуют проверки кухни. Рыба,
                ракообразные и моллюски показаны отдельно.
              </p>
              <p>
                <a href="#research-sources">Источники и метод оценки</a> ·
                Обновлено 01.12.2026
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem
            value="sources"
            id="research-sources"
            className="research-sources"
          >
            <AccordionTrigger>
              Источники и метод оценки аллергенов
            </AccordionTrigger>
            <AccordionContent>
              <p>
                Внешние рецепты — примеры, а не рецептуры продавца. Для
                остальных позиций применены предположения по типу блюда и словам
                в меню; каждое блюдо не проверялось по отдельному внешнему
                рецепту. Перекрёстный контакт неизвестен. Сульфиты в
                обработанном сырье требуют проверки концентрации в готовом
                блюде. Другие продукты вне справочника 14 аллергенов тоже могут
                вызывать реакцию.
              </p>
              <ul>
                <li>
                  <a
                    href="https://www.allergyuk.org/resources/sulphites-and-airway-symptoms-factsheet/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Allergy UK: Sulphites
                  </a>
                  <small>
                    Возможные сульфиты в обработанных сухофруктах; концентрация
                    готового блюда неизвестна.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.allergyuk.org/resources/soya-allergy-factsheet/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Allergy UK: Soya allergy
                  </a>
                  <small>
                    Соя в соусах и лецитине; пшеница в обычном соевом соусе.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.gov.uk/government/publications/allergen-guidance-for-food-businesses/allergen-guidance-for-food-businesses"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Food Standards Agency: справочник 14 аллергенов и работа с
                    рецептурами
                  </a>
                  <small>
                    Классификация аллергенов и необходимость проверки
                    фактических ингредиентов; не рецепт конкретного продавца.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/ultimate-spaghetti-carbonara-recipe"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Spaghetti carbonara
                  </a>
                  <small>Пример пасты с яйцами, сыром и маслом.</small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/chicken-caesar-salad"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Chicken Caesar salad
                  </a>
                  <small>
                    Пример салата с хлебом, сыром, майонезом и анчоусами.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/hummus"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Hummus
                  </a>
                  <small>
                    Пример хумуса с тахини. Хлеб для подачи не включён в оценку
                    самого хумуса.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/spaghetti-puttanesca"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Spaghetti puttanesca
                  </a>
                  <small>Пример соуса с анчоусами.</small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/easy-pancakes"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Easy pancakes
                  </a>
                  <small>
                    Пример блинного теста с мукой, яйцами и молоком.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.greatbritishchefs.com/recipes/pierogi-ruskie-recipe"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Great British Chefs: Pierogi ruskie
                  </a>
                  <small>
                    Пример теста с пшеничной мукой и яйцом; начинка и подача
                    зависят от блюда.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/easy-russian-salad"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Easy Russian salad
                  </a>
                  <small>
                    Пример салата с майонезом; состав конкретного майонеза нужно
                    проверить.
                  </small>
                </li>
                <li>
                  <a
                    href="https://www.bbcgoodfood.com/recipes/baklava"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Good Food: Baklava
                  </a>
                  <small>
                    Пример пахлавы с тестом фило, сливочным маслом и орехами.
                  </small>
                </li>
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
            Вход скоро появится. Пока можно оформить заказ без регистрации.
          </p>
          <form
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
          </form>
          <a className="login-return" href="#catalog">
            Вернуться в меню
          </a>
        </Card>
      </section>
    </>
  );
}
