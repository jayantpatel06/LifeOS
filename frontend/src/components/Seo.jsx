import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const DEFAULT_TITLE = "LifeOS | Your day, in one place";
const PRIVATE_ROBOTS = "noindex,nofollow";

const ROUTE_SEO = {
  ...Object.fromEntries(
    [
      ["Today", "/today"],
      ["Tasks", "/tasks"],
      ["Notes", "/notes"],
      ["Sticky Notes", "/sticky-notes"],
      ["Projects", "/projects"],
      ["Reminders", "/reminders"],
      ["Habits", "/habits"],
      ["Planner", "/planner"],
      ["Ask AI", "/ask-ai"],
      ["Settings", "/settings"],
    ].map(([name, path]) => [
      path,
      { title: name + " | LifeOS", robots: PRIVATE_ROBOTS },
    ]),
  ),
  "/": { title: DEFAULT_TITLE, robots: "index,follow" },
  "/welcome": { title: "Welcome | LifeOS", robots: PRIVATE_ROBOTS },
  "/login": { title: "Sign in | LifeOS", robots: PRIVATE_ROBOTS },
};

export const RouteSeo = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const seo = ROUTE_SEO[pathname] || {
      title: DEFAULT_TITLE,
      robots: PRIVATE_ROBOTS,
    };
    document.title = seo.title;
    let tag = document.head.querySelector('meta[name="robots"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("name", "robots");
      document.head.appendChild(tag);
    }
    tag.setAttribute("content", seo.robots);
  }, [pathname]);

  return null;
};
