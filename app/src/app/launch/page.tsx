import { LaunchConsole } from "@/components/LaunchConsole";

export default function LaunchPage() {
  return (
    <section className="section">
      <div className="wrap">
        <div className="eyebrow" style={{ marginBottom: 10 }}>Launch a sealed round</div>
        <h1 style={{ fontSize: "clamp(2.3rem, 5vw, 4rem)", marginBottom: 16 }}>Create a Launcher through Flap.</h1>
        <p className="muted" style={{ maxWidth: 720, marginBottom: 30 }}>
          Permissionless and direct: your wallet calls the real Flap Pool Launch Portal, which deploys a Pentaseal Launcher.
          The fixed supply, five lots, 50% pool, uniform 1,000 test USD ticket and 300 test USD reserve are baked in.
        </p>
        <LaunchConsole />
      </div>
    </section>
  );
}
