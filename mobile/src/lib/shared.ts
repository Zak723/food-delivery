// Pure modules shared with the site and the order server, so the app validates an order exactly as the server does.
export { resolveZone, hasAddressDetails, deliveryDays, deliveryTimeNote } from "@shared/delivery";
export { parseCustomerContact } from "@shared/contact";
export { diets, dietIndex, fittingVariants, type DietId } from "@shared/diet";
