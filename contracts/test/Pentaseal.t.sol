// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {Plaintexts, LibPlaintexts} from "@fhevm/forge/LibPlaintexts.sol";
import {euint64, externalEuint64} from "encrypted-types/EncryptedTypes.sol";
import {IERC20} from "@openzeppelin/token/ERC20/IERC20.sol";

import {PentasealLauncher, LaunchConfig} from "src/PentasealLauncher.sol";
import {PentasealFactory} from "src/PentasealFactory.sol";
import {LauncherDataSchema} from "src/flap/IVaultSchemas.sol";
import {MockPortal} from "./mocks/MockPortal.sol";
import {MockQuote, MockFlapToken} from "./mocks/MockTokens.sol";

contract PentasealTest is TestFhevm {
    using LibPlaintexts for Plaintexts;

    MockPortal portal;
    MockQuote quote;
    PentasealLauncher impl;
    PentasealFactory factory;
    PentasealLauncher launcher;

    address guardian = address(0x6A7D);
    Account creatorAcc;
    address creator;
    Account alice;
    Account bob;
    Account carol;
    Account dave;
    Account eve;
    Account frank;
    Account grace;

    uint256 constant TICKET = 1000 ether;
    uint64 constant RESERVE = 300;
    uint64 constant TICKET_UNITS = 1000;
    uint64 constant CLOSE_DELAY = 3600;

    function setUp() public override {
        super.setUp();
        portal = new MockPortal();
        quote = new MockQuote();
        creatorAcc = makeAccount("creator");
        creator = creatorAcc.addr;
        alice = makeAccount("alice");
        bob = makeAccount("bob");
        carol = makeAccount("carol");
        dave = makeAccount("dave");
        eve = makeAccount("eve");
        frank = makeAccount("frank");
        grace = makeAccount("grace");
        vm.deal(creator, 10 ether);

        impl = new PentasealLauncher();
        factory = new PentasealFactory(address(impl), address(portal), guardian);
        launcher = _createErc20Launcher("salt-erc20");
    }

    function _config(bool native)
        internal
        view
        returns (LaunchConfig memory c)
    {
        c.name = "Pentaseal Test";
        c.symbol = "PST";
        c.meta = "bafy-test-meta";
        c.quoteToken = native ? address(0) : address(quote);
        c.salt = native ? keccak256("salt-native") : keccak256("salt-erc20");
        c.ticketUnits = TICKET_UNITS;
        c.reserveUnits = native ? 500 : RESERVE;
        c.unitScale = native ? 1e15 : 1e18;
        c.closeTime = block.timestamp + CLOSE_DELAY;
    }

    function _createErc20Launcher(bytes32 salt) internal returns (PentasealLauncher l) {
        LaunchConfig memory c = _config(false);
        c.salt = salt;
        c.closeTime = block.timestamp + CLOSE_DELAY;
        uint256 fee = portal.SALT_LOCK_FEE();
        vm.prank(creator);
        address launcherAddr = portal.newLauncher{value: fee}(address(factory), abi.encode(c));
        l = PentasealLauncher(payable(launcherAddr));
    }

    function _createNativeLauncher() internal returns (PentasealLauncher l) {
        LaunchConfig memory c = _config(true);
        uint256 fee = portal.SALT_LOCK_FEE();
        vm.prank(creator);
        address launcherAddr = portal.newLauncher{value: fee}(address(factory), abi.encode(c));
        l = PentasealLauncher(payable(launcherAddr));
    }

    function _bid(Account memory who, uint64 price) internal {
        uint256 beforeBal = quote.balanceOf(who.addr);
        resetHCU();
        quote.mint(who.addr, TICKET);
        (externalEuint64 enc, bytes memory proof) = encryptUint64(price, address(launcher), who.addr);
        vm.startPrank(who.addr);
        if (beforeBal > 0) {
            // callers normally start at 0
        }
        quote.approve(address(launcher), TICKET);
        launcher.bid(enc, proof);
        vm.stopPrank();
    }

    function _bidNative(PentasealLauncher l, Account memory who, uint64 price) internal {
        resetHCU();
        vm.deal(who.addr, 10 ether);
        (externalEuint64 enc, bytes memory proof) = encryptUint64(price, address(l), who.addr);
        vm.prank(who.addr);
        l.bid{value: 1 ether}(enc, proof);
    }

    function _settle(PentasealLauncher l) internal {
        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        l.requestReveal();
        bytes32[] memory handles = l.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        l.settle(dec.abiEncoded(), proof);
    }

    // ---------------------------------------------------------------------
    // Creation
    // ---------------------------------------------------------------------
    function test_create_launcherConfigAndDescription() public view {
        assertEq(launcher.hub(), address(portal));
        assertEq(launcher.creator(), creator);
        assertEq(launcher.quoteToken(), address(quote));
        assertEq(launcher.ticketUnits(), 1000);
        assertEq(launcher.reserveUnits(), 300);
        assertEq(launcher.ticketAmount(), TICKET);
        assertEq(launcher.bidCount(), 0);
        assertEq(portal.saltLocker(launcher.launchSalt()), address(launcher));
        assertEq(portal.recordedFactory(address(launcher)), address(factory));

        string memory d = launcher.description();
        assertTrue(_contains(d, '"v":1'));
        assertTrue(_contains(d, '"name":"Pentaseal Test"'));
        assertTrue(_contains(d, '"symbol":"PST"'));
        assertTrue(_contains(d, '"targetRaise":"1500000000000000000000"'));
        assertTrue(_contains(d, '"poolTokenRatio":"500000000000000000"'));
        assertTrue(_contains(d, '"titleEn":"Five sealed lots"'));
        assertEq(launcher.phase(), 0);
    }

    function test_factorySpecAndSchema() public view {
        assertEq(factory.factorySpecVersion(), "lf-v1");
        assertEq(factory.beaconImplementation(), address(impl));
        assertEq(factory.hub(), address(portal));
        assertEq(factory.guardian(), guardian);
        // schema sanity
        LauncherDataSchema memory s = factory.launcherDataSchema();
        assertFalse(s.isArray);
        assertEq(s.fields.length, 9);
        assertEq(s.fields[0].name, "name");
        assertEq(s.fields[8].name, "closeTime");
    }

    // ---------------------------------------------------------------------
    // Full lifecycle — ERC20 quote
    // ---------------------------------------------------------------------
    function test_fullLifecycle_erc20_uniformPriceAndRefunds() public {
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 600);
        _bid(frank, 550);
        _bid(grace, 450);

        assertEq(launcher.bidCount(), 7);
        (euint64[5] memory b, euint64[5] memory l) = launcher.topSlots();
        assertEq(plaintextOf(b[0]), 900);
        assertEq(plaintextOf(b[1]), 800);
        assertEq(plaintextOf(b[2]), 700);
        assertEq(plaintextOf(b[3]), 650);
        assertEq(plaintextOf(b[4]), 600);
        assertEq(plaintextOf(l[0]), 1);
        assertEq(plaintextOf(l[1]), 2);
        assertEq(plaintextOf(l[2]), 3);
        assertEq(plaintextOf(l[3]), 4);
        assertEq(plaintextOf(l[4]), 5);
        assertEq(quote.balanceOf(address(launcher)), 7 * TICKET);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        assertEq(launcher.phase(), 1);
        launcher.requestReveal();
        assertTrue(launcher.revealRequested());
        bytes32[] memory handles = launcher.revealHandles();
        assertEq(handles.length, 6);
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        assertEq(dec.uint64At(0), 600);
        assertEq(dec.uint64At(1), 1);
        assertEq(dec.uint64At(2), 2);
        assertEq(dec.uint64At(3), 3);
        assertEq(dec.uint64At(4), 4);
        assertEq(dec.uint64At(5), 5);

        launcher.settle(dec.abiEncoded(), proof);
        assertTrue(launcher.settled());
        assertTrue(launcher.launched());
        assertFalse(launcher.failed());
        assertEq(launcher.clearingPriceUnits(), 600);
        assertEq(launcher.clearingPrice(), 600 ether);
        assertEq(launcher.poolQuote(), 3000 ether);
        assertEq(launcher.poolToken(), 500_000 ether);
        assertEq(portal.launchCount(), 1);
        assertEq(portal.lastPoolQuote(), 3000 ether);
        assertEq(portal.lastPoolToken(), 500_000 ether);
        assertEq(portal.lastQuoteToken(), address(quote));
        assertTrue(launcher.token().code.length > 0);

        address[5] memory expectedWinners = [alice.addr, bob.addr, carol.addr, dave.addr, eve.addr];
        for (uint256 i = 0; i < 5; i++) {
            assertEq(launcher.winners(i), expectedWinners[i]);
            assertTrue(launcher.isWinner(expectedWinners[i]));
        }
        assertFalse(launcher.isWinner(frank.addr));
        assertFalse(launcher.isWinner(grace.addr));
        assertEq(quote.balanceOf(address(portal)), 3000 ether);

        MockFlapToken token = MockFlapToken(launcher.token());
        assertEq(token.totalSupply(), 1_000_000 ether);
        assertEq(token.balanceOf(address(launcher)), 500_000 ether);

        // Winners claim: 100k tokens + 400 test USD refund (ticket 1000 - price 600)
        vm.prank(alice.addr);
        launcher.claim();
        assertEq(token.balanceOf(alice.addr), 100_000 ether);
        assertEq(quote.balanceOf(alice.addr), 400 ether);
        assertTrue(launcher.claimed(alice.addr));

        // Second claim reverts
        vm.prank(alice.addr);
        vm.expectRevert(PentasealLauncher.AlreadyClaimed.selector);
        launcher.claim();

        // Loser claims: full 1000 test USD refund, no tokens
        vm.prank(frank.addr);
        launcher.claim();
        assertEq(token.balanceOf(frank.addr), 0);
        assertEq(quote.balanceOf(frank.addr), 1000 ether);

        // Remaining winners and loser claim
        address[4] memory restWinners = [bob.addr, carol.addr, dave.addr, eve.addr];
        for (uint256 i = 0; i < 4; i++) {
            vm.prank(restWinners[i]);
            launcher.claim();
            assertEq(token.balanceOf(restWinners[i]), 100_000 ether);
            assertEq(quote.balanceOf(restWinners[i]), 400 ether);
        }
        vm.prank(grace.addr);
        launcher.claim();
        assertEq(quote.balanceOf(grace.addr), 1000 ether);

        assertEq(quote.balanceOf(address(launcher)), 0);
        assertEq(token.balanceOf(address(launcher)), 0);
        uint256 totalTokensClaimed = token.balanceOf(alice.addr) + token.balanceOf(bob.addr)
            + token.balanceOf(carol.addr) + token.balanceOf(dave.addr) + token.balanceOf(eve.addr);
        assertEq(totalTokensClaimed, 500_000 ether);
    }

    // ---------------------------------------------------------------------
    // Failure: clearing price below reserve
    // ---------------------------------------------------------------------
    function test_fail_belowReserve_refundsAll() public {
        _bid(alice, 250);
        _bid(bob, 240);
        _bid(carol, 230);
        _bid(dave, 220);
        _bid(eve, 210);
        _bid(frank, 200);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        // No bid beat the reserve-1 slot floor (299): all slots remain 299 / index 0
        assertEq(dec.uint64At(0), 299);
        launcher.settle(dec.abiEncoded(), proof);

        assertTrue(launcher.settled());
        assertTrue(launcher.failed());
        assertFalse(launcher.launched());
        assertEq(portal.launchCount(), 0);
        assertEq(launcher.clearingPrice(), 0);

        vm.prank(alice.addr);
        launcher.claim();
        assertEq(quote.balanceOf(alice.addr), 1000 ether);

        vm.prank(frank.addr);
        launcher.claim();
        assertEq(quote.balanceOf(frank.addr), 1000 ether);
    }

    function test_fail_onlyFourValidBids() public {
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 200); // below reserve -> does not enter
        _bid(frank, 150);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        assertEq(dec.uint64At(0), 299);
        launcher.settle(dec.abiEncoded(), proof);

        assertTrue(launcher.failed());
        assertFalse(launcher.launched());
        assertEq(portal.launchCount(), 0);
    }

    // ---------------------------------------------------------------------
    // Failure: Portal launch reverts -> catch -> all refunds
    // ---------------------------------------------------------------------
    function test_fail_portalRevert_caughtAndRefunded() public {
        portal.setFailLaunch(true);
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 600);
        _bid(frank, 550);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        launcher.settle(dec.abiEncoded(), proof);

        assertTrue(launcher.settled());
        assertTrue(launcher.failed());
        assertFalse(launcher.launched());
        assertEq(portal.launchCount(), 0);
        assertEq(launcher.token(), address(0));
        // Allowance reset to zero after revert
        assertEq(quote.allowance(address(launcher), address(portal)), 0);

        vm.prank(alice.addr);
        launcher.claim();
        assertEq(quote.balanceOf(alice.addr), 1000 ether);
    }

    // ---------------------------------------------------------------------
    // Invalid bid sanitation (> ticket treated as zero)
    // ---------------------------------------------------------------------
    function test_invalidBidAboveTicket_sanitizedToZero() public {
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 1500); // > ticket => sanitized to 0
        _bid(frank, 600);
        _bid(grace, 500);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        assertEq(dec.uint64At(0), 600);
        launcher.settle(dec.abiEncoded(), proof);

        assertFalse(launcher.failed());
        assertFalse(launcher.isWinner(eve.addr));
        assertTrue(launcher.isWinner(frank.addr));
        assertEq(launcher.clearingPrice(), 600 ether);

        vm.prank(eve.addr);
        launcher.claim();
        assertEq(quote.balanceOf(eve.addr), 1000 ether);
    }

    // ---------------------------------------------------------------------
    // Access / phase checks
    // ---------------------------------------------------------------------
    function test_reverts_guards() public {
        _bid(alice, 900);
        (externalEuint64 enc, bytes memory proof) = encryptUint64(800, address(launcher), alice.addr);
        vm.prank(alice.addr);
        vm.expectRevert(PentasealLauncher.AlreadyBid.selector);
        launcher.bid(enc, proof);

        vm.expectRevert(PentasealLauncher.SaleStillOpen.selector);
        launcher.requestReveal();

        vm.prank(bob.addr);
        vm.expectRevert(PentasealLauncher.NotSettled.selector);
        launcher.claim();

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        vm.prank(bob.addr);
        vm.expectRevert(PentasealLauncher.SaleClosed.selector);
        launcher.bid(enc, proof);

        vm.prank(bob.addr);
        vm.expectRevert(PentasealLauncher.NotRevealed.selector);
        launcher.settle(abi.encode(uint64(600), uint64(1), uint64(2), uint64(3), uint64(4), uint64(5)), hex"00");

        launcher.requestReveal();
        vm.expectRevert(PentasealLauncher.AlreadyRevealed.selector);
        launcher.requestReveal();

        vm.prank(bob.addr);
        vm.expectRevert();
        launcher.settle(abi.encode(uint64(600), uint64(1), uint64(2), uint64(3), uint64(4), uint64(5)), hex"00");
    }

    function test_invalidRevealProof_reverts() public {
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 600);
        _bid(frank, 550);
        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        bytes memory tampered = dec.abiEncoded();
        tampered[31] = bytes1(uint8(tampered[31]) ^ 1); // flip low bit of p
        vm.expectRevert();
        launcher.settle(tampered, proof);
    }

    // ---------------------------------------------------------------------
    // Emergency refund after timeout (no KMS settlement)
    // ---------------------------------------------------------------------
    function test_emergencyRefund() public {
        _bid(alice, 900);
        _bid(bob, 800);
        _bid(carol, 700);
        _bid(dave, 650);
        _bid(eve, 600);
        _bid(frank, 550);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        vm.prank(alice.addr);
        vm.expectRevert(PentasealLauncher.TooEarly.selector);
        launcher.emergencyRefund();

        vm.warp(block.timestamp + 3 days + 1);
        vm.prank(alice.addr);
        launcher.emergencyRefund();
        assertTrue(launcher.cancelled());
        assertEq(quote.balanceOf(alice.addr), 1000 ether);
        vm.prank(alice.addr);
        vm.expectRevert(PentasealLauncher.AlreadyClaimed.selector);
        launcher.emergencyRefund();

        // no reveal/settle after cancel
        vm.expectRevert(PentasealLauncher.Cancelled.selector);
        launcher.requestReveal();
    }

    // ---------------------------------------------------------------------
    // Native BNB quote path
    // ---------------------------------------------------------------------
    function test_nativeQuote_fullLifecycle() public {
        PentasealLauncher l = _createNativeLauncher();
        _bidNative(l, alice, 900);
        _bidNative(l, bob, 800);
        _bidNative(l, carol, 700);
        _bidNative(l, dave, 650);
        _bidNative(l, eve, 600);
        _bidNative(l, frank, 550);

        assertEq(address(l).balance, 6 ether);
        (euint64[5] memory b, euint64[5] memory lIdx) = l.topSlots();
        assertEq(plaintextOf(b[4]), 600);
        assertEq(plaintextOf(lIdx[4]), 5);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        l.requestReveal();
        bytes32[] memory handles = l.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        l.settle(dec.abiEncoded(), proof);

        assertTrue(l.launched());
        assertFalse(l.failed());
        assertEq(l.clearingPrice(), 600e15); // 0.6 tBNB per lot
        assertEq(l.poolQuote(), 3 ether);
        assertEq(address(portal).balance, 3 ether + 2 * portal.SALT_LOCK_FEE()); // two launchers' salt fees
        assertEq(address(l).balance, 3 ether); // 6 tickets - 3 poolQuote

        uint256 balBefore = alice.addr.balance;
        vm.prank(alice.addr);
        l.claim();
        assertEq(alice.addr.balance, balBefore + 0.4 ether);
        assertEq(MockFlapToken(l.token()).balanceOf(alice.addr), 100_000 ether);

        uint256 fBefore = frank.addr.balance;
        vm.prank(frank.addr);
        l.claim();
        assertEq(frank.addr.balance, fBefore + 1 ether);
        assertEq(address(l).balance, 3 ether - 0.4 ether - 1 ether);
    }

    // ---------------------------------------------------------------------
    // Emergency created via beacon proxy: upgrade by guardian only
    // ---------------------------------------------------------------------
    function test_guardianUpgrade_onlyGuardian() public {
        vm.expectRevert();
        factory.upgradeVaultImplementation(address(impl));

        PentasealLauncher impl2 = new PentasealLauncher();
        vm.prank(guardian);
        factory.upgradeVaultImplementation(address(impl2));
        assertEq(factory.beaconImplementation(), address(impl2));
    }

    // ---------------------------------------------------------------------
    // Fuzz: encrypted top-5 equals plaintext top-5 with invariants
    // ---------------------------------------------------------------------
    function testFuzz_top5_differential(uint64[7] memory bids) public {
        Account[7] memory actors = [alice, bob, carol, dave, eve, frank, grace];
        uint64[7] memory accepted;
        for (uint256 i = 0; i < 7; i++) {
            uint64 raw = bids[i];
            accepted[i] = raw > TICKET_UNITS ? 0 : raw;
            _bid(actors[i], raw);
        }

        // top 5 of accepted plus five copies of floor (reserve-1)
        uint64[12] memory poolArr;
        for (uint256 i = 0; i < 5; i++) poolArr[i] = RESERVE - 1;
        for (uint256 i = 0; i < 7; i++) poolArr[5 + i] = accepted[i];
        // sort descending
        for (uint256 i = 0; i < poolArr.length; i++) {
            for (uint256 j = i + 1; j < poolArr.length; j++) {
                if (poolArr[j] > poolArr[i]) {
                    uint64 t = poolArr[i];
                    poolArr[i] = poolArr[j];
                    poolArr[j] = t;
                }
            }
        }
        (euint64[5] memory b, ) = launcher.topSlots();
        for (uint256 i = 0; i < 5; i++) {
            assertEq(plaintextOf(b[i]), poolArr[i]);
        }

        // if the 5th price is >= reserve, settle must launch successfully
        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        assertEq(dec.uint64At(0), poolArr[4]);
        launcher.settle(dec.abiEncoded(), proof);
        if (poolArr[4] >= RESERVE) {
            assertTrue(launcher.launched());
            assertEq(launcher.clearingPrice(), uint256(poolArr[4]) * 1e18);
        } else {
            assertTrue(launcher.failed());
        }
    }

    function test_load_12Bidders_fullLifecycle() public {
        uint64[12] memory prices = [uint64(990), 900, 850, 800, 750, 700, 650, 600, 550, 500, 450, 400];
        Account[12] memory actors;
        for (uint256 i = 0; i < 12; i++) {
            actors[i] = makeAccount(string.concat("load-", vm.toString(i)));
            _bid(actors[i], prices[i]);
        }
        assertEq(launcher.bidCount(), 12);
        (euint64[5] memory b, euint64[5] memory l) = launcher.topSlots();
        assertEq(plaintextOf(b[0]), 990);
        assertEq(plaintextOf(b[1]), 900);
        assertEq(plaintextOf(b[2]), 850);
        assertEq(plaintextOf(b[3]), 800);
        assertEq(plaintextOf(b[4]), 750);
        assertEq(plaintextOf(l[4]), 5);

        vm.warp(block.timestamp + CLOSE_DELAY + 1);
        resetHCU();
        launcher.requestReveal();
        bytes32[] memory handles = launcher.revealHandles();
        (Plaintexts memory dec, bytes memory proof) = decryptPublicWithSignatures(handles);
        launcher.settle(dec.abiEncoded(), proof);
        assertTrue(launcher.launched());
        assertEq(launcher.clearingPrice(), 750 ether);
        assertEq(launcher.poolQuote(), 3750 ether);
        MockFlapToken token = MockFlapToken(launcher.token());

        for (uint256 i = 0; i < 12; i++) {
            vm.prank(actors[i].addr);
            launcher.claim();
        }
        assertEq(quote.balanceOf(address(launcher)), 0);
        assertEq(token.balanceOf(address(launcher)), 0);
        for (uint256 i = 0; i < 5; i++) {
            assertEq(token.balanceOf(actors[i].addr), 100_000 ether);
            assertEq(quote.balanceOf(actors[i].addr), 250 ether);
        }
        for (uint256 i = 5; i < 12; i++) {
            assertEq(token.balanceOf(actors[i].addr), 0);
            assertEq(quote.balanceOf(actors[i].addr), 1000 ether);
        }
        assertEq(quote.balanceOf(address(portal)), 3750 ether);
    }

    function _contains(string memory haystack, string memory needle) internal pure returns (bool) {
        bytes memory h = bytes(haystack);
        bytes memory n = bytes(needle);
        if (n.length == 0 || n.length > h.length) return false;
        for (uint256 i = 0; i <= h.length - n.length; i++) {
            bool ok = true;
            for (uint256 j = 0; j < n.length; j++) {
                if (h[i + j] != n[j]) {
                    ok = false;
                    break;
                }
            }
            if (ok) return true;
        }
        return false;
    }
}
