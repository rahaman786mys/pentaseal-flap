import Link from "next/link";
import { WalletButton } from "./WalletButton";

export function Header() {
  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link href="/" className="brand" aria-label="Pentaseal home">
          <span className="brand-mark">P</span>
          <span className="brand-name">PENTA<span>SEAL</span></span>
        </Link>
        <nav className="nav" aria-label="Primary">
          <Link href="/">Live round</Link>
          <Link href="/bid/">Bid</Link>
          <Link href="/launch/">Launch</Link>
          <Link href="/proof/">Proof</Link>
        </nav>
        <div className="header-right">
          <span className="net-pill">BSC Testnet · Chain 97</span>
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
