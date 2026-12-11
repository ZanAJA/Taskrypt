import Link from "next/link";

export function TaskryptHero() {
  return (
    <section className="overview-hero">
      <div className="overview-living-art" aria-hidden="true">
        <video
          className="overview-hero-video"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
        >
          <source
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_012548_ef22562c-c0ae-4816-ad9d-f8922af4e6a7.mp4"
            type="video/mp4"
          />
        </video>
        <span className="overview-hero-video-grade" />
      </div>
      <div className="overview-hero-shade" aria-hidden="true" />
      <div className="overview-hero-inner">
        <h1>
          Find the
          <br />
          right builder.
          <span>
            Pay when
            <br />
            proof lands.
          </span>
        </h1>
        <p className="overview-hero-copy">
          Secure, on-chain escrow for focused work. Review real proof and release payment with
          confidence.
        </p>
        <div className="overview-hero-actions">
          <Link href="/bounties" className="overview-primary-action">
            Browse funded tasks
          </Link>
          <Link href="/new" className="overview-secondary-action">
            Post a task
          </Link>
        </div>
      </div>
    </section>
  );
}
