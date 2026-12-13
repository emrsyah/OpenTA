import { Suspense } from "react";
import { HomePage } from "./home-client";

// Title and description are the site defaults (src/app/layout.tsx).

export default function Home() {
  return (
    <Suspense>
      <HomePage />
    </Suspense>
  );
}
