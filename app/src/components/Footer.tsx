import { FLAGSHIP, PORTAL, FACTORY, BASE_PATH } from "@/lib/config";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <div className="brand" style={{ marginBottom: 10 }}>
              <span className="brand-mark">P</span>
              <span className="brand-name">PENTA<span>SEAL</span></span>
            </div>
            <p className="small">Five sealed lots. One fair price. A Flap Pool Launch Launcher prototype on BNB Smart Chain Testnet.</p>
          </div>
          <div className="tx-list">
            <a href={`https://github.com/rahaman786mys/pentaseal-flap`} target="_blank" rel="noreferrer">Source code ↗</a>
            <a href={`https://testnet.bscscan.com/address/${PORTAL}`} target="_blank" rel="noreferrer">Flap Pool Launch Portal ↗</a>
            <a href={`https://testnet.bscscan.com/address/${FACTORY}`} target="_blank" rel="noreferrer">PentasealFactory ↗</a>
            {FLAGSHIP.launcher && <a href={`https://testnet.bscscan.com/address/${FLAGSHIP.launcher}`} target="_blank" rel="noreferrer">Flagship Launcher ↗</a>}
          </div>
        </div>
        <div className="hr" />
        <p className="disclaimer">
          TESTNET PROTOTYPE · TEST USD ONLY · NO REAL VALUE · NOT AUDITED · NOT AN OFFER OR SOLICITATION.
          Bids are encrypted with Zama FHEVM on BSC testnet. Wallet addresses, timing, ticket transfers, clearing price and winning addresses are public; losing bid values are never revealed. This is not anonymity, not a mixer and not Sybil resistance. Flap mainnet requires Flap audit and enablement; Zama mainnet on BNB Chain is not live at this time.
        </p>
      </div>
    </footer>
  );
}
