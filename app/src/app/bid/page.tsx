import { Suspense } from "react";
import { BidConsole } from "@/components/BidConsole";

export default function BidPage() {
  return (
    <section className="section">
      <div className="wrap">
        <div className="eyebrow" style={{ marginBottom: 10 }}>Bid console</div>
        <h1 style={{ fontSize: "clamp(2.3rem, 5vw, 4rem)", marginBottom: 16 }}>Your price stays yours.</h1>
        <p className="muted" style={{ maxWidth: 720, marginBottom: 30 }}>
          Load the flagship Launcher or any Launcher you created. The ticket is fixed; your bid is encrypted in this browser with
          Zama FHEVM and inserted into the encrypted top five on-chain. One wallet, one lot, one sealed price.
        </p>
        <Suspense fallback={<div className="panel">Loading bid console…</div>}>
          <BidConsole />
        </Suspense>
      </div>
    </section>
  );
}
