// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/token/ERC20/IERC20.sol";
import {Initializable} from "@openzeppelin-contracts-upgradeable/proxy/utils/Initializable.sol";
import {FHE, euint64, externalEuint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";

import {LauncherBase} from "./flap/LauncherBase.sol";
import {IPortal, IPortalTypes} from "./flap/IPortal.sol";
import {Distribution, DistributionTarget} from "./flap/Distribution.sol";
import {IStrategy} from "./flap/IStrategy.sol";
import {LaunchExtensionHelper} from "./flap/LaunchExtensionHelper.sol";
import {LauncherDescription} from "./flap/LauncherHelper.sol";

/// @notice Configuration passed to `Portal.newLauncher(factory, abi.encode(LaunchConfig))`.
/// @dev Field order is the public Flap creation-form ABI (`PentasealFactory.launcherDataSchema`).
struct LaunchConfig {
    string name;
    string symbol;
    string meta;
    address quoteToken; // address(0) = native BNB; otherwise an enabled 18-decimal Portal quote ERC-20
    bytes32 salt; // vanity-mined CREATE2 launch salt (predicted token ends in 0x7777)
    uint256 ticketUnits; // fixed ticket in quote tick units (uniform for every bidder)
    uint256 reserveUnits; // minimum clearing price per lot in tick units
    uint256 unitScale; // wei of quote per tick unit
    uint256 closeTime; // bidding closes at this Unix timestamp
}

interface IPortalConfigView {
    function launchQuoteConfig(uint8 kind, address quoteToken) external view returns (bool, uint256);
    function quoteTokenCreationDisabled(address quoteToken) external view returns (bool);
}

/// @title PentasealLauncher
/// @notice Sealed-bid uniform-price allocation launch on Flap Pool Launch.
///
///         1,000,000 token supply: 500,000 seeds the Flap V2 pool, 500,000 is split into five 100,000-token lots.
///         Every bidder posts the same fixed ticket and submits one FHE-encrypted bid (price per lot, in tick
///         units). The contract maintains the encrypted top five; at settlement only the fifth-highest price (the
///         uniform clearing price) and the five winning bid indices are made publicly decryptable and verified
///         with the Zama KMS proof. The five winners' payments are exactly the poolQuote sent to Flap Portal, so
///         poolQuote / poolToken == clearing price / lot size. No losing bid is ever revealed.
///
///         Testnet prototype. Not audited. No owner, no admin, no withdraw. Fixed supply and lots.
contract PentasealLauncher is LauncherBase, Initializable, IStrategy, ZamaMultiChainConfig {
    using SafeTransferLib for address;

    // ---------------------------------------------------------------------
    // Fixed economics / constants
    // ---------------------------------------------------------------------
    uint256 public constant TOTAL_SUPPLY = 1_000_000 ether;
    uint256 public constant POOL_TOKEN = 500_000 ether;
    uint256 public constant AUCTION_TOKEN = 500_000 ether;
    uint256 public constant LOT_TOKENS = 100_000 ether;
    uint64 public constant LOTS = 5;
    uint64 public constant EMERGENCY_DELAY = 3 days;

    uint16 public constant BUY_TAX_BPS = 300;
    uint16 public constant SELL_TAX_BPS = 500;
    uint32 public constant TAX_DURATION = 30 days;
    uint32 public constant ANTI_FARMER_DURATION = 1 days;

    // ---------------------------------------------------------------------
    // Errors
    // ---------------------------------------------------------------------
    error InvalidConfig();
    error ZeroAddress();
    error AlreadyInitialized();
    error SaleClosed();
    error SaleStillOpen();
    error AlreadyBid();
    error WrongTicket();
    error ZeroBid();
    error AlreadyRevealed();
    error NotRevealed();
    error AlreadySettled();
    error AlreadyClaimed();
    error NotSettled();
    error NothingToClaim();
    error Cancelled();
    error TooEarly();
    error UnauthorizedDistribution();
    error NotLauncher();
    error TransferFailed();
    error AllowanceNotConsumed();
    error Reentrancy();
    error LaunchOutOfGas();

    // ---------------------------------------------------------------------
    // Immutable / initialized configuration
    // ---------------------------------------------------------------------
    address public hub;
    address public creator;
    address public quoteToken;
    bytes32 public launchSalt;
    string public tokenName;
    string public tokenSymbol;
    string public tokenMeta;
    uint64 public ticketUnits;
    uint64 public reserveUnits;
    uint256 public tickScale;
    uint256 public ticketAmount;
    uint64 public closeTime;

    // ---------------------------------------------------------------------
    // Public state
    // ---------------------------------------------------------------------
    uint64 public bidCount;
    mapping(address => bool) public hasBid;
    mapping(address => uint64) public indexOf;
    mapping(uint64 => address) public bidderAt;
    mapping(address => bool) public isWinner;
    mapping(address => bool) public claimed;
    address[5] public winners;

    bool public revealRequested;
    bool public settled;
    bool public failed;
    bool public launched;
    bool public cancelled;
    bool public distributionInitialized;

    uint64 public clearingPriceUnits;
    uint256 public clearingPrice; // quote wei per lot
    uint256 public poolQuote; // set at settlement: LOTS * clearingPrice
    uint256 public poolToken; // set at settlement: fixed 500,000 tokens
    address public token;
    address public pool;

    bytes32[6] private _revealHandles;

    // ---------------------------------------------------------------------
    // Encrypted state (handles only)
    // ---------------------------------------------------------------------
    euint64 private _b1;
    euint64 private _b2;
    euint64 private _b3;
    euint64 private _b4;
    euint64 private _b5;
    euint64 private _l1;
    euint64 private _l2;
    euint64 private _l3;
    euint64 private _l4;
    euint64 private _l5;
    mapping(address => euint64) private _bidOf;

    bool private _launching;
    bool private _entered;

    // ---------------------------------------------------------------------
    // Events
    // ---------------------------------------------------------------------
    event BidSealed(address indexed bidder, uint64 indexed index);
    event RevealRequested(bytes32[6] handles);
    event Settled(
        uint64 clearingPriceUnits,
        bool failed,
        bool launched,
        uint256 poolQuote,
        uint256 poolToken,
        address indexed token,
        address indexed pool
    );
    event PortalLaunched(address indexed token, address indexed pool, uint256 poolQuote, uint256 poolToken);
    event Claimed(address indexed bidder, bool winner, uint256 tokens, uint256 refund);
    event EmergencyCancelled();

    modifier nonReentrant() {
        if (_entered) revert Reentrancy();
        _entered = true;
        _;
        _entered = false;
    }

    constructor() {
        _disableInitializers();
    }

    // ---------------------------------------------------------------------
    // Initialization (called by the factory atomically in Portal.newLauncher)
    // ---------------------------------------------------------------------
    function initialize(address hub_, address creator_, LaunchConfig calldata c) external payable initializer {
        if (hub_ == address(0) || creator_ == address(0)) revert ZeroAddress();
        if (c.salt == bytes32(0)) revert InvalidConfig();
        if (bytes(c.name).length == 0 || bytes(c.name).length > 64) revert InvalidConfig();
        if (bytes(c.symbol).length == 0 || bytes(c.symbol).length > 16) revert InvalidConfig();
        if (bytes(c.meta).length > 256) revert InvalidConfig();
        if (c.ticketUnits == 0 || c.reserveUnits == 0 || c.reserveUnits > c.ticketUnits) revert InvalidConfig();
        if (c.ticketUnits > type(uint64).max || c.reserveUnits > type(uint64).max) revert InvalidConfig();
        if (c.closeTime <= block.timestamp || c.closeTime > type(uint64).max) revert InvalidConfig();
        if (c.unitScale == 0) revert InvalidConfig();

        hub = hub_;
        creator = creator_;
        quoteToken = c.quoteToken;
        launchSalt = c.salt;
        tokenName = c.name;
        tokenSymbol = c.symbol;
        tokenMeta = c.meta;
        ticketUnits = uint64(c.ticketUnits);
        reserveUnits = uint64(c.reserveUnits);
        tickScale = c.unitScale;
        closeTime = uint64(c.closeTime);
        ticketAmount = c.ticketUnits * c.unitScale; // reverts on overflow
        uint256 reserveWei = c.reserveUnits * c.unitScale; // reverts on overflow
        if (reserveWei == 0) revert InvalidConfig();

        // Validate the quote is usable on the Portal before spending the salt fee.
        if (quoteToken != address(0) && quoteToken.code.length == 0) revert InvalidConfig();
        (bool quoteEnabled,) = IPortalConfigView(hub_).launchQuoteConfig(0, quoteToken);
        if (!quoteEnabled) revert InvalidConfig();
        if (IPortalConfigView(hub_).quoteTokenCreationDisabled(quoteToken)) revert InvalidConfig();

        // The Launcher itself locks the salt (Portal records msg.sender).
        uint256 fee = IPortal(hub_).SALT_LOCK_FEE();
        if (msg.value != fee) revert InvalidConfig();
        IPortal(hub_).lockSalt{value: fee}(c.salt, 0);

        // Behind a beacon proxy the FHE coprocessor config storage slot is empty on the proxy:
        // set it explicitly here before any FHE operation.
        FHE.setCoprocessor(ZamaConfig.getCoprocessorConfig());
        _initSlots();
    }

    function _initSlots() internal {
        euint64 floor = FHE.asEuint64(reserveUnits - 1);
        euint64 zero = FHE.asEuint64(0);
        _b1 = floor;
        _b2 = floor;
        _b3 = floor;
        _b4 = floor;
        _b5 = floor;
        _l1 = zero;
        _l2 = zero;
        _l3 = zero;
        _l4 = zero;
        _l5 = zero;
        _allowSlots();
    }

    function _allowSlots() internal {
        FHE.allowThis(_b1);
        FHE.allowThis(_b2);
        FHE.allowThis(_b3);
        FHE.allowThis(_b4);
        FHE.allowThis(_b5);
        FHE.allowThis(_l1);
        FHE.allowThis(_l2);
        FHE.allowThis(_l3);
        FHE.allowThis(_l4);
        FHE.allowThis(_l5);
    }

    // ---------------------------------------------------------------------
    // Bidding
    // ---------------------------------------------------------------------
    /// @notice Seal one bid. Pulls the exact fixed ticket and inserts the encrypted bid into the encrypted top five.
    /// @param encryptedBid external euint64 bid price per lot, in tick units.
    /// @param inputProof Zama input proof bound to (this launcher, msg.sender).
    function bid(externalEuint64 encryptedBid, bytes calldata inputProof) external payable nonReentrant {
        if (block.timestamp >= closeTime || revealRequested || settled || cancelled) revert SaleClosed();
        if (hasBid[msg.sender]) revert AlreadyBid();

        _collectTicket();

        hasBid[msg.sender] = true;
        uint64 idx = ++bidCount;
        indexOf[msg.sender] = idx;
        bidderAt[idx] = msg.sender;

        euint64 v = FHE.fromExternal(encryptedBid, inputProof);
        ebool ok = FHE.le(v, FHE.asEuint64(ticketUnits));
        v = FHE.select(ok, v, FHE.asEuint64(0));
        FHE.allowThis(v);
        FHE.allow(v, msg.sender);
        _bidOf[msg.sender] = v;

        _insert(v, FHE.asEuint64(idx));
        emit BidSealed(msg.sender, idx);
    }

    function _collectTicket() internal {
        if (quoteToken == address(0)) {
            if (msg.value != ticketAmount) revert WrongTicket();
        } else {
            if (msg.value != 0) revert WrongTicket();
            uint256 beforeBal = IERC20(quoteToken).balanceOf(address(this));
            quoteToken.safeTransferFrom(msg.sender, address(this), ticketAmount);
            if (IERC20(quoteToken).balanceOf(address(this)) - beforeBal != ticketAmount) revert WrongTicket();
        }
    }

    /// @dev Branchless top-5 insertion. Strict greater-than keeps earlier bids on ties.
    function _insert(euint64 v, euint64 idx) internal {
        (v, idx) = _step(v, idx, _b1, _l1, 1);
        (v, idx) = _step(v, idx, _b2, _l2, 2);
        (v, idx) = _step(v, idx, _b3, _l3, 3);
        (v, idx) = _step(v, idx, _b4, _l4, 4);
        (v, idx) = _step(v, idx, _b5, _l5, 5);
        _allowSlots();
    }

    function _step(euint64 v, euint64 idx, euint64 slotB, euint64 slotL, uint256 slot)
        internal
        returns (euint64 nextV, euint64 nextIdx)
    {
        ebool c = FHE.gt(v, slotB);
        euint64 nb = FHE.select(c, v, slotB);
        nextV = FHE.select(c, slotB, v);
        euint64 nl = FHE.select(c, idx, slotL);
        nextIdx = FHE.select(c, slotL, idx);
        _writeSlot(slot, nb, nl);
    }

    function _writeSlot(uint256 slot, euint64 b, euint64 l) internal {
        if (slot == 1) {
            _b1 = b;
            _l1 = l;
        } else if (slot == 2) {
            _b2 = b;
            _l2 = l;
        } else if (slot == 3) {
            _b3 = b;
            _l3 = l;
        } else if (slot == 4) {
            _b4 = b;
            _l4 = l;
        } else {
            _b5 = b;
            _l5 = l;
        }
    }

    // ---------------------------------------------------------------------
    // Close / reveal / settle
    // ---------------------------------------------------------------------
    /// @notice Permissionless after close. Makes ONLY the 5th slot price and the 5 slot indices publicly decryptable.
    function requestReveal() external {
        if (block.timestamp < closeTime) revert SaleStillOpen();
        if (revealRequested) revert AlreadyRevealed();
        if (settled) revert AlreadySettled();
        if (cancelled) revert Cancelled();

        revealRequested = true;
        FHE.makePubliclyDecryptable(_b5);
        FHE.makePubliclyDecryptable(_l1);
        FHE.makePubliclyDecryptable(_l2);
        FHE.makePubliclyDecryptable(_l3);
        FHE.makePubliclyDecryptable(_l4);
        FHE.makePubliclyDecryptable(_l5);

        _revealHandles[0] = FHE.toBytes32(_b5);
        _revealHandles[1] = FHE.toBytes32(_l1);
        _revealHandles[2] = FHE.toBytes32(_l2);
        _revealHandles[3] = FHE.toBytes32(_l3);
        _revealHandles[4] = FHE.toBytes32(_l4);
        _revealHandles[5] = FHE.toBytes32(_l5);
        emit RevealRequested(_revealHandles);
    }

    /// @notice The six public handles: [b5, l1, l2, l3, l4, l5].
    function revealHandles() external view returns (bytes32[] memory out) {
        out = new bytes32[](6);
        for (uint256 i = 0; i < 6; i++) out[i] = _revealHandles[i];
    }

    /// @notice Settle with the KMS proof over the stored six handles. On a valid raise, launches through Flap Portal
    ///         in the same transaction. On a failed or invalid raise, unlocks full ticket refunds.
    function settle(bytes calldata abiEncodedClearValues, bytes calldata decryptionProof)
        external
        nonReentrant
    {
        if (!revealRequested) revert NotRevealed();
        if (settled) revert AlreadySettled();
        if (cancelled) revert Cancelled();

        bytes32[] memory handles = new bytes32[](6);
        for (uint256 i = 0; i < 6; i++) handles[i] = _revealHandles[i];
        FHE.checkSignatures(handles, abiEncodedClearValues, decryptionProof);

        (
            uint64 p,
            uint64 l1,
            uint64 l2,
            uint64 l3,
            uint64 l4,
            uint64 l5
        ) = abi.decode(abiEncodedClearValues, (uint64, uint64, uint64, uint64, uint64, uint64));

        settled = true;
        clearingPriceUnits = p;

        if (
            p < reserveUnits || p > ticketUnits || !_validIndices(l1, l2, l3, l4, l5)
        ) {
            failed = true;
            emit Settled(0, true, false, 0, 0, address(0), address(0));
            return;
        }

        clearingPrice = uint256(p) * tickScale;
        poolQuote = uint256(LOTS) * clearingPrice;
        poolToken = POOL_TOKEN;

        address[5] memory w = [
            bidderAt[l1],
            bidderAt[l2],
            bidderAt[l3],
            bidderAt[l4],
            bidderAt[l5]
        ];
        for (uint256 i = 0; i < 5; i++) {
            winners[i] = w[i];
            isWinner[w[i]] = true;
        }

        bool ok = _tryLaunch();
        if (!ok) {
            failed = true;
            emit Settled(p, true, false, 0, 0, address(0), address(0));
            return;
        }
        launched = true;
        emit Settled(p, false, true, poolQuote, poolToken, token, pool);
    }

    function _validIndices(uint64 l1, uint64 l2, uint64 l3, uint64 l4, uint64 l5) internal view returns (bool) {
        if (l1 == 0 || l2 == 0 || l3 == 0 || l4 == 0 || l5 == 0) return false;
        if (l1 > bidCount || l2 > bidCount || l3 > bidCount || l4 > bidCount || l5 > bidCount) return false;
        if (l1 == l2 || l1 == l3 || l1 == l4 || l1 == l5) return false;
        if (l2 == l3 || l2 == l4 || l2 == l5) return false;
        if (l3 == l4 || l3 == l5) return false;
        if (l4 == l5) return false;
        if (bidderAt[l1] == address(0) || bidderAt[l2] == address(0) || bidderAt[l3] == address(0)) return false;
        if (bidderAt[l4] == address(0) || bidderAt[l5] == address(0)) return false;
        return true;
    }

    function _tryLaunch() internal returns (bool ok) {
        uint256 amount = poolQuote;
        IPortalTypes.CreateTaxTokenParams memory p;
        p.name = tokenName;
        p.symbol = tokenSymbol;
        p.meta = tokenMeta;
        p.totalSupply = TOTAL_SUPPLY;
        p.salt = launchSalt;
        p.quoteToken = quoteToken;
        p.dexId = 0;
        p.poolQuote = amount;
        p.poolToken = poolToken;
        p.buyTaxRate = BUY_TAX_BPS;
        p.sellTaxRate = SELL_TAX_BPS;
        p.taxDuration = TAX_DURATION;
        p.antiFarmerDuration = ANTI_FARMER_DURATION;
        p.feeConfigs = _feeConfigs();
        p.antiSniperMode = 0;
        p.exemptWindow = 0;
        p.exemptAddrs = new address[](0);
        p.creatorBuyQuote = 0;
        (p.extensionID, p.extensionData) = LaunchExtensionHelper.encodeCreator(creator);
        p.commissionReceiver = address(0);

        Distribution memory dist = Distribution({
            target: DistributionTarget.EXPLICIT,
            strategy: address(this),
            amount: uint128(AUCTION_TOKEN),
            configData: ""
        });
        IPortalTypes.CreatorBuyParams memory creatorBuy;

        _launching = true;
        address token_;
        address pool_;

        if (quoteToken == address(0)) {
            try IPortal(hub).launchTaxTokenV2{value: amount}(p, dist, creatorBuy) returns (address t, address pl) {
                token_ = t;
                pool_ = pl;
                ok = true;
            } catch {
                // A low-gas simulation can fail inside the Portal call and otherwise be caught as a "failed" settle,
                // poisoning eth_estimateGas. Bubble up if the failure consumed the forwarded gas.
                if (gasleft() < 400_000) revert LaunchOutOfGas();
                ok = false;
            }
        } else {
            if (IERC20(quoteToken).allowance(address(this), hub) != 0) {
                if (!_tryApprove(quoteToken, hub, 0)) {
                    _launching = false;
                    return false;
                }
            }
            if (!_tryApprove(quoteToken, hub, amount)) {
                _launching = false;
                return false;
            }
            try IPortal(hub).launchTaxTokenV2{value: 0}(p, dist, creatorBuy) returns (address t, address pl) {
                token_ = t;
                pool_ = pl;
                ok = true;
            } catch {
                if (gasleft() < 400_000) revert LaunchOutOfGas();
                ok = false;
                _tryApprove(quoteToken, hub, 0);
            }
            if (ok && IERC20(quoteToken).allowance(address(this), hub) != 0) {
                // Entire settle reverts if Portal did not consume exactly its allowance.
                revert AllowanceNotConsumed();
            }
        }
        _launching = false;
        if (ok) {
            token = token_;
            pool = pool_;
        }
    }

    function _tryApprove(address token_, address spender, uint256 amount) internal returns (bool ok) {
        (bool success, bytes memory ret) =
            token_.call(abi.encodeWithSelector(IERC20.approve.selector, spender, amount));
        ok = success && (ret.length == 0 || abi.decode(ret, (bool)));
    }

    function _feeConfigs() internal pure returns (IPortalTypes.FeeConfig[] memory fees) {
        fees = new IPortalTypes.FeeConfig[](3);
        fees[0] = IPortalTypes.FeeConfig({
            feeType: IPortalTypes.FeeSlotType.DEFLATION,
            bps: 1000,
            configData: ""
        });
        fees[1] = IPortalTypes.FeeConfig({
            feeType: IPortalTypes.FeeSlotType.LP_BPS,
            bps: 1500,
            configData: ""
        });
        fees[2] = IPortalTypes.FeeConfig({
            feeType: IPortalTypes.FeeSlotType.DIVIDEND,
            bps: 7500,
            configData: abi.encode(
                IPortalTypes.FeeConfigDividend({
                    dividendToken: address(0), // quote token
                    minimumShareBalance: TOTAL_SUPPLY / 1000 // 0.1% cap allowed
                })
            )
        });
    }

    // ---------------------------------------------------------------------
    // Flap IStrategy callback
    // ---------------------------------------------------------------------
    function initializeDistribution(address token_, uint256 amount, bytes calldata, bytes32)
        external
        override
    {
        if (msg.sender != hub) revert NotHub(msg.sender);
        if (!_launching || distributionInitialized) revert UnauthorizedDistribution();
        if (token_ == address(0) || amount != AUCTION_TOKEN) revert InvalidConfig();
        distributionInitialized = true;
        token_.safeTransferFrom(msg.sender, address(this), amount);
        emit FlapDistributionInitialized(token_, amount);
    }

    // ---------------------------------------------------------------------
    // Claims & emergency refunds
    // ---------------------------------------------------------------------
    /// @notice Winners receive 100,000 Flap tokens + (ticket - clearingPrice). Losers receive the full ticket.
    ///         After a failed settlement every bidder receives the full ticket.
    function claim() external nonReentrant {
        if (!settled) revert NotSettled();
        if (!hasBid[msg.sender]) revert NothingToClaim();
        if (claimed[msg.sender]) revert AlreadyClaimed();
        claimed[msg.sender] = true;

        bool won = launched && isWinner[msg.sender];
        uint256 tokensOut;
        uint256 refund;

        if (won) {
            tokensOut = LOT_TOKENS;
            refund = ticketAmount - clearingPrice;
        } else {
            refund = ticketAmount;
        }

        if (tokensOut > 0) token.safeTransfer(msg.sender, tokensOut);
        if (refund > 0) _sendQuote(msg.sender, refund);
        emit Claimed(msg.sender, won, tokensOut, refund);
    }

    /// @notice If the close is followed by EMERGENCY_DELAY without settlement, cancel and refund full tickets.
    function emergencyRefund() external nonReentrant {
        if (settled) revert AlreadySettled();
        if (!cancelled) {
            if (block.timestamp < uint256(closeTime) + uint256(EMERGENCY_DELAY)) revert TooEarly();
            cancelled = true;
            emit EmergencyCancelled();
        }
        if (!hasBid[msg.sender]) revert NothingToClaim();
        if (claimed[msg.sender]) revert AlreadyClaimed();
        claimed[msg.sender] = true;
        _sendQuote(msg.sender, ticketAmount);
        emit Claimed(msg.sender, false, 0, ticketAmount);
    }

    function _sendQuote(address to, uint256 amount) internal {
        if (quoteToken == address(0)) {
            (bool ok,) = payable(to).call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            quoteToken.safeTransfer(to, amount);
        }
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------
    /// @notice Current encrypted slot handles (for local debugging/tests; never plaintext).
    function topSlots() external view returns (euint64[5] memory b, euint64[5] memory l) {
        b = [_b1, _b2, _b3, _b4, _b5];
        l = [_l1, _l2, _l3, _l4, _l5];
    }

    function bidOf(address bidder) external view returns (euint64) {
        return _bidOf[bidder];
    }

    function isCancelled() external view returns (bool) {
        return cancelled;
    }

    function phase() external view returns (uint8) {
        if (cancelled) return 5;
        if (settled) return failed ? 4 : 3;
        if (revealRequested) return 2;
        if (block.timestamp >= closeTime) return 1;
        return 0;
    }

    // ---------------------------------------------------------------------
    // Flap description
    // ---------------------------------------------------------------------
    function _description() internal view override returns (LauncherDescription memory d) {
        d.name = tokenName;
        d.symbol = tokenSymbol;
        d.quoteToken = quoteToken;
        d.targetRaise = uint256(LOTS) * uint256(reserveUnits) * tickScale;
        d.poolTokenRatio = 5e17; // 50% seeds the pool
        d.titleZh = unicode"五封标拍卖发射";
        d.titleEn = "Five sealed lots";
        d.summaryZh =
            unicode"五个等额份额，统一暗标竞价。固定保证金；第五高价清算；多数投标永久保密。";
        d.summaryEn =
            "Five equal lots. One fixed ticket. Bids are FHE-sealed and stay secret; the fifth-highest bid sets one clearing price, the pool opens at that price via Flap, and losing bids are never revealed.";
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    // Receive native quote refunds only through claim/emergency; direct sends are not accepted.
    receive() external payable {
        revert TransferFailed();
    }
}
