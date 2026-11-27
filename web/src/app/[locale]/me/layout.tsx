import { Suspense, type ReactNode } from "react";
import { MyServicesSection } from "./my-services-section";

// Shared by /me/watchlist, /me/watched and /me/reviews: each page, then the "My apps" card.
export default function MeLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <div className="mx-auto w-full max-w-[1280px] px-4 pb-10 md:px-8">
        <Suspense fallback={null}>
          <MyServicesSection />
        </Suspense>
      </div>
    </>
  );
}
