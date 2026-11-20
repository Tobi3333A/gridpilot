import Image from "next/image";
import Link from "next/link";
import { IT_LOAD_KW } from "@/lib/constants";
import { CoolingIllustration } from "@/components/water-watch/cooling-illustration";
import { LandingScenario } from "@/components/water-watch/landing-scenario";
import { julyForecastHref } from "@/components/water-watch/scenario";
import { Footer, Icon, number, SiteHeader } from "@/components/water-watch/site";
import "@/components/water-watch/landing.css";

export default function Home() {
  return (
    <>
      <SiteHeader active="home" />
      <main id="main" tabIndex={-1} className="landing-page">
        <section className="landing-hero" aria-labelledby="home-title">
          <Image className="landing-hero-image" src="/water-watch-reservoir.webp" alt="Illustration of a data center campus alongside a wooded reservoir"
            fill preload unoptimized />
          <div className="landing-wrap landing-hero-inner">
            <div className="landing-hero-content">
              <p className="landing-hero-location"><Icon name="pin" /> Charlotte, North Carolina</p>
              <h1 id="home-title">Data center cooling <em>under water limits.</em></h1>
              <p className="landing-hero-description">Schedule the next 72 hours of cooling around drought and peak grid demand. See the tradeoff before you publish.</p>
              <div className="landing-hero-actions">
                <a href="#drought-scenario" className="button button-mint"><Icon name="sliders" /> Try the drought scenario</a>
                <Link href="/operator" className="button button-glass">Open Cooling Operations</Link>
              </div>
            </div>
            <div className="landing-hero-facility"><Icon name="server" /><span><strong>{number(IT_LOAD_KW / 1000, 1)} MW</strong><small>Modeled IT load</small></span></div>
          </div>
        </section>

        <div className="landing-inputs-band">
          <ul className="landing-wrap landing-inputs-grid" aria-label="Forecast inputs">
            <li><Icon name="sun" /><div><strong>Weather</strong><p>Hourly temperature and humidity</p></div></li>
            <li><Icon name="drop" /><div><strong>Drought</strong><p>County-level water constraints</p></div></li>
            <li><Icon name="bolt" /><div><strong>Grid demand</strong><p>Afternoon peaks and power costs</p></div></li>
          </ul>
        </div>

        <section id="how-it-works" className="landing-wrap landing-mechanism" aria-labelledby="cooling-title">
          <div className="landing-lead">
            <h2 id="cooling-title">How cooling uses <em>water and power.</em></h2>
            <p>Evaporative cooling uses water to carry away heat. Dry cooling uses fans and draws more electricity. Water Watch weighs both resources for each hour of the schedule.</p>
          </div>
          <div className="landing-mechanism-grid">
            <figure className="landing-equipment">
              <Image className="landing-equipment-image" src="/water-watch-cooling-roof.webp" alt="Rows of industrial cooling fans and chilled-water pipes at an illustrated data center"
                fill unoptimized />
              <figcaption><Icon name="server" /> Illustrated dry-cooling equipment</figcaption>
            </figure>
            <div className="landing-compare">
              <h3>Compare cooling modes</h3>
              <CoolingIllustration />
            </div>
          </div>
        </section>

        <div className="landing-wrap">
          <LandingScenario />
        </div>

        <section className="landing-wrap landing-workflow" aria-labelledby="workflow-title">
          <div className="landing-lead">
            <h2 id="workflow-title">From forecast <em>to public record.</em></h2>
            <p>The operator reviews the schedule and records the reason for any override. The community can see the published water forecast and verify the decision log.</p>
          </div>
          <div className="landing-workflow-grid">
            <article>
              <span className="landing-workflow-icon"><Icon name="sliders" /></span>
              <div>
                <h3>Cooling Operations</h3>
                <p>Inspect the hourly schedule and see how an override would change cooling water and electricity before saving it.</p>
                <Link className="text-link" href="/operator">Open Cooling Operations</Link>
              </div>
            </article>
            <article>
              <span className="landing-workflow-icon"><Icon name="wave" /></span>
              <div>
                <h3>Community Water</h3>
                <p>See expected water use against the drought limit, read the report in English or Spanish, and export the decision log.</p>
                <Link className="text-link" href="/public">Open Community Water</Link>
              </div>
            </article>
          </div>
        </section>

        <section className="landing-closing" aria-labelledby="closing-title">
          <Image className="landing-shore-image" src="/water-watch-shoreline.webp" alt="Illustrated Carolina reservoir at dawn"
            fill unoptimized />
          <div className="landing-wrap landing-closing-inner">
            <h2 id="closing-title">Build a cooling schedule for a heat wave.</h2>
            <p>Adjust the drought level, temperature, or grid stress in Cooling Operations.</p>
            <Link href={julyForecastHref} className="button button-mint"><Icon name="sliders" /> Open July What-If</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
