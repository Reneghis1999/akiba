import { Footer } from "@/components/landing/footer";
import { Hero } from "@/components/landing/hero";
import { Navbar } from "@/components/landing/navbar";
import { Advantages, Features, Presentation, Security } from "@/components/landing/sections";

export default function HomePage() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Presentation />
        <Features />
        <Advantages />
        <Security />
      </main>
      <Footer />
    </>
  );
}
