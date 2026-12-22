// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {IERC20} from "@openzeppelin/token/ERC20/IERC20.sol";
import {IPortalTypes} from "src/flap/IPortal.sol";
import {Distribution} from "src/flap/Distribution.sol";
import {IStrategy} from "src/flap/IStrategy.sol";
import {ILauncherFactory} from "src/flap/ILauncher.sol";
import {MockFlapToken} from "./MockTokens.sol";

/// @notice Local test Portal harness (not the real Portal). Mimics the subset Pentaseal uses:
///         newLauncher -> lockSalt -> launchTaxTokenV2 -> IStrategy.initializeDistribution.
contract MockPortal {
    uint256 public constant SALT_LOCK_FEE = 0.005 ether;

    bool public launchQuoteEnabled = true;
    uint256 public quotePriceUsd = 1e18;
    bool public quoteDisabled;
    bool public failLaunch;

    mapping(bytes32 => address) public saltLocker;
    mapping(bytes32 => bool) public saltUsed;
    mapping(address => address) public recordedFactory;
    address[] public createdLaunchers;

    uint256 public launchCount;
    address public lastToken;
    address public lastPool;
    uint256 public lastPoolQuote;
    uint256 public lastPoolToken;
    address public lastQuoteToken;

    event FlapNewLauncherCreated(address indexed launcher, address indexed launcherFactory, address indexed creator);
    event FlapDirectLaunched(
        address indexed token, uint8 kind, address indexed creator, bytes32 indexed salt, bytes extensionData
    );
    event MockLocked(bytes32 indexed salt, address indexed locker, uint256 value);

    function setFailLaunch(bool v) external {
        failLaunch = v;
    }

    function setLaunchQuoteEnabled(bool v) external {
        launchQuoteEnabled = v;
    }

    function launchQuoteConfig(uint8, address) external view returns (bool, uint256) {
        return (launchQuoteEnabled, quotePriceUsd);
    }

    function quoteTokenCreationDisabled(address) external view returns (bool) {
        return quoteDisabled;
    }

    function lockSalt(bytes32 salt, uint8) external payable {
        require(msg.value == SALT_LOCK_FEE, "fee");
        require(saltLocker[salt] == address(0), "locked");
        saltLocker[salt] = msg.sender;
        emit MockLocked(salt, msg.sender, msg.value);
    }

    function newLauncher(address factory, bytes calldata data) external payable returns (address launcher) {
        require(msg.value == SALT_LOCK_FEE, "fee");
        launcher = ILauncherFactory(factory).newLauncher{value: msg.value}(msg.sender, data);
        recordedFactory[launcher] = factory;
        createdLaunchers.push(launcher);
        emit FlapNewLauncherCreated(launcher, factory, msg.sender);
    }

    function launchTaxTokenV2(
        IPortalTypes.CreateTaxTokenParams calldata p,
        Distribution calldata d,
        IPortalTypes.CreatorBuyParams calldata
    ) external payable returns (address token, address pool) {
        if (failLaunch) revert("mock portal fail");
        require(saltLocker[p.salt] == msg.sender, "locker");
        require(!saltUsed[p.salt], "used");
        saltUsed[p.salt] = true;

        if (p.quoteToken == address(0)) {
            require(msg.value == p.poolQuote + p.creatorBuyQuote, "value");
        } else {
            require(msg.value == 0, "no value");
            require(
                IERC20(p.quoteToken).transferFrom(msg.sender, address(this), p.poolQuote + p.creatorBuyQuote),
                "quote"
            );
        }

        MockFlapToken t = new MockFlapToken(p.name, p.symbol, p.totalSupply);
        token = address(t);

        lastToken = address(t);
        lastPoolQuote = p.poolQuote;
        lastPoolToken = p.poolToken;
        lastQuoteToken = p.quoteToken;
        lastPool = address(uint160(uint256(keccak256(abi.encodePacked("mock-pool", address(t), p.salt)))));
        pool = lastPool;
        launchCount++;

        require(p.poolToken + d.amount <= p.totalSupply, "excess");
        t.approve(d.strategy, d.amount);
        IStrategy(d.strategy).initializeDistribution(address(t), d.amount, d.configData, p.salt);

        emit FlapDirectLaunched(address(t), 0, msg.sender, p.salt, p.extensionData);
    }

    receive() external payable {}
}
