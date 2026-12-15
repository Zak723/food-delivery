import { createRoot } from "react-dom/client";
import App from "./App";
import { initTheme } from "./lib/theme";
import { initLanguage } from "./lib/language";
import "@fontsource-variable/geist";
import "./css/theme.css";
import "./css/base.css";
import "./css/categories.css";
import "./css/dish.css";
import "./css/cart.css";
import "./css/site.css";
import "./css/components.css";
import "./css/confirmation.css";
import "./css/photos.css";
import "./css/design.css";

initTheme();
initLanguage();
createRoot(document.getElementById("root")!).render(<App />);
